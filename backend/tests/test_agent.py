"""Velum, el agente ingeniero: Velum mockeado. Valida el espacio, descarta inválidos y las métricas vienen del motor."""
from __future__ import annotations

import pytest

from backend.app import agent
from backend.app import contract as C
from backend.app.engine.optimize import evaluate
from backend.app.integrations.llm import LLMError

GOOD = {"nightWorkOnly": True, "truckOffPeakShiftPct": 60, "tempDetourActive": False, "tempSignalsActive": True,
        "closedLanes": 1, "durationMonths": 6, "reason": "Sacar camiones de la punta y operar de noche."}


@pytest.fixture(autouse=True)
def _tmp_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(agent, "AGENT_CACHE", tmp_path / "agent")


def _fake_velum(monkeypatch, plans_by_round, conclusion="Según el gemelo, conviene el plan nocturno."):
    calls = {"n": 0}

    def chat_json(system, user, **kw):
        if system == agent.CONCLUSION_SYSTEM:
            return {"text": conclusion}
        i = calls["n"]
        calls["n"] += 1
        if i >= len(plans_by_round):
            return {"plans": []}
        p = plans_by_round[i]
        if isinstance(p, Exception):
            raise p
        return {"plans": p}

    monkeypatch.setattr(agent.velum, "chat_json", chat_json)
    return calls


def test_valida_espacio_y_descarta_invalidos(monkeypatch):
    bad = [
        {**GOOD, "truckOffPeakShiftPct": 80},          # fuera de rango (máx. 60)
        {**GOOD, "closedLanes": 3},                    # solo 1 o 2
        {**GOOD, "durationMonths": 2},                 # 4 a 12
        {"nightWorkOnly": True},                       # incompleto
        "no soy un plan",
    ]
    _fake_velum(monkeypatch, [bad + [GOOD, dict(GOOD)]], conclusion="x")
    res = agent.run_engineer("obra", True, False, rounds=1, per_round=4, use_cache=False)
    rd = res["rounds"][0]
    assert len(rd["plans"]) == 1  # solo el válido se evalúa
    whys = [d["why"] for d in rd["discarded"]]
    assert sum("fuera del espacio" in w for w in whys) == 5
    assert any("repetido" in w for w in whys)  # el duplicado no se vuelve a evaluar
    assert res["evaluatedByTwin"] == 1


def test_metricas_vienen_del_motor_y_no_de_velum(monkeypatch):
    # Velum intenta colar cifras: se ignoran (extra) y la razón con cifra inventada se omite
    liar = {**GOOD, "worksDelayDeltaPct": -99.0, "totalCostMClp": 1, "reason": "Esto baja la demora 87 % seguro."}
    _fake_velum(monkeypatch, [[liar]])
    res = agent.run_engineer("obra", True, False, rounds=1, per_round=4, use_cache=False)
    plan = res["rounds"][0]["plans"][0]
    req = C.SimulationRequest.model_validate({**_grid_request(res), "construction": plan["construction"]})
    ev = evaluate(req)
    assert plan["metrics"]["worksDelayDeltaPct"] == ev["worksDelayDeltaPct"] != -99.0
    assert plan["metrics"]["totalCostMClp"] == ev["totalCost"] != 1
    assert plan["metrics"]["postDelayDeltaPct"] == ev["postDelayDeltaPct"]
    assert "omitida" in plan["reason"]
    # la conclusión "Según el gemelo, conviene el plan nocturno." no trae cifras → pasa el control
    assert res["conclusionSource"] == "velum"


def _grid_request(res):
    from backend.app.remote import _table
    from backend.app.engine.optimize import pick
    return pick(_table(1.0), res["objective"], res["needAccess"])["winner"]["request"]


def test_mejor_que_la_grilla_con_la_clave_de_pick(monkeypatch):
    _fake_velum(monkeypatch, [[GOOD]])
    res = agent.run_engineer("obra", True, False, rounds=1, per_round=4, use_cache=False)
    g, b = res["grid"]["metrics"], res["best"]["metrics"]
    assert res["improved"] is True and res["best"]["source"] == "velum"
    assert b["worksDelayDeltaPct"] < g["worksDelayDeltaPct"] and not b["moved"]
    imp = res["improvement"]
    assert imp["metric"] == "worksDelayDeltaPct" and imp["delta"] == round(g["worksDelayDeltaPct"] - b["worksDelayDeltaPct"], 1)
    assert agent.load_cached("obra", True, False)["improved"] is True  # quedó en caché


def test_honesto_si_no_mejora_y_conclusion_con_cifra_inventada_cae_a_plantilla(monkeypatch):
    worse = {**GOOD, "nightWorkOnly": False, "truckOffPeakShiftPct": 0, "tempSignalsActive": False, "closedLanes": 2}
    _fake_velum(monkeypatch, [[worse]], conclusion="Velum superó a la grilla por 999 puntos.")
    res = agent.run_engineer("plata", True, False, rounds=1, per_round=4, use_cache=False)
    assert res["improved"] is False and res["improvement"] is None
    assert res["best"]["source"] == "grilla"
    assert res["conclusionSource"] == "plantilla" and "ningún plan" in res["conclusion"]


def test_velum_caido_no_inventa_nada(monkeypatch):
    _fake_velum(monkeypatch, [LLMError("velum: ReadTimeout"), LLMError("velum: ReadTimeout")])
    res = agent.run_engineer("taco", True, False, rounds=2, per_round=4, use_cache=False)
    assert res["status"] == "velum_unavailable" and res["improved"] is False
    assert res["best"]["source"] == "grilla"
    assert agent.load_cached("taco", True, False) is None  # una corrida fallida no se cachea


def test_sin_obra_vial_no_hay_plan_que_optimizar(monkeypatch):
    calls = _fake_velum(monkeypatch, [[GOOD]])
    res = agent.run_engineer("taco", False, False, use_cache=False)
    assert res["status"] == "no_works" and res["improved"] is False and calls["n"] == 0


def test_api_engineer_y_cached(monkeypatch):
    from fastapi.testclient import TestClient
    from backend.app.main import app

    _fake_velum(monkeypatch, [[GOOD]])
    c = TestClient(app)
    r = c.post("/api/agent/engineer", json={"objective": "obra", "needAccess": True, "mall": False})
    assert r.status_code == 200 and r.json()["grid"]["metrics"]["moved"] is False
    items = c.get("/api/agent/engineer/cached").json()["items"]
    assert any(i["objective"] == "obra" and i["needAccess"] for i in items)
