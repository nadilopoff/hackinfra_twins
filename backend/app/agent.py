"""Velum, el agente ingeniero (CLAUDE.md 7.2): propone planes de obra, el gemelo los evalúa.

Bucle por rondas:
1. Parte de la mejor de las 192 combinaciones para la prioridad (pick sobre la tabla precalculada).
2. Velum recibe la prioridad, la mejor solución actual con sus métricas, el historial y el ESPACIO PERMITIDO
   (diseño fijo; solo cambia el plan de obra) y devuelve planes nuevos con una razón corta.
3. Cada plan se valida con Pydantic (fuera de rango, repetido o inválido → descartado) y lo evalúa el GEMELO con
   optimize.evaluate(). Ninguna cifra de Velum se usa como resultado.
4. Se guarda el mejor con la misma clave que pick(). Al final Velum redacta una conclusión (máx. 60 palabras) con
   control de cifras (_subset) y respaldo determinista.

Caché en disco por (prioridad, condiciones) en backend/data/cache/agent/<hash>.json: en la mesa sale al instante y offline.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import contract as C
from .ai import _subset
from .engine.optimize import OBJECTIVES, _label, evaluate, pick
from .integrations.llm import LLMError, velum

AGENT_CACHE = Path(__file__).resolve().parents[1] / "data" / "cache" / "agent"
AGENT_VERSION = "agent-v1"

# Mismas claves que optimize.pick(): el agente compite con la grilla en la misma cancha
KEYS: dict[str, tuple[str, ...]] = {
    "taco": ("postDelayDeltaPct", "worksDelayDeltaPct", "totalCostMClp"),
    "plata": ("totalCostMClp", "postDelayDeltaPct", "worksDelayDeltaPct"),
    "obra": ("worksDelayDeltaPct", "postDelayDeltaPct", "totalCostMClp"),
}
METRIC_LABEL = {
    "postDelayDeltaPct": "demora de la red después de la obra",
    "worksDelayDeltaPct": "demora durante la obra",
    "totalCostMClp": "costo total estimado",
}
METRIC_UNIT = {"postDelayDeltaPct": "puntos %", "worksDelayDeltaPct": "puntos %", "totalCostMClp": "MM CLP"}

SPACE = {
    "nightWorkOnly": "true o false (faena solo de noche)",
    "truckOffPeakShiftPct": "entero de 0 a 60 (% de camiones de la obra que se mueven fuera de la punta)",
    "tempDetourActive": "true o false (desvío temporal)",
    "tempSignalsActive": "true o false (semáforos de contingencia)",
    "closedLanes": "1 o 2 (pistas cerradas por la obra)",
    "durationMonths": "entero de 4 a 12 (meses de obra)",
}
PLAN_FIELDS = tuple(SPACE)


class Plan(BaseModel):
    """Un plan de obra dentro del espacio permitido. Cualquier cosa fuera de rango se descarta."""
    model_config = ConfigDict(extra="ignore")
    nightWorkOnly: bool
    truckOffPeakShiftPct: int = Field(ge=0, le=60)
    tempDetourActive: bool
    tempSignalsActive: bool
    closedLanes: Literal[1, 2]
    durationMonths: int = Field(ge=4, le=12)
    reason: str = ""

    def key(self) -> tuple:
        return tuple(getattr(self, f) for f in PLAN_FIELDS)

    def construction(self) -> dict:
        return {f: getattr(self, f) for f in PLAN_FIELDS}


SYSTEM = """Eres Velum, el agente ingeniero de tránsito de nud0, un gemelo digital del nudo Vespucio Norte / El Cortijo (Santiago).
El diseño de la obra está FIJO. Tu trabajo es proponer PLANES DE OBRA (cómo se construye) que mejoren la mejor solución
actual según la prioridad. Un simulador (el gemelo) evaluará cada plan; tú NO predices resultados ni das cifras de demora o costo.
Métricas que entrega el gemelo: postDelayDeltaPct (cambio de la demora de la red tras la obra vs hoy, negativo = mejor),
worksDelayDeltaPct (cambio de la demora durante la obra vs hoy, negativo = mejor), totalCostMClp (costo estimado, MM CLP),
moved (true = mueve el taco a otra calle: inaceptable).
Prioridades: "taco" = menor demora de la red, luego menor demora en obra, luego menor costo; "plata" = menor costo,
luego demora; "obra" = menor demora durante la obra sin mover el taco, luego demora de la red, luego costo.
Reglas: propone exactamente N planes NUEVOS (distintos entre sí y de todo lo ya probado), dentro del ESPACIO PERMITIDO.
Aprende del historial: si algo empeoró, no insistas; explora valores intermedios. Cada plan lleva "reason": una razón
de ingeniería en español de Chile, máximo 20 palabras, sin cifras de resultados.
Responde SOLO JSON: {"plans": [{"nightWorkOnly": bool, "truckOffPeakShiftPct": int, "tempDetourActive": bool,
"tempSignalsActive": bool, "closedLanes": 1|2, "durationMonths": int, "reason": "..."}]}"""

CONCLUSION_SYSTEM = """Eres Velum, el agente ingeniero de nud0. Te paso el resultado de tu búsqueda: lo evaluó el gemelo digital,
no tú. Escribe una conclusión en español de Chile para un jurado no técnico, máximo 60 palabras y 3 frases: qué plan de obra
recomiendas y si superó o no a la mejor de las 192 combinaciones de la grilla. Si no la superó, dilo con honestidad.
Usa SOLO cifras del JSON (puedes redondear a enteros) y di "según el gemelo". Un porcentaje negativo es una BAJA
respecto de hoy: escribe "baja 45 %" (nunca "45 %" a secas ni "-45 %"); uno positivo es un aumento: "sube 18 %". Los costos son estimaciones por validar.
Nunca digas que algo "se paga". No uses nombres de campos del JSON ni palabras en inglés. Responde JSON {"text": "..."}."""


def plan_label(c: Any) -> str:
    """Plan de obra legible, incluidas pistas cerradas y meses (lo que _label() del optimizador no muestra)."""
    g = (lambda k: c[k]) if isinstance(c, dict) else (lambda k: getattr(c, k))
    parts = ["faena nocturna" if g("nightWorkOnly") else "faena diurna"]
    if g("truckOffPeakShiftPct"):
        parts.append(f"{g('truckOffPeakShiftPct'):.0f}% camiones fuera de punta")
    if g("tempDetourActive"):
        parts.append("desvío temporal")
    if g("tempSignalsActive"):
        parts.append("semáforos de contingencia")
    lanes = int(g("closedLanes"))
    parts.append(f"{lanes} pista{'s' if lanes > 1 else ''} cerrada{'s' if lanes > 1 else ''}")
    parts.append(f"{g('durationMonths'):.0f} meses")
    return " · ".join(parts)


def _metrics(ev: dict) -> dict:
    return {
        "postDelayDeltaPct": ev["postDelayDeltaPct"],
        "worksDelayDeltaPct": ev["worksDelayDeltaPct"],
        "moved": bool(ev["moved"]),
        "paybackMonths": ev["payback"],
        "totalCostMClp": ev["totalCost"],
    }


def _feasible(m: dict) -> bool:
    return not m["moved"] and m["postDelayDeltaPct"] < 0


def _key(objective: str, m: dict) -> tuple:
    return tuple(m[k] for k in KEYS.get(objective, KEYS["taco"]))


def _better(objective: str, a: dict, b: dict) -> bool:
    """¿a es estrictamente mejor que b según la prioridad? (solo factibles: sin mover el taco)."""
    return _feasible(a) and (not _feasible(b) or _key(objective, a) < _key(objective, b))


def _improvement(objective: str, agent: dict, grid: dict) -> dict | None:
    """Primera métrica de la clave en que el agente supera a la grilla (mejora absoluta, siempre ≥ 0)."""
    for k in KEYS.get(objective, KEYS["taco"]):
        if agent[k] < grid[k]:
            return {"metric": k, "label": METRIC_LABEL[k], "unit": METRIC_UNIT[k], "grid": grid[k], "agent": agent[k],
                    "delta": round(grid[k] - agent[k], 1)}
        if agent[k] > grid[k]:
            return None
    return None


def cache_key(objective: str, need_access: bool, mall: bool) -> str:
    payload = {"v": AGENT_VERSION, "objective": objective, "needAccess": bool(need_access), "mall": bool(mall)}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:16]


def cache_path(objective: str, need_access: bool, mall: bool) -> Path:
    return AGENT_CACHE / f"{cache_key(objective, need_access, mall)}.json"


def load_cached(objective: str, need_access: bool, mall: bool) -> dict | None:
    p = cache_path(objective, need_access, mall)
    try:
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    except (OSError, ValueError):
        return None


def list_cached() -> list[dict]:
    out = []
    for p in sorted(AGENT_CACHE.glob("*.json")) if AGENT_CACHE.exists() else []:
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        out.append({"key": p.stem, "objective": d.get("objective"), "objectiveLabel": d.get("objectiveLabel"),
                    "needAccess": d.get("needAccess"), "mall": d.get("mall"), "status": d.get("status"),
                    "improved": d.get("improved"), "improvement": d.get("improvement"), "generatedAt": d.get("generatedAt")})
    return out


def _save(res: dict) -> None:
    p = cache_path(res["objective"], res["needAccess"], res["mall"])
    try:  # en Vercel el disco es de solo lectura: el caché es optimización, nunca punto de falla
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError:
        pass


def _fmt(x: float) -> str:
    s = f"{x:,.1f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return s[:-2] if s.endswith(",0") else s


def _template_conclusion(res: dict) -> str:
    b, imp = res["best"], res.get("improvement")
    if res["status"] == "no_works":
        return ("La mejor solución para esta prioridad no tiene obra vial, así que no hay plan de obra que optimizar: "
                "según el gemelo, la grilla de 192 combinaciones ya tiene la respuesta.")
    if res["improved"] and imp:
        return (f"Según el gemelo, el plan de Velum ({b['label']}) supera a la mejor de las 192 combinaciones en "
                f"{imp['label']}: {_fmt(imp['grid'])} → {_fmt(imp['agent'])} ({_fmt(imp['delta'])} {imp['unit']} mejor). "
                "Costos por validar.")
    return ("Según el gemelo, ningún plan propuesto por Velum superó a la mejor de las 192 combinaciones para esta prioridad: "
            "la grilla ya estaba en el óptimo. Velum lo reconoce.")


def _conclusion(res: dict, timeout: float) -> tuple[str, str]:
    tpl = _template_conclusion(res)
    if res["status"] == "no_works" or timeout < 2:
        return tpl, "plantilla"
    g, b = res["grid"], res["best"]

    def brief(x):
        m = x["metrics"]
        return {"plan": x["label"], "demoraRedVsHoyPct": round(m["postDelayDeltaPct"]),
                "demoraDuranteObraPct": round(m["worksDelayDeltaPct"]), "costoEstimadoMMCLP": round(m["totalCostMClp"]),
                "mueveElTaco": m["moved"]}
    payload = {"prioridad": res["objectiveLabel"], "mejorDeLaGrilla192": brief(g), "mejorDeVelum": brief(b),
               "velumSuperoALaGrilla": res["improved"], "planesEvaluadosPorElGemelo": res["evaluatedByTwin"]}
    if res.get("improvement"):
        imp = res["improvement"]
        payload["mejora"] = {"en": imp["label"], "diferencia": round(imp["delta"]), "unidad": imp["unit"]}
    src = json.dumps(payload, ensure_ascii=False)
    try:
        txt = str(velum.chat_json(CONCLUSION_SYSTEM, src, timeout=timeout)["text"]).strip()
        low = txt.lower()
        if (txt and len(txt.split()) <= 65 and _subset(txt, src) and "se paga" not in low and "mil millones" not in low
                and (res["improved"] or " no " in f" {low} ")):
            return txt, "velum"
    except (LLMError, KeyError, TypeError):
        pass
    return tpl, "plantilla"


def _clean_reason(reason: str, src: str) -> str:
    r = " ".join(reason.split())[:220]
    if not r:
        return "Sin razón entregada."
    return r if _subset(r, src) else "(Razón omitida: citaba cifras que no salen del gemelo.)"


def run_engineer(objective: str, need_access: bool, mall: bool, rounds: int = 3, per_round: int = 4,
                 deadline_sec: float = 50.0, use_cache: bool = True, table_fn: Callable[[float], list[dict]] | None = None) -> dict:
    """Bucle Velum propone → gemelo evalúa. Devuelve rondas, mejor plan del agente vs mejor de las 192 y mejora."""
    objective = objective if objective in KEYS else "taco"
    if use_cache:
        hit = load_cached(objective, need_access, mall)
        if hit:
            return {**hit, "fromCache": True}
    t0 = time.monotonic()
    if table_fn is None:
        from .remote import _table as table_fn  # tabla precalculada de las 192 (misma demanda, con o sin mall)
    rows = table_fn(1.25 if mall else 1.0)
    res_pick = pick(rows, objective, need_access)
    w = res_pick["winner"]
    base: dict[str, Any] = {
        "objective": objective, "objectiveLabel": OBJECTIVES[objective], "needAccess": bool(need_access), "mall": bool(mall),
        "agentVersion": AGENT_VERSION, "model": os.getenv("VELUM_MODEL") or "velum",
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "gridEvaluated": len(rows),
        "space": SPACE, "rounds": [], "fromCache": False,
    }
    if w is None:
        return {**base, "status": "no_solution", "improved": False, "improvement": None, "grid": None, "best": None,
                "evaluatedByTwin": 0, "conclusion": "Ninguna de las 192 combinaciones cumple esa prioridad sin mover el taco.",
                "conclusionSource": "plantilla", "note": "Sin punto de partida."}

    req0 = C.SimulationRequest.model_validate(w["request"])
    itv = req0.intervention
    if need_access:  # el espacio exige acceso: acceso + pista + bahía (la ganadora con acceso ya lo cumple si existe)
        itv = itv.model_copy(update={"directAccessRamp": True, "decelerationLane": True, "dedicatedTruckBay": True})
        req0 = req0.model_copy(update={"intervention": itv})
    design = {"label": _label(itv, req0.construction).split(" · ")[0], "intervention": C.dump(itv)}
    road_works = bool(itv.directAccessRamp or itv.decelerationLane)

    def evaluate_plan(cons: dict) -> dict:
        req = req0.model_copy(update={"phase": None, "construction": req0.construction.model_copy(update=cons)})
        m = _metrics(evaluate(req))
        return {"construction": C.dump(req.construction), "label": plan_label(req.construction),
                "metrics": m}

    g = evaluate_plan({f: getattr(req0.construction, f) for f in PLAN_FIELDS})
    grid = {**g, "fullLabel": w["label"], "reason": "Mejor de las 192 combinaciones"}
    best = {**grid, "round": 0, "source": "grilla"}
    tried: set[tuple] = {tuple(grid["construction"][f] if f not in ("truckOffPeakShiftPct", "durationMonths")
                               else int(grid["construction"][f]) for f in PLAN_FIELDS)}
    history: list[dict] = [{"plan": {f: grid["construction"][f] for f in PLAN_FIELDS}, "resultadoDelGemelo": grid["metrics"],
                            "origen": "mejor de la grilla de 192"}]
    res = {**base, "design": design, "grid": grid}
    evaluated = 0
    status = "ok"
    note = None

    if not road_works:
        res.update(status="no_works", improved=False, improvement=None, best=best, evaluatedByTwin=0,
                   note="La ganadora no tiene obra vial: el plan de obra no cambia nada, no hay qué optimizar.")
        res["conclusion"], res["conclusionSource"] = _conclusion(res, 0)
        _save(res)
        return res

    for rnd in range(1, rounds + 1):
        remaining = deadline_sec - (time.monotonic() - t0)
        if remaining < 8:
            status, note = "partial", f"Se acabó el tiempo antes de la ronda {rnd}."
            break
        prompt = {
            "N": per_round, "prioridad": objective, "prioridadTexto": OBJECTIVES[objective],
            "disenoFijo": design["label"], "mejorActual": {"plan": {f: best["construction"][f] for f in PLAN_FIELDS},
                                                            "metricas": best["metrics"]},
            "historial": history, "espacioPermitido": SPACE, "ronda": rnd, "rondasTotales": rounds,
        }
        src = json.dumps(prompt, ensure_ascii=False)
        rd: dict[str, Any] = {"round": rnd, "plans": [], "discarded": []}
        raw_plans, err = None, None
        for _attempt in range(2):  # un reintento si Velum se cae o responde mal (y queda tiempo)
            left = deadline_sec - (time.monotonic() - t0)
            if left < 8:
                break
            try:
                out = velum.chat_json(SYSTEM, src, timeout=min(25.0, left - 5))
                raw_plans = out.get("plans") if isinstance(out, dict) else None
                if isinstance(raw_plans, list):
                    break
                err, raw_plans = "velum: sin lista de planes", None
            except (LLMError, KeyError, TypeError, AttributeError) as e:
                err = str(e)[:160]
        if raw_plans is None:
            rd["error"] = err or "sin tiempo"
            res["rounds"].append(rd)
            status, note = "partial", f"Velum no respondió en la ronda {rnd}; se muestran las rondas que alcanzó."
            break
        for raw in raw_plans[: per_round * 2]:
            if len(rd["plans"]) >= per_round:
                break
            try:
                p = Plan.model_validate(raw)
            except ValidationError as e:
                rd["discarded"].append({"raw": raw if isinstance(raw, dict) else str(raw)[:200],
                                        "why": "fuera del espacio permitido: " + ", ".join(str(x["loc"][0]) for x in e.errors() if x.get("loc"))})
                continue
            if p.key() in tried:
                rd["discarded"].append({"raw": p.construction(), "why": "repetido (ya lo evaluó el gemelo)"})
                continue
            tried.add(p.key())
            ev = evaluate_plan(p.construction())  # el GEMELO evalúa; nada de lo que diga Velum es resultado
            evaluated += 1
            reason = _clean_reason(p.reason, json.dumps({"prompt": prompt, "plan": p.construction()}, ensure_ascii=False))
            improves = _better(objective, ev["metrics"], best["metrics"])
            item = {**ev, "reason": reason, "improvesBest": improves, "beatsGrid": _better(objective, ev["metrics"], grid["metrics"])}
            rd["plans"].append(item)
            history.append({"plan": p.construction(), "resultadoDelGemelo": ev["metrics"], "ronda": rnd})
            if improves:
                best = {**ev, "reason": reason, "round": rnd, "source": "velum"}
        rd["bestAfterRound"] = {"label": best["label"], "metrics": best["metrics"], "source": best["source"]}
        res["rounds"].append(rd)

    improved = best["source"] == "velum" and _better(objective, best["metrics"], grid["metrics"])
    res.update(status=status, note=note, best=best, improved=improved, evaluatedByTwin=evaluated,
               improvement=_improvement(objective, best["metrics"], grid["metrics"]) if improved else None)
    if not res["rounds"] or all(r.get("error") for r in res["rounds"]):
        res["status"] = "velum_unavailable"
        res["note"] = "Velum no respondió: la mejor sigue siendo la de las 192 combinaciones (nada se inventó)."
    remaining = deadline_sec - (time.monotonic() - t0)
    res["conclusion"], res["conclusionSource"] = _conclusion(res, min(12.0, remaining - 2))
    res["elapsedSec"] = round(time.monotonic() - t0, 1)
    if res["status"] == "ok":
        _save(res)
    return res
