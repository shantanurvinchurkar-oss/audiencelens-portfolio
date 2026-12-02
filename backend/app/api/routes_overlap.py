"""Audience Overlap page: how many consumers segments share (from consumer IDs)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from app.analytics import compare
from app.analytics import service as svc
from app.auth.deps import get_current_user

router = APIRouter(
    prefix="/api/v1/overlap", tags=["overlap"], dependencies=[Depends(get_current_user)]
)

Key = Annotated[str, Query(max_length=64, pattern=r"^[a-z_]+$")]


@router.get("")
def overlap_matrix(segments: Annotated[list[Key] | None, Query()] = None) -> dict:
    """Pairwise overlap for the given segments (default: all segments)."""
    keys = list(dict.fromkeys(segments or []))
    if segments is not None and not 2 <= len(keys) <= 9:
        raise HTTPException(status_code=422, detail="Choose between 2 and 9 segments")
    try:
        return compare.overlap_matrix(keys or None)
    except svc.UnknownSegment as e:
        raise HTTPException(status_code=404, detail=f"Unknown segment '{e}'") from None


@router.get("/pair")
def overlap_pair(a: Key, b: Key) -> dict:
    """Shared, unique, union, and overlap % for two segments, plus who the shared consumers are."""
    if a == b:
        raise HTTPException(status_code=422, detail="Choose two different segments")
    try:
        return compare.overlap_pair(a, b)
    except svc.UnknownSegment as e:
        raise HTTPException(status_code=404, detail=f"Unknown segment '{e}'") from None
