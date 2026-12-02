import pytest

from tests.conftest import TEST_CONSUMERS

SLUG = "peakform-growth-audiences"


@pytest.fixture(scope="module")
def overview(anon_client, auth_headers):
    r = anon_client.get(f"/api/v1/reports/{SLUG}/overview", headers=auth_headers["brand_viewer"])
    assert r.status_code == 200
    return r.json()


def test_overview_kpis(overview):
    k = overview["kpis"]
    assert k["segment_count"]["value"] == 4
    assert 0 < k["audience_size"]["value"] <= TEST_CONSUMERS
    assert k["penetration"]["value"] == pytest.approx(
        k["audience_size"]["value"] / TEST_CONSUMERS, abs=1e-4
    )
    assert 0 < k["avg_propensity"]["value"] < 100


def test_overview_segment_cards_sorted_by_propensity(overview):
    cards = overview["segment_cards"]
    assert len(cards) == 4
    props = [c["avg_propensity"] for c in cards]
    assert props == sorted(props, reverse=True)
    for c in cards:
        assert c["key_characteristics"] and c["opportunities"]
        assert 0 < c["share_of_audience"] <= 1


def test_top_behaviors_respect_thresholds(overview):
    for b in overview["top_behaviors"]:
        assert b["count"] >= 30 and b["rate"] >= 0.05
    idx = [b["index"] for b in overview["top_behaviors"]]
    assert idx == sorted(idx, reverse=True)


def test_summary_only_uses_calculated_numbers(overview):
    text = " ".join(overview["summary"]["bullets"])
    assert f"{overview['kpis']['audience_size']['value']:,}" in text
    assert overview["summary"]["kind"] == "calculated"


def test_heatmap_shape(overview):
    h = overview["segment_channel_heatmap"]
    assert len(h["rows"]) == 4
    assert all(len(r["cells"]) == len(h["columns"]) for r in h["rows"])


def test_persona_total_and_segment(client):
    total = client.get(f"/api/v1/reports/{SLUG}/persona").json()
    seg = client.get(f"/api/v1/reports/{SLUG}/persona", params={"segment": "digital_first"}).json()
    assert len(total["hero"]) == 7 and len(seg["hero"]) == 7
    assert seg["audience"]["size"] < total["audience"]["size"]
    assert seg["audience"]["name"] == "Digital-First Consumers"
    for sec in (
        "consumer_moments",
        "media",
        "channels_shopping",
        "purchase",
        "passions",
        "health_wellness",
        "lifestyle",
        "marketing_channels",
    ):
        assert seg["sections"][sec]["rows"], sec
    # Distributions sum to 100% of the audience.
    gen = seg["demographics"]["generation"]["rows"]
    assert sum(r["share"] for r in gen) == pytest.approx(1, abs=1e-3)
    assert sum(r["count"] for r in gen) == seg["audience"]["size"]


def test_persona_index_definition(client):
    seg = client.get(f"/api/v1/reports/{SLUG}/persona", params={"segment": "digital_first"}).json()
    for row in seg["sections"]["media"]["rows"]:
        if row["index"] is not None:
            assert row["index"] == pytest.approx(
                row["rate"] / row["reference_rate"] * 100, rel=2e-3
            )


def test_digital_first_signature(client):
    seg = client.get(f"/api/v1/reports/{SLUG}/persona", params={"segment": "digital_first"}).json()
    online = next(h for h in seg["hero"] if h["label"] == "Online share of spend")
    assert online["index"] > 120


def test_brand_table(client):
    seg = client.get(
        f"/api/v1/reports/{SLUG}/persona", params={"segment": "premium_enthusiasts"}
    ).json()
    brands = {b["brand"]: b for b in seg["sections"]["purchase"]["brands"]}
    assert len(brands) == 22
    assert brands["Oakhaven Living"]["bdi"] > brands["Thriftly Home"]["bdi"]
    for b in brands.values():
        assert b["household_penetration"] is None or 0 <= b["household_penetration"] <= 1


def test_segment_not_in_report(client):
    r = client.get(f"/api/v1/reports/{SLUG}/persona", params={"segment": "value_conscious"})
    assert r.status_code == 404


def test_segment_param_validated(client):
    r = client.get(f"/api/v1/reports/{SLUG}/persona", params={"segment": "DROP TABLE"})
    assert r.status_code == 422


def test_widget_layouts(client):
    ov = client.get(f"/api/v1/reports/{SLUG}/widgets", params={"tab": "overview"}).json()
    pe = client.get(f"/api/v1/reports/{SLUG}/widgets", params={"tab": "persona"}).json()
    assert [w["position"] for w in ov] == sorted(w["position"] for w in ov)
    types = {w["widget_type"] for w in ov + pe}
    assert {
        "kpi",
        "bar",
        "donut",
        "horizontal_comparison",
        "table",
        "heatmap",
        "geo",
        "narrative",
        "ranked_list",
    } <= types
    assert len({w["widget_key"] for w in pe}) == len(pe)


def test_every_widget_source_resolves(client):
    """Each saved widget's data source must exist in its tab payload."""
    payloads = {
        "overview": client.get(f"/api/v1/reports/{SLUG}/overview").json(),
        "persona": client.get(f"/api/v1/reports/{SLUG}/persona").json(),
    }
    for tab, payload in payloads.items():
        for w in client.get(f"/api/v1/reports/{SLUG}/widgets", params={"tab": tab}).json():
            node = payload
            for part in w["data_source"].split("."):
                assert part in node, f"{tab}:{w['widget_key']} -> {w['data_source']}"
                node = node[part]


def test_bad_tab_rejected(client):
    r = client.get(f"/api/v1/reports/{SLUG}/widgets", params={"tab": "nope"})
    assert r.status_code == 422
