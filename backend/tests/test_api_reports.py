def test_list_reports(client):
    r = client.get("/api/v1/reports")
    assert r.status_code == 200
    reports = r.json()
    assert len(reports) == 4
    statuses = {x["status"] for x in reports}
    assert {"published", "draft", "updated_draft"} <= statuses
    for rep in reports:
        assert rep["report_code"].startswith("AL-RPT-")
        assert rep["segment_count"] == len(rep["segments"])
        assert 0 < rep["audience_size"] <= 2_000


def test_report_audience_is_union_not_sum(client):
    total = client.get("/api/v1/reports/total-market-landscape").json()
    summary = client.get("/api/v1/dataset/summary").json()
    seg_sum = sum(s["size"] for s in summary["segments"])
    # Consumers can sit in several segments, so the union is smaller than the sum.
    assert total["audience_size"] < seg_sum
    assert total["segment_count"] == 8


def test_unknown_report_404(client):
    assert client.get("/api/v1/reports/does-not-exist").status_code == 404
