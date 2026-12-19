"""Strict unit & integration tests for KnotEngine (cost estimator, Pareto optimizer, sequencing)."""
from __future__ import annotations

import math
from pathlib import Path

import pytest

from backend.app.knots import (
    ConstructionStageSpec,
    InterventionOptionSpec,
    KnotSpec,
    ReinforcementSpec,
    WorkzoneSpec,
    build_knot_network,
    estimate_intervention_cost,
    estimate_reinforcement_cost,
    optimize_knot,
    run_knot_scenario,
    sequence_knot,
)
from backend.app.knots.engine import _feasible_intervention_subsets

OSM_FIXTURE = Path(__file__).parent / "fixtures" / "osm_cortijo_main.osm"


def test_parametric_cost_estimator_and_duration_scaling():
    net = {
        "edges": [
            {
                "id": "e_short",
                "coordinates": [[-70.65, -33.45], [-70.649, -33.45]],
                "realLengthM": 100.0,
                "lanes": 2,
                "freeFlowKmh": 60.0,
                "corridor": "c1",
                "corridorName": "Calle 1",
                "role": "road",
            },
            {
                "id": "e_long",
                "coordinates": [[-70.65, -33.45], [-70.648, -33.45]],
                "realLengthM": 200.0,
                "lanes": 2,
                "freeFlowKmh": 60.0,
                "corridor": "c2",
                "corridorName": "Calle 2",
                "role": "road",
            },
        ]
    }

    cap_short = estimate_intervention_cost(
        net,
        InterventionOptionSpec(
            id="cap_s",
            name="Capacidad corta",
            actions=[{"type": "capacity", "addLanes": 1, "edges": {"ids": ["e_short"]}}],
        ),
    )
    cap_long = estimate_intervention_cost(
        net,
        InterventionOptionSpec(
            id="cap_l",
            name="Capacidad larga",
            actions=[{"type": "capacity", "addLanes": 1, "edges": {"ids": ["e_long"]}}],
        ),
    )
    assert 0.0 < cap_short["lowMClp"] <= cap_short["midMClp"] <= cap_short["highMClp"]
    assert cap_long["midMClp"] == pytest.approx(cap_short["midMClp"] * 2.0, rel=0.02)

    for opt in (
        InterventionOptionSpec(id="new1", name="Rampa", actions=[{"type": "new_edge", "lengthM": 200.0, "lanes": 1}]),
        InterventionOptionSpec(id="sig1", name="Semáforo", actions=[{"type": "add_signal"}]),
        InterventionOptionSpec(id="adap", name="Adaptativo", actions=[{"type": "adaptive_signals"}]),
        InterventionOptionSpec(id="bay1", name="Bahía", actions=[{"type": "pole_gate"}]),
    ):
        band = estimate_intervention_cost(net, opt)
        assert 0.0 < band["lowMClp"] <= band["midMClp"] <= band["highMClp"]

    override = estimate_intervention_cost(
        net,
        InterventionOptionSpec(id="ov", name="Custom", capexRangeMClp=(300.0, 500.0)),
    )
    assert override == {"lowMClp": 300.0, "midMClp": 400.0, "highMClp": 500.0}

    # Duration scaling on Pydantic ConstructionStageSpec and dict (nightWorkOnly + truckOffPeakShiftPct scale linearly)
    st_6 = ConstructionStageSpec(
        id="s6",
        name="Etapa 6m",
        durationMonths=6.0,
        reinforcement=ReinforcementSpec(nightWorkOnly=True, truckOffPeakShiftPct=25.0),
    )
    st_12 = ConstructionStageSpec(
        id="s12",
        name="Etapa 12m",
        durationMonths=12.0,
        reinforcement=ReinforcementSpec(nightWorkOnly=True, truckOffPeakShiftPct=25.0),
    )
    c6 = estimate_reinforcement_cost(st_6)
    c12 = estimate_reinforcement_cost(st_12)
    assert c6 > 0.0
    assert c12 == pytest.approx(c6 * 2.0, rel=1e-4)
    assert estimate_reinforcement_cost(st_6.model_dump()) == pytest.approx(c6, rel=1e-6)
    assert estimate_reinforcement_cost({"durationMonths": 0.0, "reinforcement": {"nightWorkOnly": True}}) == 0.0


def test_feasible_subsets_enforces_dependencies_and_conflicts():
    options = [
        InterventionOptionSpec(id="opt1", name="Op 1", conflictsWith=["opt2"]),
        InterventionOptionSpec(id="opt2", name="Op 2", dependencies=["opt3"]),
        InterventionOptionSpec(id="opt3", name="Op 3"),
    ]
    subsets = [set(s) for s in _feasible_intervention_subsets(options)]
    # Expected valid subsets: {}, {opt1}, {opt3}, {opt1, opt3}, {opt2, opt3}
    expected = [set(), {"opt1"}, {"opt3"}, {"opt1", "opt3"}, {"opt2", "opt3"}]
    assert len(subsets) == len(expected)
    for exp in expected:
        assert exp in subsets
    for s in subsets:
        assert not ({"opt1", "opt2"} <= s)
        if "opt2" in s:
            assert "opt3" in s


