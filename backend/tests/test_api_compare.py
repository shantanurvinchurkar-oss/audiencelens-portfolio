"""Phase 3: compare, cross-report compare, overlap, search, and custom metrics."""

import numpy as np
import pytest

from tests.conftest import TEST_CONSUMERS

SLUG = "peakform-growth-audiences"
OTHER = "total-market-landscape"


@pytest.fixture(scope="module")
def cmp(anon_client, auth_headers):
    r = anon_client.get(f"/api/v1/reports/{SLUG}/compare", headers=auth_headers["brand_viewer"])
    assert r.status_code == 200, r.text
    return r.json()


def test_compare_defaults_to_total_plus_segments(cmp):
    keys = [c["key"] for c in cmp["columns"]]
    assert keys[0] == "total" and len(keys) == 5  # Peakform has 4 segments
    assert all(len(r["cells"]) == 5 for r in cmp["rows"])


def test_compare_cells_match_definitions(cmp):
    total = cmp["columns"][0]["size"]
    for row in cmp["rows"]:
        c = row["cells"][0]
        assert c["rate"] == pytest.approx(c["count"] / total, abs=1e-4)
        if row["reference_rate"]:
            assert c["index"] == pytest.approx(c["rate"] / row["reference_rate"] * 100, abs=0.2)


def test_divergence_is_index_range_over_supported_cells(cmp):
    for row in cmp["rows"]:
        ok = [c["index"] for c in row["cells"] if not c["low_support"] and c["index"]]
        if len(ok) >= 2:
            assert row["divergence"] == pytest.approx(max(ok) - min(ok), abs=0.15)
        else:
            assert row["divergence"] is None


def test_highest_divergence_sorted(cmp):
    d = [r["divergence"] for r in cmp["highest_divergence"]]
    assert d == sorted(d, reverse=True) and len(d) <= 10
    assert all(r["high"]["column"] != r["low"]["column"] for r in cmp["highest_divergence"])


def test_compare_selection_and_limits(client):
    r = client.get(
        f"/api/v1/reports/{SLUG}/compare",
        params={"segments": ["digital_first", "active_lifestyle"]},
    )
    assert r.status_code == 200
    assert [c["key"] for c in r.json()["columns"]] == ["digital_first", "active_lifestyle"]
    r = client.get(f"/api/v1/reports/{SLUG}/compare", params={"segments": ["value_conscious"]})
    assert r.status_code == 404  # not in this report


def test_compare_nine_columns_maximum(client):
    r = client.get(f"/api/v1/reports/{OTHER}/compare")  # total + 8 segments = 9
    assert r.status_code == 200 and len(r.json()["columns"]) == 9


def test_compare_reports(client):
    r = client.get(f"/api/v1/reports/{SLUG}/compare-reports", params={"others": [OTHER]})
    assert r.status_code == 200
    body = r.json()
    assert [c["key"] for c in body["columns"]] == [SLUG, OTHER]
    ov = body["audience_overlap"][0]
    # Peakform's segments are a subset of the total market's, so all of Peakform is shared.
    assert ov["share_of_a"] == 1.0
    assert ov["shared"] == body["columns"][0]["size"]


def test_compare_reports_limit(client):
    r = client.get(
        f"/api/v1/reports/{SLUG}/compare-reports", params={"others": ["a", "b", "c", "d"]}
    )
    assert r.status_code == 422


def test_overlap_matrix_is_symmetric(client):
    body = client.get("/api/v1/overlap").json()
    n = len(body["segments"])
    for i in range(n):
        assert body["matrix"][i][i]["overlap_pct"] == 1.0
        for j in range(n):
            assert body["matrix"][i][j]["shared"] == body["matrix"][j][i]["shared"]
    assert body["in_multiple"] <= body["in_any"] <= TEST_CONSUMERS


def test_overlap_pair_arithmetic(client):
    p = client.get("/api/v1/overlap/pair", params={"a": "digital_first", "b": "active_lifestyle"})
    assert p.status_code == 200
    d = p.json()
    assert d["shared"] + d["unique_a"] == d["size_a"]
    assert d["shared"] + d["unique_b"] == d["size_b"]
    assert d["union"] == d["size_a"] + d["size_b"] - d["shared"]
    assert d["overlap_pct"] == pytest.approx(d["shared"] / d["union"], abs=1e-4)


def test_overlap_pair_matches_store(client):
    from app.analytics.store import get_store

    s = get_store()
    a, b = s.segment_masks["digital_first"], s.segment_masks["convenience_shoppers"]
    d = client.get(
        "/api/v1/overlap/pair", params={"a": "digital_first", "b": "convenience_shoppers"}
    ).json()
    assert d["shared"] == int(np.sum(a & b))


def test_overlap_validation(client):
    assert (
        client.get("/api/v1/overlap/pair", params={"a": "x_y", "b": "digital_first"}).status_code
        == 404
    )
    assert (
        client.get("/api/v1/overlap/pair", params={"a": "digital_first", "b": "digital_first"})
    ).status_code == 422
    assert client.get("/api/v1/overlap", params={"segments": ["digital_first"]}).status_code == 422


