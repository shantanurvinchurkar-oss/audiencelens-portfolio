"""Phase 5: permissions, widget editing, draft/publish/versions, share, export, activation."""

import csv
import io
from datetime import UTC, datetime, timedelta

import pytest

TOTAL = "total-market-landscape"
PEAK = "peakform-growth-audiences"
DRAFT_ONLY = "golden-orchard-shopper-study"
HOLIDAY = "holiday-convenience-planner"


def as_role(anon_client, auth_headers, role):
    anon_client.headers.update(auth_headers[role])
    return anon_client


@pytest.fixture()
def viewer(anon_client, auth_headers):
    yield as_role(anon_client, auth_headers, "brand_viewer")
    anon_client.headers.pop("Authorization", None)


@pytest.fixture()
def operator(anon_client, auth_headers):
    yield as_role(anon_client, auth_headers, "activation_operator")
    anon_client.headers.pop("Authorization", None)


def widgets(c, slug, tab="overview"):
    r = c.get(f"/api/v1/reports/{slug}/widgets", params={"tab": tab})
    assert r.status_code == 200, r.text
    return r.json()


# ------------------------------------------------------------------------------ permissions

MUTATIONS = [
    ("post", f"/api/v1/reports/{PEAK}/widgets", {"tab": "overview", "widget_key": "kpi-size"}),
    ("patch", f"/api/v1/reports/{PEAK}/widgets/1", {"title": "x"}),
    ("delete", f"/api/v1/reports/{PEAK}/widgets/1", None),
    ("put", f"/api/v1/reports/{PEAK}/widgets/order", {"tab": "overview", "ids": []}),
    ("post", f"/api/v1/reports/{PEAK}/publish", {"change_summary": "Something"}),
    ("post", f"/api/v1/reports/{PEAK}/discard-draft", None),
    ("get", f"/api/v1/reports/{PEAK}/widget-library", None),
    ("patch", "/api/v1/integrations/signalpath_social", {"enabled": False}),
    (
        "post",
        "/api/v1/activations",
        {"integration": "x", "report": PEAK, "segment": "digital_first"},
    ),
    ("get", "/api/v1/audit-log", None),
]


@pytest.mark.parametrize("method,url,body", MUTATIONS)
def test_brand_viewer_is_forbidden(viewer, method, url, body):
    kwargs = {"json": body} if body is not None else {}
    r = getattr(viewer, method)(url, **kwargs)
    assert r.status_code == 403, (url, r.status_code, r.text)
    assert "Your role does not allow" in r.json()["detail"]


def test_operator_cannot_edit_and_consultant_cannot_activate(operator, auth_headers, anon_client):
    assert (
        operator.post(f"/api/v1/reports/{PEAK}/publish", json={"change_summary": "abc"}).status_code
        == 403
    )
    anon_client.headers.update(auth_headers["analytics_consultant"])
    r = anon_client.patch("/api/v1/integrations/signalpath_social", json={"enabled": True})
    assert r.status_code == 403


def test_never_published_reports_are_hidden_from_viewers(viewer, auth_headers, anon_client):
    slugs = {r["slug"] for r in viewer.get("/api/v1/reports").json()}
    assert DRAFT_ONLY not in slugs and TOTAL in slugs
    assert viewer.get(f"/api/v1/reports/{DRAFT_ONLY}").status_code == 404
    assert viewer.get(f"/api/v1/reports/{DRAFT_ONLY}/overview").status_code == 404
    anon_client.headers.update(auth_headers["analytics_consultant"])
    assert anon_client.get(f"/api/v1/reports/{DRAFT_ONLY}").status_code == 200


# ------------------------------------------------------------------------------ lifecycle


