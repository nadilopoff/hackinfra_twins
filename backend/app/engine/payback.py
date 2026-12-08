"""Payback Vial (horas-persona) + modelo económico de la concesión. Fórmulas del brief 5.3 + aclaraciones."""
from __future__ import annotations

import math

from ..config import A
from ..contract import (
    CoFunding,
    ConcessionImpact,
    MonthlyPoint,
    PaybackAnalysis,
    SimulationRequest,
)


def capex_mclp(req: SimulationRequest) -> float:
    e, i = A().economics, req.intervention
    c = 0.0
    if i.directAccessRamp:
        c += e.capexAccessMClp
        if i.decelerationLane:
            c += e.capexDecelLaneMClp
    if i.adaptiveSignals:
        c += e.capexAdaptiveSignalsMClp
    if i.dedicatedTruckBay:
        c += e.capexTruckBayMClp
    return c


def reinforcement_mclp(req: SimulationRequest) -> float:
    e, c = A().economics, req.construction
    cost = 0.0
    dur_scale = float(c.durationMonths) / float(e.referenceDurationMonths)
    if c.nightWorkOnly:
        cost += e.reinforcementNightWorkMClp * dur_scale
    if c.tempDetourActive:
        cost += e.reinforcementDetourMClp
    if c.tempSignalsActive:
        cost += e.reinforcementTempSignalsMClp
    cost += c.truckOffPeakShiftPct * e.reinforcementTruckShiftMClpPerPct * dur_scale
    return round(cost, 4)


def _payback_after_works(lost: float, saved: float, duration: float, max_h: int, sentinel: float) -> float:
    if saved <= 0:  # sin ahorro post-obra la inversión nunca se recupera (aunque la obra no cueste horas)
        return sentinel
    if lost <= 0:
        return 0.0
    m = lost / saved
    return round(m, 1) if duration + m <= max_h else sentinel