def test_search_finds_each_kind(client):
    kinds = {
        r["kind"] for r in client.get("/api/v1/search", params={"q": "peakform"}).json()["results"]
    }
    assert {"report", "brand"} <= kinds
    assert client.get("/api/v1/search", params={"q": "index"}).json()["results"][0]["kind"] in {
        "metric",
        "widget",
        "behavior",
    }
    hits = client.get("/api/v1/search", params={"q": "digital first"}).json()["results"]
    assert any(r["kind"] == "segment" and r["id"] == "digital_first" for r in hits)


def test_search_index_filter(client):
    r = client.get(
        "/api/v1/search",
        params={"kinds": ["behavior"], "segment": "digital_first", "band": "over"},
    )
    assert r.status_code == 200
    results = r.json()["results"]
    assert results and all(round(x["index"]) >= 130 for x in results)
    assert client.get("/api/v1/search", params={"band": "over"}).status_code == 422


def test_glossary(client):
    keys = {g["key"] for g in client.get("/api/v1/glossary").json()}
    assert {"index", "bdi", "lift", "overlap_pct", "divergence"} <= keys


def test_custom_metrics_lifecycle(anon_client, auth_headers):
    url = f"/api/v1/reports/{SLUG}/custom-metrics"
    consultant, viewer = auth_headers["analytics_consultant"], auth_headers["brand_viewer"]
    types = anon_client.get(f"{url}/types", headers=viewer).json()
    brand = next(b["key"] for b in types["behaviors"] if b["is_brand"])

    # Viewers can read but not create.
    r = anon_client.post(
        url, headers=viewer, json={"name": "x", "metric_type": "relative_propensity"}
    )
    assert r.status_code == 403

    r = anon_client.post(
        url, headers=consultant, json={"name": "Brand BDI", "metric_type": "bdi", "behavior": brand}
    )
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["result"]["format"] == "index"
    again = anon_client.post(
        url, headers=consultant, json={"name": "Again", "metric_type": "bdi", "behavior": brand}
    )
    assert again.status_code == 409

    # Same definition, different audience: value recalculates for the segment.
    seg = anon_client.get(url, headers=viewer, params={"segment": "digital_first"}).json()
    mine = next(x for x in seg if x["id"] == created["id"])
    assert mine["segment"] == "digital_first"

    from app.analytics import metrics as m
    from app.analytics.store import get_store

    s = get_store()
    expected = m.brand_development_index(
        s.segment_masks["digital_first"], s.population, s.column(brand)
    )
    assert mine["result"]["value"] == pytest.approx(expected, abs=0.1)

    assert anon_client.delete(f"{url}/{created['id']}", headers=viewer).status_code == 403
    assert anon_client.delete(f"{url}/{created['id']}", headers=consultant).status_code == 204
    assert anon_client.delete(f"{url}/{created['id']}", headers=consultant).status_code == 404


def test_custom_metric_validation(client):
    url = f"/api/v1/reports/{SLUG}/custom-metrics"
    assert client.post(url, json={"name": "x", "metric_type": "nope"}).status_code == 422
    assert client.post(url, json={"name": "x", "metric_type": "lift"}).status_code == 422
    nonbrand = client.post(
        url, json={"name": "x", "metric_type": "bdi", "behavior": "media_gaming"}
    )
    assert nonbrand.status_code == 422 and "brand" in nonbrand.json()["detail"]
    assert (
        client.post(url, json={"name": "", "metric_type": "relative_propensity"}).status_code == 422
    )


def test_household_penetration_metric(client):
    url = f"/api/v1/reports/{SLUG}/custom-metrics"
    r = client.post(
        url,
        json={
            "name": "HH gaming",
            "metric_type": "household_penetration",
            "behavior": "media_gaming",
        },
    )
    assert r.status_code == 201
    res = r.json()["result"]
    # A household counts if any member has the behavior, so it is never below consumer rate.
    from app.analytics.store import get_store

    s = get_store()
    mask = s.union_mask(
        ["active_lifestyle", "health_wellness", "premium_enthusiasts", "digital_first"]
    )
    consumer_rate = (mask & s.column("media_gaming")).sum() / mask.sum()
    assert res["value"] >= consumer_rate - 1e-4
    client.delete(f"{url}/{r.json()['id']}")


def test_search_prefers_current_report_and_sorts_by_index(client):
    r = client.get(
        "/api/v1/search",
        params={"kinds": ["behavior"], "segment": "digital_first", "band": "over", "report": SLUG},
    ).json()["results"]
    assert all(x["href"].startswith(f"/reports/{SLUG}?") for x in r)
    idx = [x["index"] for x in r]
    assert idx == sorted(idx, reverse=True)
    # With an index filter, only behaviors and brands are returned.
    mixed = client.get(
        "/api/v1/search", params={"q": "", "segment": "digital_first", "band": "over"}
    ).json()["results"]
    assert {x["kind"] for x in mixed} <= {"behavior", "brand"}
