"""On-demand custom metrics (Phase 3).

A custom metric is a saved definition (type + parameters). Its value is calculated for
whichever audience is selected when it is viewed, so one definition works for the total
audience and every segment.
"""

from dataclasses import dataclass

import numpy as np

from app.analytics import metrics as m
from app.analytics import service as svc
from app.analytics.store import AnalyticsStore


@dataclass(frozen=True)
class MetricType:
    key: str
    label: str
    needs: str | None  # "behavior", "brand", or None
    format: str
    definition: str


METRIC_TYPES: dict[str, MetricType] = {
    t.key: t
    for t in (
        MetricType(
            "penetration",
            "Behavior penetration",
            "behavior",
            "percent",
            "Consumers in the audience with the behavior divided by audience size.",
        ),
        MetricType(
            "household_penetration",
            "Household penetration",
            "behavior",
            "percent",
            "Households in the audience with at least one member who has the behavior, "
            "divided by households in the audience.",
        ),
        MetricType(
            "bdi",
            "Brand Development Index (BDI)",
            "brand",
            "index",
            "(Brand buyers in the audience / audience size) divided by (brand buyers among "
            "all consumers / all consumers), x 100.",
        ),
        MetricType(
            "lift",
            "Lift",
            "behavior",
            "signed_percent",
            "(Audience rate - rate among all consumers) / rate among all consumers.",
        ),
        MetricType(
            "relative_propensity",
            "Relative purchase propensity",
            None,
            "index",
            "Average purchase propensity of the audience divided by the average for all "
            "consumers, x 100.",
        ),
    )
}


class InvalidMetric(ValueError):
    pass


def validate(store: AnalyticsStore, metric_type: str, params: dict) -> dict:
    """Return cleaned parameters or raise InvalidMetric with a user-facing message."""
    t = METRIC_TYPES.get(metric_type)
    if t is None:
        raise InvalidMetric(f"Unknown metric type '{metric_type}'")
    if t.needs is None:
        return {}
    key = params.get("behavior")
    if not key or key not in store.attr_index:
        raise InvalidMetric("Choose a behavior from the list")
    attr = store.attributes[store.attr_index[key]]
    if t.needs == "brand" and attr.brand_id is None:
        raise InvalidMetric("BDI needs a brand purchase behavior")
    return {"behavior": key}


def calculate(store: AnalyticsStore, metric_type: str, params: dict, mask: np.ndarray) -> dict:
    t = METRIC_TYPES[metric_type]
    pop = store.population
    size = int(mask.sum())
    out: dict = {"format": t.format, "definition": t.definition, "audience_size": size}
    if t.needs is None:
        value = m.relative_propensity(mask, pop, store.propensity)
        out.update(
            value=svc._r(value, 1),
            reference_value=100.0,
            band=m.index_band(value),
            detail=(
                f"Audience average {svc._r(m.mean_or_none(store.propensity, mask), 1)} vs. "
                f"{svc._r(m.mean_or_none(store.propensity, pop), 1)} for all consumers"
            ),
        )
        return out

    key = params["behavior"]
    attr = store.attributes[store.attr_index[key]]
    col = store.column(key)
    out["behavior"] = {"key": key, "label": attr.label}
    rate, ref = m.behavior_rate(mask, col), m.behavior_rate(pop, col)
    count = int((mask & col).sum())
    if metric_type == "penetration":
        out.update(
            value=svc._r(rate),
            reference_value=svc._r(ref),
            detail=f"{count:,} of {size:,} consumers",
        )
    elif metric_type == "household_penetration":
        hh = m.household_penetration(mask, col, store.household_ids)
        out.update(
            value=svc._r(hh),
            reference_value=svc._r(m.household_penetration(pop, col, store.household_ids)),
            detail=f"{np.unique(store.household_ids[mask]).size:,} households in the audience",
        )
    elif metric_type == "bdi":
        bdi = m.brand_development_index(mask, pop, col)
        out.update(
            value=svc._r(bdi, 1),
            reference_value=100.0,
            band=m.index_band(bdi),
            detail=f"{svc._pct(rate)} of the audience vs. {svc._pct(ref)} of all consumers",
        )
    elif metric_type == "lift":
        out.update(
            value=svc._r(m.lift(rate, ref)),
            reference_value=0.0,
            detail=f"{svc._pct(rate)} of the audience vs. {svc._pct(ref)} of all consumers",
        )
    out["low_support"] = count < svc.MIN_SUPPORT
    return out
