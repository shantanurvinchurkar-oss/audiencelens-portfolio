"""Builds the analytical payloads behind report tabs.

The shared data layer: each tab endpoint returns one payload keyed by data source
(e.g. "kpis.audience_size", "sections.media"). Widgets name the data source they read,
so layouts can change without new endpoints.

Reference population for every index: all consumers in the dataset.
"""

from functools import lru_cache

import numpy as np

from app.analytics import metrics as m
from app.analytics.store import AnalyticsStore, get_store
from app.synthetic.catalog import SECTION_LABELS

MIN_SUPPORT = 30  # minimum consumers with a behavior before it can be called a top signal
MIN_RATE = 0.05  # minimum segment rate for "top" lists, so tiny niches don't dominate

DIMENSIONS: dict[str, tuple[str, list]] = {
    "generation": ("Generation", ["Gen Z", "Millennials", "Gen X", "Baby Boomers", "Silent"]),
    "age_band": ("Age", ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]),
    "gender": ("Gender", ["Female", "Male", "Non-binary"]),
    "income_band": (
        "Household income",
        ["Under $35K", "$35K-$75K", "$75K-$125K", "$125K-$200K", "$200K+"],
    ),
    "region": ("Region", ["Northeast", "Midwest", "South", "West"]),
    "household_size_band": ("Household size", ["1", "2", "3", "4", "5+"]),
    "urbanicity": ("Area type", ["Urban", "Suburban", "Rural"]),
    "children": ("Children at home", ["Yes", "No"]),
    "purchase_frequency": (
        "Shopping frequency",
        ["Weekly", "Several times a month", "Monthly", "Occasionally"],
    ),
    "online_split": ("Online vs. in-store", ["Mostly in-store", "Mixed", "Mostly online"]),
}

DIMENSION_DESCRIPTIONS = {
    "online_split": "Mostly in-store: under 30% of spending online. Mostly online: over 60%.",
}


class UnknownSegment(ValueError):
    pass


def _derived_columns(store: AnalyticsStore) -> dict[str, np.ndarray]:
    d = store.demographics
    age = d["age"].to_numpy()
    age_band = np.select(
        [age < 25, age < 35, age < 45, age < 55, age < 65],
        ["18-24", "25-34", "35-44", "45-54", "55-64"],
        "65+",
    )
    size = d["household_size"].to_numpy()
    online = store.online_share
    return {
        "generation": d["generation"].to_numpy(),
        "age_band": age_band,
        "gender": d["gender"].to_numpy(),
        "income_band": d["income_band"].to_numpy(),
        "region": d["region"].to_numpy(),
        "household_size_band": np.where(size >= 5, "5+", size.astype(str)),
        "urbanicity": d["urbanicity"].to_numpy(),
        "children": np.where(d["has_children"].to_numpy(), "Yes", "No"),
        "purchase_frequency": d["purchase_frequency"].to_numpy(),
        "online_split": np.select(
            [online < 0.3, online > 0.6], ["Mostly in-store", "Mostly online"], "Mixed"
        ),
        "state": d["state"].to_numpy(),
    }


_columns_cache: dict[int, dict[str, np.ndarray]] = {}


def _cols(store: AnalyticsStore) -> dict[str, np.ndarray]:
    key = id(store)
    if key not in _columns_cache:
        _columns_cache.clear()
        _columns_cache[key] = _derived_columns(store)
    return _columns_cache[key]


def _r(x: float | None, digits: int = 4) -> float | None:
    return None if x is None or not np.isfinite(x) else round(float(x), digits)


def _audience_mask(
    store: AnalyticsStore, report_segments: tuple[str, ...], segment: str
) -> np.ndarray:
    if segment == "total":
        return store.union_mask(list(report_segments))
    if segment not in report_segments:
        raise UnknownSegment(segment)
    return store.segment_masks[segment]


def behavior_rows(store: AnalyticsStore, mask: np.ndarray) -> list[dict]:
    seg = m.behavior_rates(mask, store.matrix)
    ref = m.behavior_rates(store.population, store.matrix)
    idx = m.index_scores(seg, ref)
    counts = store.matrix[mask].sum(axis=0)
    rows = []
    for i, a in enumerate(store.attributes):
        index = _r(idx[i], 1)
        rows.append(
            {
                "key": a.key,
                "label": a.label,
                "section": a.section,
                "category": a.category,
                "description": a.description,
                "brand_id": a.brand_id,
                "count": int(counts[i]),
                "rate": _r(seg[i]),
                "reference_rate": _r(ref[i]),
                "index": index,
                "band": m.index_band(index),
            }
        )
    return rows


