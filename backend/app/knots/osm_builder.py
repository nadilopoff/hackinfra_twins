"""Restriction-aware OSM network builder and PhaseParams compiler for KnotSpec v2."""
from __future__ import annotations

import copy
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from typing import Any

from ..cases.explore import (
    DEFAULTS,
    _base_demand,
    _bearing,
    _divert,
    _propagate,
    _sel_edges,
    _turns,
    build_network as explore_build_network,
)
from ..config import A
from ..engine.phases import EdgeParams, NodeSignalPlan, PhaseParams, SignalPhaseGroup
from .schema import ConstructionStageSpec, KnotSpec, NodeSignalSpec


def _spec_to_legacy_dict(spec: KnotSpec | dict[str, Any]) -> dict[str, Any]:
    if isinstance(spec, KnotSpec):
        d = spec.model_dump()
        period = d["demandPeriods"][0] if d.get("demandPeriods") else {}
        d["demand"] = {
            "sourceVc": period.get("sourceVc", DEFAULTS["sourceVc"]),
            "truckShare": period.get("truckShare", DEFAULTS["truckShare"]),
            "maxInternalVc": period.get("maxInternalVc", DEFAULTS["maxInternalVc"]),
            "sourceOverrides": period.get("sourceOverrides", []),
        }
        if period.get("sourceVcByClass"):
            d["demand"]["sourceVcByClass"] = dict(period["sourceVcByClass"])
        actions: list[dict[str, Any]] = []
        for opt in d.get("interventions", []):
            actions.extend(opt.get("actions", []))
        d["intervention"] = {"actions": actions}
        return d
    return dict(spec)


def parse_osm_restrictions(osm_path: str | Path) -> list[dict[str, str]]:
    """Parse OSM <relation type='restriction'> elements into structured turn rules."""
    root = ET.parse(Path(osm_path)).getroot()
    out: list[dict[str, str]] = []
    for rel in root.iter("relation"):
        tags = {t.get("k"): t.get("v") for t in rel.iter("tag")}
        if tags.get("type") != "restriction":
            continue
        rval = tags.get("restriction")
        if not rval:
            continue
        from_way = via_node = to_way = None
        for mem in rel.iter("member"):
            role, mtype, ref = mem.get("role"), mem.get("type"), mem.get("ref")
            if role == "from" and mtype == "way":
                from_way = ref
            elif role == "via" and mtype == "node":
                via_node = ref
            elif role == "to" and mtype == "way":
                to_way = ref
        if from_way and via_node and to_way:
            out.append({
                "fromWayId": str(from_way),
                "viaNodeId": str(via_node),
                "toWayId": str(to_way),
                "restriction": str(rval),
            })
    return out


def _edge_bearing(e: dict[str, Any]) -> float:
    coords = e.get("coordinates") or []
    if len(coords) < 2:
        return 0.0
    return _bearing(coords[0], coords[-1])


def _merge_turn_weights(*maps: dict[str, dict[str, float]] | None) -> dict[str, dict[str, float]]:
    merged: dict[str, dict[str, float]] = {}
    for m in maps:
        if not m:
            continue
        for src, outs in m.items():
            dst_map = merged.setdefault(str(src), {})
            for dst, weight in outs.items():
                dst_map[str(dst)] = float(weight)
    return merged


def _apply_auto_restrictions(
    edges: list[dict[str, Any]],
    restrictions: list[dict[str, str]],
    explicit_weights: dict[str, dict[str, float]],
) -> dict[str, dict[str, float]]:
    auto_weights: dict[str, dict[str, float]] = {}
    outs_by_node: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for e in edges:
        outs_by_node[str(e["from"])].append(e)

    # 1. Explicit OSM <relation type="restriction"> rules
    for r in restrictions:
        from_way, via_node, to_way, rtype = r["fromWayId"], r["viaNodeId"], r["toWayId"], r["restriction"]
        ins = [
            e for e in edges
            if str(e["to"]) == via_node and from_way in [str(w) for w in e.get("osmWayIds", [])]
        ]
        outs_at_via = outs_by_node.get(via_node, [])
        matching_outs = {
            e["id"] for e in outs_at_via if to_way in [str(w) for w in e.get("osmWayIds", [])]
        }
        if not ins or not matching_outs:
            continue
        for e_in in ins:
            if rtype.startswith("no_"):
                for out_id in matching_outs:
                    auto_weights.setdefault(e_in["id"], {})[out_id] = 0.0
            elif rtype.startswith("only_"):
                for e_out in outs_at_via:
                    if e_out["id"] not in matching_outs:
                        auto_weights.setdefault(e_in["id"], {})[e_out["id"]] = 0.0

    # 2. Geometric U-turn guard (>150 deg reversal within the same corridor at nodes with alternatives)
    for e_in in edges:
        if e_in.get("role") != "road":
            continue
        via = str(e_in["to"])
        outs = [o for o in outs_by_node.get(via, []) if o.get("role") == "road"]
        if len(outs) < 2:
            continue
        b_in = _edge_bearing(e_in)
        for e_out in outs:
            if e_out["corridor"] != e_in["corridor"]:
                continue
            b_out = _edge_bearing(e_out)
            delta = abs((b_out - b_in + 180.0) % 360.0 - 180.0)
            if delta > 150.0:
                if e_out["id"] not in explicit_weights.get(e_in["id"], {}):
                    auto_weights.setdefault(e_in["id"], {})[e_out["id"]] = 0.0

    return auto_weights


