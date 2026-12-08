"""Orquestación: request → 4 fases CTM → KPIs + spillback + payback, en el modelo exacto del contrato."""
from __future__ import annotations

import hashlib
import json
from functools import lru_cache

from ..config import A
from ..contract import (
    PHASES, BriefKPIs, CompareSimulationResponse, EdgeFrameState, PhaseResults, SimulationFrame, SimulationRequest,
    SinglePhaseResult, dump,
)
from .ctm import RunOutput, run
from .kpis import CORRIDORS, build_spillback
from .payback import compute_payback
from .phases import build_phase

TRONCAL_ENTRIES = ("vt_eb_w", "vt_wb_e")  # todo viaje por la troncal pasa por un pórtico (supuesto)


def canonical(req: SimulationRequest) -> str:
    return json.dumps(dump(req.model_copy(update={"phase": None})), sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def request_hash(req: SimulationRequest) -> str:
    return hashlib.sha256(canonical(req).encode()).hexdigest()


@lru_cache(maxsize=256)
def _run_cached(canon: str, phase: str) -> RunOutput:
    req = SimulationRequest.model_validate_json(canon)
    return run(build_phase(req, phase), req.seed, req.demandProfile.horizonSec)


_NEUTRAL_INTERVENTION = {"directAccessRamp": False, "decelerationLane": False, "adaptiveSignals": False, "dedicatedTruckBay": False}
_NEUTRAL_CONSTRUCTION = {"durationMonths": 1, "closedLanes": 1, "nightWorkOnly": False, "truckOffPeakShiftPct": 0, "tempDetourActive": False, "tempSignalsActive": False}


def phase_key(req: SimulationRequest, phase: str) -> str:
    """Request reducido a lo que la fase realmente usa (mismo resultado, más aciertos de caché).

    base: demanda + semilla · raw: + pistas cerradas + si hay obra vial · reinforced: + obra completa + si hay obra vial ·
    post: + intervención. durationMonths no afecta la simulación (solo el payback).
    """
    i, c = req.intervention, req.construction
    road = {"directAccessRamp": i.directAccessRamp, "decelerationLane": i.decelerationLane}
    if phase == "base":
        inter, cons = _NEUTRAL_INTERVENTION, _NEUTRAL_CONSTRUCTION
    elif phase == "construction_raw":
        inter, cons = {**_NEUTRAL_INTERVENTION, **road}, {**_NEUTRAL_CONSTRUCTION, "closedLanes": c.closedLanes}
    elif phase == "construction_reinforced":
        inter, cons = {**_NEUTRAL_INTERVENTION, **road}, {**c.model_dump(), "durationMonths": 1}
    else:
        inter, cons = i.model_dump(), _NEUTRAL_CONSTRUCTION
    reduced = req.model_copy(update={"phase": None, "intervention": req.intervention.model_validate(inter),
                                     "construction": req.construction.model_validate(cons)})
    return canonical(reduced)


def _run(req: SimulationRequest, phase: str) -> RunOutput:
    return _run_cached(phase_key(req, phase), phase)


def _corridor_delay(o: RunOutput) -> dict[str, float]:
    return {c: max(0.0, o.corridor_excess_s.get(c, 0.0)) / max(1.0, o.corridor_served.get(c, 0.0)) for c in CORRIDORS}


def _kpis(o: RunOutput) -> BriefKPIs:
    dm = A().demand
    done = o.completed_cars + o.completed_trucks
    total_veh = max(done + o.pending, 1.0)
    excess = max(0.0, o.veh_seconds - o.tff_seconds)
    occ = (
        (o.completed_cars * dm.occupancyPersonsPerCar + o.completed_trucks * dm.occupancyPersonsPerTruck) / done
        if done > 1e-9
        else dm.occupancyPersonsPerCar
    )
    return BriefKPIs(
        avgDelaySec=round(excess / total_veh, 1),
        maxQueueMeters=round(o.max_queue_m, 1),
        completedTrips=round(done),
        pendingTrips=round(o.pending),
        avgSpeedKmh=round(o.veh_km / max(o.veh_seconds / 3600, 1e-9), 1),
        totalHoursLostPeak=round(excess / 3600 * occ, 1),  # horas-persona perdidas en la hora punta
    )


def _phase_result(req: SimulationRequest, phase: str, base: RunOutput, o: RunOutput) -> SinglePhaseResult:
    spill = build_spillback(phase, _corridor_delay(base), _corridor_delay(o), o.corridor_queue_max_m, o.queue_vm_outside, o.queue_vm_total, base.corridor_queue_max_m, base.queue_vm_outside)
    frames = [SimulationFrame(tSec=t, edges=[EdgeFrameState(**e) for e in es]) for t, es in o.frames]
    return SinglePhaseResult(phase=phase, kpis=_kpis(o), spillback=spill, frames=frames)


def run_phase(req: SimulationRequest, phase: str) -> SinglePhaseResult:
    return _phase_result(req, phase, _run(req, "base"), _run(req, phase))


def compare(req: SimulationRequest) -> CompareSimulationResponse:
    req = req.model_copy(update={"phase": None})
    outs = {ph: _run(req, ph) for ph in PHASES}
    results = {ph: _phase_result(req, ph, outs["base"], outs[ph]) for ph in PHASES}
    dm = A().demand
    b = outs["base"]
    tr_delta = sum(outs["post_construction"].edge_out.get(s, 0) for s in TRONCAL_ENTRIES) - sum(b.edge_out.get(s, 0) for s in TRONCAL_ENTRIES)
    pb = compute_payback(req, {ph: r.kpis.avgDelaySec for ph, r in results.items()}, b.completed_cars, b.completed_trucks, tr_delta,
                        {ph: _corridor_delay(o)["caletera"] for ph, o in outs.items()})
    return CompareSimulationResponse(reproducibleHash=request_hash(req), request=req, phases=PhaseResults(**results), payback=pb, computeTimeMs=0)
