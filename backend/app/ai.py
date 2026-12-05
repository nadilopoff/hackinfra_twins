"""Capa de IA con red de seguridad: el LLM interpreta y redacta; las cifras siempre vienen del motor.

Cada función devuelve (resultado, source) y cae al respaldo determinista ante cualquier falla (sin key, timeout,
JSON inválido, validación Pydantic o cifras inventadas).
"""
from __future__ import annotations

import json
import re

from pydantic import ValidationError

from . import contract as C
from .integrations.llm import LLMError, mistral, velum

WHATIF_SYSTEM = """Eres el intérprete de escenarios del gemelo digital NudoCero (nudo Vespucio Norte / El Cortijo, Santiago).
Convierte la pregunta del usuario en un SimulationRequest JSON. Parte del request base que te doy y cambia SOLO lo que la
pregunta pide. Campos y rangos:
- demandProfile: carsPerHour (100-6000), trucksPerHour (0-1500), horizonSec (3600), peakMultiplier (0.5-2.0, opcional)
- intervention: directAccessRamp, decelerationLane, adaptiveSignals, dedicatedTruckBay (booleanos)
- construction: durationMonths (1-36), closedLanes (1 o 2), nightWorkOnly, truckOffPeakShiftPct (0-60), tempDetourActive, tempSignalsActive
Responde SOLO un objeto JSON {"request": <SimulationRequest>, "explanation": "<una frase en español de Chile>"}.
No inventes campos. seed y scenarioId se mantienen."""

FICHA_SYSTEM = """Redactas la Ficha Breve ejecutiva de NudoCero para un jurado y para la concesionaria. Reescribe cada sección
en español de Chile, claro y sin jerga. PROHIBIDO agregar, cambiar o redondear cifras: usa solo los números que aparecen
en el texto original, tal cual. Mantén los títulos y la marca de supuestos no verificados. Responde SOLO JSON con la
misma forma: {"title","subtitle","sections":[{"title","body"}]}."""

OPT_SYSTEM = """Eres el agente ingeniero de NudoCero. Recibes el resultado de un barrido determinista de alternativas
evaluadas contra el gemelo digital. Explica en 4-6 frases en español de Chile qué secuencia conviene y por qué, citando
solo las cifras entregadas. Responde JSON {"reasoning": "..."}."""

_NUM = re.compile(r"\d[\d\.,]*")


def _nums(text: str) -> set[str]:
    return {n.strip(".,") for n in _NUM.findall(text)}


def what_if(text: str, base: C.SimulationRequest, rule_based: C.SimulationRequest) -> tuple[C.SimulationRequest, str, str]:
    try:
        out = mistral.chat_json(WHATIF_SYSTEM, json.dumps({"base": C.dump(base), "pregunta": text}, ensure_ascii=False))
        req = C.SimulationRequest.model_validate({**out["request"], "seed": base.seed, "scenarioId": base.scenarioId, "phase": None})
        return req, str(out.get("explanation", "Interpretado con Mistral.")), "live"
    except (LLMError, KeyError, TypeError, ValidationError):
        return rule_based, "Interpretación por reglas (respaldo sin IA).", "rule_based"


def ficha(tpl: C.FichaResponse) -> C.FichaResponse:
    try:
        out = mistral.chat_json(FICHA_SYSTEM, json.dumps(C.dump(tpl), ensure_ascii=False))
        cand = C.FichaResponse.model_validate({**out, "unverifiedAssumptions": tpl.unverifiedAssumptions, "source": "live"})
        allowed = _nums(json.dumps(C.dump(tpl), ensure_ascii=False))
        if not _nums(" ".join(s.body for s in cand.sections)) <= allowed:  # cifras inventadas → plantilla
            return tpl
        return cand
    except (LLMError, ValidationError, TypeError):
        return tpl


def optimize_reasoning(res: C.OptimizeResponse) -> C.OptimizeResponse:
    try:
        payload = {"evaluatedCount": res.evaluatedCount, "candidatos": [
            {"label": c.label, "paybackMonths": c.paybackMonths, "delayDeltaPct": c.delayDeltaPct, "capexMClp": c.capexMClp,
             "movedCongestion": c.movedCongestion} for c in res.paretoCandidates], "resumenDeterminista": res.reasoning}
        out = velum.chat_json(OPT_SYSTEM, json.dumps(payload, ensure_ascii=False))
        txt = str(out["reasoning"])
        if not _nums(txt) <= _nums(json.dumps(payload, ensure_ascii=False)):
            return res
        return res.model_copy(update={"reasoning": txt + " (Redactado por Velum sobre el barrido determinista.)"})
    except (LLMError, KeyError, TypeError):
        return res
