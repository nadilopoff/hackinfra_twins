"""Legacy exploratory case adapters and multi-seed / demand sensitivity sweeps for KnotSpec v2."""
from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

from ..cases.explore import load_spec
from .engine import run_knot_scenario
from .schema import (
    ConstructionStageSpec,
    DemandPeriodSpec,
    InterventionOptionSpec,
    KnotSpec,
    ReinforcementSpec,
    WorkzoneSpec,
)


def legacy_case_to_knot_spec(spec_or_path: dict[str, Any] | str | Path) -> KnotSpec:
    """Convert a legacy exploratory case YAML/dict into a unified KnotSpec v2."""
    if isinstance(spec_or_path, (str, Path)):
        raw = load_spec(spec_or_path)
    else:
        raw = copy.deepcopy(spec_or_path)

    dem_cfg = raw.get("demand") or {}
    max_internal_vc = dem_cfg["maxInternalVc"] if "maxInternalVc" in dem_cfg else 1.0
    demand_period = DemandPeriodSpec(
        id=str(dem_cfg.get("id", "am_peak")),
        hoursPerDay=float(dem_cfg.get("hoursPerDay", 3.0)),
        workingDaysPerMonth=int(dem_cfg.get("workingDaysPerMonth", 22)),
        sourceVc=float(dem_cfg.get("sourceVc", 0.9)),
        truckShare=float(dem_cfg.get("truckShare", 0.08)),
        maxInternalVc=max_internal_vc,
        sourceOverrides=list(dem_cfg.get("sourceOverrides") or []),
        sourceVcByClass=dict(dem_cfg.get("sourceVcByClass") or {}),
    )

    construction = raw.get("construction")
    construction_stages: list[ConstructionStageSpec] = []
    if construction:
        construction_stages.append(
            ConstructionStageSpec(
                id="stage_1",
                name="Obra principal",
                startMonth=0.0,
                durationMonths=float(construction.get("durationMonths", 6.0)),
                works=[WorkzoneSpec.model_validate(w) for w in (construction.get("works") or [])],
                reinforcement=ReinforcementSpec.model_validate(construction.get("reinforcement") or {}),
            )
        )

    interventions: list[InterventionOptionSpec] = []
    iv = raw.get("intervention") or {}
    has_base_mitigation = bool(iv.get("actions"))
    if has_base_mitigation:
        interventions.append(
            InterventionOptionSpec(
                id="base_mitigation",
                name=str(iv.get("name", "Mitigación base")),
                actions=list(iv["actions"]),
                requiresRoadWorks=bool(construction),
            )
        )

    for v in raw.get("variants") or []:
        if v.get("extraActions"):
            extra_actions = list(v["extraActions"])
            requires_road_works = any(
                a.get("type") == "new_edge"
                or (a.get("type") == "capacity" and int(a.get("addLanes", 0)) > 0)
                for a in extra_actions
            )
            interventions.append(
                InterventionOptionSpec(
                    id=str(v["id"]),
                    name=str(v.get("name", v["id"])),
                    actions=extra_actions,
                    dependencies=["base_mitigation"] if has_base_mitigation else [],
                    requiresRoadWorks=requires_road_works,
                )
            )
        elif (v.get("intervention") or {}).get("actions"):
            actions = list(v["intervention"]["actions"])
            non_road_types = {"pole_gate", "signal_green", "adaptive_signals", "add_signal"}
            requires_road_works = not all(a.get("type") in non_road_types for a in actions)
            interventions.append(
                InterventionOptionSpec(
                    id=str(v["id"]),
                    name=str(v.get("name", v["id"])),
                    actions=actions,
                    requiresRoadWorks=requires_road_works,
                )
            )

    return KnotSpec(
        id=str(raw.get("id", "knot")),
        name=str(raw.get("name", "Nudo")),
        bbox=raw.get("bbox"),
        osmPath=raw.get("osmPath"),
        seed=int(raw.get("seed", 42)),
        horizonSec=float(raw.get("horizonSec", 3600.0)),
        horizonMonths=int(raw.get("horizonMonths", 24)),
        network=dict(raw.get("network") or {}),
        demandPeriods=[demand_period],
        pole=copy.deepcopy(raw.get("pole")),
        audit=dict(raw.get("audit") or {}),
        constructionStages=construction_stages,
        interventions=interventions,
        signalPlans=list(raw.get("signalPlans") or []),
    )


