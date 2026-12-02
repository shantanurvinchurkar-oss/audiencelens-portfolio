"""Seeded synthetic audience generator.

Pipeline (each step uses one numpy Generator, so the same seed always gives the same data):
1. Households: region, state, urbanicity, income, size, children.
2. Consumers: one or two adults per household, with age, generation, gender.
3. Hidden traits: eight z-scored traits derived from demographics plus noise.
4. Segments: each consumer gets an affinity score per segment; the top X% qualify.
   Consumers can belong to several segments; the strongest one is their primary segment.
5. Behaviors: probability = logistic(base log-odds + trait loadings), then a coin flip.
6. Summary fields: purchase frequency, online shopping share, purchase propensity (0-100).
"""

from dataclasses import dataclass

import numpy as np
import pandas as pd

from app.synthetic.catalog import (
    SEGMENTS,
    AttributeDef,
    all_attributes,
)

REFERENCE_YEAR = 2026

REGIONS = {
    "Northeast": (
        0.17,
        ["NY", "PA", "NJ", "MA", "CT", "ME", "NH", "VT", "RI"],
        [0.33, 0.22, 0.16, 0.12, 0.06, 0.04, 0.03, 0.02, 0.02],
    ),
    "Midwest": (
        0.21,
        ["IL", "OH", "MI", "IN", "WI", "MN", "MO", "IA", "KS", "NE", "ND", "SD"],
        [0.18, 0.17, 0.14, 0.10, 0.09, 0.08, 0.09, 0.05, 0.04, 0.03, 0.015, 0.015],
    ),
    "South": (
        0.38,
        [
            "TX",
            "FL",
            "GA",
            "NC",
            "VA",
            "TN",
            "SC",
            "AL",
            "LA",
            "KY",
            "MD",
            "OK",
            "AR",
            "MS",
            "WV",
            "DE",
            "DC",
        ],
        [
            0.23,
            0.17,
            0.08,
            0.08,
            0.07,
            0.055,
            0.04,
            0.04,
            0.035,
            0.035,
            0.05,
            0.03,
            0.025,
            0.02,
            0.012,
            0.008,
            0.005,
        ],
    ),
    "West": (
        0.24,
        ["CA", "WA", "AZ", "CO", "OR", "UT", "NV", "NM", "ID", "HI", "MT", "AK", "WY"],
        [0.48, 0.10, 0.09, 0.07, 0.05, 0.04, 0.04, 0.025, 0.025, 0.017, 0.013, 0.01, 0.01],
    ),
}
URBANICITY = ("Urban", "Suburban", "Rural")
URBAN_MIX = {
    "Northeast": [0.38, 0.47, 0.15],
    "Midwest": [0.25, 0.45, 0.30],
    "South": [0.25, 0.47, 0.28],
    "West": [0.40, 0.45, 0.15],
}
INCOME_BANDS = (
    (0, "Under $35K"),
    (35_000, "$35K-$75K"),
    (75_000, "$75K-$125K"),
    (125_000, "$125K-$200K"),
    (200_000, "$200K+"),
)
GENERATIONS = (
    (14, "Gen Z"),
    (30, "Millennials"),
    (46, "Gen X"),
    (62, "Baby Boomers"),
    (81, "Silent"),
)
FREQUENCIES = ("Weekly", "Several times a month", "Monthly", "Occasionally")


@dataclass
class SyntheticDataset:
    households: pd.DataFrame
    consumers: pd.DataFrame
    memberships: pd.DataFrame  # segment_key, consumer_id, affinity_score
    attributes: list[AttributeDef]
    behavior_matrix: np.ndarray  # bool, shape (n_consumers, n_attributes)
    seed: int


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


def _logit(p: float) -> float:
    return float(np.log(p / (1 - p)))


def _z(x: np.ndarray) -> np.ndarray:
    sd = x.std()
    return (x - x.mean()) / sd if sd > 0 else x * 0


def income_band(income: np.ndarray) -> np.ndarray:
    bands = np.empty(income.shape, dtype=object)
    for floor, label in INCOME_BANDS:
        bands[income >= floor] = label
    return bands


def generation_for_age(age: np.ndarray) -> np.ndarray:
    gens = np.empty(age.shape, dtype=object)
    for floor, label in GENERATIONS:
        gens[age >= floor] = label
    return gens


