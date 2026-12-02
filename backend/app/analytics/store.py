"""In-memory analytics store.

Loads consumers, segment memberships, and the behavior matrix from PostgreSQL once per
process, then serves vectorized calculations. At 25,000 consumers x 110 behaviors the
matrix is about 2.75 MB. Call `reset_store()` after reseeding.
"""

import threading
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.db import get_engine


@dataclass
class AttributeMeta:
    id: int
    key: str
    label: str
    section: str
    category: str
    description: str
    brand_id: int | None


@dataclass
class AnalyticsStore:
    consumer_ids: np.ndarray
    household_ids: np.ndarray
    demographics: pd.DataFrame  # one row per consumer, same order as consumer_ids
    propensity: np.ndarray
    online_share: np.ndarray
    attributes: list[AttributeMeta]
    matrix: np.ndarray  # bool (n_consumers, n_attributes)
    segment_masks: dict[str, np.ndarray]
    segment_meta: dict[str, dict]
    brands: dict[int, dict]
    attr_index: dict[str, int] = field(default_factory=dict)

    @property
    def population(self) -> np.ndarray:
        return np.ones(len(self.consumer_ids), dtype=bool)

    def union_mask(self, keys: list[str]) -> np.ndarray:
        mask = np.zeros(len(self.consumer_ids), dtype=bool)
        for k in keys:
            mask |= self.segment_masks[k]
        return mask

    def column(self, attribute_key: str) -> np.ndarray:
        return self.matrix[:, self.attr_index[attribute_key]]


def load_store(engine: Engine) -> AnalyticsStore:
    with engine.connect() as conn:
        consumers = pd.read_sql(
            text(
                "SELECT c.id, c.household_id, c.age, c.generation, c.gender, c.region, c.state, "
                "c.income_band, c.household_income, c.household_size, c.purchase_frequency, "
                "c.online_shopping_share, c.purchase_propensity, h.urbanicity, h.has_children "
                "FROM consumers c JOIN households h ON h.id = c.household_id ORDER BY c.id"
            ),
            conn,
        )
        attrs = conn.execute(
            text(
                "SELECT id, key, label, section, category, description, brand_id FROM attributes "
                "ORDER BY id"
            )
        ).all()
        pairs = conn.execute(
            # One row per attribute with its consumer IDs: far faster than 800k+ single rows.
            text(
                "SELECT attribute_id, array_agg(consumer_id) FROM consumer_attributes "
                "GROUP BY attribute_id"
            )
        ).all()
        segs = (
            conn.execute(
                text(
                    "SELECT id, key, name, description, color, definition FROM segments ORDER BY id"
                )
            )
            .mappings()
            .all()
        )
        members = conn.execute(
            text(
                "SELECT s.key, array_agg(m.consumer_id) FROM segment_memberships m "
                "JOIN segments s ON s.id = m.segment_id GROUP BY s.key"
            )
        ).all()
        brands = (
            conn.execute(
                text("SELECT id, key, name, category, price_tier, description FROM brands")
            )
            .mappings()
            .all()
        )

    ids = consumers["id"].to_numpy()
    attr_list = [AttributeMeta(*a) for a in attrs]
    attr_pos = {a.id: i for i, a in enumerate(attr_list)}
    matrix = np.zeros((len(ids), len(attr_list)), dtype=bool)
    pos_arr = np.full(int(ids.max()) + 1 if len(ids) else 1, -1, dtype=np.int64)
    pos_arr[ids] = np.arange(len(ids))
    for attribute_id, consumer_list in pairs:
        matrix[pos_arr[np.asarray(consumer_list, dtype=np.int64)], attr_pos[attribute_id]] = True

    seg_masks = {s["key"]: np.zeros(len(ids), dtype=bool) for s in segs}
    for key, consumer_list in members:
        seg_masks[key][pos_arr[np.asarray(consumer_list, dtype=np.int64)]] = True

    return AnalyticsStore(
        consumer_ids=ids,
        household_ids=consumers["household_id"].to_numpy(),
        demographics=consumers,
        propensity=consumers["purchase_propensity"].to_numpy(dtype=float),
        online_share=consumers["online_shopping_share"].to_numpy(dtype=float),
        attributes=attr_list,
        matrix=matrix,
        segment_masks=seg_masks,
        segment_meta={s["key"]: dict(s) for s in segs},
        brands={b["id"]: dict(b) for b in brands},
        attr_index={a.key: i for i, a in enumerate(attr_list)},
    )


_lock = threading.Lock()
_store: AnalyticsStore | None = None
_engine_override: Engine | None = None


def get_store() -> AnalyticsStore:
    global _store
    if _store is None:
        with _lock:
            if _store is None:
                _store = load_store(_engine_override or get_engine())
    return _store


def reset_store(engine: Engine | None = None) -> None:
    """Drop the cached store (and optionally point it at another engine, used in tests)."""
    global _store, _engine_override
    with _lock:
        _store = None
        _engine_override = engine
    from app.analytics import compare, service

    service.clear_caches()
    compare.clear_caches()