def build_knot_network(osm_path: str | Path, spec: KnotSpec | dict[str, Any]) -> dict[str, Any]:
    """Build a directed CTM network from OSM and augment with restriction-derived turn weights."""
    legacy_spec = _spec_to_legacy_dict(spec)
    path = Path(osm_path)
    net = explore_build_network(path, legacy_spec)
    restrictions = parse_osm_restrictions(path)
    explicit = (legacy_spec.get("network") or {}).get("turnWeights") or {}
    net["osmRestrictions"] = restrictions
    net["autoTurnWeights"] = _apply_auto_restrictions(net["edges"], restrictions, explicit)
    return net


def _to_node_signal_plan(node_spec: NodeSignalSpec | dict[str, Any]) -> NodeSignalPlan:
    if isinstance(node_spec, NodeSignalSpec):
        return NodeSignalPlan(
            node_id=node_spec.nodeId,
            cycle_sec=float(node_spec.cycleSec),
            intergreen_sec=float(node_spec.intergreenSec),
            phases=[
                SignalPhaseGroup(
                    edges=list(p.edges),
                    green_share=float(p.greenShare),
                    min_green=float(p.minGreen),
                    max_green=float(p.maxGreen),
                )
                for p in node_spec.phases
            ],
        )
    return NodeSignalPlan(
        node_id=str(node_spec["nodeId"]),
        cycle_sec=float(node_spec.get("cycleSec", 90.0)),
        intergreen_sec=float(node_spec.get("intergreenSec", 6.0)),
        phases=[
            SignalPhaseGroup(
                edges=list(p.get("edges", [])),
                green_share=float(p.get("greenShare", 0.5)),
                min_green=float(p.get("minGreen", 0.2)),
                max_green=float(p.get("maxGreen", 0.7)),
            )
            for p in node_spec.get("phases", [])
        ],
    )


