"""Tests for conflicting traffic-signal phase groups and configurable dt_sec in CTM."""
from __future__ import annotations

import math

import pytest

from backend.app.engine.ctm import run
from backend.app.engine.phases import (
    EdgeParams,
    NodeSignalPlan,
    PhaseParams,
    SignalPhaseGroup,
    build_phase,
)
from backend.app.presets import preset_request


def test_el_cortijo_parity_unchanged():
    """El Cortijo keeps identical deterministic behavior when dt_sec=None and signal_plans=None."""
    req = preset_request("preset3_nudocero_refuerzo")
    pp_base = build_phase(req, "base")
    pp_post = build_phase(req, "post_construction")

    assert pp_base.dt_sec is None
    assert pp_base.signal_plans is None
    assert pp_post.dt_sec is None
    assert pp_post.signal_plans is None

    res_base_1 = run(pp_base, seed=42, horizon_sec=1800)
    res_base_2 = run(pp_base, seed=42, horizon_sec=1800)
    res_post = run(pp_post, seed=42, horizon_sec=1800)

    assert res_base_1.completed_cars == pytest.approx(res_base_2.completed_cars, abs=1e-9)
    assert abs(res_base_1.generated - (res_base_1.completed_cars + res_base_1.completed_trucks + res_base_1.pending)) < 1e-6
    assert abs(res_post.generated - (res_post.completed_cars + res_post.completed_trucks + res_post.pending)) < 1e-6
    assert math.isfinite(res_base_1.completed_cars)
    assert math.isfinite(res_post.completed_cars)


def _four_way_edges() -> list[EdgeParams]:
    return [
        EdgeParams(id="ns_in", corridor="ns", in_nudo=True, from_node="ext_n", to_node="hub", length_m=150.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=False),
        EdgeParams(id="ns_out", corridor="ns", in_nudo=True, from_node="hub", to_node="ext_s", length_m=150.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=False),
        EdgeParams(id="ew_in", corridor="ew", in_nudo=True, from_node="ext_e", to_node="hub", length_m=150.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=False),
        EdgeParams(id="ew_out", corridor="ew", in_nudo=True, from_node="hub", to_node="ext_w", length_m=150.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=False),
    ]


def test_conflicting_signal_phases_conserve_budget_and_trade_off():
    """Conflicting phase groups enforce intergreen budget and trade off green adaptively."""
    turns = {"ns_in": {"ns_out": 1.0}, "ew_in": {"ew_out": 1.0}}

    # 1. Fixed mode: green_shares 0.7 + 0.5 = 1.2 > budget 0.9 -> normalized to 0.525 and 0.375
    plan_over = NodeSignalPlan(
        node_id="hub",
        cycle_sec=90.0,
        intergreen_sec=9.0,
        phases=[
            SignalPhaseGroup(edges=["ns_in"], green_share=0.7, min_green=0.2, max_green=0.7),
            SignalPhaseGroup(edges=["ew_in"], green_share=0.5, min_green=0.2, max_green=0.7),
        ],
    )
    plan_exact = NodeSignalPlan(
        node_id="hub",
        cycle_sec=90.0,
        intergreen_sec=9.0,
        phases=[
            SignalPhaseGroup(edges=["ns_in"], green_share=0.525, min_green=0.2, max_green=0.7),
            SignalPhaseGroup(edges=["ew_in"], green_share=0.375, min_green=0.2, max_green=0.7),
        ],
    )
    pp_over = PhaseParams(
        edges=_four_way_edges(),
        cars_per_hour={"ns_in": 1200.0, "ew_in": 900.0},
        trucks_per_hour={"ns_in": 0.0, "ew_in": 0.0},
        turn_cars=turns,
        turn_trucks=turns,
        adaptive_signals=False,
        signal_plans={"hub": plan_over},
    )
    pp_exact = PhaseParams(
        edges=_four_way_edges(),
        cars_per_hour={"ns_in": 1200.0, "ew_in": 900.0},
        trucks_per_hour={"ns_in": 0.0, "ew_in": 0.0},
        turn_cars=turns,
        turn_trucks=turns,
        adaptive_signals=False,
        signal_plans={"hub": plan_exact},
    )
    res_over = run(pp_over, seed=42, horizon_sec=1800)
    res_exact = run(pp_exact, seed=42, horizon_sec=1800)
    assert res_over.completed_cars == pytest.approx(res_exact.completed_cars, abs=1e-6)
    assert res_over.corridor_excess_s["ew"] == pytest.approx(res_exact.corridor_excess_s["ew"], abs=1e-6)

    # 2. Adaptive mode: raising NS demand from 200 to 1400 veh/h takes green away from EW
    pp_low_ns = PhaseParams(
        edges=_four_way_edges(),
        cars_per_hour={"ns_in": 200.0, "ew_in": 700.0},
        trucks_per_hour={"ns_in": 0.0, "ew_in": 0.0},
        turn_cars=turns,
        turn_trucks=turns,
        adaptive_signals=True,
        signal_plans={"hub": plan_over},
    )
    pp_high_ns = PhaseParams(
        edges=_four_way_edges(),
        cars_per_hour={"ns_in": 1400.0, "ew_in": 700.0},
        trucks_per_hour={"ns_in": 0.0, "ew_in": 0.0},
        turn_cars=turns,
        turn_trucks=turns,
        adaptive_signals=True,
        signal_plans={"hub": plan_over},
    )
    res_low = run(pp_low_ns, seed=42, horizon_sec=1800)
    res_high = run(pp_high_ns, seed=42, horizon_sec=1800)

    ew_delay_low = res_low.corridor_excess_s["ew"] / max(1.0, res_low.corridor_served["ew"])
    ew_delay_high = res_high.corridor_excess_s["ew"] / max(1.0, res_high.corridor_served["ew"])
    assert ew_delay_high > ew_delay_low * 1.05


