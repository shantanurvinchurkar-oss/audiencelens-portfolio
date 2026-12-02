"""Brands overview and saved views."""

from datetime import datetime
from typing import Annotated

import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.analytics import metrics as m
from app.analytics.service import MIN_SUPPORT
from app.analytics.store import get_store
from app.auth.deps import CurrentUser, get_current_user
from app.db import DbSession
from app.models import SavedView

router = APIRouter(prefix="/api/v1", tags=["library"], dependencies=[Depends(get_current_user)])
MAX_SAVED_VIEWS = 50


@router.get("/brands")
def brands() -> dict:
    """Every fictional brand: share of all consumers who bought it in the last 12 months, and
    its Brand Development Index (BDI) in each segment. BDI is null below 30 buyers."""
    s = get_store()
    segments = [
        {"key": k, "name": v["name"], "color": v["color"]} for k, v in s.segment_meta.items()
    ]
    out = []
    for a in s.attributes:
        if a.brand_id is None:
            continue
        b = s.brands[a.brand_id]
        col = s.column(a.key)
        overall = m.behavior_rate(s.population, col)
        bdi = {}
        for seg in segments:
            mask = s.segment_masks[seg["key"]]
            buyers = int(col[mask].sum())
            rate = m.behavior_rate(mask, col)
            idx = m.index_score(rate, overall) if buyers >= MIN_SUPPORT else None
            bdi[seg["key"]] = None if idx is None or not np.isfinite(idx) else round(float(idx), 1)
        out.append(
            {
                "key": b["key"],
                "name": b["name"],
                "category": b["category"],
                "price_tier": b["price_tier"],
                "description": b["description"],
                "behavior": a.key,
                "buyers": int(col.sum()),
                "penetration": round(float(overall), 4) if overall is not None else None,
                "bdi": bdi,
            }
        )
    out.sort(key=lambda r: (r["category"], r["name"]))
    return {"segments": segments, "brands": out, "min_support": MIN_SUPPORT}


class SavedViewIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    path: Annotated[str, StringConstraints(max_length=255, pattern=r"^/[A-Za-z0-9/_\-?=&%.,#]*$")]


class SavedViewOut(BaseModel):
    id: int
    name: str
    path: str
    created_at: datetime


@router.get("/saved-views", response_model=list[SavedViewOut])
def list_saved_views(db: DbSession, user: CurrentUser) -> list[SavedView]:
    return list(
        db.scalars(
            select(SavedView)
            .where(SavedView.user_id == user.id)
            .order_by(SavedView.created_at.desc())
        )
    )


@router.post("/saved-views", response_model=SavedViewOut, status_code=201)
def create_saved_view(body: SavedViewIn, db: DbSession, user: CurrentUser) -> SavedView:
    count = len(db.scalars(select(SavedView.id).where(SavedView.user_id == user.id)).all())
    if count >= MAX_SAVED_VIEWS:
        raise HTTPException(
            status_code=409, detail=f"You can keep up to {MAX_SAVED_VIEWS} saved views."
        )
    v = SavedView(user_id=user.id, name=body.name, path=body.path, state={})
    db.add(v)
    db.commit()
    return v


@router.delete("/saved-views/{view_id}", status_code=204)
def delete_saved_view(view_id: int, db: DbSession, user: CurrentUser) -> None:
    v = db.get(SavedView, view_id)
    if v is None or v.user_id != user.id:  # other people's views look like missing ones
        raise HTTPException(status_code=404, detail="Saved view not found")
    db.delete(v)
    db.commit()
