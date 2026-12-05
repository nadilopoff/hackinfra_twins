import json

from fastapi.testclient import TestClient

from backend.app import contract as C
from backend.app.engine import simulate as S
from backend.app.engine.ctm import run
from backend.app.engine.phases import build_phase
from backend.app.main import app
from backend.app.presets import PRESETS, preset_request

client = TestClient(app)
REQ = preset_request("preset3_nudocero_refuerzo")


def test_conservation_all_phases():
    for ph in C.PHASES:
        o = run(build_phase(REQ, ph), REQ.seed, 3600)
        assert abs(o.generated - (o.completed_cars + o.completed_trucks + o.pending)) < 1e-6
        assert len(o.frames) == 61


def test_engine_compare_valid_and_deterministic():
    S._run_cached.cache_clear()
    a = S.compare(REQ)
    S._run_cached.cache_clear()
    b = S.compare(REQ)
    ja, jb = json.dumps(C.dump(a), sort_keys=True), json.dumps(C.dump(b), sort_keys=True)
    assert ja == jb
    assert a.reproducibleHash == b.reproducibleHash
    assert "NaN" not in ja and "Infinity" not in ja
    C.CompareSimulationResponse.model_validate_json(ja)
    assert [f.tSec for f in a.phases.base.frames] == [60 * k for k in range(61)]


def test_seed_changes_output():
    other = REQ.model_copy(update={"seed": 7})
    assert S.request_hash(other) != S.request_hash(REQ)
    o1 = run(build_phase(REQ, "base"), 42, 3600)
    o2 = run(build_phase(other, "base"), 7, 3600)
    assert o1.generated != o2.generated


def test_api_compare_deterministic_and_contract():
    body = PRESETS["preset1_acceso_sin_desaceleracion"]["request"]
    r1 = client.post("/api/simulate/compare", json=body).json()
    r2 = client.post("/api/simulate/compare", json=body).json()
    r1.pop("computeTimeMs"), r2.pop("computeTimeMs")
    assert r1 == r2
    assert "phase" not in r1["request"]
    C.CompareSimulationResponse.model_validate({**r1, "computeTimeMs": 0})


def test_api_simulate_base_from_ctm():
    body = {**PRESETS["preset3_nudocero_refuerzo"]["request"], "phase": "base"}
    r = client.post("/api/simulate", json=body)
    assert r.status_code == 200
    res = C.SinglePhaseResult.model_validate(r.json())
    assert res.phase == "base" and len(res.frames) == 61
    ids = {f["id"] for f in client.get("/api/network").json()["features"] if f["geometry"]["type"] == "LineString"}
    assert {e.edgeId for e in res.frames[-1].edges} <= ids


def test_api_other_endpoints():
    assert client.get("/api/health").json()["status"] == "ok"
    C.GroundTruthResponse.model_validate(client.get("/api/ground-truth").json())
    C.OptimizeResponse.model_validate(client.post("/api/optimize", json={"demandProfile": {"carsPerHour": 2400, "trucksPerHour": 380, "horizonSec": 3600}}).json())
    C.WhatIfResponse.model_validate(client.post("/api/what-if", json={"text": "obra diurna de 10 meses"}).json())
    C.FichaResponse.model_validate(client.post("/api/ficha", json=PRESETS["preset3_nudocero_refuerzo"]["request"]).json())
    assert client.post("/api/simulate", json=PRESETS["preset3_nudocero_refuerzo"]["request"]).status_code == 422
