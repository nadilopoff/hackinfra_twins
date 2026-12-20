"""Deterministic Chilean IMIV / SECTRA technical ficha generator (JSON + Markdown, es-CL)."""
from __future__ import annotations

import hashlib
import json
from typing import Any

from ..config import A
from .schema import KnotSpec


def _fmt_num(x: float, decimals: int = 1) -> str:
    if decimals == 0:
        return f"{x:,.0f}".replace(",", ".")
    s = f"{x:,.{decimals}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def _calibration_badge(spec: KnotSpec, calibration: dict[str, Any] | None) -> str:
    after = (calibration or {}).get("after") or {}
    if spec.calibrationLevel == "calibrated" or after.get("meetsSectraStandard"):
        return "Calibrado SECTRA (GEH < 5)"
    if spec.calibrationLevel == "semi_calibrated" or calibration is not None:
        return "Semi-calibrado (aforos parciales)"
    return "Exploratorio (sin aforos calibrados)"


def build_imiv_ficha(
    spec: KnotSpec,
    scenario: dict[str, Any],
    optimization: dict[str, Any] | None = None,
    sequence: dict[str, Any] | None = None,
    calibration: dict[str, Any] | None = None,
    transit: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Compile a deterministic, auditable IMIV/SECTRA technical report in Chilean Spanish."""
    ec = A().economics
    badge = _calibration_badge(spec, calibration)

    base_delay = float(scenario["kpis"]["base"]["avgDelaySec"])
    post_delay = float(scenario["postAvgDelaySec"])
    delta_pct = float(scenario["postDelayDeltaPct"])
    spill = scenario["spillback"]
    ph = scenario["personHours"]
    capex_band = scenario["capexRangeMClp"]
    rein_cost = float(scenario["reinforcementCostMClp"])
    total_cost = float(scenario["costMClp"])
    payback_m = float(scenario["paybackMonths"])
    social_mclp = float(scenario["socialBenefitAnnualMClp"])

    sentinel = float(ec.noPaybackSentinel)
    if payback_m >= sentinel:
        payback_txt = f"sin recuperación dentro del horizonte ({spec.horizonMonths} meses)"
    elif payback_m <= 0.0:
        payback_txt = "beneficio inmediato (sin disrupción por obra vial)"
    else:
        payback_txt = f"recuperación de horas-persona en {_fmt_num(payback_m, 1)} meses tras el término de obra"

    # Executive summary (es-CL, strictly avoiding forbidden phrasing)
    spill_txt = (
        "con traslado de congestión hacia otro corredor (descartable)"
        if spill.get("movedCongestion")
        else "sin traslado de fila hacia otros corredores"
    )
    executive_summary = (
        f"Evaluación CTM del nudo «{spec.name}» ({badge}) con la misma demanda y semilla {spec.seed}. "
        f"La intervención seleccionada modifica la demora media de {_fmt_num(base_delay)} a {_fmt_num(post_delay)} s/veh "
        f"({delta_pct:+.1f}%), {spill_txt}. "
        f"Ahorro post-obra estimado: {_fmt_num(float(ph['monthlySavedHoursPost']), 0)} h-persona/mes "
        f"(valor social anual MDSF 2026: {_fmt_num(social_mclp, 1)} MM CLP/año), {payback_txt}. "
        f"Banda paramétrica de inversión: {_fmt_num(capex_band['lowMClp'], 1)}–{_fmt_num(capex_band['highMClp'], 1)} MM CLP "
        f"(referencia media {_fmt_num(capex_band['midMClp'], 1)} MM CLP + refuerzo {_fmt_num(rein_cost, 1)} MM CLP)."
    )

    sections: list[dict[str, Any]] = []

    # 1. Identificación y trazabilidad
    cal_hash = (calibration or {}).get("calibrationHash")
    canon_payload = {
        "spec": spec.model_dump(),
        "selectedInterventions": scenario.get("selectedInterventions", []),
        "baseAvgDelaySec": round(base_delay, 2),
        "postAvgDelaySec": round(post_delay, 2),
        "movedCongestion": bool(spill.get("movedCongestion")),
        "costMClp": total_cost,
        "calibrationHash": cal_hash,
    }
    reproducible_hash = hashlib.sha256(
        json.dumps(canon_payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()

    sections.append({
        "id": "identificacion",
        "heading": "1. Identificación del nudo y trazabilidad",
        "metrics": {
            "knotId": spec.id,
            "name": spec.name,
            "calibrationBadge": badge,
            "seed": spec.seed,
            "dtSec": spec.dtSec,
            "horizonSec": spec.horizonSec,
            "horizonMonths": spec.horizonMonths,
            "reproducibleHash": reproducible_hash,
        },
        "notes": [
            "Todas las fases comparan la misma demanda base y la misma semilla determinista.",
            f"Hash SHA-256 reproducible: {reproducible_hash}",
        ],
    })

    # 2. Calibración GEH
    if calibration and calibration.get("after"):
        bf, af = calibration["before"], calibration["after"]
        sections.append({
            "id": "calibracion_geh",
            "heading": "2. Validación y calibración inversa GEH (estándar SECTRA / IMIV)",
            "metrics": {
                "matchedCount": af["matchedCount"],
                "beforeGehMean": bf["gehMean"],
                "afterGehMean": af["gehMean"],
                "afterGehMax": af["gehMax"],
                "gehPassRatePct": af["gehPassRatePct"],
                "rmseVehH": af["rmseVehH"],
                "r2": af["r2"],
                "meetsSectraStandard": af["meetsSectraStandard"],
                "calibrationHash": cal_hash,
            },
            "notes": [
                f"GEH medio reducido de {_fmt_num(bf['gehMean'], 2)} a {_fmt_num(af['gehMean'], 2)} "
                f"({_fmt_num(af['gehPassRatePct'], 1)}% de arcos con GEH < 5; R² = {_fmt_num(af['r2'], 3)}).",
                "Cumple criterio SECTRA (>=85% GEH < 5 y GEH máx < 10)."
                if af["meetsSectraStandard"]
                else "No alcanza todavía el umbral completo SECTRA (>=85% GEH < 5); revisar aforos o giros.",
            ],
        })
    else:
        sections.append({
            "id": "calibracion_geh",
            "heading": "2. Estado de calibración",
            "metrics": {"calibrationLevel": spec.calibrationLevel, "meetsSectraStandard": False},
            "notes": [
                "Modelo en modo exploratorio sin aforos de terreno calibrados. "
                "Para presentación formal IMIV (Ley 20.958) o SECTRA, cargar aforos CSV y ejecutar calibración GEH."
            ],
        })

    # 3. Impacto operacional y auditoría Anti-Spillback
    sections.append({
        "id": "impacto_y_antispillback",
        "heading": "3. Impacto operacional y auditoría Anti-Spillback",
        "metrics": {
            "baseAvgDelaySec": round(base_delay, 2),
            "postAvgDelaySec": round(post_delay, 2),
            "postDelayDeltaPct": delta_pct,
            "worksDelayDeltaPct": float(scenario.get("worksDelayDeltaPct", 0.0)),
            "movedCongestion": bool(spill.get("movedCongestion")),
            "spillbackScore": float(spill.get("spillbackScore", 0.0)),
            "constructionLostHours": float(ph["constructionLostHours"]),
            "monthlySavedHoursPost": float(ph["monthlySavedHoursPost"]),
            "socialBenefitAnnualMClp": social_mclp,
            "byCorridor": spill.get("byCorridor", []),
        },
        "notes": [str(spill.get("verdict", ""))],
    })

    # 4. Frente de Pareto y secuencia constructiva
    if optimization is not None or sequence is not None:
        ps_metrics: dict[str, Any] = {}
        ps_notes: list[str] = []
        if optimization is not None:
            best_opt = optimization.get("best")
            ps_metrics["evaluatedCount"] = optimization.get("evaluatedCount", 0)
            ps_metrics["discardedMovedCount"] = optimization.get("discardedMovedCount", 0)
            ps_metrics["paretoCount"] = len(optimization.get("paretoCandidates") or [])
            ps_metrics["bestInterventions"] = best_opt["selectedInterventions"] if best_opt else []
            ps_notes.append(
                f"Se evaluaron {ps_metrics['evaluatedCount']} combinaciones; "
                f"{ps_metrics['discardedMovedCount']} descartadas por trasladar congestión a otro corredor."
            )
            if best_opt:
                ps_notes.append(
                    f"Mejor alternativa sin traslado de fila: {', '.join(best_opt['selectedInterventions']) or 'sin intervención'} "
                    f"(demora {best_opt['postDelayDeltaPct']:+.1f}%, costo {_fmt_num(best_opt['totalCostMClp'], 1)} MM CLP)."
                )
        if sequence is not None:
            best_path = sequence.get("bestPath")
            ps_metrics["bestSequenceId"] = best_path["pathId"] if best_path else None
            ps_metrics["bestSequenceHoursEnd"] = best_path["cumulativeHoursEnd"] if best_path else 0.0
            if best_path:
                ps_notes.append(
                    f"Secuencia recomendada a {sequence.get('horizonMonths', spec.horizonMonths)} meses: "
                    f"«{best_path['name']}» ({_fmt_num(float(best_path['cumulativeHoursEnd']), 0)} h-persona netas acumuladas)."
                )
        sections.append({
            "id": "pareto_y_secuencia",
            "heading": "4. Optimización Pareto y secuencia constructiva",
            "metrics": ps_metrics,
            "notes": ps_notes,
        })

    # 5. Transporte público GTFS
    if transit is not None:
        sections.append({
            "id": "transporte_publico",
            "heading": "5. Transporte público (acoplamiento GTFS / buses)",
            "metrics": transit,
            "notes": [
                f"Paraderos acoplados: {transit.get('matchedStopsCount', 0)} "
                f"({transit.get('totalBusesPerHour', 0.0)} buses/h en corredores del nudo).",
                f"Impacto neto en pasajeros de bus: {_fmt_num(float(transit.get('monthlySavedBusPersonHours', 0.0)), 1)} h-persona/mes "
                f"(ocupación supuesta: {_fmt_num(float(transit.get('busOccupancyPax', 40.0)), 0)} pax/bus).",
            ],
        })

    # 6. Costos y supuestos
    sections.append({
        "id": "costos_y_supuestos",
        "heading": "6. Estimación paramétrica de costos y supuestos",
        "metrics": {
            "capexLowMClp": capex_band["lowMClp"],
            "capexMidMClp": capex_band["midMClp"],
            "capexHighMClp": capex_band["highMClp"],
            "reinforcementCostMClp": rein_cost,
            "totalCostMClp": total_cost,
            "vstPassengerClpPerHour": float(ec.socialValueTimeClpPerHour),
            "vstTruckClpPerHour": float(ec.socialValueTimeTruckClpPerHour),
        },
        "notes": [
            "Valor social del tiempo: MDSF Precios Sociales 2026 (verificado en assumptions.yaml).",
            "Bandas de CAPEX y costos del Plan de Refuerzo: estimación paramétrica referencial (sujeta a cubicación de ingeniería de detalle).",
            "Restricciones de giro desde OpenStreetMap más bloqueo geométrico de retornos >150°; validar giros críticos en terreno.",
        ],
    })

    # Render clean Markdown
    md_lines = [
        f"# Ficha Técnica Vial IMIV/SECTRA — {spec.name}",
        "",
        f"**Estado de calibración:** {badge}  ",
        f"**ID Nudo:** `{spec.id}` · **Semilla:** `{spec.seed}` · **Horizonte:** `{spec.horizonMonths}` meses · **Hash SHA-256:** `{reproducible_hash[:16]}…`",
        "",
        "## Resumen ejecutivo",
        "",
        executive_summary,
        "",
    ]
    for sec in sections:
        md_lines.append(f"## {sec['heading']}")
        md_lines.append("")
        for note in sec["notes"]:
            md_lines.append(f"- {note}")
        if sec["id"] == "impacto_y_antispillback" and sec["metrics"].get("byCorridor"):
            md_lines.extend([
                "",
                "| Corredor | Demora base (s/veh) | Demora post (s/veh) | Delta (%) | Cola máx (m) | Estado |",
                "|---|---:|---:|---:|---:|---|",
            ])
            for row in sec["metrics"]["byCorridor"]:
                md_lines.append(
                    f"| {row['name']} | {row['baseDelaySec']} | {row['phaseDelaySec']} | "
                    f"{row['deltaDelayPct']:+.1f}% | {row['maxQueueM']} | `{row['status']}` |"
                )
        md_lines.append("")

    markdown = "\n".join(md_lines).strip() + "\n"
    return {
        "title": f"Ficha Técnica Vial — {spec.name}",
        "knotId": spec.id,
        "calibrationBadge": badge,
        "reproducibleHash": reproducible_hash,
        "executiveSummary": executive_summary,
        "sections": sections,
        "markdown": markdown,
    }
