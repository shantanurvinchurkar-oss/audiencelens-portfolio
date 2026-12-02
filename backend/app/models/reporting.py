"""Reports, report versions, widget layouts, saved views, and custom metrics."""

from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class Report(TimestampMixin, Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(96), unique=True)  # stable share link
    report_code: Mapped[str] = mapped_column(String(24), unique=True)  # e.g. AL-RPT-1001
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    brand_id: Mapped[int | None] = mapped_column(ForeignKey("brands.id"))
    # draft | published | updated_draft | error
    status: Mapped[str] = mapped_column(String(24), default="draft")
    published_version: Mapped[int | None] = mapped_column(Integer)
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))


class ReportSegment(Base):
    __tablename__ = "report_segments"

    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), primary_key=True)
    segment_id: Mapped[int] = mapped_column(ForeignKey("segments.id"), primary_key=True)
    position: Mapped[int] = mapped_column(Integer, default=0)


class ReportVersion(Base):
    __tablename__ = "report_versions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    snapshot: Mapped[dict] = mapped_column(JSON)  # segments + widget layout at publish time
    change_summary: Mapped[str] = mapped_column(Text, default="")
    published_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    __table_args__ = (UniqueConstraint("report_id", "version"),)


class WidgetConfig(TimestampMixin, Base):
    """One widget placed on a report tab. Layouts are data, not code."""

    __tablename__ = "widget_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    widget_key: Mapped[str] = mapped_column(String(64))  # unique within a report tab
    report_id: Mapped[int | None] = mapped_column(ForeignKey("reports.id"), index=True)
    tab: Mapped[str] = mapped_column(String(32))  # overview | persona | compare
    section: Mapped[str] = mapped_column(String(48), default="")
    widget_type: Mapped[str] = mapped_column(String(32))  # kpi | bar | donut | ...
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    data_source: Mapped[str] = mapped_column(String(64))
    config: Mapped[dict] = mapped_column(JSON, default=dict)  # metrics, filters, options
    position: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (UniqueConstraint("report_id", "tab", "widget_key"),)


class SavedView(TimestampMixin, Base):
    __tablename__ = "saved_views"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    path: Mapped[str] = mapped_column(String(255))
    state: Mapped[dict] = mapped_column(JSON, default=dict)


class CustomMetric(TimestampMixin, Base):
    __tablename__ = "custom_metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    report_id: Mapped[int | None] = mapped_column(
        ForeignKey("reports.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(160))
    metric_type: Mapped[str] = mapped_column(String(48))  # household_penetration | bdi | lift ...
    definition: Mapped[dict] = mapped_column(JSON)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