def _households(rng: np.random.Generator, n: int) -> pd.DataFrame:
    region_names = list(REGIONS)
    region = rng.choice(region_names, size=n, p=[REGIONS[r][0] for r in region_names])
    state = np.empty(n, dtype=object)
    urban = np.empty(n, dtype=object)
    for r in region_names:
        idx = np.flatnonzero(region == r)
        states, weights = REGIONS[r][1], np.array(REGIONS[r][2])
        state[idx] = rng.choice(states, size=idx.size, p=weights / weights.sum())
        urban[idx] = rng.choice(URBANICITY, size=idx.size, p=URBAN_MIX[r])

    head_age = np.clip(rng.normal(46, 16, n), 18, 88).round().astype(int)
    # Income peaks mid-career and is higher in cities and on the coasts.
    career = -(((head_age - 50) / 18.0) ** 2)
    log_income = (
        np.log(72_000)
        + 0.35 * career
        + np.where(urban == "Urban", 0.18, np.where(urban == "Rural", -0.15, 0.0))
        + np.where(np.isin(region, ["Northeast", "West"]), 0.12, 0.0)
        + rng.normal(0, 0.62, n)
    )
    income = np.clip(np.exp(log_income), 9_000, 750_000).round(-2).astype(int)

    kid_p = _sigmoid(-0.3 - ((head_age - 38) / 9.0) ** 2 * 0.6 + 0.9)
    has_children = rng.random(n) < kid_p
    adults = np.where(rng.random(n) < np.where(head_age < 25, 0.35, 0.62), 2, 1)
    kids = np.where(has_children, rng.choice([1, 2, 3, 4], n, p=[0.42, 0.38, 0.15, 0.05]), 0)
    size = np.clip(adults + kids, 1, 7)

    return pd.DataFrame(
        {
            "id": np.arange(1, n + 1),
            "region": region,
            "state": state,
            "urbanicity": urban,
            "household_income": income,
            "income_band": income_band(income),
            "household_size": size,
            "has_children": has_children,
            "adults": adults,
            "head_age": head_age,
        }
    )


def _consumers(rng: np.random.Generator, hh: pd.DataFrame, n: int) -> pd.DataFrame:
    # Every household contributes its head; two-adult households sometimes add a partner.
    partner = (hh["adults"].to_numpy() == 2) & (rng.random(len(hh)) < 0.45)
    hh_ids = np.concatenate([hh["id"].to_numpy(), hh["id"].to_numpy()[partner]])
    is_partner = np.concatenate([np.zeros(len(hh), bool), np.ones(partner.sum(), bool)])
    order = rng.permutation(hh_ids.size)[:n]
    order.sort()
    hh_ids, is_partner = hh_ids[order], is_partner[order]

    h = hh.set_index("id").loc[hh_ids]
    head_age = h["head_age"].to_numpy()
    age = np.where(is_partner, np.clip(head_age + rng.normal(0, 4, n), 18, 90), head_age)
    age = age.round().astype(int)
    gender = rng.choice(["Female", "Male", "Non-binary"], size=n, p=[0.505, 0.475, 0.02])

    return pd.DataFrame(
        {
            "id": np.arange(1, n + 1),
            "consumer_code": [f"C{i:06d}" for i in range(1, n + 1)],
            "household_id": hh_ids,
            "age": age,
            "generation": generation_for_age(age),
            "gender": gender,
            "region": h["region"].to_numpy(),
            "state": h["state"].to_numpy(),
            "urbanicity": h["urbanicity"].to_numpy(),
            "income_band": h["income_band"].to_numpy(),
            "household_income": h["household_income"].to_numpy(),
            "household_size": h["household_size"].to_numpy(),
            "has_children": h["has_children"].to_numpy(),
        }
    )


def _features(rng: np.random.Generator, c: pd.DataFrame) -> dict[str, np.ndarray]:
    n = len(c)
    age_z = _z(c["age"].to_numpy().astype(float))
    income_z = _z(np.log(c["household_income"].to_numpy()))
    female = (c["gender"] == "Female").to_numpy().astype(float)
    kids = c["has_children"].to_numpy().astype(float)
    urban = (c["urbanicity"] == "Urban").to_numpy().astype(float)
    rural = (c["urbanicity"] == "Rural").to_numpy().astype(float)
    coastal = c["region"].isin(["Northeast", "West"]).to_numpy().astype(float)
    hh_size = c["household_size"].to_numpy().astype(float)

    def noise(sd: float) -> np.ndarray:
        return rng.normal(0, sd, n)

    digital = _z(-0.75 * age_z + 0.25 * urban + 0.1 * income_z + noise(0.75))
    price = _z(-0.85 * income_z + 0.35 * kids + noise(0.7))
    premium = _z(0.85 * income_z + 0.2 * urban - 0.2 * kids + noise(0.7))
    health = _z(0.25 * female + 0.25 * income_z + 0.1 * age_z + noise(0.9))
    eco = _z(
        -0.3 * age_z + 0.3 * coastal + 0.2 * urban + 0.2 * income_z + 0.25 * health + noise(0.85)
    )
    convenience = _z(0.5 * kids + 0.25 * (hh_size - 2.5) / 1.3 + 0.3 * digital + noise(0.8))
    loyalty = _z(0.35 * age_z - 0.2 * price + noise(0.9))
    active = _z(-0.3 * age_z + 0.35 * health + 0.1 * income_z + noise(0.85))

    return {
        "digital": digital,
        "price_sensitive": price,
        "premium": premium,
        "health": health,
        "eco": eco,
        "convenience": convenience,
        "loyalty": loyalty,
        "active": active,
        "age_z": age_z,
        "female": female,
        "income_z": income_z,
        "kids": kids,
        "urban": urban,
        "rural": rural,
    }


