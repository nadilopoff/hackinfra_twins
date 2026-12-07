"""Ficha Breve por plantilla (fallback sin IA), rellenada SOLO con KPIs calculados y supuestos marcados."""
from __future__ import annotations

import json

from .config import CACHE, unverified_assumptions
from .contract import CompareSimulationResponse, FichaResponse, FichaSection


def _n(x: float, d: int = 0) -> str:
    return f"{x:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _pb(m: float) -> str:
    return "no se recupera en 60 meses" if m >= 999 else f"{_n(m, 1)} meses tras la obra"


def _facts() -> dict:
    f = CACHE / "croma_snapshot.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def build_template_ficha(r: CompareSimulationResponse) -> FichaResponse:
    p, pb, q = r.phases, r.payback, r.request
    f = _facts()
    tr, con, sp, lg = f.get("transit", {}), f.get("concession", {}), f.get("socialPrices2026", {}), f.get("legal", {})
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
        FichaSection(title="Personas afectadas (datos verificados)", body=(
            f"Frente a El Cortijo paran {len(tr.get('routesAtFrontStops', []))} recorridos de buses ({', '.join(tr.get('routesAtFrontStops', []))}); "
            f"la caletera en obra recibe ~20 buses/h en punta (Red Movilidad). Metro {(tr.get('metro') or {}).get('name', 'Los Libertadores')} "
            f"a {_n((tr.get('metro') or {}).get('distanceM', 0))} m. Vespucio Norte: {_n(con.get('monthlyTransactionsAug2026') or 0)} pasadas/mes, "
            f"{con.get('heavyVehicleSharePct', '–')}% pesados (MOP, ago 2026).") if f else "Sin snapshot de Croma."),
        FichaSection(title="Costos, permisos e incentivos", body=(
            f"CAPEX {_n(pb.capexMClp)} MM CLP + Plan de Refuerzo {_n(pb.reinforcementCostMClp)} MM CLP (SUPUESTOS, por verificar). "
            f"Beneficio social {_n(pb.socialBenefitAnnualMClp)} MM CLP/año con VST MDSF 2026 = {_n(sp.get('vstUrbanInVehicleClpPerPaxHour') or 0)} CLP/h-pasajero "
            f"y {_n(sp.get('vstFreightClpPerTruckHour') or 0)} CLP/h-camión. "
            "Permiso clave: modificación por interés público del contrato de concesión (DS MOP 900/1996 art. 19; precedente DS MOP 270/2016 en Vespucio Norte, ≈ 8 meses con toma de razón). "
            f"IMIV según Ley 20.958 y DS 30 MTT ({(lg.get('imivRegulation') or {}).get('url', '')}). "
            f"{pb.concessionImpact.incentiveSummary}")),
    ]
    return FichaResponse(title="nud0 · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
                         subtitle=f"Hash reproducible {r.reproducibleHash[:12]} · cifras de costos y tarifas no verificadas",
                         sections=sec, unverifiedAssumptions=unverified_assumptions(), source="template")