def compute_payback(
    req: SimulationRequest,
    delay_sec: dict[str, float],
    cars_peak: float,
    trucks_peak: float,
    troncal_trips_delta_peak: float,
    caletera_delay_sec: dict[str, float] | None = None,
) -> PaybackAnalysis:
    """delay_sec: avgDelaySec por fase. cars_peak / trucks_peak: viajes completados en la hora punta base.

    Horas-persona = vehículos × ocupación. Valor social (MDSF 2026): autos por pasajero-hora; camiones con el VST
    de la carga por vehículo-hora (no por persona).
    """
    a = A()
    ec, dm = a.economics, a.demand
    person_trips_peak = cars_peak * dm.occupancyPersonsPerCar + trucks_peak * dm.occupancyPersonsPerTruck
    dur = float(req.construction.durationMonths)
    daily_persons = person_trips_peak * dm.peakHoursPerDay
    per_month = daily_persons * dm.workingDaysPerMonth / 3600.0  # horas-persona por segundo de demora por mes

    loss_raw_m = (delay_sec["construction_raw"] - delay_sec["base"]) * per_month
    loss_rei_m = (delay_sec["construction_reinforced"] - delay_sec["base"]) * per_month
    saved_m = (delay_sec["base"] - delay_sec["post_construction"]) * per_month
    # Pasajeros de bus en la caletera oriente (Red Movilidad): sufren la demora del corredor caletera.
    bus_saved_m = 0.0
    if caletera_delay_sec:
        bus_month = dm.busesPerHourCaleteraEb * dm.busOccupancyPax * dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0
        cb = caletera_delay_sec["base"]
        loss_raw_m += (caletera_delay_sec["construction_raw"] - cb) * bus_month
        loss_rei_m += (caletera_delay_sec["construction_reinforced"] - cb) * bus_month
        bus_saved_m = (cb - caletera_delay_sec["post_construction"]) * bus_month
        saved_m += bus_saved_m

    lost_raw, lost_rei = max(0.0, loss_raw_m * dur), max(0.0, loss_rei_m * dur)
    max_h, min_h, sentinel = int(ec.maxHorizonMonths), int(ec.minHorizonMonths), float(ec.noPaybackSentinel)

    curve, cr, ci = [MonthlyPoint(month=0, netHoursRaw=0.0, netHoursReinforced=0.0)], 0.0, 0.0
    horizon = max_h
    for m in range(1, max_h + 1):
        works = max(0.0, min(1.0, dur - (m - 1)))  # fracción del mes en obra
        cr += -loss_raw_m * works + saved_m * (1 - works)
        ci += -loss_rei_m * works + saved_m * (1 - works)
        curve.append(MonthlyPoint(month=m, netHoursRaw=round(cr, 1), netHoursReinforced=round(ci, 1)))
        if m >= min_h and m >= dur and cr >= 0 and ci >= 0:
            horizon = m
            break
    curve = curve[: horizon + 1]

    # monetización: horas ahorradas por vehículo/mes × (ocupación × VST pasajero | VST carga)
    sec_saved = max(0.0, delay_sec["base"] - delay_sec["post_construction"])
    veh_month = dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0 * sec_saved
    clp_month = veh_month * (cars_peak * dm.occupancyPersonsPerCar * ec.socialValueTimeClpPerHour + trucks_peak * ec.socialValueTimeTruckClpPerHour)
    clp_month += max(0.0, bus_saved_m) * ec.socialValueTimeClpPerHour
    social = clp_month * 12 * (1 + ec.fuelSavingsFactor) / 1e6
    tariffs = a.concession.tagTariffs
    avg_peak = sum(t["peakClp"] for t in tariffs) / len(tariffs)
    tag_delta = (troncal_trips_delta_peak * a.concession.troncalShareThroughGantry * a.concession.billableSharePct / 100
                 * avg_peak * dm.peakHoursPerDay * dm.workingDaysPerMonth * 12 / 1e6)

    cf = a.concession.coFunding
    pb_raw = _payback_after_works(lost_raw, saved_m, dur, max_h, sentinel)
    pb_rei = _payback_after_works(lost_rei, saved_m, dur, max_h, sentinel)
    def n(x: float, sign: bool = False) -> str:
        return (f"{x:+,.0f}" if sign else f"{x:,.0f}").replace(",", ".")

    summary = (
        f"El acceso ahorra {n(saved_m)} horas-persona/mes (≈ {n(social)} MM CLP/año de valor social). "
        f"Patagónica capta el beneficio directo de accesibilidad; la concesionaria ve {n(tag_delta, True)} MM CLP/año en flujo pagado; "
        f"el aporte público se canaliza vía mitigación IMIV (Ley 20.958). La concesión vence en {a.concession.concessionEndYear}: "
        f"la concesionaria tiene poco horizonte para recuperar inversión, lo que justifica el co-financiamiento. "
        f"Precedente real: las 'Obras de Mitigación Walmart' en Autopista Central (DS MOP 133/2019) las pagó el privado y se incorporaron a la concesión. "
        f"Valor social del tiempo y tarifas: MDSF/MOP 2026 (verificados); CAPEX y costos de refuerzo: supuestos."
    )

    return PaybackAnalysis(
        capexMClp=round(capex_mclp(req), 1),
        reinforcementCostMClp=round(reinforcement_mclp(req), 1),
        constructionLostHoursRaw=round(lost_raw, 1),
        constructionLostHoursReinforced=round(lost_rei, 1),
        monthlySavedHoursPost=round(max(0.0, saved_m), 1),
        paybackMonthsRaw=pb_raw,
        paybackMonthsReinforced=pb_rei,
        socialBenefitAnnualMClp=round(max(0.0, social), 1),
        concessionImpact=ConcessionImpact(
            tagRevenueDeltaAnnualMClp=round(tag_delta, 1),
            recommendedCoFunding=CoFunding(**cf),
            incentiveSummary=summary,
        ),
        monthlyCurve=curve,
    )


def finite(x: float) -> float:
    return x if math.isfinite(x) else 0.0
