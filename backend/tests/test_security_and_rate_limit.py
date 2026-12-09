"""Tests unitarios de API key guard, rate limit 429 y seguridad JSON en Upstash (Spark 9f7dd22fbe, 92/100)."""
from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.remote import _redis_cmd
from backend.app.security import rate_limit, reset_rate_limits


def test_require_api_key_enforces_when_configured(monkeypatch):
    monkeypatch.setenv("NUD0_API_KEY", "secret-123")
    client = TestClient(app)
    assert client.post("/api/optimize", json={}).status_code == 401
    assert client.post("/api/optimize", headers={"X-API-Key": "wrong-key"}, json={}).status_code == 401
    assert client.post("/api/optimize", headers={"X-API-Key": "secret-123"}, json={}).status_code != 401

    monkeypatch.delenv("NUD0_API_KEY", raising=False)
    assert client.post("/api/optimize", json={}).status_code != 401


def test_rate_limit_dependency_returns_429_when_exceeded():
    reset_rate_limits()
    tiny = FastAPI()

    @tiny.get("/ping", dependencies=[Depends(rate_limit("test_rl", 2, 60))])
    def ping():
        return {"message": "pong"}

    client = TestClient(tiny)
    assert client.get("/ping").status_code == 200
    assert client.get("/ping").status_code == 200
    assert client.get("/ping").status_code == 429


def test_redis_cmd_posts_json_array_preventing_path_injection(monkeypatch):
    monkeypatch.setattr("backend.app.remote._redis", lambda: ("https://example.upstash.io", "tok"))
    captured: dict = {}

    def mock_post(url, headers, json, timeout=None):
        captured["url"] = url
        captured["json"] = json

        class MockResponse:
            def raise_for_status(self):
                pass

            def json(self):
                return {"result": "ok"}

        return MockResponse()

    monkeypatch.setattr("backend.app.remote.httpx.post", mock_post)
    _redis_cmd(["GET", "nudocero:remote:ABC123?x=1/../"])
    assert captured["url"] == "https://example.upstash.io"
    assert captured["json"] == ["GET", "nudocero:remote:ABC123?x=1/../"]
