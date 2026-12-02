"""Test fixtures. API tests use a separate database (TEST_DATABASE_URL) seeded with a
small synthetic dataset, so tests never touch your development data."""

import os

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from alembic import command

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://audiencelens:audiencelens@localhost:5432/audiencelens_test",
)
TEST_CONSUMERS = 2_000


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(TEST_DATABASE_URL)
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover
        pytest.skip(f"Test database not reachable ({exc}); start it with `make db`.")
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"))
    os.environ["ALEMBIC_DATABASE_URL"] = TEST_DATABASE_URL
    command.upgrade(Config("alembic.ini"), "head")

    from app.analytics.store import reset_store
    from app.synthetic.generator import generate
    from app.synthetic.seed import load

    load(engine, generate(seed=7, n_consumers=TEST_CONSUMERS))
    reset_store(engine)
    yield engine
    reset_store(None)
    engine.dispose()


@pytest.fixture(scope="session")
def anon_client(test_engine):
    from sqlalchemy.orm import sessionmaker

    from app.db import get_db
    from app.main import app

    maker = sessionmaker(bind=test_engine)

    def _db():
        s = maker()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _login(client, role):
    r = client.post("/api/v1/auth/demo-login", json={"role": role})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def auth_headers(anon_client):
    return {
        role: _login(anon_client, role)
        for role in ("brand_viewer", "analytics_consultant", "activation_operator", "administrator")
    }


@pytest.fixture()
def client(anon_client, auth_headers):
    """Client signed in as the Analytics Consultant."""
    anon_client.headers.update(auth_headers["analytics_consultant"])
    yield anon_client
    anon_client.headers.pop("Authorization", None)
