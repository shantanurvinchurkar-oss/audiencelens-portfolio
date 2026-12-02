"""Comparison and overlap analytics (Phase 3).

A comparison is a set of columns, each an audience mask: report segments, the report total,
or whole reports. Every row (behavior or demographic group) gets a rate and an index per
column, so the same engine powers the Compare tab and Compare Across Reports.

Divergence = highest index minus lowest index across the columns, using only cells with
at least MIN_SUPPORT consumers. It answers "where do these audiences differ most?".
"""

from dataclasses import dataclass
from functools import lru_cache

import numpy as np

from app.analytics import metrics as m
from app.analytics import service as svc
from app.analytics.store import AnalyticsStore, get_store
from app.synthetic.catalog import SECTION_LABELS

MAX_COLUMNS = 9
COMPARE_DIMENSIONS = (
    "generation",
    "age_band",
    "gender",
    "income_band",
    "region",
    "urbanicity",
    "children",
    "household_size_band",
    "online_split",
    "purchase_frequency",
)
DEMOGRAPHICS_SECTION = "demographics"


@dataclass(frozen=True)
class ColumnSpec:
    key: str
    name: str
    color: str
    segments: tuple[str, ...]  # union of these segments forms the audience


class TooManyColumns(ValueError):
    pass


def _mask(store: AnalyticsStore, col: ColumnSpec) -> np.ndarray:
    return store.union_mask(list(col.segments))


def _cell(count: int, rate: float | None, ref: float | None) -> dict:
    index = m.index_score(rate, ref)
    return {
        "count": count,
        "rate": svc._r(rate),
        "index": svc._r(index, 1),
        "band": m.index_band(index),
        "low_support": count < svc.MIN_SUPPORT,
    }


def _divergence(cells: list[dict]) -> tuple[float | None, int | None, int | None]:
    valid = [(i, c["index"]) for i, c in enumerate(cells) if not c["low_support"] and c["index"]]
    if len(valid) < 2:
        return None, None, None
    hi = max(valid, key=lambda t: t[1])
    lo = min(valid, key=lambda t: t[1])
    return round(hi[1] - lo[1], 1), hi[0], lo[0]


def _row(key, label, section, kind, cells, reference_rate, description="") -> dict:
    div, hi, lo = _divergence(cells)
    rates = [c["rate"] for c in cells if c["rate"] is not None and not c["low_support"]]
    return {
        "key": key,
        "label": label,
        "section": section,
        "kind": kind,
        "description": description,
        "reference_rate": svc._r(reference_rate),
        "cells": cells,
        "divergence": div,
        "spread": svc._r(max(rates) - min(rates)) if len(rates) >= 2 else None,
        "high": hi,
        "low": lo,
    }


@lru_cache(maxsize=128)
def _compare(store_id: int, columns: tuple[ColumnSpec, ...]) -> dict:
    store = get_store()
    masks = [_mask(store, c) for c in columns]
    pop = store.population
    ref_rates = m.behavior_rates(pop, store.matrix)

    rows: list[dict] = []
    per_col = []
    for mask in masks:
        per_col.append((store.matrix[mask].sum(axis=0), m.behavior_rates(mask, store.matrix)))
    for i, a in enumerate(store.attributes):
        cells = [
            _cell(int(counts[i]), None if np.isnan(rates[i]) else float(rates[i]), ref_rates[i])
            for counts, rates in per_col
        ]
        rows.append(_row(a.key, a.label, a.section, "behavior", cells, ref_rates[i], a.description))

    cols = svc._cols(store)
    for dim in COMPARE_DIMENSIONS:
        label, cats = svc.DIMENSIONS[dim]
        values = cols[dim]
        n_pop = len(values)
        for cat in cats:
            in_cat = values == cat
            ref = m.safe_ratio(int(in_cat.sum()), n_pop)
            cells = []
            for mask in masks:
                count = int((in_cat & mask).sum())
                cells.append(_cell(count, m.safe_ratio(count, int(mask.sum())), ref))
            rows.append(
                _row(
                    f"{dim}:{cat}",
                    f"{label}: {cat}",
                    DEMOGRAPHICS_SECTION,
                    "demographic",
                    cells,
                    ref,
                )
            )

    columns_out = []
    for c, mask in zip(columns, masks, strict=True):
        columns_out.append(
            {
                "key": c.key,
                "name": c.name,
                "color": c.color,
                "size": int(mask.sum()),
                "share_of_population": svc._r(m.audience_penetration(mask, pop)),
                "avg_propensity": svc._r(m.mean_or_none(store.propensity, mask), 1),
                "propensity_index": svc._r(m.relative_propensity(mask, pop, store.propensity), 1),
            }
        )

    ranked = sorted(
        (r for r in rows if r["divergence"] is not None and _meaningful(r)),
        key=lambda r: r["divergence"],
        reverse=True,
    )
    top = [
        {
            "key": r["key"],
            "label": r["label"],
            "section": r["section"],
            "divergence": r["divergence"],
            "high": {"column": columns[r["high"]].key, **_pick(r["cells"][r["high"]])},
            "low": {"column": columns[r["low"]].key, **_pick(r["cells"][r["low"]])},
        }
        for r in ranked[:10]
    ]

    sections = [{"key": k, "label": v} for k, v in SECTION_LABELS.items()]
    sections.append({"key": DEMOGRAPHICS_SECTION, "label": "Demographics"})
    present = {r["section"] for r in rows}
    return {
        "columns": columns_out,
        "rows": rows,
        "highest_divergence": top,
        "sections": [s for s in sections if s["key"] in present],
        "reference": "All consumers",
        "definitions": {
            "index": "Rate in the audience divided by the rate among all consumers, x 100.",
            "divergence": (
                "Highest index minus lowest index across the compared audiences. Cells with "
                f"fewer than {svc.MIN_SUPPORT} consumers are left out."
            ),
            "spread": "Highest rate minus lowest rate, in percentage points.",
        },
    }


