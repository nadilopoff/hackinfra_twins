""""No elijas una obra, elige una secuencia": curvas acumuladas de horas-persona para 3 caminos con la misma demanda.

A) Todo junto: acceso completo con Plan de Refuerzo desde el mes 1.
B) Secuencia NudoCero: bahía de camiones primero (obra interna, sin cerrar pistas), y el acceso después, construido
   con la bahía ya operando (la obra duele menos porque la fila de El Cortijo ya no bloquea la caletera).
C) Solo bahía.
Todas las demoras salen del CTM; los meses de implementación son supuestos (assumptions.yaml → sequence).
"""
from __future__ import annotations

import copy

from ..config import A
from ..contract import SimulationRequest
from .ctm import run
from .phases import build_phase
from .simulate import _kpis, _run


def _delay(pp, req) -> float:
    return _kpis(run(pp, req.seed, req.demandProfile.horizonSec)).avgDelaySec


def _with_bay(pp):
    pp = copy.deepcopy(pp)
    for e in pp.edges:
        if e.id == "acc_yard":
            e.sink_cap_pce_s = A().physics.yardCapacityWithBayPcePerSec
    return pp


def n(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def run_sequence(req: SimulationRequest) -> dict:
    a = A()
    dm, sq = a.demand, a.sequence
    full = req.model_copy(update={"phase": None, "intervention": req.intervention.model_copy(update={
        "directAccessRamp": True, "decelerationLane": True, "adaptiveSignals": True, "dedicatedTruckBay": True})})
    bay_only = full.model_copy(update={"intervention": full.intervention.model_copy(update={
        "directAccessRamp": False, "decelerationLane": False, "adaptiveSignals": False})})

    base = _run(full, "base")
    d_base = _kpis(base).avgDelaySec
    d_full_post = _kpis(_run(full, "post_construction")).avgDelaySec
    d_works = _kpis(_run(full, "construction_reinforced")).avgDelaySec
    d_bay = _kpis(_run(bay_only, "post_construction")).avgDelaySec
    d_works_bay = _delay(_with_bay(build_phase(full, "construction_reinforced")), full)

    persons = base.completed_cars * dm.occupancyPersonsPerCar + base.completed_trucks * dm.occupancyPersonsPerTruck
    k = persons * dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0  # h-persona/mes por segundo de demora
    D = int(round(req.construction.durationMonths))
    bay_m, ramp_start = int(sq.truckBayImplementationMonths), int(sq.rampStartMonthAfterBay)
    H = int(a.economics.maxHorizonMonths)

    def curve(monthly):  # monthly(m) -> demora del mes m
        cum, out = 0.0, [{"month": 0, "netHours": 0.0}]
        for m in range(1, H + 1):
            cum += (d_base - monthly(m)) * k
            out.append({"month": m, "netHours": round(cum, 1)})
        return out

    a_curve = curve(lambda m: d_works if m <= D else d_full_post)

    def seq(m):
        if m <= bay_m:
            return d_base
        if m <= ramp_start:
            return d_bay
        if m <= ramp_start + D:
            return d_works_bay
        return d_full_post

    b_curve = curve(seq)
    c_curve = curve(lambda m: d_base if m <= bay_m else d_bay)

    def first_positive(c):
        return next((p["month"] for p in c if p["month"] > 0 and p["netHours"] > 0), None)

    def at(c, m):
        return c[min(m, H)]["netHours"]

    paths = {
        "allAtOnce": {"label": "Todo junto (acceso + refuerzo)", "curve": a_curve},
        "nudoceroSequence": {"label": "Secuencia NudoCero: bahía primero, acceso después", "curve": b_curve},
        "truckBayOnly": {"label": "Solo bahía de camiones", "curve": c_curve},
    }
    for p in paths.values():
        p["firstPositiveMonth"] = first_positive(p["curve"])
        p["cumulativeHours24"] = at(p["curve"], 24)
        p["cumulativeHours60"] = at(p["curve"], 60)
    best = max(paths, key=lambda x: paths[x]["cumulativeHours60"])
    return {
        "delaysSec": {"base": d_base, "worksAllAtOnce": d_works, "truckBayOnly": d_bay, "worksWithBay": d_works_bay, "fullPost": d_full_post},
        "assumptions": {"truckBayImplementationMonths": bay_m, "rampStartMonth": ramp_start, "rampWorksMonths": D},
        "paths": paths,
        "best": best,
        "verdict": (
            f"Con la misma demanda, «{paths[best]['label']}» acumula más horas-persona ahorradas a 60 meses ({n(paths[best]['cumulativeHours60'])}). "
            f"Todo junto: {n(paths['allAtOnce']['cumulativeHours60'])} (rinde desde el mes {paths['allAtOnce']['firstPositiveMonth']}); "
            f"secuencia NudoCero: {n(paths['nudoceroSequence']['cumulativeHours60'])} (desde el mes {paths['nudoceroSequence']['firstPositiveMonth']}); "
            f"solo bahía: {n(paths['truckBayOnly']['cumulativeHours60'])}."
        ),
    }