def _scale_spec_demand(spec: KnotSpec, mult: float) -> KnotSpec:
    scaled = copy.deepcopy(spec)
    for period in scaled.demandPeriods:
        period.sourceVc = min(2.0, round(float(period.sourceVc) * mult, 4))
        for ov in period.sourceOverrides:
            if "vehPerHour" in ov and ov["vehPerHour"] is not None:
                ov["vehPerHour"] = round(float(ov["vehPerHour"]) * mult, 2)
    if scaled.pole:
        if "inVehPerHour" in scaled.pole and scaled.pole["inVehPerHour"] is not None:
            scaled.pole["inVehPerHour"] = round(float(scaled.pole["inVehPerHour"]) * mult, 2)
        if "outVehPerHour" in scaled.pole and scaled.pole["outVehPerHour"] is not None:
            scaled.pole["outVehPerHour"] = round(float(scaled.pole["outVehPerHour"]) * mult, 2)
    return scaled


def sensitivity_knot(
    net: dict[str, Any],
    spec: KnotSpec,
    selected_interventions: list[str] | None = None,
    seeds: list[int] | None = None,
    demand_multipliers: list[float] | None = None,
    use_reinforcement: bool = True,
) -> dict[str, Any]:
    """Run real CTM multi-seed and demand-multiplier sensitivity sweeps over a KnotSpec."""
    seed_list = list(seeds) if seeds is not None else [1, 7, 42, 99, 123]
    mult_list = list(demand_multipliers) if demand_multipliers is not None else [0.85, 1.0, 1.15, 1.25]

    baseline_res = run_knot_scenario(
        net,
        spec,
        selected_interventions=selected_interventions,
        use_reinforcement=use_reinforcement,
    )
    base_improves = float(baseline_res["postDelayDeltaPct"]) < 0.0
    base_moved = bool(baseline_res["movedCongestion"])

    runs: list[dict[str, Any]] = []
    seen: set[tuple[int, float]] = set()

    def _record(sweep: str, seed_val: int, mult_val: float, res: dict[str, Any]) -> None:
        delta = float(res["postDelayDeltaPct"])
        moved = bool(res["movedCongestion"])
        matches = ((delta < 0.0) == base_improves) and (moved == base_moved)
        runs.append({
            "sweep": sweep,
            "seed": int(seed_val),
            "demandMultiplier": float(mult_val),
            "baseAvgDelaySec": float(res["kpis"]["base"]["avgDelaySec"]),
            "postAvgDelaySec": float(res["postAvgDelaySec"]),
            "postDelayDeltaPct": delta,
            "movedCongestion": moved,
            "paybackMonths": float(res["paybackMonths"]),
            "matchesBaselineVerdict": matches,
        })

    # Seed sweep (mult = 1.0), reusing baseline when seed == spec.seed
    for s in seed_list:
        key = (int(s), 1.0)
        if key in seen:
            continue
        seen.add(key)
        if int(s) == int(spec.seed):
            res = baseline_res
        else:
            run_spec = spec.model_copy(update={"seed": int(s)})
            res = run_knot_scenario(
                net,
                run_spec,
                selected_interventions=selected_interventions,
                use_reinforcement=use_reinforcement,
            )
        _record("seed", int(s), 1.0, res)

    # Demand multiplier sweep (seed = spec.seed), skipping (spec.seed, 1.0) if already recorded
    for mult in mult_list:
        m_val = float(mult)
        key = (int(spec.seed), m_val)
        if key in seen:
            continue
        seen.add(key)
        if abs(m_val - 1.0) < 1e-9:
            res = baseline_res
        else:
            scaled_spec = _scale_spec_demand(spec, m_val)
            res = run_knot_scenario(
                net,
                scaled_spec,
                selected_interventions=selected_interventions,
                use_reinforcement=use_reinforcement,
            )
        _record("demand", int(spec.seed), m_val, res)

    verdict_stability = (
        round(100.0 * sum(1 for r in runs if r["matchesBaselineVerdict"]) / len(runs), 1)
        if runs
        else 0.0
    )
    moved_rate = (
        round(100.0 * sum(1 for r in runs if r["movedCongestion"]) / len(runs), 1)
        if runs
        else 0.0
    )
    deltas = [r["postDelayDeltaPct"] for r in runs]
    delta_range = [round(min(deltas), 1), round(max(deltas), 1)] if deltas else [0.0, 0.0]

    return {
        "baselineVerdict": {
            "improves": base_improves,
            "movedCongestion": base_moved,
            "postDelayDeltaPct": float(baseline_res["postDelayDeltaPct"]),
        },
        "verdictStabilityPct": verdict_stability,
        "movedCongestionRatePct": moved_rate,
        "delayDeltaRangePct": delta_range,
        "runCount": len(runs),
        "runs": runs,
    }
