"""Phase 6: brands overview and saved views."""


def test_brands_bdi_matches_custom_metric(client):
    from app.analytics import custom
    from app.analytics.store import get_store

    body = client.get("/api/v1/brands").json()
    assert len(body["brands"]) == 22 and len(body["segments"]) == 8
    s = get_store()
    checked = 0
    for b in body["brands"][:6]:
        for seg in [x["key"] for x in body["segments"]]:
            if b["bdi"][seg] is None:
                continue
            checked += 1
            expected = custom.calculate(
                s, "bdi", {"behavior": b["behavior"]}, s.segment_masks[seg]
            )["value"]
            assert abs(b["bdi"][seg] - expected) < 0.11
    assert checked > 10


def test_saved_views_are_private(anon_client, auth_headers):
    h1, h2 = auth_headers["brand_viewer"], auth_headers["analytics_consultant"]
    r = anon_client.post(
        "/api/v1/saved-views",
        json={
            "name": "Gen Z gamers",
            "path": "/reports/total-market-landscape?tab=persona&segment=digital_first",
        },
        headers=h1,
    )
    assert r.status_code == 201
    vid = r.json()["id"]
    assert any(v["id"] == vid for v in anon_client.get("/api/v1/saved-views", headers=h1).json())
    assert all(v["id"] != vid for v in anon_client.get("/api/v1/saved-views", headers=h2).json())
    assert anon_client.delete(f"/api/v1/saved-views/{vid}", headers=h2).status_code == 404
    assert anon_client.delete(f"/api/v1/saved-views/{vid}", headers=h1).status_code == 204
    bad = anon_client.post(
        "/api/v1/saved-views", json={"name": "x", "path": "https://evil.example"}, headers=h1
    )
    assert bad.status_code == 422