def test_configurable_dt_sec_conserves_vehicles_and_reduces_short_edge_clipping():
    """Smaller dt_sec preserves conservation and avoids artificial CFL speed clipping on short urban links."""
    def make_edges() -> list[EdgeParams]:
        return [
            EdgeParams(id="e1", corridor="urban", in_nudo=True, from_node="n0", to_node="n1", length_m=30.0, lanes=2, vfree_kmh=50.0, vfree_base_kmh=50.0),
            EdgeParams(id="e2", corridor="urban", in_nudo=True, from_node="n1", to_node="n2", length_m=30.0, lanes=2, vfree_kmh=50.0, vfree_base_kmh=50.0),
        ]

    results = {}
    for dt_sec in (2.0, 2.5, 5.0):
        pp = PhaseParams(
            edges=make_edges(),
            cars_per_hour={"e1": 1000.0},
            trucks_per_hour={"e1": 0.0},
            turn_cars={"e1": {"e2": 1.0}},
            turn_trucks={"e1": {"e2": 1.0}},
            dt_sec=dt_sec,
        )
        res = run(pp, seed=42, horizon_sec=1800)
        results[dt_sec] = res
        assert abs(res.generated - (res.completed_cars + res.completed_trucks + res.pending)) < 1e-6
        assert len(res.frames) > 1
        assert all(math.isfinite(t) for t, _ in res.frames)

    # At dt=5.0, a 30m link is clipped to 30/5 = 6 m/s (21.6 km/h) instead of 50 km/h, so dt=2.0 moves more cars
    assert results[2.0].completed_cars > results[5.0].completed_cars


def test_invalid_dt_sec_raises():
    """Non-positive or non-finite dt_sec must raise ValueError."""
    edge = EdgeParams(id="e1", corridor="urban", in_nudo=True, from_node="n0", to_node="n1", length_m=40.0, lanes=2, vfree_kmh=50.0, vfree_base_kmh=50.0)
    for bad_dt in (0.0, -2.0, float("nan")):
        pp = PhaseParams(
            edges=[edge],
            cars_per_hour={"e1": 500.0},
            trucks_per_hour={"e1": 0.0},
            turn_cars={},
            turn_trucks={},
            dt_sec=bad_dt,
        )
        with pytest.raises(ValueError, match="dt_sec"):
            run(pp, seed=42, horizon_sec=600)
