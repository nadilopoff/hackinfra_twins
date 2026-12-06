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

WHATIF_SYSTEM = """Eres el intérprete de escenarios del gemelo digital nud0 (nudo Vespucio Norte / El Cortijo, Santiago).
Convierte la pregunta del usuario en un SimulationRequest JSON. Parte del request base que te doy y cambia SOLO lo que la
pregunta pide. Campos y rangos:
- demandProfile: carsPerHour (100-6000), trucksPerHour (0-1500), horizonSec (3600), peakMultiplier (0.5-2.0, opcional)
- intervention: directAccessRamp, decelerationLane, adaptiveSignals, dedicatedTruckBay (booleanos)
- construction: durationMonths (1-36), closedLanes (1 o 2), nightWorkOnly, truckOffPeakShiftPct (0-60), tempDetourActive, tempSignalsActive
Reglas de traducción (obligatorias):
- "X% más demanda", "mall", "demanda futura" → demandProfile.peakMultiplier = 1 + X/100 (mall sin %: 1.25). NO cambies carsPerHour por eso.
- "N autos por hora" → carsPerHour = N. "N camiones" → trucksPerHour = N.
- "sin refuerzo" / "sin plan" → nightWorkOnly=false, truckOffPeakShiftPct=0, tempDetourActive=false, tempSignalsActive=false.
- "de día" / "diurna" → nightWorkOnly=false. "de noche" / "nocturna" → nightWorkOnly=true.
- "sin pista de desaceleración" → decelerationLane=false. "sin acceso" → directAccessRamp=false. "con bahía" → dedicatedTruckBay=true.
- "N meses" → construction.durationMonths = N. "dos pistas" → closedLanes=2.
Ejemplo: "mall +25% y obra de 12 meses de día sin refuerzo" → peakMultiplier 1.25, durationMonths 12, nightWorkOnly false,
truckOffPeakShiftPct 0, tempDetourActive false, tempSignalsActive false (todo lo demás igual al base).
Responde SOLO un objeto JSON {"request": <SimulationRequest>, "explanation": "<una frase en español de Chile>"}.
No inventes campos. seed y scenarioId se mantienen."""

FICHA_SYSTEM = """Redactas la Ficha Breve ejecutiva de nud0 para un jurado y para la concesionaria. Reescribe cada sección
en español de Chile, claro y sin jerga. PROHIBIDO agregar, cambiar o redondear cifras: usa solo los números que aparecen
en el texto original, tal cual. Mantén los títulos y la marca de supuestos no verificados. Responde SOLO JSON con la
misma forma: {"title","subtitle","sections":[{"title","body"}]}."""

OPT_SYSTEM = """Eres el agente ingeniero de nud0. Recibes el resultado de un barrido determinista de alternativas
evaluadas contra el gemelo digital. Explica en 3-5 frases en español de Chile, para un jurado no técnico, qué conviene y
por qué, citando solo las cifras entregadas (puedes redondearlas a enteros). paybackMonths = 999 significa "no se recupera
nunca": dilo así, nunca escribas 999. paybackMonths = 0 significa "beneficio inmediato". No uses nombres de campos
técnicos (como movedCongestion); di "mueve el taco a otra calle". Responde JSON {"reasoning": "..."}."""

_NUM = re.compile(r"\d[\d\.,]*")


def _nums(text: str) -> set[float]:
    """Cifras del texto como valores (1850 == 1850.0 == 1.850; acepta formato chileno y anglo)."""
    out = set()
    for raw in _NUM.findall(text):
        t = raw.strip(".,")
        cands = {t.replace(",", ""), t.replace(".", "").replace(",", ".")}  # anglo y chileno
        for c in cands:
            try:
                out.add(round(abs(float(c)), 1))
            except ValueError:
                pass
    return out


def _subset(text: str, source: str) -> bool:
    src = _nums(source)
    for raw in _NUM.findall(text):
        t = raw.strip(".,")
        vals = set()
        for c in (t.replace(",", ""), t.replace(".", "").replace(",", ".")):
            try:
                vals.add(round(abs(float(c)), 1))
            except ValueError:
                pass
        # se acepta redondeo (p. ej. 70,3 → 70); cualquier otra cifra es inventada
        if vals and not any(abs(v - x) <= max(0.5, 0.005 * abs(x)) for v in vals for x in src):
            return False
    return True