def build_knot_phase_params(
    net: dict[str, Any],
    spec: KnotSpec | dict[str, Any],
    selected_interventions: list[str] | None = None,
    stage: ConstructionStageSpec | dict[str, Any] | None = None,
    use_reinforcement: bool = True,
    dt_sec: float | None = None,
) -> tuple[PhaseParams, dict[str, Any]]:
    """Compile a KnotSpec network + stage + selected interventions into CTM PhaseParams."""
    a = A()
    ph, cons = a.physics, a.construction
    legacy_spec = _spec_to_legacy_dict(spec)
    dt = float(dt_sec if dt_sec is not None else legacy_spec.get("dtSec", ph.dtSec))

    # Determine active interventions (selected_interventions + stage.activeInterventions)
    stage_dict = stage.model_dump() if isinstance(stage, ConstructionStageSpec) else (dict(stage) if stage else None)
    active_ids: set[str] | None = None
    if selected_interventions is not None:
        active_ids = set(selected_interventions)
        if stage_dict and stage_dict.get("activeInterventions"):
            active_ids |= set(stage_dict["activeInterventions"])

    actions: list[dict[str, Any]] = []
    if isinstance(spec, KnotSpec):
        for opt in spec.interventions:
            if active_ids is None or opt.id in active_ids:
                actions.extend(opt.actions)
    else:
        for opt in legacy_spec.get("interventions", []):
            if active_ids is None or opt.get("id") in active_ids:
                actions.extend(opt.get("actions", []))
        if not actions:
            actions = list((legacy_spec.get("intervention") or {}).get("actions", []))

    active_new_edge_ids = {
        str(op["id"]) for op in actions if op.get("type") == "new_edge" and op.get("id")
    }
    has_unnamed_new_edge = any(op.get("type") == "new_edge" and not op.get("id") for op in actions)
    if active_ids is None:
        raw = list(net["edges"])
    else:
        raw = [
            e
            for e in net["edges"]
            if not e.get("proposedOnly")
            or str(e["id"]) in active_new_edge_ids
            or has_unnamed_new_edge
        ]

    eps: dict[str, EdgeParams] = {}
    for e in raw:
        length_m = max(float(e["realLengthM"]), float(e["freeFlowKmh"]) / 3.6 * dt)
        eps[e["id"]] = EdgeParams(
            id=e["id"],
            corridor=e["corridor"],
            in_nudo=e["role"] in ("road", "pole_in", "pole_out"),
            from_node=str(e["from"]),
            to_node=str(e["to"]),
            length_m=length_m,
            lanes=int(e["lanes"]),
            vfree_kmh=float(e["freeFlowKmh"]),
            vfree_base_kmh=float(e["freeFlowKmh"]),
            signal=bool(e.get("signal", False)),
        )

    pole = legacy_spec.get("pole")
    if pole and pole.get("gateCapacityPceS") is not None:
        for e in raw:
            if e["role"] == "pole_in":
                eps[e["id"]].sink_cap_pce_s = float(pole["gateCapacityPceS"])

    # Stage workzones & reinforcement
    rein = (stage_dict or {}).get("reinforcement", {}) if (stage_dict and use_reinforcement) else {}
    night = bool(rein.get("nightWorkOnly", False))
    for w in (stage_dict or {}).get("works", []):
        for e in _sel_edges(raw, w.get("edges"), roles=("road", "source", "sink", "pole_in", "pole_out")):
            p = eps[e["id"]]
            p.under_construction = True
            if night:
                p.cap_factor = float(cons.nightWorkCapacityFactor)
                p.vfree_kmh = min(p.vfree_kmh, float(cons.nightWorkFreeFlowKmh))
                continue
            closed = int(w.get("closedLanes", 1))
            full = closed >= p.lanes
            p.lanes = max(1, p.lanes - closed)
            p.cap_factor = (
                float(w["capFactor"])
                if w.get("capFactor") is not None
                else float(cons.rawCapacityFactor) * (float(cons.fullClosureCapacityFactor) if full else 1.0)
            )
            p.vfree_kmh = min(p.vfree_kmh, float(w.get("freeFlowKmh") or cons.rawFreeFlowKmh))
    if rein:
        for x in rein.get("extraCapacity", []):
            for e in _sel_edges(raw, x.get("edges")):
                eps[e["id"]].extra_cap_pce_s += float(x.get("extraCapPceS", cons.tempDetourCapacityGainPce))

    # Build base signal plans from spec.signalPlans + add_signal intervention actions
    signal_plans: dict[str, NodeSignalPlan] = {}
    base_plans = spec.signalPlans if isinstance(spec, KnotSpec) else legacy_spec.get("signalPlans", [])
    for sp in base_plans:
        plan = _to_node_signal_plan(sp)
        signal_plans[plan.node_id] = plan

    adaptive = False
    g0 = float(ph.signalGreenShareDefault)
    for op in actions:
        otype = op.get("type")
        if otype == "capacity":
            for e in _sel_edges(raw, op.get("edges")):
                p = eps[e["id"]]
                p.lanes += int(op.get("addLanes", 0))
                p.cap_factor *= float(op.get("capFactor", 1.0))
        elif otype == "signal_green":
            for e in _sel_edges(raw, op.get("edges")):
                if e.get("signal"):
                    eps[e["id"]].cap_factor *= (g0 + float(op.get("greenBoost", 0.1))) / g0
        elif otype == "adaptive_signals":
            adaptive = True
        elif otype == "pole_gate":
            for e in raw:
                if e["role"] == "pole_in":
                    eps[e["id"]].sink_cap_pce_s = float(op["capPceS"])
        elif otype == "add_signal":
            plan = _to_node_signal_plan(op)
            signal_plans[plan.node_id] = plan
            for group in plan.phases:
                for eid in group.edges:
                    if eid in eps:
                        eps[eid].signal = True

    edges = list(eps.values())

    # Base demand (same across all stages/interventions)
    dem = _base_demand(net, legacy_spec)
    cars, trucks = dict(dem["cars"]), dict(dem["trucks"])
    if "pole_out" not in eps:
        cars.pop("pole_out", None)
        trucks.pop("pole_out", None)
    if rein and "pole_out" in trucks:
        trucks["pole_out"] *= 1.0 - float(rein.get("truckOffPeakShiftPct", 0.0)) / 100.0

    # Turn ratios merging autoTurnWeights with explicit network.turnWeights
    netcfg = legacy_spec.get("network") or {}
    merged_weights = _merge_turn_weights(net.get("autoTurnWeights"), netcfg.get("turnWeights"))
    pole_edges = {e.id for e in edges if any(r["id"] == e.id and r["role"] == "pole_in" for r in raw)}
    cont_bonus = float(netcfg.get("continueBonus", DEFAULTS["continueBonus"]))
    turn = _turns(
        edges,
        cont_bonus,
        exclude_out=pole_edges | {r["id"] for r in raw if r.get("proposedOnly")},
        weights=merged_weights,
    )

    ins_of: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        ins_of[e.to_node].append(e.id)
    info: dict[str, Any] = {"poleTargetInVehH": 0.0, "poleExpectedInVehH": 0.0, "newEdgeExpectedVehH": {}}
    demand_tot = {k: cars.get(k, 0.0) + trucks.get(k, 0.0) for k in set(cars) | set(trucks)}

    for r in raw:
        if not r.get("proposedOnly") or r["id"] not in eps:
            continue
        p = eps[r["id"]]
        node_ins = [i for i in ins_of[p.from_node] if i != p.id]
        for i in ins_of[p.from_node]:
            turn.setdefault(i, {})[p.id] = 0.0
        if r["role"] == "pole_in" and r.get("poleShare") is not None and pole:
            f = _propagate(edges, demand_tot, turn)
            flow_in = sum(f.get(i, 0.0) for i in ins_of[p.from_node])
            target = float(pole.get("inVehPerHour", 0.0)) * float(r["poleShare"])
            share = min(float(pole.get("maxShare", DEFAULTS["poleMaxShare"])), target / flow_in) if flow_in > 0 else 0.0
        elif r.get("share") is not None:
            share = float(r["share"])
        else:
            other_lanes = sum(eps[j].lanes for j in turn.get(node_ins[0], {}) if j != p.id) if node_ins else 0
            share = p.lanes / (p.lanes + other_lanes) if (p.lanes + other_lanes) > 0 else 0.0
        _divert(turn, node_ins, p.id, share)
        info["newEdgeExpectedVehH"][p.id] = round(_propagate(edges, demand_tot, turn).get(p.id, 0.0), 1)

    if pole and "pole_in" in eps:
        pin = eps["pole_in"]
        node_ins = [i for i in ins_of[pin.from_node] if i != "pole_out"]
        for i in node_ins:
            turn.setdefault(i, {})[pin.id] = 0.0
        f = _propagate(edges, demand_tot, turn)
        flow_in = sum(f.get(i, 0.0) for i in node_ins)
        already = sum(v for k, v in info["newEdgeExpectedVehH"].items() if any(r["id"] == k and r["role"] == "pole_in" for r in raw))
        target = max(0.0, float(pole.get("inVehPerHour", 0.0)) - already)
        share = min(float(pole.get("maxShare", DEFAULTS["poleMaxShare"])), target / flow_in) if flow_in > 0 else 0.0
        _divert(turn, node_ins, pin.id, share)
        info["poleTargetInVehH"] = round(float(pole.get("inVehPerHour", 0.0)), 1)
        info["poleExpectedInVehH"] = round(_propagate(edges, demand_tot, turn).get(pin.id, 0.0) + already, 1)

    for i in list(turn):
        s = sum(turn[i].values())
        if s <= 0:
            outs = list(turn[i])
            turn[i] = {k: 1.0 / len(outs) for k in outs}
        else:
            turn[i] = {k: v / s for k, v in turn[i].items()}

    pp = PhaseParams(
        edges=edges,
        cars_per_hour=cars,
        trucks_per_hour=trucks,
        turn_cars=turn,
        turn_trucks=copy.deepcopy(turn),
        adaptive_signals=adaptive,
        green_boost=float(cons.tempSignalsGreenBoost) if (rein and rein.get("tempSignalsActive")) else 0.0,
        notes=[f"knot phase compiler (dt={dt}s)"],
        dt_sec=dt,
        signal_plans=signal_plans or None,
    )
    info["demandVehH"] = round(sum(demand_tot.values()), 1)
    info["sourceScale"] = dem["scale"]
    info["sourceScaleWorstEdge"] = dem["worstEdge"]
    return pp, info
