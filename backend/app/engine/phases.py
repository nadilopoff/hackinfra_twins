"""Traduce (request, fase) → parámetros del CTM: arcos activos, pistas, capacidad, velocidad, demanda y giros.

Reglas (brief 5.2):
- Si la intervención no incluye obra vial (acceso directo o pista de desaceleración), las fases de obra = base.
- base: red actual. Sin acceso directo, sin intervención.
- construction_raw: arcos underConstruction con max(1, pistas − closedLanes), capacidad × rawCapacityFactor y
  v_libre = rawFreeFlowKmh. Ningún refuerzo.
- construction_reinforced: igual que raw, salvo los refuerzos activados:
  nightWorkOnly (en punta solo fricción: sin cierre de pistas, capacidad × nightWorkCapacityFactor),
  truckOffPeakShiftPct (camiones de punta → valle, misma demanda diaria), tempDetourActive (+capacidad caletera en obra),
  tempSignalsActive (+verde al movimiento crítico).
- post_construction: intervención en régimen: acceso directo (+ reparto de demanda), pista de desaceleración
  (si falta, la troncal pierde capacidad por frenazos), semáforos adaptativos, bahía de camiones.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field

from ..config import A, network
from ..contract import SimulationRequest


@dataclass
class SignalPhaseGroup:
    edges: list[str]
    green_share: float
    min_green: float = 0.2
    max_green: float = 0.7


@dataclass
class NodeSignalPlan:
    node_id: str
    cycle_sec: float = 90.0
    intergreen_sec: float = 6.0
    phases: list[SignalPhaseGroup] = field(default_factory=list)


@dataclass
class EdgeParams:
    id: str
    corridor: str
    in_nudo: bool
    from_node: str
    to_node: str
    length_m: float
    lanes: int
    vfree_kmh: float  # v libre efectiva de la fase
    vfree_base_kmh: float  # para el tiempo de viaje en flujo libre (demora)
    cap_factor: float = 1.0
    extra_cap_pce_s: float = 0.0
    signal: bool = False
    under_construction: bool = False  # bandera visual del frame (obra activa en esta fase)
    sink_cap_pce_s: float | None = None


@dataclass
class PhaseParams:
    edges: list[EdgeParams]
    cars_per_hour: dict[str, float]  # por arco fuente
    trucks_per_hour: dict[str, float]
    turn_cars: dict[str, dict[str, float]]
    turn_trucks: dict[str, dict[str, float]]
    adaptive_signals: bool = False
    green_boost: float = 0.0
    notes: list[str] = field(default_factory=list)
    dt_sec: float | None = None
    signal_plans: dict[str, NodeSignalPlan] | None = None


def _flow_into(turn: dict, shares: dict, target: str) -> float:
    """Flujo (fracción de la demanda) que llega a `target` sin congestión, un nivel aguas arriba."""
    f = shares.get(target, 0.0)
    for up, outs in turn.items():
        if target in outs:
            f += shares.get(up, 0.0) * outs[target]
    return f


def build_phase(req: SimulationRequest, phase: str) -> PhaseParams:
    a = A()
    ph, dm, cons, itv = a.physics, a.demand, a.construction, a.intervention
    net = network()
    post = phase == "post_construction"
    # Solo hay obra en la vía si se construye el acceso directo o la pista de desaceleración. La bahía de camiones es
    # interna a El Cortijo y los semáforos adaptativos se instalan sin cerrar pistas en punta.
    road_works = req.intervention.directAccessRamp or req.intervention.decelerationLane
    works = phase.startswith("construction") and road_works
    reinforced = phase == "construction_reinforced" and road_works  # sin obra vial no hay plan de refuerzo que aplicar
    c, i = req.construction, req.intervention
    night = reinforced and c.nightWorkOnly
    ramp = post and i.directAccessRamp

    edges: list[EdgeParams] = []
    closed_set = set(cons.closedLanesAppliesTo)
    for e in net["edges"]:
        if e["proposedOnly"] and not ramp:
            continue
        p = EdgeParams(
            id=e["id"], corridor=e["corridorId"], in_nudo=e["inNudo"], from_node=e["fromNode"], to_node=e["toNode"],
            length_m=e["lengthM"], lanes=e["lanes"], vfree_kmh=e["freeFlowKmh"], vfree_base_kmh=e["freeFlowKmh"],
            signal=e["hasSignal"],
        )
        if works and e["underConstruction"] and e["id"] in closed_set:
            p.under_construction = True
            if p.corridor == "vespucio_troncal" and not night:
                p.lanes = max(1, p.lanes - min(int(c.closedLanes), int(cons.troncalMaxClosedLanes)))
                p.cap_factor = cons.rawTroncalCapacityFactor
                p.vfree_kmh = min(p.vfree_kmh, cons.rawTroncalFreeFlowKmh)
            elif night:
                p.cap_factor = cons.nightWorkCapacityFactor
                p.vfree_kmh = min(p.vfree_kmh, cons.nightWorkFreeFlowKmh)
            else:
                closed = min(int(c.closedLanes), int(cons.troncalMaxClosedLanes)) if p.corridor == "vespucio_troncal" else int(c.closedLanes)
                full_closure = closed >= p.lanes  # se cierran todas las pistas: queda una pista de contingencia
                p.lanes = max(1, p.lanes - closed)
                p.cap_factor = cons.rawCapacityFactor * (cons.fullClosureCapacityFactor if full_closure else 1.0)
                p.vfree_kmh = min(p.vfree_kmh, cons.rawFreeFlowKmh)
            if reinforced and c.tempDetourActive and p.corridor == "caletera":
                p.extra_cap_pce_s = cons.tempDetourCapacityGainPce
        if e["id"] == "acc_yard":
            p.sink_cap_pce_s = ph.yardCapacityWithBayPcePerSec if (post and i.dedicatedTruckBay) else ph.yardCapacityPcePerSec
        if post and e["id"] == "vt_eb_nudo" and i.directAccessRamp:
            p.cap_factor *= itv.decelLaneTroncalCapacityFactor if i.decelerationLane else itv.noDecelLaneTroncalCapacityFactor
        if e["id"] == "acc_direct_ramp":
            p.lanes = int(itv.directRampLanes)
        edges.append(p)

    mult = req.demandProfile.peakMultiplier or 1.0
    cars_h = req.demandProfile.carsPerHour * mult
    trucks_h = req.demandProfile.trucksPerHour * mult
    if reinforced:
        trucks_h *= 1 - c.truckOffPeakShiftPct / 100.0
    sc = dict(dm.sourceShareCars)
    st = dict(dm.sourceShareTrucks)
    tc = copy.deepcopy(dm.turnRatiosCars)
    tt = copy.deepcopy(dm.turnRatiosTrucks)
    notes = []
    if ramp:
        # Reparto de demanda con acceso directo: parte de los viajes caletera→El Cortijo pasan a troncal + rampa.
        for shares, turn in ((sc, tc), (st, tt)):
            to_acc = shares["cal_eb_w"] * turn["cal_eb_nudo"]["acc_in"]
            moved = to_acc * dm.rampShiftFromCaletera
            in_cal_old = _flow_into(turn, shares, "cal_eb_nudo")
            acc_new = in_cal_old * turn["cal_eb_nudo"]["acc_in"] - moved
            shares["cal_eb_w"] -= moved
            shares["vt_eb_w"] += moved
            in_cal_new = _flow_into(turn, shares, "cal_eb_nudo")
            r_acc = max(0.0, acc_new / in_cal_new) if in_cal_new > 0 else 0.0
            turn["cal_eb_nudo"] = {"cal_eb_e": 1 - r_acc, "acc_in": r_acc}
            in_vt = shares["vt_eb_w"] * turn["vt_eb_w"]["vt_eb_nudo"] + _flow_into(turn, shares, "ramp_r5_vt")
            r_ramp = min(0.9, moved / in_vt) if in_vt > 0 else 0.0
            turn["vt_eb_nudo"] = {"vt_eb_e": 1 - r_ramp, "acc_direct_ramp": r_ramp}
        notes.append("acceso directo: reparto de demanda caletera→troncal aplicado")
    active = {e.id for e in edges}
    for turn in (tc, tt):
        for up in list(turn):
            turn[up] = {k: v for k, v in turn[up].items() if k in active}
            s = sum(turn[up].values())
            if s > 0:
                turn[up] = {k: v / s for k, v in turn[up].items()}
    # Tráfico de paso (autopistas/arteriales externas): igual en las 4 fases (assumptions.yaml).
    # truckOffPeakShiftPct aplica SOLO a la logística propia del polo (trucks_h), nunca a backgroundTrucksPerHour.
    bg_c, bg_t = dm.backgroundCarsPerHour, dm.backgroundTrucksPerHour
    cars = {k: v * cars_h + bg_c.get(k, 0.0) * mult for k, v in sc.items()}
    trucks = {k: v * trucks_h + bg_t.get(k, 0.0) * mult for k, v in st.items()}
    for k in set(bg_c) - set(cars):
        cars[k] = bg_c[k] * mult
    for k in set(bg_t) - set(trucks):
        trucks[k] = bg_t[k] * mult
    return PhaseParams(
        edges=edges,
        cars_per_hour=cars,
        trucks_per_hour=trucks,
        turn_cars=tc, turn_trucks=tt,
        adaptive_signals=post and i.adaptiveSignals,
        green_boost=cons.tempSignalsGreenBoost if (reinforced and c.tempSignalsActive) else 0.0,
        notes=notes,
    )