def _deterministic_overrides(text: str, req: C.SimulationRequest) -> C.SimulationRequest:
    """Palabras clave inequívocas se aplican siempre, gane lo que gane el LLM (red de seguridad)."""
    t = text.lower()
    c, d = req.construction.model_dump(), req.demandProfile.model_dump()
    if "sin refuerzo" in t or "sin plan" in t:
        c.update(nightWorkOnly=False, truckOffPeakShiftPct=0, tempDetourActive=False, tempSignalsActive=False)
    if "diurn" in t or "de día" in t or "de dia" in t:
        c["nightWorkOnly"] = False
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*%\s*(?:más|mas)?", t)
    if m and ("demanda" in t or "mall" in t or "más" in t or "mas" in t):
        d["peakMultiplier"] = 1 + float(m.group(1).replace(",", ".")) / 100
    return req.model_copy(update={"construction": C.ConstructionConfig(**c), "demandProfile": C.DemandProfile(**d)})


def what_if(text: str, base: C.SimulationRequest, rule_based: C.SimulationRequest) -> tuple[C.SimulationRequest, str, str]:
    try:
        out = mistral.chat_json(WHATIF_SYSTEM, json.dumps({"base": C.dump(base), "pregunta": text}, ensure_ascii=False))
        req = C.SimulationRequest.model_validate({**out["request"], "seed": base.seed, "scenarioId": base.scenarioId, "phase": None})
        req = _deterministic_overrides(text, req)
        return req, str(out.get("explanation", "Interpretado con Mistral.")), "live"
    except (LLMError, KeyError, TypeError, ValidationError):
        return rule_based, "Interpretación por reglas (respaldo sin IA).", "rule_based"


def ficha(tpl: C.FichaResponse) -> C.FichaResponse:
    try:
        out = mistral.chat_json(FICHA_SYSTEM, json.dumps(C.dump(tpl), ensure_ascii=False), timeout=20)
        cand = C.FichaResponse.model_validate({**out, "unverifiedAssumptions": tpl.unverifiedAssumptions, "source": "live"})
        if not _subset(" ".join(s.body for s in cand.sections), json.dumps(C.dump(tpl), ensure_ascii=False)):  # cifras inventadas → plantilla
            return tpl
        return cand
    except (LLMError, ValidationError, TypeError):
        return tpl


def optimize_reasoning(res: C.OptimizeResponse) -> C.OptimizeResponse:
    try:
        payload = {"evaluatedCount": res.evaluatedCount, "candidatos": [
            {"label": c.label, "paybackMonths": c.paybackMonths, "delayDeltaPct": c.delayDeltaPct, "capexMClp": c.capexMClp,
             "movedCongestion": c.movedCongestion} for c in res.paretoCandidates], "resumenDeterminista": res.reasoning}
        out = velum.chat_json(OPT_SYSTEM, json.dumps(payload, ensure_ascii=False), timeout=12)
        txt = str(out["reasoning"])
        if not _subset(txt, json.dumps(payload, ensure_ascii=False)):
            return res
        return res.model_copy(update={"reasoning": txt + " (Redactado por Velum sobre el barrido determinista.)"})
    except (LLMError, KeyError, TypeError):
        return res


# ---------- Modo juez: Velum narra por qué ganó la combinación (las cifras son del gemelo) ----------
JUDGE_SYSTEM = (
    "Eres el ingeniero de tránsito de nud0 hablando con un jurado en Chile. Te paso el resultado de un optimizador "
    "determinista que evaluó combinaciones en un gemelo digital del nudo Vespucio Norte / El Cortijo. Explica en español "
    "de Chile, en máximo 2 frases y 45 palabras, por qué ganó la combinación para la prioridad del juez y qué se pierde "
    "con la alternativa. Lenguaje simple para no especialistas: nunca escribas nombres de campos del JSON ni palabras en "
    "inglés. 'demoraRedVsHoyPct' es cuánto cambia la demora de la red después de la obra (negativo = mejora); "
    "'demoraMientrasSeConstruyePct' es cuánto cambia la demora durante la obra (positivo = empeora); "
    "'costoEstimadoMMCLP' son millones de pesos estimados. Redondea los porcentajes a enteros. Usa SOLO cifras del JSON. "
    "No inventes datos, costos ni plazos. Responde JSON: {\"text\": \"...\"}."
)


def _judge_template(opt: dict) -> str:
    w, alt = opt.get("winner"), opt.get("alternative")
    if not w:
        return "Ninguna combinación cumple esa prioridad sin trasladar la fila a otra calle."
    wd = w["worksDelayDeltaPct"]
    obra = ("sin obra vial" if not w["roadWorks"] else
            f"mientras se construye la demora sube {wd:.0f}%" if wd > 0 else f"mientras se construye la demora no sube ({wd:+.0f}%)")
    txt = (f"De {opt['evaluated']} combinaciones, {opt['discardedMoved']} mueven el taco y se descartan. "
           f"Para «{opt['objectiveLabel'].lower()}» gana {w['label']}: {w['postDelayDeltaPct']:+.0f}% de demora en la red y {obra}.")
    if alt:
        txt += f" La alternativa ({alt['label']}) logra {alt['postDelayDeltaPct']:+.0f}% por {alt['totalCostMClp']:,.0f} MM CLP estimados.".replace(",", ".")
    return txt


