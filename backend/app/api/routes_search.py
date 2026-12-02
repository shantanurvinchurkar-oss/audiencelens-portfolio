"""Cmd/Ctrl+K search across reports, segments, behaviors, brands, metrics, and widgets."""

from typing import Annotated, Literal

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select

from app.analytics import metrics as m
from app.analytics.glossary import GLOSSARY
from app.analytics.store import get_store
from app.auth.deps import get_current_user
from app.db import DbSession
from app.models import Report, ReportSegment, Segment, WidgetConfig
from app.synthetic.catalog import SECTION_LABELS

router = APIRouter(prefix="/api/v1", tags=["search"], dependencies=[Depends(get_current_user)])

Kind = Literal["report", "segment", "behavior", "brand", "metric", "widget"]
PER_KIND = 6
# Behavior sections that are shown inside another Persona section.
PERSONA_SECTION = {"marketing_channels": "media", "lifestyle": "passions"}


def _matches(q: str, *fields: str | None) -> bool:
    if not q:
        return True
    text = " ".join(f for f in fields if f).lower()
    return all(word in text for word in q.lower().split())


@router.get("/search")
def search(
    db: DbSession,
    q: Annotated[str, Query(max_length=80)] = "",
    kinds: Annotated[list[Kind] | None, Query()] = None,
    segment: Annotated[str | None, Query(max_length=64, pattern=r"^[a-z_]+$")] = None,
    band: Literal["over", "under"] | None = None,
    report: Annotated[str | None, Query(max_length=120)] = None,
) -> dict:
    """Search everything. With `segment`, behaviors and brands carry that segment's index;
    `band` keeps only over- (>=130) or under-indexing (<80) results. `report` (the report the
    user is viewing) is preferred as the destination for segment, behavior, and brand links."""
    store = get_store()
    if segment and segment not in store.segment_masks:
        raise HTTPException(status_code=404, detail=f"Unknown segment '{segment}'")
    if band and not segment:
        raise HTTPException(status_code=422, detail="Index filters need a segment")
    want = set(kinds or ["report", "segment", "behavior", "brand", "metric", "widget"])
    if band:
        want &= {"behavior", "brand"}  # index filters only apply to behaviors and brands
    results: list[dict] = []

    # Reports and the first report each segment appears in (for navigation).
    reports = db.execute(select(Report.slug, Report.name, Report.report_code, Report.status)).all()
    membership = db.execute(
        select(Segment.key, Report.slug)
        .join(ReportSegment, ReportSegment.segment_id == Segment.id)
        .join(Report, Report.id == ReportSegment.report_id)
        .order_by(Report.id, ReportSegment.position)
    ).all()
    seg_report: dict[str, str] = {}
    for key, slug in membership:
        if slug == report:
            seg_report[key] = slug  # the current report wins
    for key, slug in membership:
        seg_report.setdefault(key, slug)
    slugs = [r.slug for r in reports]
    default_slug = report if report in slugs else (slugs[0] if slugs else None)

    if "report" in want:
        hits = [r for r in reports if _matches(q, r.name, r.report_code)][:PER_KIND]
        results += [
            {
                "kind": "report",
                "id": r.slug,
                "label": r.name,
                "detail": f"{r.report_code} · {r.status.replace('_', ' ')}",
                "href": f"/reports/{r.slug}",
            }
            for r in hits
        ]

    if "segment" in want:
        hits = [
            (k, meta)
            for k, meta in store.segment_meta.items()
            if _matches(q, meta["name"], meta["description"])
        ]
        for key, meta in hits[:PER_KIND]:
            slug = seg_report.get(key, default_slug)
            results.append(
                {
                    "kind": "segment",
                    "id": key,
                    "label": meta["name"],
                    "detail": f"{int(store.segment_masks[key].sum()):,} consumers",
                    "color": meta["color"],
                    "href": f"/reports/{slug}?tab=persona&segment={key}",
                }
            )

    if want & {"behavior", "brand"}:
        idx = None
        if segment:
            seg_rates = m.behavior_rates(store.segment_masks[segment], store.matrix)
            ref = m.behavior_rates(store.population, store.matrix)
            idx = m.index_scores(seg_rates, ref)
        found: dict[str, list[dict]] = {"behavior": [], "brand": []}
        for i, a in enumerate(store.attributes):
            kind = "brand" if a.brand_id is not None else "behavior"
            if kind not in want:
                continue
            brand = store.brands.get(a.brand_id) if a.brand_id else None
            if not _matches(q, a.label, a.description, brand and brand["name"]):
                continue
            index = None if idx is None or not np.isfinite(idx[i]) else round(float(idx[i]), 1)
            b = m.index_band(index) if segment else None
            if band and b != band:
                continue
            slug = seg_report.get(segment, default_slug) if segment else default_slug
            section = PERSONA_SECTION.get(a.section, a.section)
            seg_q = f"&segment={segment}" if segment else ""
            found[kind].append(
                {
                    "kind": kind,
                    "id": a.key,
                    "label": brand["name"] if brand else a.label,
                    "detail": a.label if brand else SECTION_LABELS.get(a.section, a.section),
                    "index": index,
                    "band": b,
                    "href": f"/reports/{slug}?tab=persona{seg_q}#section-{section}",
                }
            )
        for items in found.values():
            if segment:  # strongest signals first: highest index, or lowest for "under"
                sign = 1 if band == "under" else -1
                items.sort(key=lambda r: (r["index"] is None, sign * (r["index"] or 0)))
            results += items[:PER_KIND]

    if "metric" in want:
        results += [
            {
                "kind": "metric",
                "id": g["key"],
                "label": g["name"],
                "detail": g["formula"],
                "href": f"/glossary#{g['key']}",
            }
            for g in GLOSSARY
            if _matches(q, g["name"], g["formula"], g["notes"])
        ][:PER_KIND]

    if "widget" in want and q:
        rows = db.execute(
            select(WidgetConfig.widget_key, WidgetConfig.title, WidgetConfig.tab, Report.slug)
            .join(Report, Report.id == WidgetConfig.report_id)
            .order_by(Report.id, WidgetConfig.tab, WidgetConfig.position)
        ).all()
        seen: set[tuple[str, str]] = set()
        for w in rows:
            if (w.title, w.tab) in seen or not _matches(q, w.title):
                continue
            seen.add((w.title, w.tab))
            results.append(
                {
                    "kind": "widget",
                    "id": f"{w.slug}:{w.widget_key}",
                    "label": w.title,
                    "detail": f"{w.tab.title()} tab",
                    "href": f"/reports/{w.slug}?tab={w.tab}#{w.widget_key}",
                }
            )
            if len(seen) >= PER_KIND:
                break

    return {"query": q, "segment": segment, "band": band, "results": results}


@router.get("/glossary")
def glossary() -> list[dict]:
    return GLOSSARY