def test_edit_publish_and_version_history(client, anon_client, auth_headers):
    first = widgets(client, PEAK)[0]
    original = first["title"]
    r = client.patch(
        f"/api/v1/reports/{PEAK}/widgets/{first['id']}", json={"title": "Audience reach"}
    )
    assert r.status_code == 200 and r.json()["title"] == "Audience reach"
    assert client.get(f"/api/v1/reports/{PEAK}").json()["status"] == "updated_draft"

    # Viewers still see the published layout.
    viewer_headers = auth_headers["brand_viewer"]
    seen = anon_client.get(
        f"/api/v1/reports/{PEAK}/widgets", params={"tab": "overview"}, headers=viewer_headers
    ).json()
    assert seen[0]["title"] == original

    r = client.post(f"/api/v1/reports/{PEAK}/publish", json={"change_summary": "Renamed reach KPI"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "published" and r.json()["published_version"] == 2
    seen = anon_client.get(
        f"/api/v1/reports/{PEAK}/widgets", params={"tab": "overview"}, headers=viewer_headers
    ).json()
    assert seen[0]["title"] == "Audience reach"

    versions = client.get(f"/api/v1/reports/{PEAK}/versions").json()
    assert [v["version"] for v in versions] == [2, 1]
    assert versions[0]["change_summary"] == "Renamed reach KPI"
    assert versions[0]["widget_count"] > 0

    r = client.post(f"/api/v1/reports/{PEAK}/publish", json={"change_summary": "Nothing"})
    assert r.status_code == 409


def test_discard_draft_restores_published_layout(client):
    before = widgets(client, TOTAL, "persona")
    removed = before[0]
    assert client.delete(f"/api/v1/reports/{TOTAL}/widgets/{removed['id']}").status_code == 204
    r = client.patch(f"/api/v1/reports/{TOTAL}/widgets/{before[1]['id']}", json={"span": "full"})
    assert r.json()["config"]["span"] == "full"
    assert len(widgets(client, TOTAL, "persona")) == len(before) - 1

    r = client.post(f"/api/v1/reports/{TOTAL}/discard-draft")
    assert r.status_code == 200 and r.json()["status"] == "published"
    after = widgets(client, TOTAL, "persona")
    assert [(w["widget_key"], w["config"].get("span")) for w in after] == [
        (w["widget_key"], w["config"].get("span")) for w in before
    ]
    assert client.post(f"/api/v1/reports/{TOTAL}/discard-draft").status_code == 409


def test_add_and_reorder_widgets(client):
    lib = client.get(
        f"/api/v1/reports/{DRAFT_ONLY}/widget-library", params={"tab": "overview"}
    ).json()
    key = lib[0]["widget_key"]
    r = client.post(
        f"/api/v1/reports/{DRAFT_ONLY}/widgets", json={"tab": "overview", "widget_key": key}
    )
    assert r.status_code == 201
    added = r.json()
    assert added["widget_key"] == f"{key}-2"  # already on the tab, so a numbered copy
    ws = widgets(client, DRAFT_ONLY)
    assert ws[-1]["id"] == added["id"]

    ids = [w["id"] for w in ws]
    new_order = [ids[-1], *ids[:-1]]
    assert (
        client.put(
            f"/api/v1/reports/{DRAFT_ONLY}/widgets/order",
            json={"tab": "overview", "ids": new_order},
        ).status_code
        == 204
    )
    assert [w["id"] for w in widgets(client, DRAFT_ONLY)] == new_order
    bad = client.put(
        f"/api/v1/reports/{DRAFT_ONLY}/widgets/order", json={"tab": "overview", "ids": ids[:2]}
    )
    assert bad.status_code == 409
    assert (
        client.post(
            f"/api/v1/reports/{DRAFT_ONLY}/widgets", json={"tab": "overview", "widget_key": "nope"}
        ).status_code
        == 422
    )
    # A never-published report stays a draft while edited; publishing creates version 1.
    assert client.get(f"/api/v1/reports/{DRAFT_ONLY}").json()["status"] == "draft"
    assert client.delete(f"/api/v1/reports/{DRAFT_ONLY}/widgets/{added['id']}").status_code == 204
    assert client.delete(f"/api/v1/reports/{DRAFT_ONLY}/widgets/{added['id']}").status_code == 404


def test_seeded_updated_draft_differs_from_published(client, anon_client, auth_headers):
    mine = {w["widget_key"]: w["title"] for w in widgets(client, HOLIDAY)}
    theirs = {
        w["widget_key"]: w["title"]
        for w in anon_client.get(
            f"/api/v1/reports/{HOLIDAY}/widgets",
            params={"tab": "overview"},
            headers=auth_headers["brand_viewer"],
        ).json()
    }
    assert mine != theirs and "Holiday shopper summary" in mine.values()


def test_share_returns_the_stable_link(viewer):
    r = viewer.post(f"/api/v1/reports/{TOTAL}/share")
    assert r.status_code == 200 and r.json()["path"] == f"/reports/{TOTAL}"


# ------------------------------------------------------------------------------ export


def test_csv_export_matches_engine(viewer):
    from app.analytics import service
    from app.analytics.store import get_store

    r = viewer.get(
        f"/api/v1/reports/{PEAK}/export", params={"format": "csv", "segment": "digital_first"}
    )
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    rows = list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig"))))
    store = get_store()
    beh = [x for x in rows if x["type"] == "behavior"]
    assert len(beh) == len(store.attributes)
    engine = {
        x["label"]: x for x in service.behavior_rows(store, store.segment_masks["digital_first"])
    }
    for x in beh[:20]:
        e = engine[x["label"]]
        assert int(x["audience_count"]) == e["count"]
        assert (float(x["index"]) if x["index"] else None) == e["index"]
    assert any(x["type"] == "demographic" for x in rows)


def test_excel_and_powerpoint_exports(viewer):
    from openpyxl import load_workbook
    from pptx import Presentation

    r = viewer.get(f"/api/v1/reports/{TOTAL}/export", params={"format": "xlsx"})
    assert r.status_code == 200
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Summary", "Behaviors", "Demographics", "Definitions"]
    assert wb["Definitions"].max_row > 5
    assert "synthetic" in str(wb["Summary"]["B7"].value).lower()

    r = viewer.get(
        f"/api/v1/reports/{TOTAL}/export", params={"format": "pptx", "segment": "brand_loyalists"}
    )
    assert r.status_code == 200
    prs = Presentation(io.BytesIO(r.content))
    assert len(prs.slides) >= 6
    texts = " ".join(sh.text_frame.text for s in prs.slides for sh in s.shapes if sh.has_text_frame)
    assert "Brand Loyalists" in texts and "AI recommendations" in texts
    assert sum(1 for s in prs.slides for sh in s.shapes if sh.has_chart) >= 2


def test_export_validation_and_audit(viewer, client):
    assert viewer.get(f"/api/v1/reports/{PEAK}/export", params={"format": "pdf"}).status_code == 422
    r = viewer.get(f"/api/v1/reports/{PEAK}/export", params={"segment": "value_conscious"})
    assert r.status_code == 404


# ------------------------------------------------------------------------------ activation


def test_activation_flow(operator):
    from app.api.routes_activation import match_rate

    integrations = {i["key"]: i for i in operator.get("/api/v1/integrations").json()}
    off = next(k for k, i in integrations.items() if not i["enabled"])
    body = {"integration": off, "report": PEAK, "segment": "digital_first"}
    assert operator.post("/api/v1/activations", json=body).status_code == 409

    assert operator.patch(f"/api/v1/integrations/{off}", json={"enabled": True}).json()["enabled"]
    r = operator.post("/api/v1/activations", json=body)
    assert r.status_code == 201, r.text
    a = r.json()
    assert a["status"] == "queued"
    assert a["matched"] == round(a["audience_size"] * match_rate(off, "digital_first"))
    assert 0.55 <= a["match_rate"] <= 0.85
    assert operator.get("/api/v1/activations").json()[0]["id"] == a["id"]
    assert operator.get("/api/v1/integrations").json() and any(
        i["last_export_at"] for i in operator.get("/api/v1/integrations").json()
    )

    log = operator.get("/api/v1/audit-log", params={"action": "activation"}).json()
    assert {e["result"] for e in log} == {"success", "failure"}
    assert operator.patch(f"/api/v1/integrations/{off}", json={"enabled": False}).status_code == 200
    bad = {"integration": "signalpath_social", "report": PEAK, "segment": "value_conscious"}
    assert operator.post("/api/v1/activations", json=bad).status_code == 404


def test_status_advances_with_time():
    from app.api.routes_activation import status_of

    now = datetime.now(UTC)
    assert status_of(now, now) == "queued"
    assert status_of(now - timedelta(seconds=5), now) == "processing"
    assert status_of(now - timedelta(minutes=1), now) == "delivered"


def test_roles_matrix_matches_enforcement(viewer):
    from app.auth.permissions import capabilities_for

    body = viewer.get("/api/v1/auth/roles").json()
    for role in body["roles"]:
        assert set(role["capabilities"]) == {c.value for c in capabilities_for(role["key"])}
