"""Constructor genérico de gemelos exploratorios (backend/app/cases): corre, es determinista y no produce NaN."""
import json
import math
from pathlib import Path

import pytest

from backend.app.cases import EXPLORATORY_LABEL, build_network, build_phase_params, run_case
from backend.app.contract import PHASES
from backend.app.engine.ctm import run

OSM = Path(__file__).parent / "fixtures" / "osm_cortijo_main.osm"  # recorte del .osm cacheado de El Cortijo (vías principales)

SPEC = {
    "id": "test_cortijo_bbox",
    "name": "Prueba exploratoria (bbox El Cortijo)",
    "bbox": [-70.7000, -33.3725, -70.6915, -33.3648],
    "audit": {
        "corridors": ["Avenida Américo Vespucio", "Autopista Vespucio Norte", "Avenida Presidente Eduardo Frei Montalva", "enlaces", "polo"],
        "targets": ["Avenida Américo Vespucio"],
    },
    "pole": {"name": "Polo de prueba", "location": [-70.6955, -33.3672], "inVehPerHour": 400, "outVehPerHour": 300, "gateCapacityPceS": 0.12},
    "construction": {
        "durationMonths": 6,
        "works": [{"edges": {"corridor": "Avenida Américo Vespucio", "near": [-70.6955, -33.3665], "radiusM": 200}, "closedLanes": 1}],
        "reinforcement": {"nightWorkOnly": True, "truckOffPeakShiftPct": 30},
    },
    "intervention": {"actions": [
        {"type": "new_edge", "id": "acceso_directo", "from": [-70.6985, -33.3660], "to": "pole", "lanes": 1, "freeFlowKmh": 40, "poleShare": 0.5},
        {"type": "pole_gate", "capPceS": 0.3},
    ]},
}


@pytest.fixture(scope="module")
def result():
    return run_case(SPEC, osm_path=OSM)


def _finite(x):
    if isinstance(x, float):
        assert math.isfinite(x), x
    elif isinstance(x, dict):
        for v in x.values():
            _finite(v)
    elif isinstance(x, list):
        for v in x:
            _finite(v)


def test_network_from_osm():
    net = build_network(OSM, SPEC)
    roles = {e["role"] for e in net["edges"]}
    assert {"road", "source", "sink", "pole_in", "pole_out"} <= roles
    ids = [e["id"] for e in net["edges"]]
    assert len(ids) == len(set(ids))
    assert any(e["proposedOnly"] for e in net["edges"])
    assert all(len(e["coordinates"]) >= 2 and e["lanes"] >= 1 for e in net["edges"])


def test_phase_params_conserve_vehicles():
    net = build_network(OSM, SPEC)
    for ph in PHASES:
        pp, _ = build_phase_params(net, SPEC, ph)
        for outs in pp.turn_cars.values():
            assert abs(sum(outs.values()) - 1) < 1e-9
        o = run(pp, 42, 1800)
        assert abs(o.generated - (o.completed_cars + o.completed_trucks + o.pending)) < 1e-6


def test_runs_and_labels(result):
    assert result["case"]["label"] == EXPLORATORY_LABEL and result["case"]["exploratory"] is True
    assert set(result["phases"]) == set(PHASES)
    assert all(a["verified"] is False for a in result["assumptions"])
    for ph in PHASES:
        k = result["phases"][ph]["kpis"]
        assert k["completedTrips"] > 0 and k["avgDelaySec"] >= 0
        assert set(result["phases"][ph]["edges"]) <= {e["id"] for e in result["network"]["edges"]}
    assert "acceso_directo" in result["phases"]["post_construction"]["edges"]
    assert "acceso_directo" not in result["phases"]["base"]["edges"]
    assert result["phases"]["construction_raw"]["kpis"]["avgDelaySec"] > result["phases"]["base"]["kpis"]["avgDelaySec"]
    assert isinstance(result["phases"]["post_construction"]["spillback"]["movedCongestion"], bool)
    assert len(result["personHours"]["monthlyCurve"]) == 25


def test_no_nan(result):
    _finite(result)
    s = json.dumps(result, allow_nan=False)
    assert "NaN" not in s


def test_deterministic(result):
    again = run_case(SPEC, osm_path=OSM)
    a = {k: v for k, v in result.items() if k != "computeTimeMs"}
    b = {k: v for k, v in again.items() if k != "computeTimeMs"}
    assert json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)


def test_turn_weights_ban_a_turn():
    """network.turnWeights: factor 0 prohíbe un giro (p. ej. un retorno de doble calzada) y las filas siguen sumando 1."""
    net = build_network(OSM, SPEC)
    pp0, _ = build_phase_params(net, SPEC, "base")
    i, outs = next((i, o) for i, o in pp0.turn_cars.items() if sum(1 for v in o.values() if v > 0) >= 2)
    j = max(outs, key=outs.get)
    spec = {**SPEC, "network": {"turnWeights": {i: {j: 0.0}}}}
    pp1, _ = build_phase_params(build_network(OSM, spec), spec, "base")
    assert pp1.turn_cars[i][j] == 0.0
    assert abs(sum(pp1.turn_cars[i].values()) - 1.0) < 1e-9
