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


def test_api_simulate_phase_from_ctm():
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


def test_presets_give_expected_verdicts():
    r1 = S.compare(preset_request("preset1_acceso_sin_desaceleracion"))
    r2 = S.compare(preset_request("preset2_obra_diurna_sin_refuerzo"))
    r3 = S.compare(preset_request("preset3_nudocero_refuerzo"))
    # 1: acceso sin pista de desaceleración mueve el taco
    assert r1.phases.post_construction.spillback.movedCongestion
    # 2: post-obra excelente, colapso en obra, payback largo
    assert r2.phases.post_construction.kpis.avgDelaySec < r2.phases.base.kpis.avgDelaySec
    assert r2.phases.construction_raw.kpis.avgDelaySec > 2 * r2.phases.base.kpis.avgDelaySec
    assert r2.payback.paybackMonthsReinforced >= 18
    # 3: cero spillback y payback mínimo
    post3 = r3.phases.post_construction.spillback
    assert not post3.movedCongestion and post3.spillbackScore == 0
    # el refuerzo derrama menos fila que la obra sin plan
    assert r3.phases.construction_reinforced.spillback.spillbackScore < r3.phases.construction_raw.spillback.spillbackScore
    assert r3.payback.paybackMonthsReinforced < 12
    assert r3.payback.paybackMonthsReinforced < r2.payback.paybackMonthsReinforced
    assert all(p.paybackMonthsReinforced <= p.paybackMonthsRaw for p in (r2.payback, r3.payback))


def test_compare_performance():
    import time
    S._run_cached.cache_clear()
    t = time.perf_counter()
    S.compare(preset_request("preset2_obra_diurna_sin_refuerzo"))
    assert (time.perf_counter() - t) < 0.6  # meta 300 ms; margen para máquinas lentas


def test_optimize_endpoint_real():
    r = client.post("/api/optimize", json={"demandProfile": {"carsPerHour": 2400, "trucksPerHour": 380, "horizonSec": 3600}})
    assert r.status_code == 200
    res = C.OptimizeResponse.model_validate(r.json())
    assert res.evaluatedCount == 192
    assert any(c.movedCongestion for c in res.paretoCandidates)  # contraejemplo incluido
    best = [c for c in res.paretoCandidates if not c.movedCongestion]
    assert best and best[0].delayDeltaPct < 0


def test_no_road_works_means_no_construction_impact():
    req = REQ.model_copy(update={"intervention": REQ.intervention.model_copy(update={"directAccessRamp": False, "decelerationLane": False})})
    r = S.compare(req)
    assert r.phases.construction_raw.kpis.avgDelaySec == r.phases.base.kpis.avgDelaySec


def test_spillback_consistency():
    """El veredicto, el score y movedCongestion no se contradicen."""
    r = preset_request("preset1_acceso_sin_desaceleracion")
    r = r.model_copy(update={"intervention": r.intervention.model_copy(update={"decelerationLane": True})})
    res = S.compare(r)
    for ph in C.PHASES:
        sp = getattr(res.phases, ph).spillback
        if sp.movedCongestion:
            assert sp.spillbackScore > 0 and sp.verdict.startswith("Movió el taco")
        if ph != "post_construction":
            assert not sp.movedCongestion
        assert "(-" not in sp.verdict.split("empeora")[-1] if "empeora" in sp.verdict else True


def test_verdicts_stable_across_seeds_and_payback_rule():
    from backend.app.engine.sensitivity import run_sensitivity
    r = run_sensitivity()
    assert all(v["verdictStableAcrossSeeds"] for v in r["summary"].values())
    for row in r["rows"]:  # sin ahorro post-obra no hay payback
        if row["delayPostSec"] >= row["delayBaseSec"]:
            assert row["paybackReinforced"] == 999
    assert client.get("/api/sensitivity").status_code == 200


def test_sequence_endpoint():
    r = client.post("/api/sequence", json=PRESETS["preset3_nudocero_refuerzo"]["request"])
    assert r.status_code == 200
    d = r.json()
    p = d["paths"]
    assert len(p["allAtOnce"]["curve"]) == 61
    # la secuencia empieza a rendir antes que hacer todo junto
    assert p["nudoceroSequence"]["firstPositiveMonth"] < p["allAtOnce"]["firstPositiveMonth"]
    assert "Con la misma demanda," in d["verdict"]
