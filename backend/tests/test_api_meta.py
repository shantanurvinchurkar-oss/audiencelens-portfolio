def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["ai_mode"] in {"mock", "live"}


def test_dataset_summary(client):
    r = client.get("/api/v1/dataset/summary")
    assert r.status_code == 200
    body = r.json()
    assert body["consumers"] == 2_000
    assert len(body["segments"]) == 8
    for seg in body["segments"]:
        assert 0 < seg["share"] < 1
        assert seg["size"] == round(seg["share"] * 2_000)
