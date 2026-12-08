"""Conecta benchmarks verificados de costos (cost_benchmarks.json) con bandas CAPEX para intervenciones."""
from __future__ import annotations

import json
import statistics
from functools import lru_cache
from typing import Any

from ..config import A, DATA
from ..contract import SimulationRequest
from .payback import capex_mclp


@lru_cache(maxsize=1)
def load_cost_benchmarks() -> dict[str, Any]:
    """Carga los benchmarks verificados de costos desde JSON."""
    return json.loads((DATA / "cost_benchmarks.json").read_text(encoding="utf-8"))


def benchmark_summary_by_category() -> dict[str, dict[str, Any]]:
    """Agrupa benchmarks verificados con costo positivo por categoría y calcula min/mediana/max."""
    benchmarks = load_cost_benchmarks().get("benchmarks", [])
    by_category: dict[str, list[dict[str, Any]]] = {}
    for entry in benchmarks:
        if entry.get("verified") is True and isinstance(entry.get("costMClp"), (int, float)) and entry["costMClp"] > 0:
            by_category.setdefault(entry["category"], []).append(entry)

    result: dict[str, dict[str, Any]] = {}
    for category, entries in by_category.items():
        costs = [float(item["costMClp"]) for item in entries]
        result[category] = {
            "count": len(costs),
            "minMClp": round(min(costs), 2),
            "medianMClp": round(float(statistics.median(costs)), 2),
            "maxMClp": round(max(costs), 2),
            "benchmarkIds": [item["id"] for item in entries],
        }
    return result


def intervention_capex_band(req: SimulationRequest) -> dict[str, Any]:
    """Calcula la banda CAPEX (bajo/puntual/alto en MM CLP) con procedencia de benchmarks verificados."""
    e = A().economics
    i = req.intervention
    summary = benchmark_summary_by_category()
    ref = load_cost_benchmarks().get("reference", {})

    components: list[dict[str, Any]] = []

    if i.directAccessRamp:
        point = float(e.capexAccessMClp)
        cat_name = "enlace_desnivelado"
        cat = summary.get(cat_name, {})
        low = min(point, round(point * 0.75, 1))
        high = max(point, round(point * 1.40, 1))
        components.append(
            {
                "key": "directAccessRamp",
                "label": "Acceso directo desde troncal",
                "pointMClp": round(point, 2),
                "lowMClp": low,
                "highMClp": high,
                "benchmarkCategory": cat_name,
                "verifiedBenchmarkCount": int(cat.get("count", 0)),
                "benchmarkIds": list(cat.get("benchmarkIds", [])),
                "note": "Rampa de acceso puntual; los benchmarks verificados corresponden a enlaces desnivelados completos, por lo que se aplica banda acotada (-25%/+40%).",
            }
        )

    if i.decelerationLane and i.directAccessRamp:
        point = float(e.capexDecelLaneMClp)
        cat_name = "pista_desaceleracion"
        cat = summary.get(cat_name)
        low = round(min(point * 0.80, cat["minMClp"]), 1) if cat else round(point * 0.80, 1)
        high = round(max(point * 1.25, cat["maxMClp"]), 1) if cat else round(point * 1.25, 1)
        low, high = min(low, point), max(high, point)
        components.append(
            {
                "key": "decelerationLane",
                "label": "Pista de desaceleración",
                "pointMClp": round(point, 2),
                "lowMClp": low,
                "highMClp": high,
                "benchmarkCategory": cat_name,
                "verifiedBenchmarkCount": int(cat["count"]) if cat else 0,
                "benchmarkIds": list(cat["benchmarkIds"]) if cat else [],
                "note": "Banda anclada a licitaciones adjudicadas de pista de desaceleración en Mercado Público.",
            }
        )

    if i.adaptiveSignals:
        point = float(e.capexAdaptiveSignalsMClp)
        cat_name = "semaforo_interseccion"
        cat = summary.get(cat_name)
        low = round(min(point * 0.80, cat["minMClp"]), 1) if cat else round(point * 0.80, 1)
        high = round(max(point * 1.25, cat["maxMClp"]), 1) if cat else round(point * 1.25, 1)
        low, high = min(low, point), max(high, point)
        components.append(
            {
                "key": "adaptiveSignals",
                "label": "Semáforos adaptativos",
                "pointMClp": round(point, 2),
                "lowMClp": low,
                "highMClp": high,
                "benchmarkCategory": cat_name,
                "verifiedBenchmarkCount": int(cat["count"]) if cat else 0,
                "benchmarkIds": list(cat["benchmarkIds"]) if cat else [],
                "note": "Banda anclada a 4 licitaciones verificadas de semaforización de cruces en Mercado Público.",
            }
        )

    if i.dedicatedTruckBay:
        point = float(e.capexTruckBayMClp)
        cat_name = "patio_camiones_m2"
        cat = summary.get(cat_name)
        low = min(point, round(point * 0.75, 1))
        high = (
            round(max(point * 1.35, min(cat["maxMClp"], point * 2.5)), 1)
            if cat
            else round(point * 1.35, 1)
        )
        high = max(high, point)
        components.append(
            {
                "key": "dedicatedTruckBay",
                "label": "Bahía dedicada de camiones",
                "pointMClp": round(point, 2),
                "lowMClp": low,
                "highMClp": high,
                "benchmarkCategory": cat_name,
                "verifiedBenchmarkCount": int(cat["count"]) if cat else 0,
                "benchmarkIds": list(cat["benchmarkIds"]) if cat else [],
                "note": "Banda referenciada a parqueaderos de camiones acotada a escala de patio industrial.",
            }
        )

    point_total = round(float(capex_mclp(req)), 2)
    low_total = round(sum(c["lowMClp"] for c in components), 2)
    high_total = round(sum(c["highMClp"] for c in components), 2)

    return {
        "pointEstimateMClp": point_total,
        "lowMClp": min(low_total, point_total),
        "highMClp": max(high_total, point_total),
        "components": components,
        "ufReference": {
            "ufDate": ref.get("ufDate"),
            "ufClp": ref.get("ufClp"),
        },
    }
