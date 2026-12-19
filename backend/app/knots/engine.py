"""Generic simulation, Pareto optimization, and construction sequence comparison over any KnotSpec."""
from __future__ import annotations

import itertools
import math
from typing import Any

from ..cases.explore import _audit_corridors, _corridor_delay, spillback_generic
from ..config import A
from ..engine.ctm import RunOutput, run
from ..engine.payback import _payback_after_works
from ..engine.simulate import _kpis
from .cost_estimator import estimate_intervention_cost, estimate_reinforcement_cost
from .osm_builder import build_knot_phase_params
from .schema import ConstructionStageSpec, InterventionOptionSpec, KnotSpec


def _feasible_intervention_subsets(options: list[InterventionOptionSpec]) -> list[list[str]]:
    """Enumerate all intervention subsets respecting dependencies and symmetric conflicts."""
    conflict_pairs: set[tuple[str, str]] = set()
    for opt in options:
        for other_id in opt.conflictsWith:
            conflict_pairs.add((opt.id, other_id))
            conflict_pairs.add((other_id, opt.id))

    valid_subsets: list[list[str]] = []
    for r in range(len(options) + 1):
        for subset in itertools.combinations(options, r):
            subset_ids = [opt.id for opt in subset]
            id_set = set(subset_ids)

            if any(dep_id not in id_set for opt in subset for dep_id in opt.dependencies):
                continue
            if any((a, b) in conflict_pairs for a, b in itertools.combinations(subset_ids, 2)):
                continue
            valid_subsets.append(subset_ids)

    return valid_subsets


def _period_factors(spec: KnotSpec) -> tuple[float, float]:
    dm = A().demand
    if spec.demandPeriods:
        p0 = spec.demandPeriods[0]
        return float(p0.hoursPerDay), float(p0.workingDaysPerMonth)
    return float(dm.peakHoursPerDay), float(dm.workingDaysPerMonth)


def _active_stages_for_selection(
    spec: KnotSpec,
    selected_opts: list[InterventionOptionSpec],
    selected_interventions: list[str] | None,
) -> list[ConstructionStageSpec]:
    """Determine which construction stages apply to a given selection of interventions."""
    if not spec.constructionStages:
        return []
    if not spec.interventions:
        return list(spec.constructionStages)
    if selected_interventions is None:
        return list(spec.constructionStages)
    if any(opt.requiresRoadWorks for opt in selected_opts):
        return list(spec.constructionStages)
    return []


def _cached_run(
    cache: dict[tuple[Any, ...], tuple[RunOutput, dict[str, Any]]] | None,
    key: tuple[Any, ...],
    net: dict[str, Any],
    spec: KnotSpec,
    *,
    selected_interventions: list[str],
    stage: ConstructionStageSpec | None,
    use_reinforcement: bool,
    run_counter: list[int] | None = None,
) -> tuple[RunOutput, dict[str, Any]]:
    if cache is not None and key in cache:
        return cache[key]
    pp, info = build_knot_phase_params(
        net,
        spec,
        selected_interventions=selected_interventions,
        stage=stage,
        use_reinforcement=use_reinforcement,
        dt_sec=spec.dtSec,
    )
    out = run(pp, spec.seed, spec.horizonSec)
    if run_counter is not None:
        run_counter[0] += 1
    if cache is not None:
        cache[key] = (out, info)
    return out, info


def _sum_intervention_cost(
    net: dict[str, Any],
    selected_opts: list[InterventionOptionSpec],
) -> dict[str, float]:
    low = mid = high = 0.0
    for opt in selected_opts:
        band = estimate_intervention_cost(net, opt)
        low += band["lowMClp"]
        mid += band["midMClp"]
        high += band["highMClp"]
    return {"lowMClp": round(low, 1), "midMClp": round(mid, 1), "highMClp": round(high, 1)}


