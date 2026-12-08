""""No elijas una obra, elige una secuencia": curvas acumuladas de horas-persona para 3 caminos con la misma demanda.

A) Todo junto: acceso completo con Plan de Refuerzo desde el mes 1.
B) Secuencia nud0: bahía de camiones primero (obra interna, sin cerrar pistas), y el acceso después, construido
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
from .simulate import _corridor_delay, _kpis, _run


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

    o_base = _run(full, "base")
    o_full_post = _run(full, "post_construction")
    o_works = _run(full, "construction_reinforced")
    o_bay = _run(bay_only, "post_construction")
    o_works_bay = run(_with_bay(build_phase(full, "construction_reinforced")), full.seed, full.demandProfile.horizonSec)

    d_base, c_base = _kpis(o_base).avgDelaySec, _corridor_delay(o_base)["caletera"]
    d_full_post, c_full_post = _kpis(o_full_post).avgDelaySec, _corridor_delay(o_full_post)["caletera"]
    d_works, c_works = _kpis(o_works).avgDelaySec, _corridor_delay(o_works)["caletera"]
    d_bay, c_bay = _kpis(o_bay).avgDelaySec, _corridor_delay(o_bay)["caletera"]
    d_works_bay, c_works_bay = _kpis(o_works_bay).avgDelaySec, _corridor_delay(o_works_bay)["caletera"]

    persons = o_base.completed_cars * dm.occupancyPersonsPerCar + o_base.completed_trucks * dm.occupancyPersonsPerTruck
    k = persons * dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0  # h-persona/mes por segundo de demora
    bus_k = dm.busesPerHourCaleteraEb * dm.busOccupancyPax * dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0
    D = int(round(req.construction.durationMonths))
    bay_m, ramp_start = int(sq.truckBayImplementationMonths), int(sq.rampStartMonthAfterBay)
    H = int(a.economics.maxHorizonMonths)

    def curve(monthly):  # monthly(m) -> (demora red, demora caletera) del mes m
        cum, out = 0.0, [{"month": 0, "netHours": 0.0}]
        for m in range(1, H + 1):
            net_d, cal_d = monthly(m)
            cum += (d_base - net_d) * k + (c_base - cal_d) * bus_k
            out.append({"month": m, "netHours": round(cum, 1)})
        return out

    a_curve = curve(lambda m: (d_works, c_works) if m <= D else (d_full_post, c_full_post))

    def seq(m):
        if m <= bay_m:
            return (d_base, c_base)
        if m <= ramp_start:
            return (d_bay, c_bay)
        if m <= ramp_start + D:
            return (d_works_bay, c_works_bay)
        return (d_full_post, c_full_post)

    b_curve = curve(seq)
    c_curve = curve(lambda m: (d_base, c_base) if m <= bay_m else (d_bay, c_bay))

    def first_positive(c):
        return next((p["month"] for p in c if p["month"] > 0 and p["netHours"] > 0), None)

    def at(c, m):
        return c[min(m, H)]["netHours"]

    paths = {
        "allAtOnce": {"label": "Todo junto (acceso + refuerzo)", "curve": a_curve},
        "nudoceroSequence": {"label": "Secuencia nud0: bahía primero, acceso después", "curve": b_curve},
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
            f"secuencia nud0: {n(paths['nudoceroSequence']['cumulativeHours60'])} (desde el mes {paths['nudoceroSequence']['firstPositiveMonth']}); "
            f"solo bahía: {n(paths['truckBayOnly']['cumulativeHours60'])}."
        ),
    }