def judge_narration(opt: dict, timeout: float = 6.0) -> tuple[str, str]:
    """(texto, fuente). Velum redacta; si tarda, falla o inventa una cifra, se usa la plantilla determinista."""
    def row(r):
        return None if not r else {
            "combinacion": r["label"], "demoraRedVsHoyPct": round(r["postDelayDeltaPct"]),
            "demoraMientrasSeConstruyePct": round(r["worksDelayDeltaPct"]) if r["roadWorks"] else "no hay obra vial",
            "costoEstimadoMMCLP": round(r["totalCostMClp"]), "tieneAccesoDirecto": r["access"],
        }
    payload = {
        "prioridadJuez": opt.get("objectiveLabel"), "exigeAccesoDirecto": opt.get("needAccess"), "mallAbierto": opt.get("mall"),
        "combinacionesEvaluadas": opt.get("evaluated"), "descartadasPorMoverElTaco": opt.get("discardedMoved"),
        "ganadora": row(opt.get("winner")),
        "alternativa": row(opt.get("alternative")),
    }
    if not payload["ganadora"]:
        return _judge_template(opt), "plantilla"
    src = json.dumps(payload, ensure_ascii=False)
    try:
        txt = str(velum.chat_json(JUDGE_SYSTEM, src, timeout=timeout)["text"]).strip()
        if txt and len(txt) < 420 and _subset(txt, src) and "mil millones" not in txt.lower():
            # separador de miles es-CL en enteros de 4 a 6 cifras (2530 → 2.530), después de validar las cifras
            txt = re.sub(r"(?<![\d.,])(\d{1,3})(\d{3})(?![\d.,])", r"\1.\2", txt)
            return txt, "velum"
    except (LLMError, KeyError, TypeError):
        pass
    return _judge_template(opt), "plantilla"


# ---------- WhatsApp: "conversa con el gemelo" con Velum (interpreta → el gemelo calcula → Velum redacta) ----------
WA_INTERPRET = (
    "Eres el intérprete del gemelo digital nud0 (nudo Vespucio Norte / El Cortijo, Santiago). Un juez te escribe por WhatsApp. "
    "Clasifica su mensaje en JSON con estas claves: intent ('optimizar' si pide una recomendación o un escenario: prioridades, "
    "presupuesto, acceso directo, mall; 'explicar' si pregunta qué es algo o por qué; 'fuera' si no tiene que ver con tránsito u obras), "
    "objective ('taco' | 'plata' | 'obra' | null), needAccess (true/false/null: si exige o rechaza el acceso directo desde Vespucio), "
    "mall (true/false/null: si supone el mall abierto, +25 % de autos), maxCostMClp (número en millones de pesos si da un presupuesto "
    "máximo; null si no), topic (2-4 palabras de qué quiere saber). No inventes valores: si no lo dice, null. Solo JSON."
)
WA_ANSWER = (
    "Eres nud0, un gemelo digital de tránsito, respondiendo por WhatsApp a un juez en Chile. Responde en español de Chile, en máximo "
    "70 palabras, claro y sin jerga. Usa SOLO las cifras que aparecen en el JSON (puedes redondear) y di que son 'según el gemelo' "
    "cuando des cifras. Los costos son estimaciones por validar. No inventes datos, plazos ni costos. Nunca digas que algo 'se paga' "
    "en plata. Si el JSON trae 'sinResultado', dilo con honestidad y sugiere otra pregunta. Responde JSON: {\"text\": \"...\"}."
)
WA_GLOSSARY = {
    "bahía de camiones": "Patio interno en El Cortijo donde los camiones esperan adentro y no en la caletera; obra dentro del predio, sin cerrar pistas.",
    "pista de desaceleración": "Pista para frenar fuera de la autopista antes de tomar el acceso; sin ella, los autos frenan en la troncal y la fila se pasa a la autopista.",
    "plan de refuerzo": "Cómo se construye: faena nocturna, camiones fuera de punta, desvío y semáforos de contingencia.",
    "mover el taco": "Que una obra alivie una calle pero empeore otra; nud0 lo audita corredor por corredor con la misma demanda.",
    "horas-persona": "Horas de demora sumadas de todas las personas (autos con 1,4 ocupantes, camiones con 1).",
    "calibración": "La autopista está contrastada con datos públicos (flujos del pórtico P10, 12 % de camiones, tarifa de saturación de 08 a 09); la demanda propia de El Cortijo es supuesta.",
    "192 combinaciones": "3 diseños de acceso × semáforos × bahía × 16 planes de obra, evaluadas en el gemelo con la misma demanda y semilla.",
}


