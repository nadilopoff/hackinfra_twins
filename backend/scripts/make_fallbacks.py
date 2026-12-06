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

    from backend.app.contract import OptimizeRequest
    from backend.app.engine.optimize import optimize
    from backend.app.presets import preset_request

    tpl = preset_request("preset3_nudocero_refuerzo")
    res, _ = optimize(OptimizeRequest(demandProfile=tpl.demandProfile), tpl)
    w("optimize_fallback.json", res)

    # Modo juez (control remoto): las 192 combinaciones con demanda de hoy y con el mall abierto (+25%)
    from backend.app.engine.optimize import table

    tables = {}
    for mult in (1.0, 1.25):
        t = tpl.model_copy(update={"demandProfile": tpl.demandProfile.model_copy(update={"peakMultiplier": mult})})
        tables[str(mult)] = table(t)
    (CACHE / "optimize_table.json").write_text(json.dumps(tables, ensure_ascii=False, separators=(",", ":")))
    print("ok optimize_table.json")

    from backend.app.engine.sensitivity import run_sensitivity

    (CACHE / "sensitivity.json").write_text(json.dumps(run_sensitivity(), ensure_ascii=False, indent=1))
    print("ok sensitivity.json")

    from backend.app.engine.sequence import run_sequence

    (CACHE / "sequence.json").write_text(json.dumps(run_sequence(tpl), ensure_ascii=False, indent=1))
    print("ok sequence.json")

    # Fichas redactadas por Mistral para los 3 presets: quedan en el caché de disco (offline en la mesa).
    from backend.app import ai
    from backend.app.engine.simulate import compare
    from backend.app.ficha import build_template_ficha

    for k in PRESETS:
        f = ai.ficha(build_template_ficha(compare(preset_request(k))))
        print("ficha", k, f.source)

    w("ficha_fallback.json", FichaResponse(
        title="NudoCero · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
        subtitle="Plantilla sin IA: se completa con los KPIs reales de /api/simulate/compare",
        sections=[FichaSection(title=t, body="{{" + k + "}}") for t, k in [
            ("Caso", "case"), ("Alternativas comparadas (misma demanda)", "alternatives"), ("Efecto medido", "kpis"),
            ("¿Movió el taco?", "spillback"), ("Payback Vial", "payback"), ("Costos, permisos e incentivos", "terrain")]],
        unverifiedAssumptions=unverified_assumptions(), source="template"))


if __name__ == "__main__":
    main()