def _eligible(row: dict) -> bool:
    return (
        row["count"] >= MIN_SUPPORT and (row["rate"] or 0) >= MIN_RATE and row["index"] is not None
    )


def dimension_rows(store: AnalyticsStore, mask: np.ndarray, dim: str) -> list[dict]:
    values = _cols(store)[dim]
    cats = DIMENSIONS[dim][1] if dim in DIMENSIONS else sorted(set(values.tolist()))
    seg = m.distribution(values, mask, cats)
    ref = m.distribution(values, store.population, cats)
    out = []
    for s, r in zip(seg, ref, strict=True):
        index = m.index_score(s["share"], r["share"])
        out.append(
            {
                "category": s["category"],
                "count": s["count"],
                "share": _r(s["share"]),
                "reference_share": _r(r["share"]),
                "index": _r(index, 1),
                "band": m.index_band(index),
            }
        )
    return out


def _dimension_block(store, mask, dim) -> dict:
    return {
        "dimension": dim,
        "label": DIMENSIONS[dim][0] if dim in DIMENSIONS else "State",
        "description": DIMENSION_DESCRIPTIONS.get(dim, ""),
        "denominator": "Share of the audience; index compares with all consumers.",
        "rows": dimension_rows(store, mask, dim),
    }


def _kpi(label, value, fmt, hint="", definition="", index=None) -> dict:
    return {
        "label": label,
        "value": value,
        "format": fmt,
        "hint": hint,
        "definition": definition,
        "index": _r(index, 1) if index is not None else None,
    }


def _top(rows, n, section=None, reverse=True, predicate=_eligible):
    pool = [r for r in rows if predicate(r) and (section is None or r["section"] == section)]
    return sorted(pool, key=lambda r: r["index"], reverse=reverse)[:n]


def _top_characteristics(store, mask, n=6) -> list[dict]:
    items = []
    for dim in (
        "generation",
        "age_band",
        "income_band",
        "region",
        "urbanicity",
        "children",
        "gender",
        "household_size_band",
    ):
        for row in dimension_rows(store, mask, dim):
            if row["index"] is not None and (row["share"] or 0) >= 0.10 and row["count"] >= 30:
                items.append(
                    {
                        **row,
                        "dimension": dim,
                        "dimension_label": DIMENSIONS[dim][0],
                        "label": f"{DIMENSIONS[dim][0]}: {row['category']}",
                    }
                )
    items.sort(key=lambda r: r["index"], reverse=True)
    return items[:n]


def _pct(x):
    return "n/a" if x is None else f"{x * 100:.0f}%"


def _summary(name, size, penetration, propensity_idx, top_behaviors, channels, chars) -> dict:
    """Deterministic summary built only from calculated values (Ask AI writes prose ones)."""
    bullets = [f"{name} includes {size:,} consumers ({_pct(penetration)} of the population)."]
    if top_behaviors:
        b = top_behaviors[:2]
        bullets.append(
            "Most distinctive behaviors: "
            + "; ".join(f"{x['label']} (index {x['index']:.0f})" for x in b)
            + "."
        )
    if chars:
        bullets.append(
            f"Strongest demographic skew: {chars[0]['label']} (index {chars[0]['index']:.0f})."
        )
    if propensity_idx is not None:
        word = (
            "above"
            if propensity_idx >= 105
            else "below"
            if propensity_idx <= 95
            else "in line with"
        )
        bullets.append(
            f"Average purchase propensity is {word} the population (index {propensity_idx:.0f})."
        )
    if channels:
        bullets.append(
            "Highest-indexing marketing channels: "
            + ", ".join(f"{c['label']} ({c['index']:.0f})" for c in channels[:2])
            + "."
        )
    return {
        "kind": "calculated",
        "title": "Audience summary",
        "bullets": bullets,
        "note": "Generated from calculated metrics. Ask AI for a written summary.",
    }


