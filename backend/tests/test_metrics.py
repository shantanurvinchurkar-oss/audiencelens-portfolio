"""Every metric formula, including edge cases (zero denominators, empty audiences)."""

import numpy as np
import pytest

from app.analytics import metrics as m

A = np.array([1, 1, 1, 1, 0, 0, 0, 0, 0, 0], dtype=bool)  # audience: 4 of 10
R = np.ones(10, dtype=bool)  # reference: everyone
B = np.array([1, 1, 0, 0, 1, 0, 0, 0, 0, 0], dtype=bool)  # behavior: 3 of 10
EMPTY = np.zeros(10, dtype=bool)


def test_safe_ratio():
    assert m.safe_ratio(1, 4) == 0.25
    assert m.safe_ratio(1, 0) is None
    assert m.safe_ratio(None, 4) is None
    assert m.safe_ratio(1, float("nan")) is None


def test_audience_size_and_penetration():
    assert m.audience_size(A) == 4
    assert m.audience_penetration(A, R) == pytest.approx(0.4)
    assert m.audience_penetration(A, EMPTY) is None


def test_behavior_rate():
    assert m.behavior_rate(A, B) == pytest.approx(0.5)  # 2 of 4
    assert m.behavior_rate(EMPTY, B) is None


def test_index_matches_prd_example():
    # Segment 30%, reference 20% -> 150, over-indexing.
    assert m.index_score(0.30, 0.20) == pytest.approx(150)
    assert m.index_band(150) == "over"


def test_index_on_sample():
    # 0.5 / 0.3 * 100
    assert m.index_score(m.behavior_rate(A, B), m.behavior_rate(R, B)) == pytest.approx(
        166.667, rel=1e-3
    )


def test_index_zero_reference_is_none():
    assert m.index_score(0.2, 0.0) is None
    assert m.index_band(None) == "unknown"


@pytest.mark.parametrize(
    "value,band",
    [
        (130, "over"),
        (129.6, "over"),
        (129.4, "neutral"),
        (100, "neutral"),
        (80, "neutral"),
        (79.5, "neutral"),
        (79.4, "under"),
        (0, "under"),
    ],
)
def test_index_thresholds(value, band):
    assert m.index_band(value) == band


def test_vectorized_rates_and_indexes():
    matrix = np.stack([B, ~B, EMPTY], axis=1)
    seg = m.behavior_rates(A, matrix)
    ref = m.behavior_rates(R, matrix)
    np.testing.assert_allclose(seg, [0.5, 0.5, 0.0])
    idx = m.index_scores(seg, ref)
    assert idx[0] == pytest.approx(166.667, rel=1e-3)
    assert np.isnan(idx[2])  # 0 / 0 -> not available
    assert np.isnan(m.behavior_rates(EMPTY, matrix)).all()


def test_lift():
    assert m.lift(0.3, 0.2) == pytest.approx(0.5)
    assert m.lift(0.1, 0.0) is None
    assert m.lift(None, 0.2) is None


def test_bdi_equals_brand_index():
    assert m.brand_development_index(A, R, B) == pytest.approx(166.667, rel=1e-3)
    assert m.brand_development_index(A, R, EMPTY) is None


def test_household_penetration():
    households = np.array([1, 1, 2, 3, 4, 4, 5, 5, 6, 6])
    # Audience households: 1, 2, 3. With behavior: household 1 only.
    assert m.household_penetration(A, B, households) == pytest.approx(1 / 3)
    assert m.household_penetration(EMPTY, B, households) is None


def test_relative_propensity():
    prop = np.array([80, 80, 80, 80, 20, 20, 20, 20, 20, 20], dtype=float)
    # audience mean 80, reference mean 44
    assert m.relative_propensity(A, R, prop) == pytest.approx(80 / 44 * 100)
    assert m.relative_propensity(EMPTY, R, prop) is None


def test_overlap():
    b = np.array([0, 0, 1, 1, 1, 1, 0, 0, 0, 0], dtype=bool)
    o = m.overlap(A, b)
    assert (o.shared, o.unique_a, o.unique_b, o.union) == (2, 2, 2, 6)
    assert o.overlap_pct == pytest.approx(2 / 6)
    assert o.share_of_a == pytest.approx(0.5)
    empty = m.overlap(EMPTY, EMPTY)
    assert empty.overlap_pct is None and empty.share_of_a is None


def test_household_overlap():
    households = np.array([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
    a = np.array([1, 0, 1, 0, 0, 0, 0, 0, 0, 0], dtype=bool)
    b = np.array([0, 1, 0, 0, 1, 0, 0, 0, 0, 0], dtype=bool)
    assert m.household_overlap(a, b, households) == {
        "shared_households": 1,
        "unique_households_a": 1,
        "unique_households_b": 1,
    }


def test_distribution():
    values = np.array(["x", "x", "y", "z", "x", "y", "y", "y", "z", "z"])
    dist = m.distribution(values, A, ["x", "y", "z", "w"])
    assert [d["count"] for d in dist] == [2, 1, 1, 0]
    assert dist[0]["share"] == pytest.approx(0.5)
    assert m.distribution(values, EMPTY, ["x"])[0]["share"] is None


def test_mean_median_empty():
    assert m.mean_or_none(np.arange(10.0), EMPTY) is None
    assert m.median_or_none(np.arange(10.0), A) == pytest.approx(1.5)
