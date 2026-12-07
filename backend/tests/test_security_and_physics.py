"""Pruebas de regresión OWASP/Seguridad y física del motor (postmortem P0)."""
from __future__ import annotations

import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from backend.app import remote, security, whatsapp
from backend.app.config import A
from backend.app.engine import phases, simulate
from backend.app.main import app
from backend.app.presets import PRESETS, preset_request

client = TestClient(app)


@pytest.fixture(autouse=True)
def _clean_security_state(monkeypatch):
    security.reset_rate_limits()
    monkeypatch.delenv("NUD0_API_KEY", raising=False)
    monkeypatch.delenv("NUD0_DISABLE_RATE_LIMIT", raising=False)
    yield
    security.reset_rate_limits()


# ---------- 1. Física: truckOffPeakShiftPct nunca borra camiones de paso ----------
def test_truck_off_peak_shift_never_alters_background_highway_trucks():
    """El tráfico de paso de autopistas (backgroundTrucksPerHour) debe ser idéntico en base y obra reforzada."""
    base_req = preset_request("preset3_nudocero_refuerzo")
    a = A()
    bg_t = a.demand.backgroundTrucksPerHour

    for shift in (0, 35, 60):
        req = base_req.model_copy(
            update={"construction": base_req.construction.model_copy(update={"truckOffPeakShiftPct": shift})}
        )
        pp_base = phases.build_phase(req, "base")
        pp_rei = phases.build_phase(req, "construction_reinforced")

        # La reducción total de camiones entre base y reforzada NO puede superar los camiones propios del polo (trucksPerHour * shift%)
        tot_base = sum(pp_base.trucks_per_hour.values())
        tot_rei = sum(pp_rei.trucks_per_hour.values())
        expected_drop = req.demandProfile.trucksPerHour * (shift / 100.0)
        assert abs((tot_base - tot_rei) - expected_drop) < 1e-6

        # Ningún arco puede perder más camiones que su cuota propia del polo (sourceShareTrucks * trucksPerHour)
        for edge_id, bg_val in bg_t.items():
            assert pp_rei.trucks_per_hour[edge_id] >= bg_val - 1e-6


def test_construction_reinforced_does_not_beat_base_delay_with_closed_lanes():
    """Con pistas cerradas y obra activa, la demora en obra reforzada no debe caer mágicamente bajo la línea base."""
    req = preset_request("preset3_nudocero_refuerzo")
    res = simulate.compare(req)
    assert res.phases.construction_reinforced.kpis.avgDelaySec >= res.phases.base.kpis.avgDelaySec
    assert res.payback.constructionLostHoursReinforced > 50_000
    assert 1.0 < res.payback.paybackMonthsReinforced < 18.0


# ---------- 2. OWASP A02/A05: CORS estricto y cabeceras de seguridad ----------
def test_cors_blocks_arbitrary_vercel_subdomains_and_allows_prod():
    evil = client.options(
        "/api/health",
        headers={"Origin": "https://evil-attacker.vercel.app", "Access-Control-Request-Method": "GET"},
    )
    assert evil.headers.get("access-control-allow-origin") is None

    good = client.options(
        "/api/health",
        headers={"Origin": "https://nudocero-web.vercel.app", "Access-Control-Request-Method": "GET"},
    )
    assert good.headers.get("access-control-allow-origin") == "https://nudocero-web.vercel.app"


def test_security_headers_and_minimal_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert r.headers.get("x-request-id")
    assert r.headers.get("cache-control") == "no-store"
    body = r.json()
    assert body["status"] == "ok"
    # No debe filtrar nombres exactos de variables de entorno ni listados internos de disco/Redis
    assert "cache" not in body
    assert "remoteStore" not in body
    assert all(isinstance(v, bool) for v in body["keys"].values())


# ---------- 3. OWASP A05/A10: Validación estricta de inputs y bloqueo de DoS ----------
@pytest.mark.parametrize(
    "mut",
    [
        lambda b: b.update({"seed": -1}),
        lambda b: b["demandProfile"].update({"horizonSec": 36_000_000}),
        lambda b: b["demandProfile"].update({"carsPerHour": -500}),
        lambda b: b["demandProfile"].update({"peakMultiplier": 10.0}),
        lambda b: b["construction"].update({"durationMonths": -5}),
    ],
)
def test_simulate_rejects_out_of_bounds_inputs(mut):
    body = json.loads(json.dumps(PRESETS["preset3_nudocero_refuerzo"]["request"]))
    mut(body)
    r = client.post("/api/simulate/compare", json=body)
    assert r.status_code == 422


