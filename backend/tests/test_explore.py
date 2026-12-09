"""Constructor genérico de gemelos exploratorios (backend/app/cases): corre, es determinista y no produce NaN."""
import json
import math
from pathlib import Path

import pytest

from backend.app.cases import EXPLORATORY_LABEL, build_network, build_phase_params, run_case
from backend.app.cases.explore import _base_demand, _contract, _divert, _propagate, short_edge_stats, spillback_generic
from backend.app.contract import PHASES
from backend.app.engine.ctm import run
from backend.app.engine.phases import EdgeParams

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


def test_propagate_conserves_flow_and_converges():
    """_propagate conserva el flujo total en una bifurcación Y-split y converge."""
    mock_edges = [
        EdgeParams(id="src", corridor="main", in_nudo=True, from_node="n0", to_node="n1", length_m=100, lanes=1, vfree_kmh=50, vfree_base_kmh=50),
        EdgeParams(id="m1", corridor="main", in_nudo=True, from_node="n1", to_node="n2", length_m=100, lanes=1, vfree_kmh=50, vfree_base_kmh=50),
        EdgeParams(id="m2", corridor="main", in_nudo=True, from_node="n1", to_node="n3", length_m=100, lanes=1, vfree_kmh=50, vfree_base_kmh=50),
    ]
    flows = _propagate(mock_edges, {"src": 1000.0}, {"src": {"m1": 0.7, "m2": 0.3}})
    assert flows["src"] == pytest.approx(1000.0)
    assert flows["m1"] == pytest.approx(700.0)
    assert flows["m2"] == pytest.approx(300.0)
    assert flows["m1"] + flows["m2"] == pytest.approx(1000.0)


def test_divert_sets_target_share_and_preserves_unity_sum():
    """_divert fija la fracción objetivo conservando suma 1.0 y proporción relativa."""
    turn = {"in1": {"a": 0.6, "b": 0.2, "target": 0.2}}
    _divert(turn, ["in1"], "target", 0.5)
    assert turn["in1"]["target"] == pytest.approx(0.5)
    assert sum(turn["in1"].values()) == pytest.approx(1.0)
    assert turn["in1"]["a"] / turn["in1"]["b"] == pytest.approx(3.0)

    turn_zero = {"in1": {"a": 0.0, "b": 0.0, "target": 0.2}}
    _divert(turn_zero, ["in1"], "target", 0.5)
    assert turn_zero["in1"]["target"] == pytest.approx(1.0)


def test_base_demand_scales_sources_under_max_internal_vc():
    """_base_demand escala fuentes bajo maxInternalVc sin recortar el polo generador."""
    net = build_network(OSM, SPEC)
    base_res = _base_demand(net, SPEC)
    res_low = _base_demand(net, {**SPEC, "demand": {"maxInternalVc": 0.5}})
    res_high = _base_demand(net, {**SPEC, "demand": {"maxInternalVc": 0.95}})

    assert res_low["scale"] < res_high["scale"]
    assert 0 < res_low["scale"] <= 1.0
    assert 0 < res_high["scale"] <= 1.0
    assert res_low["cars"]["pole_out"] == pytest.approx(res_high["cars"]["pole_out"])
    assert res_low["trucks"]["pole_out"] == pytest.approx(res_high["trucks"]["pole_out"])
    assert res_low["cars"]["pole_out"] == pytest.approx(base_res["cars"]["pole_out"])
    assert res_low["trucks"]["pole_out"] == pytest.approx(base_res["trucks"]["pole_out"])


def test_spillback_generic_detects_moved_and_clean_improvement():
    """spillback_generic distingue traslado de congestión vs mejora limpia."""
    corridors = [
        {"id": "c_target", "name": "Target", "targeted": True, "queueThresholdM": 300.0},
        {"id": "c_other", "name": "Other", "targeted": False, "queueThresholdM": 300.0},
    ]
    base_d = {"c_target": 100.0, "c_other": 20.0}
    base_q = {"c_target": 100.0, "c_other": 50.0}

    moved = spillback_generic("post_construction", corridors, base_d, {"c_target": 30.0, "c_other": 60.0}, {"c_target": 50.0, "c_other": 500.0}, base_q)
    assert moved["movedCongestion"] is True
    assert "Movió el taco" in moved["verdict"]

    clean = spillback_generic("post_construction", corridors, base_d, {"c_target": 30.0, "c_other": 20.0}, {"c_target": 50.0, "c_other": 50.0}, base_q)
    assert clean["movedCongestion"] is False
    assert "No movió el taco" in clean["verdict"]


def test_contract_merges_degree2_nodes_and_preserves_lane_changes():
    """_contract fusiona nodos grado 2 compatibles y preserva cambios de pistas."""
    base_edge = {
        "corridor": "c1", "corridorName": "C1", "highway": "primary",
        "freeFlowKmh": 50.0, "signal": False, "role": "road", "proposedOnly": False,
    }
    e1 = {**base_edge, "from": "A", "to": "B", "coordinates": [(0.0, 0.0), (0.001, 0.0)], "realLengthM": 100.0, "lanes": 2, "osmWayIds": [1]}
    e2 = {**base_edge, "from": "B", "to": "C", "coordinates": [(0.001, 0.0), (0.002, 0.0)], "realLengthM": 80.0, "lanes": 2, "osmWayIds": [2]}
    merged = _contract([e1, e2])
    assert len(merged) == 1
    assert merged[0]["from"] == "A" and merged[0]["to"] == "C"
    assert merged[0]["realLengthM"] == pytest.approx(180.0)

    x1 = {**base_edge, "from": "X", "to": "Y", "coordinates": [(0.0, 0.0), (0.001, 0.0)], "realLengthM": 100.0, "lanes": 1, "osmWayIds": [3]}
    x2 = {**base_edge, "from": "Y", "to": "Z", "coordinates": [(0.001, 0.0), (0.002, 0.0)], "realLengthM": 80.0, "lanes": 2, "osmWayIds": [4]}
    kept = _contract([x1, x2])
    assert len(kept) == 2


def test_short_edge_stats_reports_cfl_padding_accurately(result):
    """short_edge_stats mide con precisión arcos cortos ajustados por CFL y se expone en run_case."""
    syn_net = {
        "edges": [
            {"role": "road", "proposedOnly": False, "realLengthM": 200.0, "freeFlowKmh": 50.0},
            {"role": "road", "proposedOnly": False, "realLengthM": 20.0, "freeFlowKmh": 50.0},
            {"role": "source", "proposedOnly": False, "realLengthM": 200.0, "freeFlowKmh": 50.0},
        ]
    }
    stats = short_edge_stats(syn_net)
    assert stats["totalRoadEdges"] == 2
    assert stats["shortEdgeCount"] == 1
    assert stats["cflPaddingM"] > 45.0
    assert stats["cflPaddingPct"] > 0.0

    pad = result["network"]["cflPadding"]
    assert pad["shortEdgeCount"] >= 0
    assert pad["cflPaddingPct"] >= 0.0