def _segment_block(store, key, report_mask, rows_cache) -> dict:
    meta = store.segment_meta[key]
    mask = store.segment_masks[key]
    rows = rows_cache(key)
    top = _top(rows, 3, predicate=lambda r: _eligible(r) and r["section"] != "purchase")
    channels = _top(rows, 2, section="marketing_channels")
    chars = _top_characteristics(store, mask, 1)
    return {
        "key": key,
        "name": meta["name"],
        "description": meta["description"],
        "color": meta["color"],
        "size": int(mask.sum()),
        "share_of_audience": _r(
            m.safe_ratio(int((mask & report_mask).sum()), int(report_mask.sum()))
        ),
        "share_of_population": _r(m.audience_penetration(mask, store.population)),
        "avg_propensity": _r(m.mean_or_none(store.propensity, mask), 1),
        "propensity_index": _r(m.relative_propensity(mask, store.population, store.propensity), 1),
        "key_characteristics": [{"label": t["label"], "index": t["index"]} for t in top],
        "insight": (
            f"Skews {chars[0]['label'].split(': ')[1]} "
            f"({chars[0]['dimension_label'].lower()}, index {chars[0]['index']:.0f})"
            if chars
            else None
        ),
        "opportunities": [{"label": c["label"], "index": c["index"]} for c in channels],
    }


@lru_cache(maxsize=256)
def _cached_rows(store_id: int, segs: tuple[str, ...], segment: str) -> list[dict]:
    store = get_store()
    return behavior_rows(store, _audience_mask(store, segs, segment))


def clear_caches() -> None:
    _cached_rows.cache_clear()
    _overview.cache_clear()
    _persona.cache_clear()
    _columns_cache.clear()


def overview_payload(report_name: str, segs: tuple[str, ...]) -> dict:
    return _overview(id(get_store()), report_name, segs)


@lru_cache(maxsize=64)
def _overview(store_id: int, report_name: str, segs: tuple[str, ...]) -> dict:
    store = get_store()
    mask = _audience_mask(store, segs, "total")
    rows = _cached_rows(store_id, segs, "total")
    top = _top(rows, 8)
    under = _top(rows, 5, reverse=False)
    channels_all = [r for r in rows if r["section"] == "marketing_channels"]
    channels_ranked = sorted(channels_all, key=lambda r: r["rate"] or 0, reverse=True)
    chars = _top_characteristics(store, mask)
    pen = m.audience_penetration(mask, store.population)
    prop_idx = m.relative_propensity(mask, store.population, store.propensity)

    cards = [
        _segment_block(store, k, mask, lambda k: _cached_rows(store_id, segs, k)) for k in segs
    ]
    cards.sort(key=lambda c: c["avg_propensity"] or 0, reverse=True)

    channel_keys = [c["key"] for c in channels_all]
    heat_rows = []
    for k in segs:
        seg_rows = {r["key"]: r for r in _cached_rows(store_id, segs, k)}
        heat_rows.append(
            {
                "key": k,
                "label": store.segment_meta[k]["name"],
                "color": store.segment_meta[k]["color"],
                "cells": [
                    {"key": ck, "value": seg_rows[ck]["index"], "rate": seg_rows[ck]["rate"]}
                    for ck in channel_keys
                ],
            }
        )

    size = int(mask.sum())
    return {
        "audience": {"name": report_name, "segment": "total", "size": size},
        "kpis": {
            "audience_size": _kpi(
                "Total audience",
                size,
                "count",
                f"{_pct(pen)} of all consumers",
                "Distinct consumers in at least one of the report's segments.",
            ),
            "segment_count": _kpi(
                "Segments", len(segs), "integer", "Consumers can belong to several"
            ),
            "avg_propensity": _kpi(
                "Avg. purchase propensity",
                _r(m.mean_or_none(store.propensity, mask), 1),
                "score",
                "0-100 modeled score",
                "Mean 90-day purchase propensity score across the audience; "
                "index compares with all consumers.",
                prop_idx,
            ),
            "penetration": _kpi(
                "Audience penetration",
                _r(pen),
                "percent",
                "Share of all consumers",
                "Audience size divided by all consumers in the dataset.",
            ),
        },
        "summary": _summary(
            report_name,
            size,
            pen,
            prop_idx,
            top,
            _top(rows, 2, section="marketing_channels"),
            chars,
        ),
        "top_characteristics": chars,
        "top_behaviors": top,
        "under_behaviors": under,
        "channels": channels_ranked,
        "segment_cards": cards,
        "segment_channel_heatmap": {
            "columns": [{"key": c["key"], "label": c["label"]} for c in channels_all],
            "rows": heat_rows,
            "description": "Index of each marketing channel preference by segment.",
        },
        "demographics": {
            d: _dimension_block(store, mask, d) for d in ("generation", "income_band", "region")
        },
    }


def persona_payload(report_name: str, segs: tuple[str, ...], segment: str) -> dict:
    store = get_store()
    _audience_mask(store, segs, segment)  # validate early
    return _persona(id(store), report_name, segs, segment)


