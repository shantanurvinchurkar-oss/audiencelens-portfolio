"""Phase 5 report workflows: widget editing, draft/publish/versions, and sharing."""

import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.api.routes_reports import (
    ReportOut,
    WidgetOut,
    _report_name_segs,
    _report_or_404,
    get_report,
    visible_report,
)
from app.auth.deps import CurrentUser, get_current_user, require
from app.auth.permissions import Capability
from app.db import DbSession
from app.models import AuditLog, Report, ReportVersion, User, WidgetConfig
from app.workflow import export, lifecycle

router = APIRouter(
    prefix="/api/v1/reports",
    tags=["workflow"],
    dependencies=[Depends(get_current_user), Depends(visible_report)],
)
Tab = Literal["overview", "persona"]
Span = Literal["full", "two_thirds", "half", "third", "quarter"]
EDIT = [Depends(require(Capability.EDIT_REPORTS))]


def audit(db, user: User, action: str, target: str, details: str = "", result="success"):
    db.add(
        AuditLog(
            user_id=user.id, action=action, target=target[:160], result=result, details=details
        )
    )


def _widget(db, report: Report, widget_id: int) -> WidgetConfig:
    w = db.get(WidgetConfig, widget_id)
    if w is None or w.report_id != report.id:
        raise HTTPException(status_code=404, detail="Widget not found")
    return w


def _conflict(e: lifecycle.LifecycleError):
    return HTTPException(status_code=409, detail=str(e))


# ------------------------------------------------------------------------------ editing


@router.get("/{slug}/widget-library", dependencies=EDIT)
def widget_library(slug: str, db: DbSession, tab: Tab = "overview") -> list[dict]:
    _report_or_404(db, slug)
    return [
        {k: w[k] for k in ("widget_key", "widget_type", "title", "description", "section")}
        for w in lifecycle.library(tab)
    ]


class AddWidgetIn(BaseModel):
    tab: Tab
    widget_key: Annotated[str, StringConstraints(max_length=64)]
    section: Annotated[str, StringConstraints(max_length=48)] | None = None


@router.post("/{slug}/widgets", response_model=WidgetOut, status_code=201, dependencies=EDIT)
def add_widget(slug: str, body: AddWidgetIn, db: DbSession, user: CurrentUser) -> WidgetOut:
    report = _report_or_404(db, slug)
    try:
        w = lifecycle.add_widget(db, report, body.tab, body.widget_key, body.section)
    except KeyError:
        raise HTTPException(status_code=422, detail="Unknown widget for this tab") from None
    db.flush()
    audit(db, user, "widget.add", f"{slug}:{w.widget_key}")
    db.commit()
    return WidgetOut.model_validate(lifecycle.widget_dict(w))


class UpdateWidgetIn(BaseModel):
    title: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
        | None
    ) = None
    span: Span | None = None


@router.patch("/{slug}/widgets/{widget_id}", response_model=WidgetOut, dependencies=EDIT)
def update_widget(
    slug: str, widget_id: int, body: UpdateWidgetIn, db: DbSession, user: CurrentUser
) -> WidgetOut:
    report = _report_or_404(db, slug)
    w = _widget(db, report, widget_id)
    if body.title is not None:
        w.title = body.title
    if body.span is not None:
        w.config = {**w.config, "span": body.span}
    lifecycle.mark_changed(report)
    audit(
        db, user, "widget.update", f"{slug}:{w.widget_key}", body.model_dump_json(exclude_none=True)
    )
    db.commit()
    return WidgetOut.model_validate(lifecycle.widget_dict(w))


@router.delete("/{slug}/widgets/{widget_id}", status_code=204, dependencies=EDIT)
def delete_widget(slug: str, widget_id: int, db: DbSession, user: CurrentUser) -> None:
    report = _report_or_404(db, slug)
    w = _widget(db, report, widget_id)
    db.delete(w)
    lifecycle.mark_changed(report)
    audit(db, user, "widget.remove", f"{slug}:{w.widget_key}")
    db.commit()