def _meaningful(row: dict) -> bool:
    """Keep the divergence panel to behaviors at least 5% of some audience actually has."""
    return any((c["rate"] or 0) >= svc.MIN_RATE and not c["low_support"] for c in row["cells"])


def _pick(cell: dict) -> dict:
    return {"rate": cell["rate"], "index": cell["index"], "count": cell["count"]}


def compare(columns: list[ColumnSpec]) -> dict:
    if not 1 <= len(columns) <= MAX_COLUMNS:
        raise TooManyColumns(f"Compare between 1 and {MAX_COLUMNS} audiences")
    return _compare(id(get_store()), tuple(columns))


def segment_columns(
    report_name: str, report_segments: tuple[str, ...], selected: list[str]
) -> list[ColumnSpec]:
    store = get_store()
    cols = []
    for key in selected:
        if key == "total":
            cols.append(ColumnSpec("total", f"{report_name} (total)", "neutral", report_segments))
        elif key in report_segments:
            meta = store.segment_meta[key]
            cols.append(ColumnSpec(key, meta["name"], meta["color"], (key,)))
        else:
            raise svc.UnknownSegment(key)
    return cols


def report_overlaps(columns: list[ColumnSpec]) -> list[dict]:
    """How many consumers the first audience shares with each of the others."""
    store = get_store()
    base = _mask(store, columns[0])
    out = []
    for c in columns[1:]:
        o = m.overlap(base, _mask(store, c))
        out.append(
            {
                "a": columns[0].key,
                "b": c.key,
                "shared": o.shared,
                "overlap_pct": svc._r(o.overlap_pct),
                "share_of_a": svc._r(o.share_of_a),
                "share_of_b": svc._r(o.share_of_b),
            }
        )
    return out


# ------------------------------------------------------------------------------ overlap


def _segment_keys(store: AnalyticsStore, keys: list[str] | None) -> list[str]:
    keys = keys or list(store.segment_meta)
    unknown = [k for k in keys if k not in store.segment_masks]
    if unknown:
        raise svc.UnknownSegment(unknown[0])
    return keys


@lru_cache(maxsize=32)
def _overlap_matrix(store_id: int, keys: tuple[str, ...]) -> dict:
    store = get_store()
    segs = [
        {
            "key": k,
            "name": store.segment_meta[k]["name"],
            "color": store.segment_meta[k]["color"],
            "size": int(store.segment_masks[k].sum()),
        }
        for k in keys
    ]
    cells = []
    for a in keys:
        row = []
        for b in keys:
            o = m.overlap(store.segment_masks[a], store.segment_masks[b])
            row.append(
                {
                    "shared": o.shared,
                    "overlap_pct": svc._r(o.overlap_pct),
                    "share_of_row": svc._r(o.share_of_a),
                }
            )
        cells.append(row)
    pairs = [
        {"a": keys[i], "b": keys[j], **cells[i][j]}
        for i in range(len(keys))
        for j in range(i + 1, len(keys))
    ]
    pairs.sort(key=lambda p: p["overlap_pct"] or 0, reverse=True)
    any_mask = store.union_mask(list(keys))
    member_counts = sum(store.segment_masks[k].astype(int) for k in keys)
    return {
        "segments": segs,
        "matrix": cells,
        "pairs": pairs,
        "population": len(store.consumer_ids),
        "in_any": int(any_mask.sum()),
        "in_multiple": int((member_counts >= 2).sum()),
        "definitions": {
            "overlap_pct": "Shared consumers divided by consumers in either segment (Jaccard).",
            "share_of_row": "Shared consumers divided by the row segment's size.",
        },
    }


def overlap_matrix(keys: list[str] | None = None) -> dict:
    store = get_store()
    return _overlap_matrix(id(store), tuple(_segment_keys(store, keys)))


@lru_cache(maxsize=128)
def _overlap_pair(store_id: int, a: str, b: str) -> dict:
    store = get_store()
    ma, mb = store.segment_masks[a], store.segment_masks[b]
    o = m.overlap(ma, mb)
    shared = ma & mb
    profile = []
    if o.shared >= svc.MIN_SUPPORT:
        rows = svc.behavior_rows(store, shared)
        profile = svc._top(rows, 6)
    meta = store.segment_meta
    return {
        "a": {"key": a, "name": meta[a]["name"], "color": meta[a]["color"]},
        "b": {"key": b, "name": meta[b]["name"], "color": meta[b]["color"]},
        "size_a": o.size_a,
        "size_b": o.size_b,
        "shared": o.shared,
        "unique_a": o.unique_a,
        "unique_b": o.unique_b,
        "union": o.union,
        "overlap_pct": svc._r(o.overlap_pct),
        "share_of_a": svc._r(o.share_of_a),
        "share_of_b": svc._r(o.share_of_b),
        "households": m.household_overlap(ma, mb, store.household_ids),
        "shared_profile": profile,
        "shared_profile_note": (
            None
            if profile
            else f"Fewer than {svc.MIN_SUPPORT} shared consumers: profile not shown."
        ),
    }


def overlap_pair(a: str, b: str) -> dict:
    store = get_store()
    _segment_keys(store, [a, b])
    return _overlap_pair(id(store), a, b)


def clear_caches() -> None:
    _compare.cache_clear()
    _overlap_matrix.cache_clear()
    _overlap_pair.cache_clear()