def _monthly_person_hours_curve(
    d_base: float,
    d_post: float,
    stage_delays: list[tuple[ConstructionStageSpec, float]],
    per_month: float,
    horizon_months: int,
    pre_delay: float | None = None,
    pre_until_month: float = 0.0,
) -> list[dict[str, float | int]]:
    """Integrate cumulative net saved person-hours over 0..horizon_months from CTM delays."""
    total_works_end = max((s.startMonth + s.durationMonths for s, _ in stage_delays), default=pre_until_month)
    effective_pre = d_base if pre_delay is None else pre_delay

    cum = 0.0
    curve: list[dict[str, float | int]] = [{"month": 0, "netHours": 0.0}]
    for m in range(1, horizon_months + 1):
        m_start = float(m - 1)
        m_end = float(m)

        # Compute time-weighted average delay during month [m-1, m]
        works_overlap_total = 0.0
        weighted_delay = 0.0
        for st, d_st in stage_delays:
            ov = max(0.0, min(m_end, st.startMonth + st.durationMonths) - max(m_start, st.startMonth))
            if ov > 0.0:
                works_overlap_total += ov
                weighted_delay += ov * d_st

        if works_overlap_total >= 1.0:
            month_delay = weighted_delay / works_overlap_total
        else:
            rem = 1.0 - works_overlap_total
            # Non-works portion: either before works start (effective_pre) or after works end (d_post)
            post_ov = max(0.0, m_end - max(m_start, total_works_end))
            post_frac = min(rem, post_ov)
            pre_frac = max(0.0, rem - post_frac)
            month_delay = weighted_delay + pre_frac * effective_pre + post_frac * d_post

        cum += (d_base - month_delay) * per_month
        if not math.isfinite(cum):
            cum = 0.0
        curve.append({"month": m, "netHours": round(cum, 1)})
    return curve


