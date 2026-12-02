from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    database: str
    ai_mode: str


class SegmentSummary(BaseModel):
    key: str
    name: str
    color: str
    size: int
    share: float | None  # size / total consumers; None when there are no consumers


class DatasetSummary(BaseModel):
    consumers: int
    households: int
    attributes: int
    brands: int
    reports: int
    segments: list[SegmentSummary]