def _make_real_knot_and_net():
    base_spec = KnotSpec(
        id="cortijo_engine_test",
        name="Nudo Test Cortijo",
        bbox=[-70.7000, -33.3725, -70.6915, -33.3648],
        dtSec=5.0,
        horizonSec=900.0,
        horizonMonths=24,
    )
    net = build_knot_network(OSM_FIXTURE, base_spec)
    roads = [e for e in net["edges"] if e["role"] == "road"]
    assert len(roads) >= 3
    e0, e1 = roads[0], roads[1]

    spec = base_spec.model_copy(
        update={
            "interventions": [
                InterventionOptionSpec(
                    id="quick_sig",
                    name="Semáforos adaptativos",
                    requiresRoadWorks=False,
                    implementationMonths=2.0,
                    actions=[
                        {
                            "type": "add_signal",
                            "nodeId": str(e0["to"]),
                            "cycleSec": 90.0,
                            "intergreenSec": 6.0,
                            "phases": [
                                {"id": "p1", "edges": [e0["id"]], "greenShare": 0.55},
                                {"id": "p2", "edges": [e1["id"]], "greenShare": 0.35},
                            ],
                        },
                        {"type": "adaptive_signals"},
                    ],
                ),
                InterventionOptionSpec(
                    id="lane_add",
                    name="Pista adicional",
                    requiresRoadWorks=True,
                    implementationMonths=6.0,
                    dependencies=["quick_sig"],
                    actions=[{"type": "capacity", "addLanes": 1, "edges": {"ids": [e0["id"]]}}],
                ),
                InterventionOptionSpec(
                    id="alt_lane",
                    name="Pista alternativa",
                    requiresRoadWorks=True,
                    implementationMonths=6.0,
                    conflictsWith=["lane_add"],
                    actions=[{"type": "capacity", "addLanes": 1, "edges": {"ids": [e1["id"]]}}],
                ),
            ],
            "constructionStages": [
                ConstructionStageSpec(
                    id="stage1",
                    name="Faena calzada",
                    startMonth=0.0,
                    durationMonths=6.0,
                    works=[WorkzoneSpec(edges={"ids": [e0["id"]]}, closedLanes=1)],
                    reinforcement=ReinforcementSpec(nightWorkOnly=True, tempSignalsActive=True),
                )
            ],
        }
    )
    return net, spec


def test_optimize_knot_caches_ctm_and_respects_conflicts_and_budget():
    net, spec = _make_real_knot_and_net()

    res1 = optimize_knot(net, spec)
    res2 = optimize_knot(net, spec)
    assert res1["evaluatedCount"] == res2["evaluatedCount"]
    assert res1["paretoCandidates"] == res2["paretoCandidates"]

    # 5 valid subsets: {}, {quick_sig}, {alt_lane} (x2), {quick_sig, lane_add} (x2), {quick_sig, alt_lane} (x2) -> 8 evals
    assert res1["evaluatedCount"] == 8
    # Factorized caching must run significantly fewer CTM simulations than uncached (8 * 3 = 24)
    assert res1["ctmRunsCount"] <= 10
    assert res1["best"] is not None

    for cand in res1["paretoCandidates"]:
        sel = set(cand["selectedInterventions"])
        assert not ({"lane_add", "alt_lane"} <= sel)
        if "lane_add" in sel:
            assert "quick_sig" in sel
        assert cand["movedCongestion"] is False

    # Tight budget excludes expensive road-work combinations
    tight = optimize_knot(net, spec, max_budget_mclp=200.0)
    for cand in tight["paretoCandidates"]:
        assert cand["totalCostMClp"] <= 200.0


def test_optimize_knot_hard_anti_spillback_filter(monkeypatch):
    net, spec = _make_real_knot_and_net()
    from backend.app.knots import engine as engine_mod

    real_spill = engine_mod.spillback_generic

    def fake_spill(phase, corridors, base_delay, phase_delay, queue_m, base_queue_m):
        out = real_spill(phase, corridors, base_delay, phase_delay, queue_m, base_queue_m)
        # Force movedCongestion=True whenever post_construction delay changed from base
        if phase == "post_construction" and base_delay != phase_delay:
            out = dict(out, movedCongestion=True, verdict="Movió el taco (forzado en test)")
        return out

    monkeypatch.setattr(engine_mod, "spillback_generic", fake_spill)

    res = optimize_knot(net, spec)
    assert res["discardedMovedCount"] >= 1
    for cand in res["paretoCandidates"]:
        assert cand["movedCongestion"] is False
    if res["best"] is not None:
        assert res["best"]["movedCongestion"] is False


def test_sequence_knot_compares_canonical_paths_from_ctm():
    net, spec = _make_real_knot_and_net()

    sc = run_knot_scenario(net, spec, selected_interventions=["quick_sig", "lane_add"], use_reinforcement=True)
    assert sc["personHours"]["personTripsPeakHour"] > 0.0
    assert len(sc["personHours"]["monthlyCurve"]) == spec.horizonMonths + 1
    assert all(math.isfinite(pt["netHours"]) for pt in sc["personHours"]["monthlyCurve"])

    seq = sequence_knot(net, spec)
    assert seq["horizonMonths"] == 24
    assert seq["ctmRunsCount"] >= 3
    path_ids = [p["pathId"] for p in seq["paths"]]
    assert path_ids == ["allAtOnce", "noWorksFirst", "quickWinsOnly"]

    for p in seq["paths"]:
        assert len(p["monthlyCurve"]) == 25
        assert p["monthlyCurve"][0] == {"month": 0, "netHours": 0.0}
        assert all(math.isfinite(pt["netHours"]) for pt in p["monthlyCurve"])
        assert math.isfinite(p["cumulativeHoursEnd"])

    # Quick-wins path has no construction work stages; allAtOnce runs works stages
    by_id = {p["pathId"]: p for p in seq["paths"]}
    assert len(by_id["allAtOnce"]["delaysSec"]["works"]) == 1
    assert len(by_id["quickWinsOnly"]["delaysSec"]["works"]) == 0
    assert seq["bestPath"] is not None
    assert seq["bestPath"]["cumulativeHoursEnd"] == max(p["cumulativeHoursEnd"] for p in seq["paths"])
