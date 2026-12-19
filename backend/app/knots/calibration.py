"""Inverse CTM GEH calibration engine (SECTRA / IMIV / DMRB validation standard)."""
from __future__ import annotations

import copy
import hashlib
import json
import math
from typing import Any

from ..cases.explore import _base_demand
from ..engine.ctm import run
from .importers import TrafficCountObservation, match_observations_to_network
from .osm_builder import _spec_to_legacy_dict, build_knot_phase_params
from .schema import DemandPeriodSpec, KnotSpec


def geh_statistic(modeled_veh_h: float, observed_veh_h: float) -> float:
    """Compute the GEH goodness-of-fit statistic for hourly traffic volumes."""
    denom = float(modeled_veh_h) + float(observed_veh_h)
    if denom <= 1e-9:
        return 0.0
    diff = float(modeled_veh_h) - float(observed_veh_h)
    return math.sqrt(2.0 * diff * diff / denom)


def evaluate_calibration_fit(
    net: dict[str, Any],
    spec: KnotSpec,
    observations: list[TrafficCountObservation],
    horizon_sec: float | None = None,
) -> dict[str, Any]:
    """Run base CTM and score modeled link flows against field observations using GEH, RMSE, MAE, and R2."""
    matched = match_observations_to_network(net, observations)
    if not matched:
        raise ValueError("No traffic count observations matched edges in the network")

    h = float(horizon_sec if horizon_sec is not None else spec.horizonSec)
    pp, _ = build_knot_phase_params(
        net,
        spec,
        selected_interventions=[],
        stage=None,
        use_reinforcement=False,
        dt_sec=spec.dtSec,
    )
    out = run(pp, spec.seed, h)

    gehs: list[float] = []
    errors: list[float] = []
    obs_vals: list[float] = []
    rows: list[dict[str, Any]] = []

    for obs in matched:
        eid = str(obs.edgeId)
        modeled = float(out.edge_out.get(eid, 0.0)) / h * 3600.0
        observed = float(obs.observedVehPerHour)
        err = modeled - observed
        g = geh_statistic(modeled, observed)

        gehs.append(g)
        errors.append(err)
        obs_vals.append(observed)
        rows.append({
            "edgeId": eid,
            "observedVehPerHour": round(observed, 2),
            "modeledVehPerHour": round(modeled, 2),
            "errorVehH": round(err, 2),
            "geh": round(g, 3),
            "passesGeh5": bool(g < 5.0),
        })

    n = len(matched)
    pass_rate = round(100.0 * sum(1 for g in gehs if g < 5.0) / n, 1)
    geh_mean = round(sum(gehs) / n, 3)
    geh_max = round(max(gehs), 3)
    rmse = round(math.sqrt(sum(e * e for e in errors) / n), 2)
    mae = round(sum(abs(e) for e in errors) / n, 2)

    obs_mean = sum(obs_vals) / n
    ss_res = sum(e * e for e in errors)
    ss_tot = sum((o - obs_mean) ** 2 for o in obs_vals)
    r2 = round(1.0 - ss_res / ss_tot, 4) if ss_tot > 1e-9 else (1.0 if ss_res <= 1e-9 else 0.0)

    meets_sectra = bool(pass_rate >= 85.0 and geh_max < 10.0)
    return {
        "matchedCount": n,
        "gehPassRatePct": pass_rate,
        "gehMean": geh_mean,
        "gehMax": geh_max,
        "rmseVehH": rmse,
        "maeVehH": mae,
        "r2": r2,
        "meetsSectraStandard": meets_sectra,
        "rows": rows,
    }


def _spec_with_source_scales(
    spec: KnotSpec,
    base_flows: dict[str, float],
    scales: dict[str, float],
) -> KnotSpec:
    updated = copy.deepcopy(spec)
    if not updated.demandPeriods:
        updated.demandPeriods = [DemandPeriodSpec()]
    period = updated.demandPeriods[0]
    period.maxInternalVc = None
    period.sourceOverrides = [
        {"edgeId": eid, "vehPerHour": round(base_flows[eid] * scales[eid], 2)}
        for eid in sorted(base_flows)
    ]
    return updated


def _objective(fit: dict[str, Any], scales: dict[str, float]) -> float:
    gehs = [float(r["geh"]) for r in fit["rows"]]
    mean_geh_sq = sum(g * g for g in gehs) / max(len(gehs), 1)
    reg = 0.02 * sum((s - 1.0) ** 2 for s in scales.values()) / max(len(scales), 1)
    return mean_geh_sq + reg


