"""Genera los fallbacks de backend/data/cache/*.json (forma exacta del contrato) para los endpoints con APIs externas.
Uso: python -m backend.scripts.make_fallbacks
"""
from __future__ import annotations

import json

from backend.app.config import A, CACHE, MOCK, unverified_assumptions
from backend.app.contract import (
    CompareSimulationResponse, FichaResponse, FichaSection, GroundTruthResponse, OptimizeResponse, ParetoCandidate, Permit,
    TagTariff, dump,
)
from backend.app.presets import PRESETS


def w(name, model):
    (CACHE / name).write_text(json.dumps(dump(model), ensure_ascii=False, indent=1))
    print("ok", name)


def main():
    a = A()
    gt = GroundTruthResponse(
        source="cached_snapshot",
        fetchedAt="2026-12-05T21:30:00Z",
        activeRoadworks=[],  # se llena SOLO con datos reales vía Firecrawl (no inventar obras)
        tagTariffs=[TagTariff(**t) for t in a.concession.tagTariffs],
        permits=[
            Permit(stage="construction", name="Modificación de enlace / obra en faja concesionada", authority="DGC MOP / Inspección Fiscal",
                   legalCitation="DS 900 MOP (Ley de Concesiones de Obras Públicas) — POR VERIFICAR con Croma", estimatedMonths="6-12", riskLevel="high"),
            Permit(stage="construction", name="Informe de Mitigación de Impacto Vial (IMIV)", authority="SEREMITT RM / Municipalidad de Conchalí",
                   legalCitation="Ley 20.958 (Aportes al Espacio Público) — POR VERIFICAR con Croma", estimatedMonths="3-6", riskLevel="medium"),
            Permit(stage="construction", name="Permiso de Ocupación de Calzada / plan de desvío", authority="Municipalidad de Conchalí / UOCT",
                   legalCitation="Ordenanza municipal y Ley de Tránsito — POR VERIFICAR con Croma", estimatedMonths="1-2", riskLevel="low"),
            Permit(stage="operation", name="Programación semafórica (planes horarios)", authority="UOCT",
                   legalCitation="Competencia UOCT (MTT) — POR VERIFICAR con Croma", estimatedMonths="1", riskLevel="low"),
        ],
    )
    if (CACHE / "croma_snapshot.json").exists():
        print("skip ground_truth_snapshot.json (ya existe la cosecha real de Croma: scripts/harvest_croma.py)")
    else:
        w("ground_truth_snapshot.json", gt)

    cands, best = [], None
    for k, p in PRESETS.items():
        r = CompareSimulationResponse.model_validate_json((MOCK / f"{k}.json").read_text())
        post = r.phases.post_construction
        d = (post.kpis.avgDelaySec - r.phases.base.kpis.avgDelaySec) / r.phases.base.kpis.avgDelaySec * 100
        c = ParetoCandidate(label=p["label"], config=r.request, delayDeltaPct=round(d, 1), movedCongestion=post.spillback.movedCongestion,
                            paybackMonths=r.payback.paybackMonthsReinforced, capexMClp=r.payback.capexMClp)
        cands.append(c)
        if not c.movedCongestion and (best is None or c.paybackMonths < best.paybackMonths):
            best = c
    w("optimize_fallback.json", OptimizeResponse(
        evaluatedCount=len(cands), bestConfig=best.config, paretoCandidates=cands,
        reasoning="Fallback determinista (sin Velum): se evaluaron los presets con el motor y se eligió el de menor payback sin traslado de fila."))

    w("ficha_fallback.json", FichaResponse(
        title="NudoCero · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
        subtitle="Plantilla sin IA: se completa con los KPIs reales de /api/simulate/compare",
        sections=[FichaSection(title=t, body="{{" + k + "}}") for t, k in [
            ("Caso", "case"), ("Alternativas comparadas (misma demanda)", "alternatives"), ("Efecto medido", "kpis"),
            ("¿Movió el taco?", "spillback"), ("Payback Vial", "payback"), ("Costos, permisos e incentivos", "terrain")]],
        unverifiedAssumptions=unverified_assumptions(), source="template"))


if __name__ == "__main__":
    main()