def run_knot_scenario(
    net: dict[str, Any],
    spec: KnotSpec,
    selected_interventions: list[str] | None = None,
    use_reinforcement: bool = True,
    *,
    stage_active_interventions: list[str] | None = None,
    _cache: dict[tuple[Any, ...], tuple[RunOutput, dict[str, Any]]] | None = None,
    _run_counter: list[int] | None = None,
) -> dict[str, Any]:
    """Run base, active construction stages, and post-construction CTM phases for a KnotSpec."""
    a = A()
    dm, ec = a.demand, a.economics
    opt_by_id = {opt.id: opt for opt in spec.interventions}

    if selected_interventions is None:
        sel_ids = [opt.id for opt in spec.interventions]
    else:
        sel_ids = [oid for oid in selected_interventions if oid in opt_by_id]
    selected_opts = [opt_by_id[oid] for oid in sel_ids]

    corridors = _audit_corridors(spec.model_dump(), net)
    cids = [c["id"] for c in corridors]

    out_base, info_base = _cached_run(
        _cache,
        ("base",),
        net,
        spec,
        selected_interventions=[],
        stage=None,
        use_reinforcement=False,
        run_counter=_run_counter,
    )
    k_base = _kpis(out_base)
    d_base = float(k_base.avgDelaySec)
    base_corridor_delay = _corridor_delay(out_base, cids)

    active_stages = _active_stages_for_selection(spec, selected_opts, selected_interventions)
    during_ids = sorted(stage_active_interventions or [])

    stages_results: dict[str, dict[str, Any]] = {}
    stage_delay_pairs: list[tuple[ConstructionStageSpec, float]] = []
    for st in active_stages:
        st_key = ("stage", st.id, tuple(during_ids), bool(use_reinforcement))
        out_st, info_st = _cached_run(
            _cache,
            st_key,
            net,
            spec,
            selected_interventions=during_ids,
            stage=st,
            use_reinforcement=use_reinforcement,
            run_counter=_run_counter,
        )
        k_st = _kpis(out_st)
        d_st = float(k_st.avgDelaySec)
        st_corr_delay = _corridor_delay(out_st, cids)
        stages_results[st.id] = {
            "name": st.name,
            "startMonth": st.startMonth,
            "durationMonths": st.durationMonths,
            "kpis": k_st.model_dump(),
            "corridorDelaySec": {c: round(v, 1) for c, v in st_corr_delay.items()},
            "spillback": spillback_generic(
                "construction_reinforced" if use_reinforcement else "construction_raw",
                corridors,
                base_corridor_delay,
                st_corr_delay,
                out_st.corridor_queue_max_m,
                out_base.corridor_queue_max_m,
            ),
            "demandInfo": info_st,
        }
        stage_delay_pairs.append((st, d_st))

    post_key = ("post", tuple(sorted(sel_ids)))
    out_post, info_post = _cached_run(
        _cache,
        post_key,
        net,
        spec,
        selected_interventions=sel_ids,
        stage=None,
        use_reinforcement=False,
        run_counter=_run_counter,
    )
    k_post = _kpis(out_post)
    d_post = float(k_post.avgDelaySec)
    post_corridor_delay = _corridor_delay(out_post, cids)

    spillback = spillback_generic(
        "post_construction",
        corridors,
        base_corridor_delay,
        post_corridor_delay,
        out_post.corridor_queue_max_m,
        out_base.corridor_queue_max_m,
    )

    capex_band = _sum_intervention_cost(net, selected_opts)
    reinforcement_cost = (
        round(sum(estimate_reinforcement_cost(st) for st in active_stages), 4)
        if use_reinforcement
        else 0.0
    )
    total_cost = round(capex_band["midMClp"] + reinforcement_cost, 1)

    hours_per_day, working_days = _period_factors(spec)
    person_trips_peak = (
        out_base.completed_cars * float(dm.occupancyPersonsPerCar)
        + out_base.completed_trucks * float(dm.occupancyPersonsPerTruck)
    )
    per_month = person_trips_peak * hours_per_day * working_days / 3600.0

    monthly_saved_post = (d_base - d_post) * per_month
    construction_lost = sum(
        max(0.0, (d_st - d_base) * per_month * float(st.durationMonths))
        for st, d_st in stage_delay_pairs
    )
    total_works_duration = sum(float(st.durationMonths) for st in active_stages)
    total_works_end = max((float(st.startMonth) + float(st.durationMonths) for st in active_stages), default=0.0)

    max_h = max(int(ec.maxHorizonMonths), int(spec.horizonMonths))
    sentinel = float(ec.noPaybackSentinel)
    payback_months = _payback_after_works(
        construction_lost,
        monthly_saved_post,
        total_works_end,
        max_h,
        sentinel,
    )

    # Social value of time saved annually (MDSF 2026 VST from assumptions.yaml)
    sec_saved = max(0.0, d_base - d_post)
    veh_hours_month = hours_per_day * working_days / 3600.0 * sec_saved
    clp_month = veh_hours_month * (
        out_base.completed_cars * float(dm.occupancyPersonsPerCar) * float(ec.socialValueTimeClpPerHour)
        + out_base.completed_trucks * float(ec.socialValueTimeTruckClpPerHour)
    )
    social_annual_mclp = round(max(0.0, clp_month * 12.0 * (1.0 + float(ec.fuelSavingsFactor)) / 1e6), 1)

    monthly_curve = _monthly_person_hours_curve(
        d_base=d_base,
        d_post=d_post,
        stage_delays=stage_delay_pairs,
        per_month=per_month,
        horizon_months=int(spec.horizonMonths),
    )

    post_delay_delta_pct = round((d_post - d_base) / max(d_base, 1e-9) * 100.0, 1)
    if stage_delay_pairs and total_works_duration > 0.0:
        avg_works_delay = (
            sum(d_st * float(st.durationMonths) for st, d_st in stage_delay_pairs) / total_works_duration
        )
        works_delay_delta_pct = round((avg_works_delay - d_base) / max(d_base, 1e-9) * 100.0, 1)
    else:
        works_delay_delta_pct = 0.0

    return {
        "selectedInterventions": sel_ids,
        "useReinforcement": bool(use_reinforcement and bool(active_stages)),
        "kpis": {
            "base": {**k_base.model_dump(), "demandInfo": info_base},
            "stages": stages_results,
            "post_construction": {**k_post.model_dump(), "demandInfo": info_post},
        },
        "corridorDelaySec": {
            "base": {c: round(v, 1) for c, v in base_corridor_delay.items()},
            "post_construction": {c: round(v, 1) for c, v in post_corridor_delay.items()},
        },
        "spillback": spillback,
        "movedCongestion": bool(spillback["movedCongestion"]),
        "postAvgDelaySec": round(d_post, 2),
        "postDelayDeltaPct": post_delay_delta_pct,
        "worksDelayDeltaPct": works_delay_delta_pct,
        "capexRangeMClp": capex_band,
        "reinforcementCostMClp": round(reinforcement_cost, 1),
        "costMClp": total_cost,
        "paybackMonths": payback_months,
        "socialBenefitAnnualMClp": social_annual_mclp,
        "personHours": {
            "personTripsPeakHour": round(person_trips_peak, 1),
            "durationMonths": round(total_works_duration, 1),
            "constructionLostHours": round(construction_lost, 1),
            "monthlySavedHoursPost": round(monthly_saved_post, 1),
            "paybackMonths": payback_months,
            "monthlyCurve": monthly_curve,
        },
    }


