"""Report endpoints: catalog, tab payloads, widgets, comparison, and custom metrics."""

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, StringConstraints
from sqlalchemy import func, select

from app.analytics import compare, custom, service
from app.analytics.store import get_store
from app.auth.deps import CurrentUser, get_current_user, require
from app.auth.permissions import Capability
from app.db import DbSession
from app.models import (
    Brand,
    CustomMetric,
    Report,
    ReportSegment,
    Segment,
    SegmentMembership,
)
from app.workflow import lifecycle


def visible_report(request: Request, db: DbSession, user: CurrentUser) -> None:
    """404 for never-published reports unless the caller can edit (they are work in progress)."""
    slug = request.path_params.get("slug")
    if slug is None:
        return
    report = db.scalar(select(Report).where(Report.slug == slug))
    if report is not None and not lifecycle.visible_to(user, report):
        raise HTTPException(status_code=404, detail="Report not found")


router = APIRouter(
    prefix="/api/v1/reports",
    tags=["reports"],
    dependencies=[Depends(get_current_user), Depends(visible_report)],
)

Tab = Literal["overview", "persona"]
MAX_CUSTOM_METRICS = 12


class ReportSegmentOut(BaseModel):
    key: str
    name: str
    color: str


class ReportOut(BaseModel):
    id: int
    slug: str
    report_code: str
    name: str
    description: str
    status: str
    brand: str | None
    segment_count: int
    # Distinct consumers in at least one of the report's segments (union, not a sum).
    audience_size: int
    published_version: int | None
    updated_at: datetime
    segments: list[ReportSegmentOut]


def _report_out(db, report: Report, brand_name: str | None) -> ReportOut:
    segs = db.execute(
        select(Segment.id, Segment.key, Segment.name, Segment.color)
        .join(ReportSegment, ReportSegment.segment_id == Segment.id)
        .where(ReportSegment.report_id == report.id)
        .order_by(ReportSegment.position)
    ).all()
    seg_ids = [s.id for s in segs]
    audience = 0
    if seg_ids:
        audience = (
            db.scalar(
                select(func.count(func.distinct(SegmentMembership.consumer_id))).where(
                    SegmentMembership.segment_id.in_(seg_ids)
                )
            )
            or 0
        )
    return ReportOut(
        id=report.id,
        slug=report.slug,
        report_code=report.report_code,
        name=report.name,
        description=report.description,
        status=report.status,
        brand=brand_name,
        segment_count=len(segs),
        audience_size=audience,
        published_version=report.published_version,
        updated_at=report.updated_at,
        segments=[ReportSegmentOut(key=s.key, name=s.name, color=s.color) for s in segs],
    )


@router.get("", response_model=list[ReportOut])
def list_reports(db: DbSession, user: CurrentUser) -> list[ReportOut]:
    rows = db.execute(
        select(Report, Brand.name)
        .join(Brand, Brand.id == Report.brand_id, isouter=True)
        .order_by(Report.updated_at.desc())
    ).all()
    return [_report_out(db, r, b) for r, b in rows if lifecycle.visible_to(user, r)]


