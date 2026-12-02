"""Grounded AI assistant endpoints."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, StringConstraints

from app.ai import assistant
from app.analytics.store import get_store
from app.api.routes_reports import _report_name_segs
from app.auth.deps import CurrentUser, get_current_user, require
from app.auth.permissions import Capability
from app.core.config import get_settings
from app.db import DbSession
from app.models import AuditLog

router = APIRouter(prefix="/api/v1/ai", tags=["ai"], dependencies=[Depends(get_current_user)])


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: Annotated[str, StringConstraints(max_length=4000)]


class AskIn(BaseModel):
    report: Annotated[str, StringConstraints(max_length=120)]
    segment: Annotated[str, StringConstraints(max_length=64, pattern=r"^[a-z_]+$")] = "total"
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=500)]
    history: list[Turn] = []


@router.get("/status")
def ai_status() -> dict:
    s = get_settings()
    return {
        "mode": "claude" if s.anthropic_api_key else "mock",
        "model": s.anthropic_model if s.anthropic_api_key else None,
        "requests_per_minute": s.ai_requests_per_minute,
    }


@router.get("/suggestions")
def ai_suggestions(
    segment: Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")] = "total",
) -> dict:
    meta = get_store().segment_meta.get(segment)
    return {"suggestions": assistant.suggestions(meta["name"] if meta else None)}


@router.post("/ask", dependencies=[Depends(require(Capability.USE_AI))])
def ai_ask(body: AskIn, db: DbSession, user: CurrentUser) -> dict:
    settings = get_settings()
    if not assistant.limiter.allow(user.id, settings.ai_requests_per_minute):
        raise HTTPException(
            status_code=429,
            detail=f"You can ask {settings.ai_requests_per_minute} questions a minute. "
            "Try again shortly.",
        )
    report, segs = _report_name_segs(db, body.report)
    if body.segment != "total" and body.segment not in segs:
        raise HTTPException(status_code=404, detail="Segment is not part of this report")
    result = assistant.ask(
        body.question,
        report.name,
        segs,
        body.segment,
        [t.model_dump() for t in body.history],
    )
    db.add(
        AuditLog(
            user_id=user.id,
            action="ai.ask",
            target=f"{report.slug}:{body.segment}"[:160],
            result="success" if result["status"] == "ok" else "unsupported",
            details=f"intent={result['intent']} mode={result['mode']} "
            f"removed={len(result['grounding']['removed'])}",
        )
    )
    db.commit()
    return result