def _row_brief(r: dict | None) -> dict | None:
    if not r:
        return None
    return {"combinacion": r["label"], "demoraRedVsHoyPct": round(r["postDelayDeltaPct"]),
            "demoraMientrasSeConstruyePct": round(r["worksDelayDeltaPct"]) if r.get("roadWorks") else "sin obra vial",
            "costoEstimadoMMCLP": round(r["totalCostMClp"]), "tieneAccesoDirecto": r.get("access")}


def velum_whatsapp(question: str, st: dict | None) -> tuple[str, str]:
    """(texto, fuente). Velum interpreta la pregunta; el gemelo (tabla del optimizador) calcula; Velum redacta con control de cifras."""
    from .engine.optimize import pick
    from .remote import _table
    try:
        it = velum.chat_json(WA_INTERPRET, question[:400], timeout=6)
    except (LLMError, KeyError, TypeError):
        it = None
    if not isinstance(it, dict):
        return ("No alcancé a entender la pregunta. Prueba con algo como: «¿qué conviene si me importa más la plata?» o "
                "«¿y si abre el mall?»."), "plantilla"
    intent = it.get("intent")
    opt = (st or {}).get("optimizer") or {}
    data: dict = {"pregunta": question[:400]}
    if intent == "optimizar":
        objective = it.get("objective") if it.get("objective") in ("taco", "plata", "obra") else opt.get("objective", "taco")
        need = it.get("needAccess") if isinstance(it.get("needAccess"), bool) else bool(opt.get("needAccess"))
        mall = it.get("mall") if isinstance(it.get("mall"), bool) else bool(opt.get("mall"))
        rows = _table(1.25 if mall else 1.0)
        cap = it.get("maxCostMClp")
        if isinstance(cap, (int, float)) and cap > 0:
            rows = [r for r in rows if r["totalCostMClp"] <= cap]
            data["presupuestoMaximoMMCLP"] = round(cap)
        res = pick(rows, objective, need) if rows else {"winner": None, "alternative": None, "evaluated": 0, "discardedMoved": 0}
        data.update({"prioridad": {"taco": "menos taco", "plata": "menos plata", "obra": "menos molestia en la obra"}[objective],
                     "exigeAccesoDirecto": need, "mallAbierto": mall, "combinacionesConsideradas": res.get("consideredCount", len(rows)),
                     "descartadasPorMoverElTaco": res.get("discardedMoved"),
                     "ganadora": _row_brief(res.get("winner")), "alternativa": _row_brief(res.get("alternative"))})
        if not res.get("winner"):
            data["sinResultado"] = "Ninguna combinación cumple esas condiciones sin mover el taco."
    elif intent == "explicar":
        data["glosario"] = WA_GLOSSARY
        if opt.get("winner"):
            data["decisionDelJuez"] = {"prioridad": opt.get("objectiveLabel"), "ganadora": _row_brief(opt["winner"])}
        s = (st or {}).get("summary") or {}
        if s:
            data["loQueGanaLaGente"] = {"horasPersonaAhorradasMes": round(s.get("monthlySavedHoursPost", 0)),
                                        "demoraHoySeg": round(s.get("baseAvgDelaySec", 0)), "demoraConDecisionSeg": round(s.get("avgDelaySec", 0))}
    else:
        return ("Soy nud0 y solo sé de tránsito y obras viales en el nudo El Cortijo / Vespucio Norte. Pregúntame, por ejemplo, "
                "«¿qué conviene si no quiero gastar más de 1.000 millones?»."), "plantilla"
    src = json.dumps(data, ensure_ascii=False)
    try:
        txt = str(velum.chat_json(WA_ANSWER, src, timeout=7)["text"]).strip()
        if txt and len(txt) < 700 and _subset(txt, src) and "mil millones" not in txt.lower():
            return txt, "velum"
    except (LLMError, KeyError, TypeError):
        pass
    w = data.get("ganadora")
    if w:
        obra = w["demoraMientrasSeConstruyePct"]
        return (f"Según el gemelo, para {data['prioridad']} gana: {w['combinacion']}. Demora de la red {w['demoraRedVsHoyPct']:+d} %, "
                f"durante la obra {obra if isinstance(obra, str) else f'{obra:+d} %'}, costo estimado {w['costoEstimadoMMCLP']:,} MM CLP (por validar).").replace(",", "."), "plantilla"
    return data.get("sinResultado") or "Puedo explicarte la bahía, la pista de desaceleración, el plan de refuerzo o cómo calibramos el gemelo.", "plantilla"