@router.get("/{slug}", response_model=ReportOut)
def get_report(slug: str, db: DbSession, user: CurrentUser) -> ReportOut:
    row = db.execute(
        select(Report, Brand.name)
        .join(Brand, Brand.id == Report.brand_id, isouter=True)
        .where(Report.slug == slug)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return _report_out(db, row[0], row[1])


# ---------------------------------------------------------------- Phase 2: tab data + widgets


class WidgetOut(BaseModel):
    id: int
    widget_key: str
    tab: str
    section: str
    widget_type: str
    title: str
    description: str
    data_source: str
    config: dict
    position: int


def _report_or_404(db, slug: str) -> Report:
    report = db.scalar(select(Report).where(Report.slug == slug))
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


def _segment_keys(db, report: Report) -> tuple[str, ...]:
    return tuple(
        db.scalars(
            select(Segment.key)
            .join(ReportSegment, ReportSegment.segment_id == Segment.id)
            .where(ReportSegment.report_id == report.id)
            .order_by(ReportSegment.position)
        ).all()
    )


@router.get("/{slug}/widgets", response_model=list[WidgetOut])
def report_widgets(
    slug: str, db: DbSession, user: CurrentUser, tab: Tab = "overview"
) -> list[WidgetOut]:
    """Widget layout for a report tab, in display order. Editors see the working copy;
    everyone else sees the latest published version."""
    report = _report_or_404(db, slug)
    widgets, _copy = lifecycle.widgets_for(db, user, report, tab)
    return [WidgetOut.model_validate(w) for w in widgets]


@router.get("/{slug}/overview")
def report_overview(slug: str, db: DbSession) -> dict:
    """All data sources for the Overview tab, keyed by data source name."""
    report = _report_or_404(db, slug)
    segs = _segment_keys(db, report)
    if not segs:
        raise HTTPException(status_code=409, detail="Report has no segments")
    return service.overview_payload(report.name, segs)


@router.get("/{slug}/persona")
def report_persona(
    slug: str,
    db: DbSession,
    segment: Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")] = "total",
) -> dict:
    """All data sources for the Persona tab for the total audience or one segment."""
    report = _report_or_404(db, slug)
    segs = _segment_keys(db, report)
    if not segs:
        raise HTTPException(status_code=409, detail="Report has no segments")
    try:
        return service.persona_payload(report.name, segs, segment)
    except service.UnknownSegment:
        raise HTTPException(
            status_code=404, detail=f"Segment '{segment}' is not part of this report"
        ) from None


# ---------------------------------------------------------------- Phase 3: comparison


def _report_name_segs(db, slug: str) -> tuple[Report, tuple[str, ...]]:
    report = _report_or_404(db, slug)
    segs = _segment_keys(db, report)
    if not segs:
        raise HTTPException(status_code=409, detail="Report has no segments")
    return report, segs


SegmentList = Annotated[
    list[Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")]] | None,
    Query(description="Segment keys to compare; 'total' adds the whole report audience."),
]


@router.get("/{slug}/compare")
def report_compare(slug: str, db: DbSession, segments: SegmentList = None) -> dict:
    """Side-by-side metrics for up to nine audiences from this report."""
    report, segs = _report_name_segs(db, slug)
    selected = list(dict.fromkeys(segments or ["total", *segs]))
    try:
        cols = compare.segment_columns(report.name, segs, selected)
        return compare.compare(cols)
    except service.UnknownSegment as e:
        raise HTTPException(
            status_code=404, detail=f"Segment '{e}' is not part of this report"
        ) from None
    except compare.TooManyColumns as e:
        raise HTTPException(status_code=422, detail=str(e)) from None


@router.get("/{slug}/compare-reports")
def report_compare_reports(
    slug: str,
    db: DbSession,
    others: Annotated[list[Annotated[str, Query(max_length=120)]] | None, Query()] = None,
) -> dict:
    """Compare this report's total audience with other reports' total audiences."""
    report, segs = _report_name_segs(db, slug)
    others = [o for o in dict.fromkeys(others or []) if o != slug]
    if len(others) > 3:
        raise HTTPException(status_code=422, detail="Compare with at most 3 other reports")
    if not others:
        others = list(
            db.scalars(select(Report.slug).where(Report.slug != slug).order_by(Report.id)).all()
        )[:1]
    cols = [compare.ColumnSpec(report.slug, report.name, "series-1", segs)]
    for i, other in enumerate(others, start=2):
        r, s = _report_name_segs(db, other)
        cols.append(compare.ColumnSpec(r.slug, r.name, f"series-{i}", s))
    payload = compare.compare(cols)
    payload["audience_overlap"] = compare.report_overlaps(cols)
    return payload


# ---------------------------------------------------------------- Phase 3: custom metrics


class CustomMetricIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    metric_type: str
    behavior: str | None = None


class CustomMetricOut(BaseModel):
    id: int
    name: str
    metric_type: str
    metric_label: str
    params: dict
    segment: str
    result: dict


def _metric_out(cm: CustomMetric, store, mask, segment: str) -> CustomMetricOut:
    return CustomMetricOut(
        id=cm.id,
        name=cm.name,
        metric_type=cm.metric_type,
        metric_label=custom.METRIC_TYPES[cm.metric_type].label,
        params=cm.definition,
        segment=segment,
        result=custom.calculate(store, cm.metric_type, cm.definition, mask),
    )


def _mask_for(segs, segment: str):
    store = get_store()
    try:
        return store, service._audience_mask(store, segs, segment)
    except service.UnknownSegment:
        raise HTTPException(
            status_code=404, detail=f"Segment '{segment}' is not part of this report"
        ) from None


@router.get("/{slug}/custom-metrics/types")
def custom_metric_types(slug: str, db: DbSession) -> dict:
    """Metric types and the behaviors each can use (brand behaviors for BDI)."""
    _report_or_404(db, slug)
    store = get_store()
    behaviors = [
        {"key": a.key, "label": a.label, "section": a.section, "is_brand": a.brand_id is not None}
        for a in store.attributes
    ]
    return {
        "types": [
            {"key": t.key, "label": t.label, "needs": t.needs, "definition": t.definition}
            for t in custom.METRIC_TYPES.values()
        ],
        "behaviors": behaviors,
    }


@router.get("/{slug}/custom-metrics", response_model=list[CustomMetricOut])
def list_custom_metrics(
    slug: str,
    db: DbSession,
    segment: Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")] = "total",
) -> list[CustomMetricOut]:
    """Saved metrics for this report, calculated for the selected audience."""
    report, segs = _report_name_segs(db, slug)
    store, mask = _mask_for(segs, segment)
    rows = db.scalars(
        select(CustomMetric).where(CustomMetric.report_id == report.id).order_by(CustomMetric.id)
    ).all()
    return [_metric_out(cm, store, mask, segment) for cm in rows]


@router.post(
    "/{slug}/custom-metrics",
    response_model=CustomMetricOut,
    status_code=201,
    dependencies=[Depends(require(Capability.CUSTOM_METRICS))],
)
def create_custom_metric(
    slug: str,
    body: CustomMetricIn,
    db: DbSession,
    user: CurrentUser,
    segment: Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")] = "total",
) -> CustomMetricOut:
    report, segs = _report_name_segs(db, slug)
    store, mask = _mask_for(segs, segment)
    try:
        params = custom.validate(store, body.metric_type, {"behavior": body.behavior})
    except custom.InvalidMetric as e:
        raise HTTPException(status_code=422, detail=str(e)) from None
    count = db.scalar(
        select(func.count()).select_from(CustomMetric).where(CustomMetric.report_id == report.id)
    )
    existing = db.scalars(
        select(CustomMetric.definition).where(
            CustomMetric.report_id == report.id, CustomMetric.metric_type == body.metric_type
        )
    ).all()
    if params in existing:
        raise HTTPException(status_code=409, detail="This report already has that metric")
    if (count or 0) >= MAX_CUSTOM_METRICS:
        raise HTTPException(
            status_code=409, detail=f"A report can have at most {MAX_CUSTOM_METRICS} custom metrics"
        )
    cm = CustomMetric(
        report_id=report.id,
        name=body.name,
        metric_type=body.metric_type,
        definition=params,
        created_by=user.id,
    )
    db.add(cm)
    db.commit()
    db.refresh(cm)
    return _metric_out(cm, store, mask, segment)


@router.delete(
    "/{slug}/custom-metrics/{metric_id}",
    status_code=204,
    dependencies=[Depends(require(Capability.CUSTOM_METRICS))],
)
def delete_custom_metric(slug: str, metric_id: int, db: DbSession) -> None:
    report = _report_or_404(db, slug)
    cm = db.get(CustomMetric, metric_id)
    if cm is None or cm.report_id != report.id:
        raise HTTPException(status_code=404, detail="Metric not found")
    db.delete(cm)
    db.commit()
