"""Pure metric formulas. Every function returns None when a value cannot be calculated
(for example a zero denominator), never 0 and never an exception.

Definitions and denominators are documented in docs/DATA_DICTIONARY.md.
"""

from dataclasses import dataclass

import numpy as np

INDEX_OVER = 130.0
INDEX_UNDER = 80.0
INDEX_REFERENCE = 100.0


def safe_ratio(numerator: float | None, denominator: float | None) -> float | None:
    """numerator / denominator, or None when either is missing or the denominator is 0."""
    if numerator is None or denominator is None:
        return None
    if denominator == 0 or not np.isfinite(denominator) or not np.isfinite(numerator):
        return None
    return float(numerator) / float(denominator)


def audience_size(mask: np.ndarray) -> int:
    return int(mask.sum())


def audience_penetration(mask: np.ndarray, reference: np.ndarray) -> float | None:
    """Share of the reference population that is in the audience. Denominator: |reference|."""
    return safe_ratio(int((mask & reference).sum()), int(reference.sum()))


def behavior_rate(mask: np.ndarray, behavior: np.ndarray) -> float | None:
    """Share of the audience with the behavior. Denominator: audience size."""
    return safe_ratio(int((mask & behavior).sum()), int(mask.sum()))


def behavior_rates(mask: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Vectorized behavior_rate for every column of a boolean matrix. NaN when audience is empty."""
    n = int(mask.sum())
    if n == 0:
        return np.full(matrix.shape[1], np.nan)
    return matrix[mask].sum(axis=0) / n


def index_score(segment_rate: float | None, reference_rate: float | None) -> float | None:
    """Index = (segment rate / reference rate) x 100. None when the reference rate is 0."""
    ratio = safe_ratio(segment_rate, reference_rate)
    return None if ratio is None else ratio * 100.0


def index_scores(segment_rates: np.ndarray, reference_rates: np.ndarray) -> np.ndarray:
    with np.errstate(divide="ignore", invalid="ignore"):
        out = segment_rates / reference_rates * 100.0
    out[~np.isfinite(out)] = np.nan
    return out


def lift(segment_rate: float | None, reference_rate: float | None) -> float | None:
    """Relative difference: (segment rate - reference rate) / reference rate."""
    if segment_rate is None:
        return None
    ratio = safe_ratio(segment_rate - (reference_rate or 0), reference_rate)
    return ratio


def index_band(index: float | None) -> str:
    if index is None or not np.isfinite(index):
        return "unknown"
    # Band the whole-number index people see, so "130" is always labeled over-indexing.
    index = float(np.floor(index + 0.5))
    if index >= INDEX_OVER:
        return "over"
    if index < INDEX_UNDER:
        return "under"
    return "neutral"


def brand_development_index(
    mask: np.ndarray, reference: np.ndarray, brand_buyers: np.ndarray
) -> float | None:
    """BDI = (brand buyers in segment / segment size) / (brand buyers in reference /
    reference size) x 100. Equivalent to the index of the brand-purchase behavior."""
    return index_score(behavior_rate(mask, brand_buyers), behavior_rate(reference, brand_buyers))


def household_penetration(
    mask: np.ndarray, behavior: np.ndarray, household_ids: np.ndarray
) -> float | None:
    """Households in the audience with at least one member who has the behavior, divided by
    households in the audience. Denominator: distinct households in the audience."""
    hh_in = np.unique(household_ids[mask])
    if hh_in.size == 0:
        return None
    hh_with = np.unique(household_ids[mask & behavior])
    return hh_with.size / hh_in.size


def relative_propensity(
    mask: np.ndarray, reference: np.ndarray, propensity: np.ndarray
) -> float | None:
    """Mean purchase propensity of the audience indexed to the reference (100 = same)."""
    if mask.sum() == 0 or reference.sum() == 0:
        return None
    return index_score(float(propensity[mask].mean()), float(propensity[reference].mean()))


def mean_or_none(values: np.ndarray, mask: np.ndarray) -> float | None:
    if mask.sum() == 0:
        return None
    v = values[mask]
    v = v[np.isfinite(v)] if v.dtype.kind == "f" else v
    return float(v.mean()) if v.size else None


def median_or_none(values: np.ndarray, mask: np.ndarray) -> float | None:
    if mask.sum() == 0:
        return None
    return float(np.median(values[mask]))


@dataclass(frozen=True)
class Overlap:
    size_a: int
    size_b: int
    shared: int  # |A ∩ B|
    unique_a: int  # |A - B|
    unique_b: int  # |B - A|
    union: int  # |A ∪ B|
    overlap_pct: float | None  # |A ∩ B| / |A ∪ B|  (Jaccard)
    share_of_a: float | None  # |A ∩ B| / |A|
    share_of_b: float | None  # |A ∩ B| / |B|


def overlap(a: np.ndarray, b: np.ndarray) -> Overlap:
    """Audience overlap from consumer-level masks (actual consumer IDs, not estimates)."""
    shared = int((a & b).sum())
    union = int((a | b).sum())
    size_a, size_b = int(a.sum()), int(b.sum())
    return Overlap(
        size_a=size_a,
        size_b=size_b,
        shared=shared,
        unique_a=size_a - shared,
        unique_b=size_b - shared,
        union=union,
        overlap_pct=safe_ratio(shared, union),
        share_of_a=safe_ratio(shared, size_a),
        share_of_b=safe_ratio(shared, size_b),
    )


def household_overlap(a: np.ndarray, b: np.ndarray, household_ids: np.ndarray) -> dict:
    """Shared households: households with a member in A and a member in B."""
    ha, hb = set(np.unique(household_ids[a]).tolist()), set(np.unique(household_ids[b]).tolist())
    return {
        "shared_households": len(ha & hb),
        "unique_households_a": len(ha - hb),
        "unique_households_b": len(hb - ha),
    }


def distribution(values: np.ndarray, mask: np.ndarray, categories: list) -> list[dict]:
    """Share of the audience in each category. Denominator: audience size."""
    n = int(mask.sum())
    out = []
    for cat in categories:
        count = int(((values == cat) & mask).sum())
        out.append({"category": cat, "count": count, "share": safe_ratio(count, n)})
    return out
