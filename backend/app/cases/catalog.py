"""Catálogo de nudos de Santiago para la vista /santiago (no es parte del contrato 6.2).

- `piloto`: El Cortijo / Vespucio Norte, el único caso modelado con su propio gemelo (portada "/").
- `exploratorio`: punto con gemelo exploratorio ya corrido (backend/data/cases/<id>.json): red OSM real, demanda supuesta.
- `candidato`: punto con fuentes (santiago_points.json) pero sin gemelo todavía.

Solo lee archivos versionados: no simula nada en vivo.
"""
from __future__ import annotations

import json
from pathlib import Path

from .explore import EXPLORATORY_LABEL

CASES_DIR = Path(__file__).resolve().parents[2] / "data" / "cases"
POINTS_FILE = CASES_DIR / "santiago_points.json"

# Datos del piloto con fuente (docs/DATOS_VERIFICADOS.md). Coordenadas: centro de la red del gemelo de la portada.
PILOT = {
    "id": "el-cortijo",
    "name": "El Cortijo / Vespucio Norte",
    "comuna": "Conchalí",
    "lat": -33.3666,
    "lon": -70.6959,
    "kind": "piloto",
    "kindLabel": "Modelado (piloto)",
    "problem": (
        "Diagnóstico oficial del sector (EAE Plan Seccional El Cortijo, MINVU 2024): «el nivel de flujo es tal que supera "
        "su capacidad, aumentando los tiempos en desplazamiento considerablemente» y «los vehículos de carga mediana y "
        "pesada generan mayor tráfico lo que retrasa el transporte público»."
    ),
    "problemSources": [
        "https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf",
    ],
    "pendingDecision": (
        "Proyecto de mall abierto El Cortijo (US$ 25,2 M, ingresado a la municipalidad en enero de 2026) y la pregunta del "
        "track: ¿el acceso desde Vespucio Norte alivia el nudo o traslada la fila?"
    ),
    "decisionSources": [
        "https://www.df.cl/regiones/magallanes/holding-patagonica-de-magallanes-proyecta-invertir-us-25-millones-para",
        "https://www.adnradio.cl/2026/01/23/este-es-el-nuevo-mall-abierto-que-podria-abrir-en-santiago-inversion-de-us-25-millones/",
    ],
    "nud0Question": (
        "¿Qué secuencia de obras (bahía de camiones, acceso directo, pista de desaceleración, plan de obra) reduce la demora "
        "sin mover el taco a otra calle, contando lo que cuesta la obra mientras se construye?"
    ),
    "dataNeeded": "Aforos de la concesionaria y programación semafórica de la UOCT para calibrar (hoy la demanda es supuesta y está en assumptions.yaml).",
    "hasTwin": True,
    "href": "/",
}

KIND_LABEL = {"exploratorio": "Gemelo exploratorio", "candidato": "Candidato (sin gemelo)"}
POINT_KEYS = ("id", "name", "comuna", "lat", "lon", "fitScore", "problem", "problemSources", "pendingDecision",
              "decisionSources", "nud0Question", "dataNeeded", "exploratoryFit", "osmCheck")


def _case_file(case_id: str) -> Path | None:
    if not case_id or "/" in case_id or ".." in case_id or case_id == "santiago_points":
        return None
    f = CASES_DIR / f"{case_id}.json"
    return f if f.is_file() else None


def _summary(case: dict) -> dict:
    ph = case.get("phases", {})
    return {
        "label": case.get("case", {}).get("label", EXPLORATORY_LABEL),
        "confidence": (case.get("review") or {}).get("confidence"),
        "avgDelaySec": {p: d["kpis"]["avgDelaySec"] for p, d in ph.items()},
        "maxQueueMeters": {p: d["kpis"]["maxQueueMeters"] for p, d in ph.items()},
    }


def list_cases() -> dict:
    data = json.loads(POINTS_FILE.read_text(encoding="utf-8"))
    items = [dict(PILOT)]
    for p in data.get("points", []):
        f = _case_file(p.get("id", ""))
        kind = "exploratorio" if f else "candidato"
        item = {k: p[k] for k in POINT_KEYS if k in p}
        item.update({"kind": kind, "kindLabel": KIND_LABEL[kind], "hasTwin": bool(f)})
        if f:
            case = json.loads(f.read_text(encoding="utf-8"))
            item["twin"] = _summary(case)
            item["label"] = item["twin"]["label"]
        items.append(item)
    order = {"piloto": 0, "exploratorio": 1, "candidato": 2}
    items.sort(key=lambda x: order[x["kind"]])  # sort estable: respeta el orden del archivo dentro de cada tipo
    return {
        "title": "Santiago: dónde más sirve nud0",
        "exploratoryLabel": EXPLORATORY_LABEL,
        "researchedAt": data.get("researchedAt"),
        "method": data.get("method"),
        "context": data.get("context"),
        "cases": items,
    }


def get_case(case_id: str) -> dict | None:
    f = _case_file(case_id)
    if not f:
        return None
    return json.loads(f.read_text(encoding="utf-8"))