class OrderIn(BaseModel):
    tab: Tab
    ids: list[int]


@router.put("/{slug}/widgets/order", status_code=204, dependencies=EDIT)
def reorder_widgets(slug: str, body: OrderIn, db: DbSession, user: CurrentUser) -> None:
    report = _report_or_404(db, slug)
    try:
        lifecycle.reorder(db, report, body.tab, body.ids)
    except lifecycle.LifecycleError as e:
        raise _conflict(e) from None
    audit(db, user, "widget.reorder", f"{slug}:{body.tab}")
    db.commit()


# ------------------------------------------------------------------------------ lifecycle


class PublishIn(BaseModel):
    change_summary: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)
    ]


@router.post(
    "/{slug}/publish",
    response_model=ReportOut,
    dependencies=[Depends(require(Capability.PUBLISH))],
)
def publish_report(slug: str, body: PublishIn, db: DbSession, user: CurrentUser) -> ReportOut:
    report = _report_or_404(db, slug)
    try:
        v = lifecycle.publish(db, report, user, body.change_summary)
    except lifecycle.LifecycleError as e:
        raise _conflict(e) from None
    audit(db, user, "report.publish", slug, f"version={v.version}")
    db.commit()
    return get_report(slug, db, user)


@router.post("/{slug}/discard-draft", response_model=ReportOut, dependencies=EDIT)
def discard_draft(slug: str, db: DbSession, user: CurrentUser) -> ReportOut:
    report = _report_or_404(db, slug)
    try:
        lifecycle.discard(db, report)
    except lifecycle.LifecycleError as e:
        raise _conflict(e) from None
    audit(db, user, "report.discard_draft", slug)
    db.commit()
    return get_report(slug, db, user)


@router.get("/{slug}/versions")
def report_versions(slug: str, db: DbSession) -> list[dict]:
    report = _report_or_404(db, slug)
    rows = db.execute(
        select(ReportVersion, User.display_name)
        .join(User, User.id == ReportVersion.published_by, isouter=True)
        .where(ReportVersion.report_id == report.id)
        .order_by(ReportVersion.version.desc())
    ).all()
    return [
        {
            "version": v.version,
            "change_summary": v.change_summary,
            "published_by": name,
            "published_at": v.published_at,
            "widget_count": sum(len(ws) for ws in (v.snapshot.get("widgets") or {}).values()),
        }
        for v, name in rows
    ]


@router.post("/{slug}/share", dependencies=[Depends(require(Capability.SHARE))])
def share_report(slug: str, db: DbSession, user: CurrentUser) -> dict:
    report = _report_or_404(db, slug)
    audit(db, user, "report.share", slug)
    db.commit()
    return {
        "path": f"/reports/{report.slug}",
        "published_version": report.published_version,
        "status": report.status,
        "note": "Anyone signed in to this workspace can open the link. People who can't edit "
        "always see the latest published version, so republishing updates what the link shows.",
    }


# ------------------------------------------------------------------------------ export


@router.get("/{slug}/export", dependencies=[Depends(require(Capability.EXPORT))])
def export_report(
    slug: str,
    db: DbSession,
    user: CurrentUser,
    format: Literal["csv", "xlsx", "pptx"] = "csv",
    segment: Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")] = "total",
) -> Response:
    report, segs = _report_name_segs(db, slug)
    if segment != "total" and segment not in segs:
        raise HTTPException(status_code=404, detail="Segment is not part of this report")
    started = time.perf_counter()
    data = export.build(report.name, segs, segment)
    body = export.RENDERERS[format](data)
    elapsed = round((time.perf_counter() - started) * 1000)
    audit(db, user, f"export.{format}", f"{slug}:{segment}", f"bytes={len(body)} ms={elapsed}")
    db.commit()
    name = export.filename(slug, segment, format)
    return Response(
        content=body,
        media_type=export.FORMATS[format][0],
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "X-Export-Ms": str(elapsed),
            "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Ms",
        },
    )
