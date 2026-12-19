"""Parametric CAPEX and reinforcement cost estimator for any KnotSpec.

All unit benchmarks are derived from backend/data/assumptions.yaml (never hardcoded).
"""
from __future__ import annotations

from typing import Any

from ..cases.explore import _hav, _sel_edges
from ..config import A
from .schema import ConstructionStageSpec, InterventionOptionSpec

# Reference lengths documented in assumptions.yaml -> costRanges (for unit-rate scaling)
_REF_ACCESS_RAMP_M = 506.0
_REF_DECEL_LANE_M = 307.0
_DEFAULT_ACTION_LENGTH_M = 250.0


def _polyline_length_m(coords: list[list[float]] | list[tuple[float, float]]) -> float:
    if len(coords) < 2:
        return 0.0
    return sum(_hav(p, q) for p, q in zip(coords, coords[1:]))


def _net_edges(net: dict[str, Any]) -> list[dict[str, Any]]:
    if "edges" in net and isinstance(net["edges"], list):
        return net["edges"]
    nested = net.get("network")
    if isinstance(nested, dict) and isinstance(nested.get("edges"), list):
        return nested["edges"]
    return []


def estimate_intervention_cost(
    net: dict[str, Any],
    option: InterventionOptionSpec | dict[str, Any],
) -> dict[str, float]:
    """Estimate parametric CAPEX band (low/mid/high in MM CLP) for one intervention option."""
    opt = option if isinstance(option, InterventionOptionSpec) else InterventionOptionSpec.model_validate(option)
    if opt.capexRangeMClp is not None:
        a_val, b_val = float(opt.capexRangeMClp[0]), float(opt.capexRangeMClp[1])
        low, high = min(a_val, b_val), max(a_val, b_val)
        mid = (low + high) / 2.0
        return {"lowMClp": round(low, 1), "midMClp": round(mid, 1), "highMClp": round(high, 1)}

    a = A()
    econ = a.economics
    ranges = a.costRanges
    edges = _net_edges(net)
    edges_by_id = {str(e.get("id")): e for e in edges}

    decel_low_rate = float(ranges.decelLaneMClp[0]) / _REF_DECEL_LANE_M
    decel_high_rate = float(ranges.decelLaneMClp[1]) / _REF_DECEL_LANE_M
    decel_mid_rate = (decel_low_rate + decel_high_rate) / 2.0

    access_low_rate = float(ranges.accessMClp[0]) / _REF_ACCESS_RAMP_M
    access_high_rate = float(ranges.accessMClp[1]) / _REF_ACCESS_RAMP_M
    access_mid_rate = (access_low_rate + access_high_rate) / 2.0

    sig_low = float(ranges.adaptiveSignalsMClp[0])
    sig_high = float(ranges.adaptiveSignalsMClp[1])
    sig_mid = float(econ.capexAdaptiveSignalsMClp)

    low_total = 0.0
    mid_total = 0.0
    high_total = 0.0

    for action in opt.actions:
        atype = action.get("type")
        if atype == "capacity":
            selected = _sel_edges(edges, action.get("edges"))
            length_m = sum(
                float(e.get("realLengthM") or _polyline_length_m(e.get("coordinates") or []))
                for e in selected
            )
            if length_m <= 0.0:
                length_m = float(action.get("lengthM") or _DEFAULT_ACTION_LENGTH_M)
            add_lanes = max(0, int(action.get("addLanes", 0)))
            if add_lanes > 0:
                low_total += length_m * add_lanes * decel_low_rate
                mid_total += length_m * add_lanes * decel_mid_rate
                high_total += length_m * add_lanes * decel_high_rate
            elif float(action.get("capFactor", 1.0)) != 1.0:
                # Operational demarcation / geometry tweak without new lanes
                base_op = float(econ.reinforcementTempSignalsMClp)
                low_total += base_op * 0.75
                mid_total += base_op
                high_total += base_op * 1.35

        elif atype == "new_edge":
            edge_id = action.get("id")
            if action.get("lengthM") is not None:
                length_m = float(action["lengthM"])
            elif edge_id and str(edge_id) in edges_by_id:
                e = edges_by_id[str(edge_id)]
                length_m = float(e.get("realLengthM") or _polyline_length_m(e.get("coordinates") or []))
            elif "from" in action and "to" in action and isinstance(action["from"], (list, tuple)):
                pts = [action["from"], *(action.get("via") or []), action["to"]]
                length_m = _polyline_length_m(pts)
            else:
                length_m = _DEFAULT_ACTION_LENGTH_M
            if length_m <= 0.0:
                length_m = _DEFAULT_ACTION_LENGTH_M
            lanes = max(1, int(action.get("lanes", 1)))
            low_total += length_m * lanes * access_low_rate
            mid_total += length_m * lanes * access_mid_rate
            high_total += length_m * lanes * access_high_rate

        elif atype == "add_signal":
            # assumptions.yaml adaptiveSignalsMClp covers 2 intersections -> divide by 2 per signalized node
            low_total += sig_low / 2.0
            mid_total += sig_mid / 2.0
            high_total += sig_high / 2.0

        elif atype == "adaptive_signals":
            low_total += sig_low
            mid_total += sig_mid
            high_total += sig_high

        elif atype == "signal_green":
            base_sig = float(econ.reinforcementTempSignalsMClp)
            low_total += base_sig * 0.75
            mid_total += base_sig
            high_total += base_sig * 1.35

        elif atype == "pole_gate":
            base_bay = float(econ.capexTruckBayMClp)
            low_total += base_bay * 0.75
            mid_total += base_bay
            high_total += base_bay * 1.35

    mid_total = min(max(mid_total, low_total), high_total)
    return {
        "lowMClp": round(low_total, 1),
        "midMClp": round(mid_total, 1),
        "highMClp": round(high_total, 1),
    }


def estimate_reinforcement_cost(stage: ConstructionStageSpec | dict[str, Any]) -> float:
    """Estimate reinforcement cost (MM CLP) for one construction stage with duration scaling."""
    stage_dict = stage.model_dump() if isinstance(stage, ConstructionStageSpec) else dict(stage)
    duration_months = float(stage_dict.get("durationMonths", 0.0))
    if duration_months <= 0.0:
        return 0.0

    econ = A().economics
    ref_dur = float(econ.referenceDurationMonths)
    dur_scale = duration_months / ref_dur if ref_dur > 0.0 else 0.0
    rein = stage_dict.get("reinforcement") or {}

    cost = 0.0
    if rein.get("nightWorkOnly"):
        cost += float(econ.reinforcementNightWorkMClp) * dur_scale
    if rein.get("tempDetourActive") or bool(rein.get("extraCapacity")):
        cost += float(econ.reinforcementDetourMClp)
    if rein.get("tempSignalsActive"):
        cost += float(econ.reinforcementTempSignalsMClp)
    shift_pct = float(rein.get("truckOffPeakShiftPct", 0.0))
    if shift_pct > 0.0:
        cost += shift_pct * float(econ.reinforcementTruckShiftMClpPerPct) * dur_scale

    return round(cost, 4)
