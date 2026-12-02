"""Health and dataset summary endpoints (Phase 1)."""

from fastapi import APIRouter
from sqlalchemy import func, select, text

from app.auth.deps import CurrentUser
from app.core.config import get_settings
from app.db import DbSession
from app.models import Attribute, Brand, Consumer, Household, Report, Segment, SegmentMembership
from app.schemas.meta import DatasetSummary, HealthResponse, SegmentSummary

router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["meta"])
def health(db: DbSession) -> HealthResponse:
    """Liveness check. Also reports whether the database answers and which AI mode is active."""
    try:
        db.execute(text("SELECT 1"))
        database = "ok"
    except Exception:  # noqa: BLE001 - health must never raise
        database = "unavailable"
    settings = get_settings()
    return HealthResponse(status="ok", database=database, ai_mode=settings.ai_mode)


@router.get("/api/v1/dataset/summary", response_model=DatasetSummary, tags=["meta"])
def dataset_summary(db: DbSession, _user: CurrentUser) -> DatasetSummary:
    """Row counts and segment sizes, so you can confirm the synthetic data loaded."""
    total = db.scalar(select(func.count()).select_from(Consumer)) or 0
    seg_rows = db.execute(
        select(Segment.key, Segment.name, Segment.color, func.count(SegmentMembership.consumer_id))
        .join(SegmentMembership, SegmentMembership.segment_id == Segment.id, isouter=True)
        .group_by(Segment.id)
        .order_by(Segment.id)
    ).all()
    return DatasetSummary(
        consumers=total,
        households=db.scalar(select(func.count()).select_from(Household)) or 0,
        attributes=db.scalar(select(func.count()).select_from(Attribute)) or 0,
        brands=db.scalar(select(func.count()).select_from(Brand)) or 0,
        reports=db.scalar(select(func.count()).select_from(Report)) or 0,
        segments=[
            SegmentSummary(
                key=k,
                name=n,
                color=c,
                size=size,
                share=(size / total) if total else None,
            )
            for k, n, c, size in seg_rows
        ],
    )