def _signal(label, value, fmt, detail="", index=None, definition="") -> dict:
    return {
        "label": label,
        "value": value,
        "format": fmt,
        "detail": detail,
        "index": _r(index, 1) if index is not None else None,
        "band": m.index_band(index),
        "definition": definition,
    }


@lru_cache(maxsize=256)
def _persona(store_id: int, report_name: str, segs: tuple[str, ...], segment: str) -> dict:
    store = get_store()
    mask = _audience_mask(store, segs, segment)
    pop = store.population
    rows = _cached_rows(store_id, segs, segment)
    by_section: dict[str, list[dict]] = {}
    for r in rows:
        by_section.setdefault(r["section"], []).append(r)
    for v in by_section.values():
        v.sort(key=lambda r: (r["index"] is None, -(r["index"] or 0)))

    size = int(mask.sum())
    name = report_name if segment == "total" else store.segment_meta[segment]["name"]
    inc = store.demographics["household_income"].to_numpy(dtype=float)
    med_inc, pop_med = m.median_or_none(inc, mask), m.median_or_none(inc, pop)
    gen = max(
        (g for g in dimension_rows(store, mask, "generation") if (g["share"] or 0) >= 0.1),
        key=lambda g: g["index"] or 0,
        default=None,
    )
    online, pop_online = (
        m.mean_or_none(store.online_share, mask),
        m.mean_or_none(store.online_share, pop),
    )
    top_channel = (_top(by_section.get("marketing_channels", []), 1) or [None])[0]
    top_passion = (_top(by_section.get("passions", []), 1) or [None])[0]

    hero = [
        _signal(
            "Audience size",
            size,
            "count",
            f"{_pct(m.audience_penetration(mask, pop))} of all consumers",
            definition="Distinct consumers in the selection.",
        ),
        _signal(
            "Median household income",
            _r(med_inc, 0),
            "currency",
            f"Population median ${pop_med:,.0f}" if pop_med else "",
            m.index_score(med_inc, pop_med),
            "Median annual household income; index compares with the population median.",
        ),
        _signal(
            "Defining generation",
            gen["category"] if gen else None,
            "text",
            f"{_pct(gen['share'])} of audience" if gen else "",
            gen["index"] if gen else None,
            "Generation with the highest index among those making up at least 10%.",
        ),
        _signal(
            "Purchase propensity",
            _r(m.mean_or_none(store.propensity, mask), 1),
            "score",
            "Average 0-100 score",
            m.relative_propensity(mask, pop, store.propensity),
            "Mean modeled 90-day purchase propensity; index compares with all consumers.",
        ),
        _signal(
            "Online share of spend",
            _r(online),
            "percent",
            f"Population {_pct(pop_online)}",
            m.index_score(online, pop_online),
            "Average share of spending made online.",
        ),
        _signal(
            "Top marketing channel",
            top_channel["label"] if top_channel else None,
            "text",
            f"{_pct(top_channel['rate'])} of audience" if top_channel else "",
            top_channel["index"] if top_channel else None,
            "Channel preference with the highest index (min. 5% of audience).",
        ),
        _signal(
            "Signature passion",
            top_passion["label"] if top_passion else None,
            "text",
            f"{_pct(top_passion['rate'])} of audience" if top_passion else "",
            top_passion["index"] if top_passion else None,
            "Interest with the highest index (min. 5% of audience).",
        ),
    ]

    brand_rows = []
    for r in by_section.get("purchase", []):
        if r["brand_id"] is None:
            continue
        b = store.brands[r["brand_id"]]
        col = store.column(r["key"])
        brand_rows.append(
            {
                **r,
                "brand": b["name"],
                "price_tier": b["price_tier"],
                "household_penetration": _r(
                    m.household_penetration(mask, col, store.household_ids)
                ),
                "bdi": r["index"],
            }
        )

    sections = {
        key: {"key": key, "label": SECTION_LABELS[key], "rows": by_section.get(key, [])}
        for key in SECTION_LABELS
    }
    sections["purchase"]["brands"] = brand_rows
    sections["purchase"]["products"] = [
        r for r in by_section.get("purchase", []) if r["brand_id"] is None
    ]

    return {
        "audience": {
            "name": name,
            "segment": segment,
            "size": size,
            "color": store.segment_meta[segment]["color"] if segment != "total" else None,
        },
        "hero": hero,
        "sections": sections,
        "demographics": {d: _dimension_block(store, mask, d) for d in DIMENSIONS},
        "geo": _dimension_block(store, mask, "state"),
        "reference": "All consumers in the dataset",
        "thresholds": {"over": m.INDEX_OVER, "under": m.INDEX_UNDER, "reference": 100},
    }
