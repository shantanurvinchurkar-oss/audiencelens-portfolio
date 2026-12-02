"""Phase 6: security checks that guard the whole API."""

import pytest

PUBLIC = {
    ("GET", "/health"),
    ("POST", "/api/v1/auth/login"),
    ("POST", "/api/v1/auth/demo-login"),
}


def test_every_route_requires_sign_in(anon_client):
    """Walk the app's routes: anything not on the public list must return 401 without a token."""
    from app.main import app

    checked = 0
    for route_path, ops in app.openapi()["paths"].items():
        for method in (m.upper() for m in ops):
            if (method, route_path) in PUBLIC:
                continue
            path = (
                route_path.replace("{slug}", "total-market-landscape")
                .replace("{widget_id}", "1")
                .replace("{metric_id}", "1")
                .replace("{view_id}", "1")
                .replace("{key}", "signalpath_social")
            )
            r = anon_client.request(method, path, json={})
            assert r.status_code == 401, (method, route_path, r.status_code)
            checked += 1
    assert checked > 30, checked


def test_security_headers(anon_client):
    r = anon_client.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"


def test_login_is_rate_limited(anon_client):
    from app.api.routes_auth import LOGIN_ATTEMPTS_PER_MINUTE, login_limiter

    login_limiter.reset()
    body = {"email": "viewer@audiencelens.demo", "password": "wrong-password"}
    codes = [
        anon_client.post("/api/v1/auth/login", json=body).status_code
        for _ in range(LOGIN_ATTEMPTS_PER_MINUTE + 1)
    ]
    assert codes[:-1] == [401] * LOGIN_ATTEMPTS_PER_MINUTE and codes[-1] == 429
    login_limiter.reset()


def test_production_refuses_dev_secret(monkeypatch):
    from app.core.config import Settings

    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(environment="production")
    assert Settings(environment="production", jwt_secret="x" * 40).environment == "production"


def test_errors_do_not_leak_internals(client):
    r = client.get("/api/v1/reports/does-not-exist/persona")
    assert r.status_code == 404 and set(r.json()) == {"detail"}
