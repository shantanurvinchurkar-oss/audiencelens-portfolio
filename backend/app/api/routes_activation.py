"""Simulated activation: fictional destinations, segment sends, status, and the audit log.

Nothing leaves the app. A send records how many consumers would be "matched" (a fixed,
documented simulation) and its status advances with time: queued, processing, delivered.
"""

import hashlib
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.analytics import service
from app.analytics.store import get_store
from app.api.routes_reports import _report_name_segs
from app.api.routes_workflow import audit
from app.auth.deps import CurrentUser, get_current_user, require
from app.auth.permissions import Capability
from app.db import DbSession
from app.models import Activation, AuditLog, Integration, Report, User

router = APIRouter(prefix="/api/v1", tags=["activation"], dependencies=[Depends(get_current_user)])
MANAGE = [Depends(require(Capability.MANAGE_ACTIVATION))]
QUEUED_S, PROCESSING_S = 3, 10


def match_rate(integration_key: str, segment: str) -> float:
    """Simulated share of an audience a destination recognizes: 55% to 85%, fixed per pair."""
    h = int(hashlib.sha256(f"{integration_key}:{segment}".encode()).hexdigest()[:8], 16)
    return 0.55 + (h % 3001) / 10_000


def status_of(created_at: datetime, now: datetime | None = None) -> str:
    now = now or datetime.now(UTC)
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=UTC)
    age = (now - created_at).total_seconds()
    return "queued" if age < QUEUED_S else "processing" if age < PROCESSING_S else "delivered"


def _integration_out(i: Integration) -> dict:
    return {
        "key": i.key,
        "name": i.name,
        "channel": i.channel,
        "enabled": i.enabled,
        "last_export_at": i.last_export_at,
        "simulated": True,
    }


@router.get("/integrations")
def list_integrations(db: DbSession) -> list[dict]:
    return [_integration_out(i) for i in db.scalars(select(Integration).order_by(Integration.id))]


class ToggleIn(BaseModel):
    enabled: bool


@router.patch("/integrations/{key}", dependencies=MANAGE)
def toggle_integration(key: str, body: ToggleIn, db: DbSession, user: CurrentUser) -> dict:
    i = db.scalar(select(Integration).where(Integration.key == key))
    if i is None:
        raise HTTPException(status_code=404, detail="Integration not found")
    i.enabled = body.enabled
    db.add(
        AuditLog(
            user_id=user.id,
            action="integration.enable" if body.enabled else "integration.disable",
            integration_id=i.id,
            target=key,
            result="success",
        )
    )
    db.commit()
    return _integration_out(i)


class ActivateIn(BaseModel):
    integration: Annotated[str, StringConstraints(max_length=64)]
    report: Annotated[str, StringConstraints(max_length=120)]
    segment: Annotated[str, StringConstraints(max_length=64, pattern=r"^[a-z_]+$")]


def _activation_out(a: Activation, i: Integration, report: Report, user: str | None) -> dict:
    meta = get_store().segment_meta.get(a.segment_key)
    return {
        "id": a.id,
        "integration": i.key,
        "integration_name": i.name,
        "report": report.slug,
        "report_name": report.name,
        "segment": a.segment_key,
        "segment_name": meta["name"] if meta else a.segment_key,
        "audience_size": a.audience_size,
        "matched": a.matched,
        "match_rate": round(a.matched / a.audience_size, 3) if a.audience_size else None,
        "status": status_of(a.created_at),
        "created_by": user,
        "created_at": a.created_at,
    }


@router.post("/activations", status_code=201, dependencies=MANAGE)
def activate(body: ActivateIn, db: DbSession, user: CurrentUser) -> dict:
    i = db.scalar(select(Integration).where(Integration.key == body.integration))
    if i is None:
        raise HTTPException(status_code=404, detail="Integration not found")
    report, segs = _report_name_segs(db, body.report)
    if body.segment not in segs:
        raise HTTPException(status_code=404, detail="Segment is not part of this report")
    if not i.enabled:
        audit(db, user, "activation.send", f"{i.key}:{body.segment}", "destination off", "failure")
        db.commit()
        raise HTTPException(status_code=409, detail=f"{i.name} is turned off. Turn it on first.")
    size = int(service._audience_mask(get_store(), segs, body.segment).sum())
    now = datetime.now(UTC)
    a = Activation(
        integration_id=i.id,
        report_id=report.id,
        segment_key=body.segment,
        audience_size=size,
        matched=round(size * match_rate(i.key, body.segment)),
        created_by=user.id,
        created_at=now,
    )
    db.add(a)
    i.last_export_at = now
    db.add(
        AuditLog(
            user_id=user.id,
            action="activation.send",
            integration_id=i.id,
            target=f"{report.slug}:{body.segment}",
            result="success",
            details=f"audience={size} matched={a.matched} (simulated)",
        )
    )
    db.commit()
    return _activation_out(a, i, report, user.display_name)


@router.get("/activations")
def list_activations(db: DbSession, limit: Annotated[int, Query(ge=1, le=200)] = 50) -> list[dict]:
    rows = db.execute(
        select(Activation, Integration, Report, User.display_name)
        .join(Integration, Integration.id == Activation.integration_id)
        .join(Report, Report.id == Activation.report_id)
        .join(User, User.id == Activation.created_by, isouter=True)
        .order_by(Activation.created_at.desc(), Activation.id.desc())
        .limit(limit)
    ).all()
    return [_activation_out(a, i, r, u) for a, i, r, u in rows]


@router.get("/audit-log", dependencies=[Depends(require(Capability.VIEW_AUDIT_LOG))])
def audit_log(
    db: DbSession,
    action: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[dict]:
    q = (
        select(AuditLog, User.display_name, User.role, Integration.name)
        .join(User, User.id == AuditLog.user_id, isouter=True)
        .join(Integration, Integration.id == AuditLog.integration_id, isouter=True)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
    )
    if action:
        q = q.where(AuditLog.action.startswith(action))
    return [
        {
            "id": a.id,
            "at": a.created_at,
            "user": name,
            "role": role,
            "action": a.action,
            "integration": integ,
            "target": a.target,
            "result": a.result,
            "details": a.details,
        }
        for a, name, role, integ in db.execute(q).all()
    ]
