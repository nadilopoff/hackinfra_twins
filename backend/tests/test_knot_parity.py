"""Real-knot parity, legacy adapter, and sensitivity sweep tests on cached Chilean OSM cases."""
from __future__ import annotations

import math
from pathlib import Path

from backend.app.cases.explore import load_spec, run_case
from backend.app.knots import (
    build_knot_network,
    legacy_case_to_knot_spec,
    optimize_knot,
    run_knot_scenario,
    sensitivity_knot,
    sequence_knot,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
CHICUREO_SPEC = REPO_ROOT / "backend" / "data" / "cases" / "cruce-chicureo.spec.yaml"
LO_AGUIRRE_SPEC = REPO_ROOT / "backend" / "data" / "cases" / "cd-lo-aguirre.spec.yaml"


def _resolve_osm(osm_path: str) -> Path:
    p = Path(osm_path)
    return p if p.is_absolute() else REPO_ROOT / p


def test_legacy_case_adapter_chicureo_and_lo_aguirre():
    spec_ch = legacy_case_to_knot_spec(CHICUREO_SPEC)
    spec_la = legacy_case_to_knot_spec(LO_AGUIRRE_SPEC)

    assert spec_ch.id == "cruce-chicureo"
    assert spec_ch.demandPeriods[0].maxInternalVc is None
    assert len(spec_ch.constructionStages) == 1
    ch_ids = [opt.id for opt in spec_ch.interventions]
    assert "base_mitigation" in ch_ids
    assert "verde_av_chicureo" in ch_ids
    assert "pista_av_chicureo" in ch_ids
    # Variants with extraActions must depend on base_mitigation
    by_id_ch = {opt.id: opt for opt in spec_ch.interventions}
    assert by_id_ch["verde_av_chicureo"].dependencies == ["base_mitigation"]

    assert spec_la.id == "cd-lo-aguirre"
    assert spec_la.demandPeriods[0].maxInternalVc is None
    assert spec_la.demandPeriods[0].sourceVcByClass == {"tertiary": 0.25}
    assert len(spec_la.constructionStages) == 1
    la_ids = [opt.id for opt in spec_la.interventions]
    assert "base_mitigation" in la_ids
    assert "bahia_camiones" in la_ids


def test_real_knots_run_optimize_and_sequence():
    for spec_path in (CHICUREO_SPEC, LO_AGUIRRE_SPEC):
        spec = legacy_case_to_knot_spec(spec_path).model_copy(update={"horizonSec": 900.0})
        net = build_knot_network(_resolve_osm(spec.osmPath), spec)

        sc = run_knot_scenario(net, spec, selected_interventions=["base_mitigation"])
        assert math.isfinite(sc["kpis"]["base"]["avgDelaySec"])
        assert math.isfinite(sc["postAvgDelaySec"])
        assert math.isfinite(sc["postDelayDeltaPct"])
        assert math.isfinite(sc["paybackMonths"])
        assert all(math.isfinite(pt["netHours"]) for pt in sc["personHours"]["monthlyCurve"])

        opt = optimize_knot(net, spec)
        assert opt["evaluatedCount"] >= 2
        assert opt["ctmRunsCount"] < opt["evaluatedCount"] * 3
        for cand in opt["paretoCandidates"]:
            assert cand["movedCongestion"] is False
            assert math.isfinite(cand["totalCostMClp"])
            assert math.isfinite(cand["postAvgDelaySec"])

        seq = sequence_knot(net, spec)
        assert len(seq["paths"]) == 3
        for p in seq["paths"]:
            assert len(p["monthlyCurve"]) == spec.horizonMonths + 1
            assert all(math.isfinite(pt["netHours"]) for pt in p["monthlyCurve"])
            assert math.isfinite(p["cumulativeHoursEnd"])
        assert seq["bestPath"] is not None


def test_chicureo_base_parity_vs_explore_run_case():
    spec = legacy_case_to_knot_spec(CHICUREO_SPEC).model_copy(update={"horizonSec": 900.0})
    osm_file = _resolve_osm(spec.osmPath)
    net = build_knot_network(osm_file, spec)

    sc = run_knot_scenario(net, spec, selected_interventions=["base_mitigation"])
    knot_base_delay = float(sc["kpis"]["base"]["avgDelaySec"])

    raw = load_spec(CHICUREO_SPEC)
    raw["horizonSec"] = 900
    explore_res = run_case(raw, osm_path=osm_file)
    explore_base_delay = float(explore_res["phases"]["base"]["kpis"]["avgDelaySec"])

    assert knot_base_delay > 0.0 and math.isfinite(knot_base_delay)
    assert explore_base_delay > 0.0 and math.isfinite(explore_base_delay)
    rel_diff = abs(knot_base_delay - explore_base_delay) / max(explore_base_delay, 1.0)
    assert rel_diff < 0.15, f"base delay mismatch: knot={knot_base_delay:.2f} vs explore={explore_base_delay:.2f}"


def test_sensitivity_knot_stability_and_demand_monotonicity():
    spec = legacy_case_to_knot_spec(CHICUREO_SPEC).model_copy(update={"horizonSec": 900.0})
    net = build_knot_network(_resolve_osm(spec.osmPath), spec)

    res = sensitivity_knot(
        net,
        spec,
        selected_interventions=["base_mitigation"],
        seeds=[7, 42, 99],
        demand_multipliers=[0.85, 1.0, 1.15],
    )
    assert res["runCount"] == 5
    assert 0.0 <= res["verdictStabilityPct"] <= 100.0
    assert 0.0 <= res["movedCongestionRatePct"] <= 100.0
    assert res["delayDeltaRangePct"][0] <= res["delayDeltaRangePct"][1]

    by_mult = {r["demandMultiplier"]: r for r in res["runs"] if r["seed"] == 42}
    assert 0.85 in by_mult and 1.0 in by_mult and 1.15 in by_mult
    assert by_mult[1.15]["baseAvgDelaySec"] > by_mult[0.85]["baseAvgDelaySec"]