def _segments(rng: np.random.Generator, f: dict[str, np.ndarray]):
    n = len(f["digital"])
    scores = np.zeros((n, len(SEGMENTS)))
    member = np.zeros((n, len(SEGMENTS)), dtype=bool)
    for j, seg in enumerate(SEGMENTS):
        s = sum(w * f[t] for t, w in seg.weights.items()) + rng.normal(0, 0.35, n)
        s = _z(s)
        scores[:, j] = s
        member[:, j] = s >= np.quantile(s, 1 - seg.prevalence)
    # Primary segment = the qualifying segment with the highest margin over its cutoff.
    cutoffs = np.array(
        [np.quantile(scores[:, j], 1 - s.prevalence) for j, s in enumerate(SEGMENTS)]
    )
    margin = np.where(member, scores - cutoffs, -np.inf)
    primary = np.where(member.any(axis=1), margin.argmax(axis=1), -1)
    return scores, member, primary


def _behaviors(rng: np.random.Generator, f: dict[str, np.ndarray], attrs) -> np.ndarray:
    n = len(f["digital"])
    out = np.zeros((n, len(attrs)), dtype=bool)
    for j, a in enumerate(attrs):
        logit = _logit(a.base_rate) + sum(w * f[k] for k, w in a.loadings.items())
        out[:, j] = rng.random(n) < _sigmoid(logit)
    return out


def generate(seed: int = 42, n_consumers: int = 25_000) -> SyntheticDataset:
    if n_consumers < 100:
        raise ValueError("n_consumers must be at least 100")
    rng = np.random.default_rng(seed)
    hh = _households(rng, int(n_consumers / 1.25) + 50)
    consumers = _consumers(rng, hh, n_consumers)
    hh = hh[hh["id"].isin(consumers["household_id"])].reset_index(drop=True)

    f = _features(rng, consumers)
    scores, member, primary = _segments(rng, f)
    attrs = list(all_attributes())
    matrix = _behaviors(rng, f, attrs)

    online = _sigmoid(
        0.9 * f["digital"] + 0.45 * f["convenience"] - 0.5 + rng.normal(0, 0.4, len(f["digital"]))
    )
    freq_score = (
        0.6 * f["convenience"]
        + 0.3 * f["kids"]
        + 0.3 * f["loyalty"]
        + rng.normal(0, 0.8, len(online))
    )
    freq_idx = np.digitize(freq_score, np.quantile(freq_score, [0.75, 0.5, 0.2])[::-1])
    frequency = np.array(FREQUENCIES[::-1])[freq_idx]
    propensity = (
        _sigmoid(
            0.55 * f["premium"]
            + 0.45 * f["loyalty"]
            + 0.3 * f["active"]
            + 0.35 * f["income_z"]
            - 0.25 * f["price_sensitive"]
            + 0.2 * f["digital"]
            + rng.normal(0, 0.5, len(online))
        )
        * 100
    )

    consumers["purchase_frequency"] = frequency
    consumers["online_shopping_share"] = online.round(3)
    consumers["purchase_propensity"] = propensity.round(1)
    consumers["primary_segment_key"] = [SEGMENTS[p].key if p >= 0 else None for p in primary]

    rows, cols = np.nonzero(member)
    memberships = pd.DataFrame(
        {
            "segment_key": [SEGMENTS[j].key for j in cols],
            "consumer_id": consumers["id"].to_numpy()[rows],
            "affinity_score": scores[rows, cols].round(3),
        }
    )
    households = hh.drop(columns=["adults", "head_age"])
    return SyntheticDataset(households, consumers, memberships, attrs, matrix, seed)
