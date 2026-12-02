"""Report lifecycle: draft, published, updated draft, republished.

The rows in `widget_configs` are the working copy that editors change. Publishing copies the
working copy into a `report_versions` snapshot; people who cannot edit always see the latest
snapshot, so they never see half-finished work. The report URL (its slug) never changes, so a
shared link shows the newest published version.
"""

from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.permissions import Capability, capabilities_for
from app.models import Report, ReportSegment, ReportVersion, Segment, User, WidgetConfig
from app.widgets.defaults import DEFAULT_LAYOUTS

TABS = ("overview", "persona")
WIDGET_FIELDS = (
    "id",
    "widget_key",
    "tab",
    "section",
    "widget_type",
    "title",
    "description",
    "data_source",
    "config",
    "position",
)
SPANS = ("full", "two_thirds", "half", "third", "quarter")


class LifecycleError(Exception):
    """A lifecycle action that is not allowed in the report's current state (HTTP 409)."""


def can_edit(user: User) -> bool:
    return Capability.EDIT_REPORTS in capabilities_for(user.role)


def visible_to(user: User, report: Report) -> bool:
    """Never-published reports are only visible to people who can edit them."""
    return report.published_version is not None or can_edit(user)


def widget_dict(w: WidgetConfig) -> dict:
    return {f: getattr(w, f) for f in WIDGET_FIELDS}


def working_widgets(db: Session, report: Report, tab: str) -> list[WidgetConfig]:
    return list(
        db.scalars(
            select(WidgetConfig)
            .where(WidgetConfig.report_id == report.id, WidgetConfig.tab == tab)
            .order_by(WidgetConfig.position, WidgetConfig.id)
        ).all()
    )


def latest_version(db: Session, report: Report) -> ReportVersion | None:
    return db.scalar(
        select(ReportVersion)
        .where(ReportVersion.report_id == report.id)
        .order_by(ReportVersion.version.desc())
        .limit(1)
    )


def snapshot(db: Session, report: Report) -> dict:
    segs = db.scalars(
        select(Segment.key)
        .join(ReportSegment, ReportSegment.segment_id == Segment.id)
        .where(ReportSegment.report_id == report.id)
        .order_by(ReportSegment.position)
    ).all()
    return {
        "segments": list(segs),
        "widgets": {t: [widget_dict(w) for w in working_widgets(db, report, t)] for t in TABS},
    }


def widgets_for(db: Session, user: User, report: Report, tab: str) -> tuple[list[dict], str]:
    """The layout this user should see, and which copy it is ("draft" or "published")."""
    if can_edit(user) or report.published_version is None:
        return [widget_dict(w) for w in working_widgets(db, report, tab)], "draft"
    v = latest_version(db, report)
    widgets = (v.snapshot.get("widgets") or {}).get(tab) if v else None
    if widgets is None:  # snapshot from before layouts were versioned
        return [widget_dict(w) for w in working_widgets(db, report, tab)], "published"
    return widgets, "published"


def mark_changed(report: Report) -> None:
    if report.status == "published":
        report.status = "updated_draft"
    report.updated_at = datetime.now(UTC)


def publish(db: Session, report: Report, user: User, summary: str) -> ReportVersion:
    if report.status == "published":
        raise LifecycleError("There are no unpublished changes to publish.")
    number = (report.published_version or 0) + 1
    version = ReportVersion(
        report_id=report.id,
        version=number,
        snapshot=snapshot(db, report),
        change_summary=summary,
        published_by=user.id,
        published_at=datetime.now(UTC),
    )
    db.add(version)
    report.published_version = number
    report.status = "published"
    report.updated_at = version.published_at
    return version


def discard(db: Session, report: Report) -> None:
    """Throw away unpublished changes: restore the working copy from the latest version."""
    v = latest_version(db, report)
    if report.status != "updated_draft" or v is None or "widgets" not in v.snapshot:
        raise LifecycleError("Only a published report with unpublished changes can be reverted.")
    for w in db.scalars(select(WidgetConfig).where(WidgetConfig.report_id == report.id)):
        db.delete(w)
    db.flush()
    for widgets in v.snapshot["widgets"].values():
        for w in widgets:
            db.add(
                WidgetConfig(report_id=report.id, **{k: w[k] for k in WIDGET_FIELDS if k != "id"})
            )
    report.status = "published"
    report.updated_at = datetime.now(UTC)


def library(tab: str) -> list[dict]:
    """Widgets an editor can add to a tab: the default set for that tab."""
    return DEFAULT_LAYOUTS[tab]


def add_widget(
    db: Session, report: Report, tab: str, widget_key: str, section: str | None
) -> WidgetConfig:
    spec = next((w for w in library(tab) if w["widget_key"] == widget_key), None)
    if spec is None:
        raise KeyError(widget_key)
    existing = working_widgets(db, report, tab)
    keys = {w.widget_key for w in existing}
    key, n = widget_key, 2
    while key in keys:  # allow the same widget twice, e.g. in two sections
        key, n = f"{widget_key}-{n}", n + 1
    max_pos = db.scalar(
        select(func.max(WidgetConfig.position)).where(
            WidgetConfig.report_id == report.id, WidgetConfig.tab == tab
        )
    )
    w = WidgetConfig(
        report_id=report.id,
        widget_key=key,
        tab=tab,
        section=section if section is not None else spec["section"],
        widget_type=spec["widget_type"],
        title=spec["title"],
        description=spec["description"],
        data_source=spec["data_source"],
        config=dict(spec["config"]),
        position=(max_pos if max_pos is not None else -1) + 1,
    )
    db.add(w)
    mark_changed(report)
    return w


def reorder(db: Session, report: Report, tab: str, ids: list[int]) -> None:
    widgets = working_widgets(db, report, tab)
    if sorted(ids) != sorted(w.id for w in widgets):
        raise LifecycleError("The order must list every widget on the tab exactly once.")
    pos = {wid: i for i, wid in enumerate(ids)}
    for w in widgets:
        w.position = pos[w.id]
    mark_changed(report)
