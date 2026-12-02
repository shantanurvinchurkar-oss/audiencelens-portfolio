"""The synthetic generator must be reproducible and produce meaningful segment differences."""

import numpy as np
import pytest

from app.synthetic.catalog import BRANDS, SEGMENTS, all_attributes
from app.synthetic.generator import generate


@pytest.fixture(scope="module")
def ds():
    return generate(seed=42, n_consumers=10_000)


def _segment_mask(ds, key):
    ids = set(ds.memberships.loc[ds.memberships.segment_key == key, "consumer_id"])
    return ds.consumers["id"].isin(ids).to_numpy()


def _index(ds, key, attr_key):
    j = [a.key for a in ds.attributes].index(attr_key)
    m = _segment_mask(ds, key)
    return ds.behavior_matrix[m, j].mean() / ds.behavior_matrix[:, j].mean() * 100


def test_same_seed_same_data():
    a, b = generate(seed=11, n_consumers=1_000), generate(seed=11, n_consumers=1_000)
    assert a.consumers.equals(b.consumers)
    assert np.array_equal(a.behavior_matrix, b.behavior_matrix)
    assert a.memberships.equals(b.memberships)


def test_different_seed_different_data():
    a, b = generate(seed=1, n_consumers=1_000), generate(seed=2, n_consumers=1_000)
    assert not np.array_equal(a.behavior_matrix, b.behavior_matrix)


def test_minimum_size_and_shape(ds):
    assert len(ds.consumers) == 10_000
    assert ds.consumers["consumer_code"].is_unique
    assert ds.behavior_matrix.shape == (10_000, len(all_attributes()))
    assert len(all_attributes()) >= 100
    assert len(BRANDS) >= 20


def test_rejects_tiny_population():
    with pytest.raises(ValueError):
        generate(n_consumers=10)


def test_segment_prevalence_matches_definition(ds):
    for seg in SEGMENTS:
        share = _segment_mask(ds, seg.key).mean()
        assert share == pytest.approx(seg.prevalence, abs=0.005), seg.key


def test_consumers_can_belong_to_several_segments(ds):
    per_consumer = ds.memberships.groupby("consumer_id").size()
    assert (per_consumer > 1).any()


def test_demographic_ranges(ds):
    c = ds.consumers
    assert c["age"].between(18, 90).all()
    assert c["purchase_propensity"].between(0, 100).all()
    assert c["online_shopping_share"].between(0, 1).all()
    assert set(c["region"]) == {"Northeast", "Midwest", "South", "West"}


@pytest.mark.parametrize(
    "segment,behavior",
    [
        ("premium_enthusiasts", "buy_premium_any"),
        ("value_conscious", "shop_coupons"),
        ("digital_first", "shop_mobile_app"),
        ("eco_conscious", "life_reusable"),
        ("active_lifestyle", "hw_gym_member"),
        ("health_wellness", "hw_organic"),
        ("convenience_shoppers", "shop_grocery_delivery"),
        ("brand_loyalists", "shop_loyalty_member"),
    ],
)
def test_signature_behaviors_over_index(ds, segment, behavior):
    """Each segment over-indexes (index >= 130) on the behavior that defines it."""
    assert _index(ds, segment, behavior) >= 130


def test_contrasting_behavior_under_indexes(ds):
    assert _index(ds, "value_conscious", "shop_specialty_boutique") < 80
    assert _index(ds, "digital_first", "media_linear_tv") < 80


def test_income_correlates_with_premium_segment(ds):
    m = _segment_mask(ds, "premium_enthusiasts")
    inc = ds.consumers["household_income"].to_numpy()
    assert np.median(inc[m]) > 1.4 * np.median(inc)
