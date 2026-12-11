"""
API tests. Endpoints that hit PostgreSQL are skipped when the database is unreachable.
Run against a migrated database (see README): pytest -q
"""

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from main import app
from services.search_service import database_ok

KEY = {"X-Internal-Api-Key": get_settings().search_service_api_key}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_rejects_missing_api_key(client):
    assert client.get("/internal/search", params={"q": "0442"}).status_code == 401


def test_rejects_wrong_api_key(client):
    r = client.get("/internal/search", params={"q": "0442"}, headers={"X-Internal-Api-Key": "x" * 32})
    assert r.status_code == 401


def test_invalid_query_returns_400(client):
    r = client.get("/internal/search", params={"q": "<script>"}, headers=KEY)
    assert r.status_code == 400


def test_too_short_query_returns_400(client):
    r = client.get("/internal/search", params={"q": "04"}, headers=KEY)
    assert r.status_code == 400


requires_db = pytest.mark.skipif(not database_ok(), reason="PostgreSQL not reachable")


@requires_db
def test_search_response_shape(client):
    r = client.get("/internal/search", params={"q": "000", "page": 1, "page_size": 5}, headers=KEY)
    assert r.status_code == 200
    body = r.json()
    for key in ("query", "normalizedQuery", "exactMatch", "total", "page", "pageSize", "totalPages", "results"):
        assert key in body
    assert body["pageSize"] == 5


@requires_db
def test_suggest_invalid_returns_empty(client):
    r = client.get("/internal/suggest", params={"q": "x"}, headers=KEY)
    assert r.status_code == 200
    assert r.json()["suggestions"] == []


@requires_db
def test_health(client):
    assert client.get("/internal/health", headers=KEY).json()["database"] == "ok"


@requires_db
def test_name_search(client):
    r = client.get("/internal/search", params={"q": "office"}, headers=KEY)
    assert r.status_code == 200
    body = r.json()
    assert all(x["matchType"] == "name" for x in body["results"])
