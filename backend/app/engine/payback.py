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
    if c.nightWorkOnly:
        cost += e.reinforcementNightWorkMClp
    if c.tempDetourActive:
        cost += e.reinforcementDetourMClp
    if c.tempSignalsActive:
        cost += e.reinforcementTempSignalsMClp
    cost += c.truckOffPeakShiftPct * e.reinforcementTruckShiftMClpPerPct
    return cost


def _payback_after_works(lost: float, saved: float, duration: float, max_h: int, sentinel: float) -> float:
    if lost <= 0:
        return 0.0
    if saved <= 0:
        return sentinel
    m = lost / saved
    return round(m, 1) if duration + m <= max_h else sentinel


def compute_payback(
    req: SimulationRequest,
    delay_sec: dict[str, float],
    person_trips_peak: float,
    troncal_trips_delta_peak: float,
) -> PaybackAnalysis:
    """delay_sec: avgDelaySec por fase. person_trips_peak: viajes-persona completados en la hora punta base."""
    a = A()
    ec, dm = a.economics, a.demand
    dur = float(req.construction.durationMonths)
    daily_persons = person_trips_peak * dm.peakHoursPerDay
    per_month = daily_persons * dm.workingDaysPerMonth / 3600.0  # horas-persona por segundo de demora por mes

    loss_raw_m = (delay_sec["construction_raw"] - delay_sec["base"]) * per_month
    loss_rei_m = (delay_sec["construction_reinforced"] - delay_sec["base"]) * per_month
    saved_m = (delay_sec["base"] - delay_sec["post_construction"]) * per_month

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

    vst = ec.socialValueTimeClpPerHour
    social = saved_m * 12 * vst * (1 + ec.fuelSavingsFactor) / 1e6
    tariffs = a.concession.tagTariffs
    avg_peak = sum(t["peakClp"] for t in tariffs) / len(tariffs)
    tag_delta = troncal_trips_delta_peak * a.concession.troncalShareThroughGantry * avg_peak * dm.peakHoursPerDay * dm.workingDaysPerMonth * 12 / 1e6

    cf = a.concession.coFunding
    pb_raw = _payback_after_works(lost_raw, saved_m, dur, max_h, sentinel)
    pb_rei = _payback_after_works(lost_rei, saved_m, dur, max_h, sentinel)
    summary = (
        f"El acceso ahorra {saved_m:,.0f} horas-persona/mes (≈ {social:,.0f} MM CLP/año de valor social). "
        f"Patagónica capta el beneficio directo de accesibilidad; la concesionaria ve {tag_delta:+,.0f} MM CLP/año en flujo pagado; "
        f"el aporte público se canaliza vía mitigación IMIV (Ley 20.958). Cifras económicas no verificadas."
    ).replace(",", ".")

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
