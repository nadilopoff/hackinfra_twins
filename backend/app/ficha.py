"""Ficha Breve por plantilla (fallback sin IA), rellenada SOLO con KPIs calculados y supuestos marcados."""
from __future__ import annotations

from .config import unverified_assumptions
from .contract import CompareSimulationResponse, FichaResponse, FichaSection


def _n(x: float, d: int = 0) -> str:
    return f"{x:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _pb(m: float) -> str:
    return "no se recupera en 60 meses" if m >= 999 else f"{_n(m, 1)} meses tras la obra"


def build_template_ficha(r: CompareSimulationResponse) -> FichaResponse:
    p, pb, q = r.phases, r.payback, r.request
    b, raw, rei, post = p.base.kpis, p.construction_raw.kpis, p.construction_reinforced.kpis, p.post_construction.kpis
    sec = [
        FichaSection(title="Caso", body="Nudo Vespucio Norte / El Cortijo (Conchalí). Acceso al Centro de Empresas El Cortijo, caletera y Enlace Ruta 5. "
                     f"Hora punta de {_n(q.demandProfile.horizonSec / 60)} min con {_n(q.demandProfile.carsPerHour)} autos/h y {_n(q.demandProfile.trucksPerHour)} camiones/h."),
        FichaSection(title="Alternativas comparadas (misma demanda y semilla)", body="Hoy · Obra sin plan · Obra con Plan de Refuerzo · Obra terminada."),
        FichaSection(title="Efecto medido", body=(
            f"Demora media: hoy {_n(b.avgDelaySec)} s · obra sin plan {_n(raw.avgDelaySec)} s · con refuerzo {_n(rei.avgDelaySec)} s · terminada {_n(post.avgDelaySec)} s. "
            f"Fila máxima: {_n(b.maxQueueMeters)} m → {_n(post.maxQueueMeters)} m. Viajes completados: {_n(b.completedTrips)} → {_n(post.completedTrips)}; pendientes {_n(b.pendingTrips)} → {_n(post.pendingTrips)}.")),
        FichaSection(title="¿Movió el taco?", body=f"Obra terminada: {p.post_construction.spillback.verdict} Obra con refuerzo: {p.construction_reinforced.spillback.verdict}"),
        FichaSection(title="Payback Vial", body=(
            f"Horas-persona perdidas en obra: {_n(pb.constructionLostHoursRaw)} sin plan vs {_n(pb.constructionLostHoursReinforced)} con refuerzo. "
            f"Ahorro post-obra: {_n(pb.monthlySavedHoursPost)} h-persona/mes. Payback: {_pb(pb.paybackMonthsRaw)} sin plan; {_pb(pb.paybackMonthsReinforced)} con refuerzo.")),
        FichaSection(title="Costos, permisos e incentivos (supuestos por verificar)", body=(
            f"CAPEX {_n(pb.capexMClp)} MM CLP + Plan de Refuerzo {_n(pb.reinforcementCostMClp)} MM CLP. "
            f"Beneficio social {_n(pb.socialBenefitAnnualMClp)} MM CLP/año. {pb.concessionImpact.incentiveSummary}")),
    ]
    return FichaResponse(title="NudoCero · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
                         subtitle=f"Hash reproducible {r.reproducibleHash[:12]} · cifras de costos y tarifas no verificadas",
                         sections=sec, unverifiedAssumptions=unverified_assumptions(), source="template")