def test_what_if_and_agent_and_remote_strict_schemas():
    assert client.post("/api/what-if", json={"text": "a" * 501}).status_code == 422
    assert client.post("/api/what-if", json={"text": ""}).status_code == 422
    assert client.post("/api/agent/engineer", json={"objective": "invalido"}).status_code == 422
    assert client.post("/api/agent/engineer", json={"objective": "taco", "extra": 1}).status_code == 422

    sid = client.post("/api/remote/session").json()["sessionId"]
    assert client.post(f"/api/remote/{sid}/action", json={"type": "hack"}).status_code == 422
    assert client.post(f"/api/remote/{sid}/action", json={"type": "ask", "text": "x" * 301}).status_code == 422


# ---------- 4. OWASP A01/A05: Inyección Upstash REST bloqueada ----------
def test_remote_sid_validation_blocks_url_and_query_injection(monkeypatch):
    called = []

    def fake_post(url, **kw):
        called.append((url, kw.get("json")))
        raise AssertionError("No debe llamar a Redis con un sid inválido")

    monkeypatch.setenv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    monkeypatch.setenv("UPSTASH_REDIS_REST_TOKEN", "tok")
    monkeypatch.setattr("backend.app.remote.httpx.post", fake_post)

    assert remote.get("ABC?EX=1") is None
    assert remote.get("../info") is None
    assert client.get("/api/remote/ABC%3FEX=1").status_code == 404
    assert called == []


def test_remote_uses_json_command_array_for_upstash(monkeypatch):
    seen = []

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {"result": None}

    def fake_post(url, **kw):
        seen.append((url, kw.get("json")))
        return FakeResp()

    monkeypatch.setenv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    monkeypatch.setenv("UPSTASH_REDIS_REST_TOKEN", "tok")
    monkeypatch.setattr("backend.app.remote.httpx.post", fake_post)

    assert remote.get("AB12CD") is None
    assert seen == [("https://example.upstash.io", ["GET", "nudocero:remote:AB12CD"])]


# ---------- 5. OWASP A01/A04/A10: WhatsApp webhook hardening ----------
def _sign(raw: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()


def test_whatsapp_rejects_missing_phone_id_and_oversized_batch(monkeypatch):
    monkeypatch.setenv("KAPSO_WEBHOOK_SECRET", "s3cr3t")
    monkeypatch.setenv("KAPSO_PHONE_NUMBER_ID", "999")

    # Missing phone_number_id must NOT bypass filter
    ev = {"message": {"id": "wamid.SEC1", "type": "text", "from": "56900000000", "text": {"body": "hola"},
                      "kapso": {"direction": "inbound"}}}
    raw = json.dumps(ev).encode()
    r = client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": _sign(raw, "s3cr3t")})
    assert r.status_code == 200 and r.json()["results"] == ["otro-numero"]

    # Oversized batch > 20 rejected
    big_batch = json.dumps({"data": [ev] * 25}).encode()
    r_batch = client.post("/api/whatsapp/webhook", content=big_batch, headers={"X-Webhook-Signature": _sign(big_batch, "s3cr3t")})
    assert r_batch.status_code == 400

    # Keyed HMAC phone hash differs from unsalted SHA-256
    assert whatsapp._phone_key("56912345678") != "nud0:wa:last:" + hashlib.sha256(b"56912345678").hexdigest()[:16]


# ---------- 6. OWASP A10: Sin fallback silencioso HTTP 200 con datos erróneos ----------
def test_optimize_custom_demand_fails_explicitly_with_503(monkeypatch):
    def boom(_body_json: str):
        raise RuntimeError("ctm error")

    monkeypatch.setattr("backend.app.main._optimize_cached", boom)
    r = client.post("/api/optimize", json={"demandProfile": {"carsPerHour": 3100, "trucksPerHour": 450, "horizonSec": 3600}})
    assert r.status_code == 503


# ---------- 7. Rate limiting + API Key guard opcional ----------
def test_rate_limit_blocks_abuse_with_429():
    for _ in range(15):
        assert client.post("/api/remote/session").status_code == 200
    r = client.post("/api/remote/session")
    assert r.status_code == 429
    assert int(r.headers["retry-after"]) >= 1


def test_optional_api_key_protects_expensive_endpoints(monkeypatch):
    monkeypatch.setenv("NUD0_API_KEY", "top-secret-key")
    assert client.post("/api/what-if", json={"text": "obra de 10 meses"}).status_code == 401
    ok = client.post("/api/what-if", json={"text": "obra de 10 meses"}, headers={"X-API-Key": "top-secret-key"})
    assert ok.status_code == 200
