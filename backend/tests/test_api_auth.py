def test_protected_endpoints_require_sign_in(anon_client):
    for path in (
        "/api/v1/reports",
        "/api/v1/dataset/summary",
        "/api/v1/reports/total-market-landscape/overview",
    ):
        assert anon_client.get(path).status_code == 401


def test_health_is_public(anon_client):
    assert anon_client.get("/health").status_code == 200


def test_password_login(anon_client):
    r = anon_client.post(
        "/api/v1/auth/login", json={"email": "viewer@audiencelens.demo", "password": "demo1234"}
    )
    assert r.status_code == 200
    assert r.json()["user"]["role"] == "brand_viewer"


def test_wrong_password_rejected(anon_client):
    r = anon_client.post(
        "/api/v1/auth/login", json={"email": "viewer@audiencelens.demo", "password": "nope"}
    )
    assert r.status_code == 401


def test_invalid_email_is_validated(anon_client):
    r = anon_client.post("/api/v1/auth/login", json={"email": "not-an-email", "password": "x"})
    assert r.status_code == 422


def test_tampered_token_rejected(anon_client):
    r = anon_client.get("/api/v1/auth/me", headers={"Authorization": "Bearer abc.def.ghi"})
    assert r.status_code == 401


def test_unknown_demo_role(anon_client):
    assert anon_client.post("/api/v1/auth/demo-login", json={"role": "hacker"}).status_code == 422


def test_capabilities_by_role(anon_client, auth_headers):
    caps = {
        role: set(anon_client.get("/api/v1/auth/me", headers=h).json()["capabilities"])
        for role, h in auth_headers.items()
    }
    assert "publish" not in caps["brand_viewer"]
    assert {"publish", "edit_reports", "custom_metrics"} <= caps["analytics_consultant"]
    assert {"manage_activation", "view_audit_log"} <= caps["activation_operator"]
    assert "publish" not in caps["activation_operator"]
    assert "manage_settings" in caps["administrator"]
    for c in caps.values():
        assert {"view_reports", "use_ai", "export", "share"} <= c
