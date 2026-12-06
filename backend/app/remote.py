"""Control remoto por QR: el juez escanea, abre /juez en su celular y guía el flujo A → B → C.

La pantalla de la mesa consulta GET /api/remote/{id} (~1 s) y, cuando `seq` cambia, carga el compare de `request`
(sale del caché del motor en milisegundos). El celular manda acciones a POST /api/remote/{id}/action.

Estado compartido:
- Local (notebook en la mesa): memoria del proceso.
- Vercel (serverless, varias instancias): Redis REST (Upstash / Vercel KV) si existen
  UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (o KV_REST_API_URL + KV_REST_API_TOKEN). Sin eso, memoria.
"""
from __future__ import annotations

import json
import os
import secrets
import string
import time
from typing import Any

import httpx

from . import contract as C
from .presets import preset_request

TTL_SEC = 6 * 3600
_MEM: dict[str, dict] = {}

# Escenarios que el juez puede disparar (todos con la misma demanda y semilla)
CHOICES: dict[str, dict[str, Any]] = {
    "hoy": {"label": "Hoy", "preset": "preset3_nudocero_refuerzo", "focus": "base"},
    "obra_sin_plan": {"label": "Obra sin plan", "preset": "preset2_obra_diurna_sin_refuerzo", "focus": "construction_raw"},
    "obra_con_plan": {"label": "Obra con Plan de Refuerzo", "preset": "preset3_nudocero_refuerzo", "focus": "construction_reinforced"},
    "sin_pista": {"label": "Acceso sin pista de desaceleración", "preset": "preset1_acceso_sin_desaceleracion", "focus": "post_construction"},
    "nudocero": {"label": "NudoCero: obra con plan, terminada", "preset": "preset3_nudocero_refuerzo", "focus": "post_construction"},
    "mall25": {"label": "Mall abierto: +25% de demanda", "preset": "preset3_nudocero_refuerzo", "focus": "post_construction", "peakMultiplier": 1.25},
}
STEPS = {"A": "hoy", "B": "obra_con_plan", "C": "nudocero"}


def _redis() -> tuple[str, str] | None:
    url = os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL")
    tok = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
    return (url.rstrip("/"), tok) if url and tok else None


def backend_name() -> str:
    return "redis" if _redis() else "memory"


def _get(sid: str) -> dict | None:
    r = _redis()
    if not r:
        st = _MEM.get(sid)
        return st if st and time.time() - st.get("createdAt", 0) < TTL_SEC else None
    resp = httpx.get(f"{r[0]}/get/nudocero:remote:{sid}", headers={"Authorization": f"Bearer {r[1]}"}, timeout=3)
    val = resp.json().get("result")
    return json.loads(val) if val else None


def _put(sid: str, st: dict) -> None:
    r = _redis()
    if not r:
        _MEM[sid] = st
        return
    httpx.post(f"{r[0]}/set/nudocero:remote:{sid}?EX={TTL_SEC}", headers={"Authorization": f"Bearer {r[1]}"},
               content=json.dumps(st, ensure_ascii=False), timeout=3)


def _request_for(choice: str) -> C.SimulationRequest:
    c = CHOICES[choice]
    req = preset_request(c["preset"])
    if c.get("peakMultiplier"):
        req = req.model_copy(update={"demandProfile": req.demandProfile.model_copy(update={"peakMultiplier": c["peakMultiplier"]})})
    return req


def _summary(res: C.CompareSimulationResponse, focus: str) -> dict:
    """Cifras clave para el celular del juez (la pantalla grande carga el compare completo)."""
    p, pb = res.phases, res.payback
    ph = getattr(p, focus)
    cal = next(c for c in ph.spillback.byCorridor if c.id == "caletera")
    return {
        "focus": focus,
        "reproducibleHash": res.reproducibleHash,
        "avgDelaySec": ph.kpis.avgDelaySec,
        "baseAvgDelaySec": p.base.kpis.avgDelaySec,
        "maxQueueMeters": ph.kpis.maxQueueMeters,
        "caleteraDelaySec": cal.phaseDelaySec,
        "movedCongestion": p.post_construction.spillback.movedCongestion,
        "verdict": ph.spillback.verdict,
        "constructionLostHoursRaw": pb.constructionLostHoursRaw,
        "constructionLostHoursReinforced": pb.constructionLostHoursReinforced,
        "paybackMonthsRaw": pb.paybackMonthsRaw,
        "paybackMonthsReinforced": pb.paybackMonthsReinforced,
        "monthlySavedHoursPost": pb.monthlySavedHoursPost,
    }


def create(compare_fn) -> dict:
    sid = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))
    st = {"sessionId": sid, "createdAt": time.time(), "seq": 0, "step": "A", "choice": "hoy", "source": "preset"}
    _apply(st, "hoy", compare_fn)
    _put(sid, st)
    return st


def get(sid: str) -> dict | None:
    return _get(sid.upper())


def _apply(st: dict, choice: str, compare_fn, req: C.SimulationRequest | None = None, focus: str | None = None) -> None:
    req = req or _request_for(choice)
    focus = focus or CHOICES.get(choice, {}).get("focus", "post_construction")
    res = compare_fn(req)
    st.update({
        "choice": choice,
        "label": CHOICES.get(choice, {}).get("label", "Escenario del juez"),
        "request": C.dump(req.model_copy(update={"phase": None})),
        "summary": _summary(res, focus),
        "seq": st.get("seq", 0) + 1,
        "updatedAt": time.time(),
    })


def act(sid: str, action: dict, compare_fn, what_if_fn=None) -> dict | None:
    st = _get(sid.upper())
    if st is None:
        return None
    kind = action.get("type")
    if kind == "goto" and action.get("step") in STEPS:
        st["step"] = action["step"]
        _apply(st, STEPS[action["step"]], compare_fn)
    elif kind == "choose" and action.get("choice") in CHOICES:
        _apply(st, action["choice"], compare_fn)
    elif kind == "ask" and what_if_fn and (action.get("text") or "").strip():
        req, explanation, src = what_if_fn(action["text"][:300])
        _apply(st, "custom", compare_fn, req=req, focus="post_construction")
        st.update({"label": "Escenario del juez", "question": action["text"][:300], "explanation": explanation, "source": src})
    else:
        return st
    _put(st["sessionId"], st)
    return st