def calibrate_knot(
    net: dict[str, Any],
    spec: KnotSpec,
    observations: list[TrafficCountObservation],
    max_evals: int = 35,
    horizon_sec: float | None = None,
) -> dict[str, Any]:
    """Inverse CTM calibration adjusting sourceOverrides to minimize GEH under SECTRA criteria."""
    matched = match_observations_to_network(net, observations)
    if not matched:
        raise ValueError("No traffic count observations matched edges in the network")

    h = float(horizon_sec if horizon_sec is not None else spec.horizonSec)
    before = evaluate_calibration_fit(net, spec, matched, horizon_sec=h)

    dem = _base_demand(net, _spec_to_legacy_dict(spec))
    cars, trucks = dem.get("cars") or {}, dem.get("trucks") or {}
    base_flows: dict[str, float] = {}
    for e in net.get("edges") or []:
        if e.get("role") == "source":
            eid = str(e["id"])
            flow = float(cars.get(eid, 0.0)) + float(trucks.get(eid, 0.0))
            if flow > 0.0:
                base_flows[eid] = flow

    if not base_flows:
        raise ValueError("Network has no active source edges to calibrate")

    source_ids = sorted(base_flows)
    best_scales: dict[str, float] = {eid: 1.0 for eid in source_ids}
    best_fit = before
    best_obj = _objective(before, best_scales)
    evals_used = 0

    def _try_scales(candidate_scales: dict[str, float]) -> bool:
        nonlocal best_scales, best_fit, best_obj, evals_used
        if evals_used >= max_evals:
            return False
        cand_spec = _spec_with_source_scales(spec, base_flows, candidate_scales)
        fit = evaluate_calibration_fit(net, cand_spec, matched, horizon_sec=h)
        evals_used += 1
        obj = _objective(fit, candidate_scales)
        if obj < best_obj:
            best_obj = obj
            best_scales = dict(candidate_scales)
            best_fit = fit
            return True
        return False

    # Stage 1: Global multiplicative alignment (initial ratio guess + coarse grid + local refinement)
    obs_sum = sum(r["observedVehPerHour"] for r in before["rows"])
    mod_sum = sum(r["modeledVehPerHour"] for r in before["rows"])
    init_ratio = min(3.0, max(0.25, obs_sum / mod_sum)) if mod_sum > 1e-6 else 1.0

    coarse_grid = sorted({
        round(min(3.0, max(0.25, m)), 3)
        for m in (init_ratio, 0.5, 0.75, 1.25, 1.5, 1.8, 2.1)
        if abs(m - 1.0) > 1e-3
    })
    for mult in coarse_grid:
        if evals_used >= max_evals or (best_fit["meetsSectraStandard"] and best_fit["gehMean"] < 0.5):
            break
        _try_scales({eid: mult for eid in source_ids})

    # Local refinement around best global multiplier
    global_center = sum(best_scales.values()) / len(best_scales)
    for step in (0.12, 0.06, 0.03):
        if evals_used >= max_evals or (best_fit["meetsSectraStandard"] and best_fit["gehMean"] < 0.5):
            break
        for delta in (-step, step):
            m = min(3.0, max(0.25, global_center * (1.0 + delta)))
            if _try_scales({eid: m for eid in source_ids}):
                global_center = m

    # Stage 2: Per-source coordinate refinement
    step = 0.20
    while evals_used < max_evals and not (best_fit["meetsSectraStandard"] and best_fit["gehMean"] < 0.8):
        improved_any = False
        for eid in source_ids:
            if evals_used >= max_evals:
                break
            cur = best_scales[eid]
            for factor in (1.0 + step, 1.0 - step):
                new_val = min(3.0, max(0.25, cur * factor))
                if abs(new_val - cur) < 1e-4:
                    continue
                cand = dict(best_scales)
                cand[eid] = new_val
                if _try_scales(cand):
                    improved_any = True
                    break
        if not improved_any:
            if step <= 0.05:
                break
            step *= 0.5

    calibrated_spec = _spec_with_source_scales(spec, base_flows, best_scales)
    calibrated_spec.calibrationLevel = "calibrated" if best_fit["meetsSectraStandard"] else "semi_calibrated"

    canonical_payload = {
        "specId": spec.id,
        "seed": spec.seed,
        "horizonSec": h,
        "observations": [o.model_dump() for o in matched],
        "sourceOverrides": calibrated_spec.demandPeriods[0].sourceOverrides,
        "afterMetrics": {
            "gehPassRatePct": best_fit["gehPassRatePct"],
            "gehMean": best_fit["gehMean"],
            "gehMax": best_fit["gehMax"],
            "rmseVehH": best_fit["rmseVehH"],
            "r2": best_fit["r2"],
        },
    }
    cal_hash = hashlib.sha256(
        json.dumps(canonical_payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()

    return {
        "before": before,
        "after": best_fit,
        "calibratedSpec": calibrated_spec,
        "evalsUsed": evals_used,
        "calibrationLevel": calibrated_spec.calibrationLevel,
        "calibrationHash": cal_hash,
    }
