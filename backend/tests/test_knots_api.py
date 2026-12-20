"""End-to-end integration and security tests for /api/knots/* FastAPI router."""
from __future__ import annotations

import math
from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.knots import KnotSpec, build_knot_network
from backend.app.main import app

client = TestClient(app)

OSM_FIXTURE_REL = "backend/tests/fixtures/osm_cortijo_main.osm"
OSM_FIXTURE_ABS = Path(__file__).resolve().parent / "fixtures" / "osm_cortijo_main.osm"


def test_knots_templates_and_simulate_endpoint():
    r_tpl = client.get("/api/knots/templates")
    assert r_tpl.status_code == 200
    templates = r_tpl.json()["templates"]
    by_id = {t["id"]: t for t in templates}
    assert "cruce-chicureo" in by_id
    assert "cd-lo-aguirre" in by_id

    spec = dict(by_id["cruce-chicureo"]["spec"])
    spec["horizonSec"] = 600.0

    r_sim = client.post(
        "/api/knots/simulate",
        json={"spec": spec, "selectedInterventions": ["base_mitigation"], "useReinforcement": True},
    )
    assert r_sim.status_code == 200
    body = r_sim.json()
    assert body["networkSummary"]["edgeCount"] > 0
    assert body["networkSummary"]["corridorCount"] > 0
    assert body["scenario"]["kpis"]["base"]["avgDelaySec"] > 0.0
    assert math.isfinite(body["scenario"]["postAvgDelaySec"])
    assert "movedCongestion" in body["scenario"]["spillback"]


def test_knots_calibrate_optimize_sequence_sensitivity_endpoints():
    base_spec = {
        "id": "cortijo_api_test",
        "name": "Cortijo API Test",
        "bbox": [-70.7000, -33.3725, -70.6915, -33.3648],
        "osmPath": OSM_FIXTURE_REL,
        "dtSec": 5.0,
        "seed": 42,
        "horizonSec": 600.0,
        "horizonMonths": 24,
    }
    net = build_knot_network(OSM_FIXTURE_ABS, KnotSpec.model_validate(base_spec))
    roads = [e for e in net["edges"] if e["role"] == "road"]
    assert len(roads) >= 2
    e0, e1 = roads[0]["id"], roads[1]["id"]

    spec_with_opts = {
        **base_spec,
        "interventions": [
            {
                "id": "quick_green",
                "name": "Ajuste semafórico",
                "requiresRoadWorks": False,
                "implementationMonths": 2.0,
                "actions": [{"type": "adaptive_signals"}],
            },
            {
                "id": "add_lane",
                "name": "Pista adicional",
                "requiresRoadWorks": True,
                "implementationMonths": 6.0,
                "actions": [{"type": "capacity", "addLanes": 1, "edges": {"ids": [e0]}}],
            },
        ],
        "constructionStages": [
            {
                "id": "st1",
                "name": "Obra pista",
                "startMonth": 0.0,
                "durationMonths": 6.0,
                "works": [{"edges": {"ids": [e0]}, "closedLanes": 1}],
                "reinforcement": {"nightWorkOnly": True},
            }
        ],
    }

    # 1. /calibrate with CSV text
    csv_text = f"arco;flujo_veh_h\n{e0};900\n{e1};650\n"
    r_cal = client.post(
        "/api/knots/calibrate",
        json={"spec": base_spec, "csvText": csv_text, "maxEvals": 12, "horizonSec": 600.0},
    )
    assert r_cal.status_code == 200
    cal = r_cal.json()
    assert cal["before"]["matchedCount"] == 2
    assert cal["after"]["matchedCount"] == 2
    assert len(cal["calibrationHash"]) == 64
    assert cal["calibratedSpec"]["calibrationLevel"] in ("calibrated", "semi_calibrated")

    # 2. /optimize
    r_opt = client.post("/api/knots/optimize", json={"spec": spec_with_opts})
    assert r_opt.status_code == 200
    opt = r_opt.json()
    assert opt["evaluatedCount"] >= 4
    assert all(c["movedCongestion"] is False for c in opt["paretoCandidates"])

    # 3. /sequence
    r_seq = client.post("/api/knots/sequence", json={"spec": spec_with_opts, "useReinforcement": True})
    assert r_seq.status_code == 200
    seq = r_seq.json()
    assert len(seq["paths"]) == 3
    for p in seq["paths"]:
        assert len(p["monthlyCurve"]) == 25
        assert all(math.isfinite(pt["netHours"]) for pt in p["monthlyCurve"])

    # 4. /sensitivity
    r_sens = client.post(
        "/api/knots/sensitivity",
        json={
            "spec": spec_with_opts,
            "selectedInterventions": ["quick_green", "add_lane"],
            "seeds": [7, 42],
            "demandMultipliers": [0.9, 1.0],
        },
    )
    assert r_sens.status_code == 200
    sens = r_sens.json()
    assert sens["runCount"] == 3
    assert 0.0 <= sens["verdictStabilityPct"] <= 100.0


def test_knots_api_security_path_traversal_and_dos_bounds():
    bad_spec = {"id": "sec", "name": "Sec", "osmPath": "../../etc/passwd", "horizonSec": 600.0}
    assert client.post("/api/knots/simulate", json={"spec": bad_spec}).status_code == 400

    bad_py = {"id": "sec", "name": "Sec", "osmPath": "backend/app/main.py", "horizonSec": 600.0}
    assert client.post("/api/knots/simulate", json={"spec": bad_py}).status_code == 400

    # Valid InterventionOptionSpec objects, 9 interventions -> hits our explicit 422 anti-DoS cap
    nine_opts = [{"id": f"opt_{i}", "name": f"Opt {i}", "actions": []} for i in range(9)]
    r_dos = client.post(
        "/api/knots/optimize",
        json={"spec": {"id": "dos", "name": "DoS", "osmPath": OSM_FIXTURE_REL, "interventions": nine_opts}},
    )
    assert r_dos.status_code == 422
    assert "8" in r_dos.json()["detail"]

    # Excessive horizonSec -> 422
    r_hor = client.post(
        "/api/knots/simulate",
        json={"spec": {"id": "hor", "name": "Hor", "osmPath": OSM_FIXTURE_REL, "horizonSec": 20000.0}},
    )
    assert r_hor.status_code == 422

    # Calibrate with neither csvText nor observations -> 422
    r_empty = client.post(
        "/api/knots/calibrate",
        json={"spec": {"id": "cal", "name": "Cal", "osmPath": OSM_FIXTURE_REL, "horizonSec": 600.0}},
    )
    assert r_empty.status_code == 422

    # Oversized or inverted bbox -> 422
    r_big_bbox = client.post(
        "/api/knots/network",
        json={"spec": {"id": "big", "name": "Big", "bbox": [-70.9, -33.6, -70.5, -33.2]}},
    )
    assert r_big_bbox.status_code == 422
    r_inv_bbox = client.post(
        "/api/knots/network",
        json={"spec": {"id": "inv", "name": "Inv", "bbox": [-70.6, -33.3, -70.7, -33.4]}},
    )
    assert r_inv_bbox.status_code == 422