def _pareto_front(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Non-dominated front in (totalCostMClp down, paybackMonths down, postAvgDelaySec down)."""
    front: list[dict[str, Any]] = []
    for r in rows:
        dominated = any(
            o is not r
            and o["totalCostMClp"] <= r["totalCostMClp"]
            and o["paybackMonths"] <= r["paybackMonths"]
            and o["postAvgDelaySec"] <= r["postAvgDelaySec"]
            and (o["totalCostMClp"], o["paybackMonths"], o["postAvgDelaySec"])
            != (r["totalCostMClp"], r["paybackMonths"], r["postAvgDelaySec"])
            for o in rows
        )
        if not dominated:
            front.append(r)

    seen: set[tuple[float, float, float, tuple[str, ...]]] = set()
    out: list[dict[str, Any]] = []
    for r in sorted(front, key=lambda x: (x["paybackMonths"], x["postAvgDelaySec"], x["totalCostMClp"])):
        k = (r["totalCostMClp"], r["paybackMonths"], r["postAvgDelaySec"], tuple(r["selectedInterventions"]))
        if k not in seen:
            seen.add(k)
            out.append(r)
    return out


def optimize_knot(
    net: dict[str, Any],
    spec: KnotSpec,
    max_budget_mclp: float | None = None,
    max_construction_delay_pct: float | None = None,
) -> dict[str, Any]:
    """Evaluate all feasible intervention subsets + reinforcement modes with factorized CTM caching."""
    valid_subsets = _feasible_intervention_subsets(spec.interventions)
    opt_by_id = {opt.id: opt for opt in spec.interventions}

    cache: dict[tuple[Any, ...], tuple[RunOutput, dict[str, Any]]] = {}
    run_counter = [0]

    candidates: list[dict[str, Any]] = []
    evaluated_count = 0

    for subset in valid_subsets:
        selected_opts = [opt_by_id[oid] for oid in subset]
        has_works = bool(_active_stages_for_selection(spec, selected_opts, subset))
        rein_modes = (False, True) if has_works else (False,)

        for use_rein in rein_modes:
            evaluated_count += 1
            res = run_knot_scenario(
                net,
                spec,
                selected_interventions=subset,
                use_reinforcement=use_rein,
                _cache=cache,
                _run_counter=run_counter,
            )
            if max_budget_mclp is not None and res["costMClp"] > max_budget_mclp:
                continue
            if max_construction_delay_pct is not None and res["worksDelayDeltaPct"] > max_construction_delay_pct:
                continue

            candidates.append({
                "selectedInterventions": list(subset),
                "useReinforcement": res["useReinforcement"],
                "capexRangeMClp": res["capexRangeMClp"],
                "reinforcementCostMClp": res["reinforcementCostMClp"],
                "totalCostMClp": res["costMClp"],
                "paybackMonths": res["paybackMonths"],
                "postAvgDelaySec": res["postAvgDelaySec"],
                "postDelayDeltaPct": res["postDelayDeltaPct"],
                "worksDelayDeltaPct": res["worksDelayDeltaPct"],
                "socialBenefitAnnualMClp": res["socialBenefitAnnualMClp"],
                "movedCongestion": res["movedCongestion"],
                "spillback": res["spillback"],
            })

    # Hard anti-spillback filter: never allow movedCongestion=True into Pareto front or best
    non_moved = [c for c in candidates if not c["movedCongestion"]]
    discarded_moved_count = len(candidates) - len(non_moved)

    improving = [c for c in non_moved if c["postDelayDeltaPct"] < 0.0]
    pareto_pool = improving if improving else non_moved
    pareto_candidates = _pareto_front(pareto_pool)
    best_candidate = pareto_candidates[0] if pareto_candidates else None

    return {
        "evaluatedCount": evaluated_count,
        "ctmRunsCount": run_counter[0],
        "feasibleCount": len(non_moved),
        "discardedMovedCount": discarded_moved_count,
        "paretoCandidates": pareto_candidates,
        "best": best_candidate,
    }


def _first_positive_month(curve: list[dict[str, float | int]]) -> int | None:
    for pt in curve:
        if int(pt["month"]) > 0 and float(pt["netHours"]) > 0.0:
            return int(pt["month"])
    return None


def sequence_knot(
    net: dict[str, Any],
    spec: KnotSpec,
    paths: list[dict[str, Any]] | None = None,
    use_reinforcement: bool = True,
) -> dict[str, Any]:
    """Compare construction sequences over spec.horizonMonths using real CTM person-hour curves."""
    a = A()
    dm = a.demand
    opt_by_id = {opt.id: opt for opt in spec.interventions}
    cache: dict[tuple[Any, ...], tuple[RunOutput, dict[str, Any]]] = {}
    run_counter = [0]

    # Always run base once
    out_base, _ = _cached_run(
        cache,
        ("base",),
        net,
        spec,
        selected_interventions=[],
        stage=None,
        use_reinforcement=False,
        run_counter=run_counter,
    )
    d_base = float(_kpis(out_base).avgDelaySec)
    hours_per_day, working_days = _period_factors(spec)
    person_trips_peak = (
        out_base.completed_cars * float(dm.occupancyPersonsPerCar)
        + out_base.completed_trucks * float(dm.occupancyPersonsPerTruck)
    )
    per_month = person_trips_peak * hours_per_day * working_days / 3600.0
    horizon_m = int(spec.horizonMonths)

    if paths is None:
        # Pick largest feasible set for full package respecting conflicts/dependencies
        feasible = _feasible_intervention_subsets(spec.interventions)
        all_ids = max(feasible, key=len) if feasible else []
        quick_ids = [oid for oid in all_ids if not opt_by_id[oid].requiresRoadWorks]
        quick_impl_m = max((float(opt_by_id[oid].implementationMonths) for oid in quick_ids), default=0.0)
        first_stage_start = min((float(st.startMonth) for st in spec.constructionStages), default=0.0)
        works_delay_shift = max(0.0, quick_impl_m - first_stage_start)

        paths = [
            {
                "id": "allAtOnce",
                "name": "Todo junto (obra + refuerzo desde el inicio)",
                "preInterventions": [],
                "preUntilMonth": 0.0,
                "stageActiveInterventions": [],
                "stageShiftMonths": 0.0,
                "postInterventions": all_ids,
                "runWorks": any(opt_by_id[oid].requiresRoadWorks for oid in all_ids) or (not spec.interventions and bool(spec.constructionStages)),
            },
            {
                "id": "noWorksFirst",
                "name": "Secuencia nud0: mejoras sin obra primero, obra vial después",
                "preInterventions": quick_ids,
                "preUntilMonth": quick_impl_m,
                "stageActiveInterventions": quick_ids,
                "stageShiftMonths": works_delay_shift,
                "postInterventions": all_ids,
                "runWorks": any(opt_by_id[oid].requiresRoadWorks for oid in all_ids) or (not spec.interventions and bool(spec.constructionStages)),
            },
            {
                "id": "quickWinsOnly",
                "name": "Solo mejoras sin obra vial",
                "preInterventions": [],
                "preUntilMonth": quick_impl_m,
                "stageActiveInterventions": [],
                "stageShiftMonths": 0.0,
                "postInterventions": quick_ids,
                "runWorks": False,
            },
        ]

    evaluated_paths: list[dict[str, Any]] = []
    for p in paths:
        pid = str(p.get("id", "custom"))
        pname = str(p.get("name", pid))
        post_ids = [oid for oid in (p.get("postInterventions", p.get("interventions", [])) or []) if oid in opt_by_id]
        pre_ids = [oid for oid in (p.get("preInterventions") or []) if oid in opt_by_id]
        stage_ids = [oid for oid in (p.get("stageActiveInterventions") or []) if oid in opt_by_id]
        pre_until = float(p.get("preUntilMonth", 0.0))
        shift_m = float(p.get("stageShiftMonths", 0.0))
        run_works = bool(
            p.get(
                "runWorks",
                any(opt_by_id[oid].requiresRoadWorks for oid in post_ids)
                or (not spec.interventions and bool(spec.constructionStages)),
            )
        )

        # Pre-works phase (e.g., quick-wins operating before road-works begin)
        if pre_ids:
            out_pre, _ = _cached_run(
                cache,
                ("post", tuple(sorted(pre_ids))),
                net,
                spec,
                selected_interventions=pre_ids,
                stage=None,
                use_reinforcement=False,
                run_counter=run_counter,
            )
            d_pre = float(_kpis(out_pre).avgDelaySec)
        else:
            d_pre = d_base

        # Construction stages
        stage_pairs: list[tuple[ConstructionStageSpec, float]] = []
        if run_works and spec.constructionStages:
            for st in spec.constructionStages:
                out_st, _ = _cached_run(
                    cache,
                    ("stage", st.id, tuple(sorted(stage_ids)), bool(use_reinforcement)),
                    net,
                    spec,
                    selected_interventions=stage_ids,
                    stage=st,
                    use_reinforcement=use_reinforcement,
                    run_counter=run_counter,
                )
                d_st = float(_kpis(out_st).avgDelaySec)
                shifted_st = st.model_copy(update={"startMonth": float(st.startMonth) + shift_m})
                stage_pairs.append((shifted_st, d_st))

        # Post-construction steady state
        out_post, _ = _cached_run(
            cache,
            ("post", tuple(sorted(post_ids))),
            net,
            spec,
            selected_interventions=post_ids,
            stage=None,
            use_reinforcement=False,
            run_counter=run_counter,
        )
        d_post = float(_kpis(out_post).avgDelaySec)

        # Integrate month-by-month: before pre_until we are still at d_base (implementing quick wins);
        # between pre_until and works start we get d_pre; during works we get d_st; after works we get d_post.
        if pre_ids and pre_until > 0.0 and stage_pairs:
            # Build curve explicitly handling [0, pre_until] at d_base, [pre_until, works_start] at d_pre
            works_end = max(s.startMonth + s.durationMonths for s, _ in stage_pairs)
            cum = 0.0
            curve: list[dict[str, float | int]] = [{"month": 0, "netHours": 0.0}]
            for m in range(1, horizon_m + 1):
                ms, me = float(m - 1), float(m)
                works_ov = 0.0
                w_delay = 0.0
                for st, d_st in stage_pairs:
                    ov = max(0.0, min(me, st.startMonth + st.durationMonths) - max(ms, st.startMonth))
                    if ov > 0.0:
                        works_ov += ov
                        w_delay += ov * d_st
                if works_ov >= 1.0:
                    m_delay = w_delay / works_ov
                else:
                    base_ov = max(0.0, min(me, pre_until) - ms)
                    post_ov = max(0.0, me - max(ms, works_end))
                    pre_ov = max(0.0, 1.0 - works_ov - base_ov - post_ov)
                    m_delay = w_delay + base_ov * d_base + pre_ov * d_pre + post_ov * d_post
                cum += (d_base - m_delay) * per_month
                curve.append({"month": m, "netHours": round(cum if math.isfinite(cum) else 0.0, 1)})
        else:
            curve = _monthly_person_hours_curve(
                d_base=d_base,
                d_post=d_post,
                stage_delays=stage_pairs,
                per_month=per_month,
                horizon_months=horizon_m,
                pre_delay=d_pre if pre_ids else d_base,
                pre_until_month=pre_until,
            )

        cum_end = float(curve[-1]["netHours"])
        first_pos = _first_positive_month(curve)
        evaluated_paths.append({
            "pathId": pid,
            "name": pname,
            "postInterventions": post_ids,
            "delaysSec": {
                "base": round(d_base, 2),
                "preWorks": round(d_pre, 2),
                "works": [round(d, 2) for _, d in stage_pairs],
                "post": round(d_post, 2),
            },
            "monthlyCurve": curve,
            "firstPositiveMonth": first_pos,
            "cumulativeHoursEnd": round(cum_end, 1),
        })

    def _rank_key(item: dict[str, Any]) -> tuple[float, float]:
        fp = item["firstPositiveMonth"]
        earlier_bonus = -float(fp) if fp is not None else float("-inf")
        return (float(item["cumulativeHoursEnd"]), earlier_bonus)

    best_path = max(evaluated_paths, key=_rank_key) if evaluated_paths else None
    return {
        "ctmRunsCount": run_counter[0],
        "horizonMonths": horizon_m,
        "paths": evaluated_paths,
        "bestPath": best_path,
    }
