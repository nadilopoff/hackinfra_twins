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
import re
import time
from functools import lru_cache
from pathlib import Path
from typing import Any

import httpx

from . import contract as C
from .config import A
from .presets import preset_request
from .security import log_event, normalize_sid

TTL_SEC = 6 * 3600
MAX_MEM_SESSIONS = 500
_MEM: dict[str, dict] = {}

# Escenarios que el juez puede disparar (todos con la misma demanda y semilla)
CHOICES: dict[str, dict[str, Any]] = {
    "hoy": {"label": "Hoy", "preset": "preset3_nudocero_refuerzo", "focus": "base"},
    "obra_sin_plan": {"label": "Obra sin plan", "preset": "preset2_obra_diurna_sin_refuerzo", "focus": "construction_raw"},
    "obra_con_plan": {"label": "Obra con Plan de Refuerzo", "preset": "preset3_nudocero_refuerzo", "focus": "construction_reinforced"},
    "sin_pista": {"label": "Acceso sin pista de desaceleración", "preset": "preset1_acceso_sin_desaceleracion", "focus": "post_construction"},
    "nudocero": {"label": "nud0: obra con plan, terminada", "preset": "preset3_nudocero_refuerzo", "focus": "post_construction"},
    "mall25": {"label": "Mall abierto: +25% de demanda", "preset": "preset3_nudocero_refuerzo", "focus": "post_construction", "peakMultiplier": 1.25},
}
STEPS = {"A": "hoy", "B": "obra_con_plan", "C": "nudocero"}
TABLE_FILE = Path(__file__).resolve().parents[1] / "data" / "cache" / "optimize_table.json"

# Palabras del juez → objetivo/condiciones del optimizador (determinista; el LLM no decide esto)
_KW = {
    "plata": r"plata|barat|cost|presupuest|econ[oó]m|dinero|luca|inversi[oó]n",
    "obra": r"obra|molest|vecin|durante|construcci[oó]n|faena|desv[ií]o",
    "taco": r"taco|demora|fila|r[aá]pid|congesti[oó]n|tiempo|espera",
}
_ACCESS = r"acceso|rampa|salida directa|entrada directa|desde vespucio|patag[oó]nica"
_NO_ACCESS = r"sin acceso|sin obra|no.{0,12}acceso|sin rampa"
_MALL = r"mall|25 ?%|m[aá]s demanda|m[aá]s autos|crec"
# solo es un "deseo" para el optimizador si expresa preferencia; un escenario concreto va al what-if
_WISH = r"menos|m[aá]s barat|lo m[aá]s|prefier|importa|priori|quiero|optimi|mejor|conviene|ojal[aá]"


def _redis() -> tuple[str, str] | None:
    url = os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL")
    tok = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
    if not (url and tok):  # integración de Vercel con prefijo propio (p. ej. STORAGE_KV_REST_API_URL)
        for k in sorted(os.environ):
            v = os.environ[k]
            if k.endswith(("_KV_REST_API_URL", "_REDIS_REST_URL")) and v.startswith("https://"):
                t = os.getenv(k.replace("_URL", "_TOKEN"))
                if t:
                    url, tok = v, t
                    break
    return (url.rstrip("/"), tok) if url and tok and url.startswith("https://") else None


def _redis_cmd(cmd: list[Any]) -> Any:
    """Ejecuta un comando Upstash REST como arreglo JSON (inmune a inyección en ruta/query)."""
    r = _redis()
    if not r:
        return None
    resp = httpx.post(r[0], headers={"Authorization": f"Bearer {r[1]}"}, json=cmd, timeout=3.0)
    resp.raise_for_status()
    data = resp.json()
    if isinstance(data, dict) and data.get("error"):
        raise RuntimeError(str(data["error"]))
    return data.get("result") if isinstance(data, dict) else None


def _prune_mem() -> None:
    now = time.time()
    expired = [k for k, v in _MEM.items() if now - v.get("createdAt", 0) >= TTL_SEC]
    for k in expired:
        _MEM.pop(k, None)
    while len(_MEM) >= MAX_MEM_SESSIONS:
        oldest = min(_MEM, key=lambda k: _MEM[k].get("updatedAt", _MEM[k].get("createdAt", 0)))
        _MEM.pop(oldest, None)


def _next_seq(sid: str, st: dict) -> int:
    """seq atómico en Redis: dos acciones simultáneas (dos jueces con el mismo QR) nunca comparten seq."""
    clean = normalize_sid(sid)
    if not clean or not _redis():
        return st.get("seq", 0)  # memoria: un solo proceso, ya incrementado
    try:
        key = f"nudocero:remote:{clean}:seq"
        n = _redis_cmd(["INCR", key])
        _redis_cmd(["EXPIRE", key, str(TTL_SEC)])
        return max(int(n or 0), st.get("seq", 0))
    except (httpx.HTTPError, ValueError, RuntimeError) as e:
        log_event("warn", "redis_seq_fallback", errorType=type(e).__name__)
        return st.get("seq", 0)


def _seed_seq(sid: str, seq: int) -> None:
    clean = normalize_sid(sid)
    if not clean or not _redis():
        return
    try:
        _redis_cmd(["SET", f"nudocero:remote:{clean}:seq", str(int(seq)), "EX", str(TTL_SEC)])
    except (httpx.HTTPError, ValueError, RuntimeError) as e:
        log_event("warn", "redis_seed_seq_failed", errorType=type(e).__name__)


def backend_name() -> str:
    return "redis" if _redis() else "memory"


def _get(sid: str) -> dict | None:
    clean = normalize_sid(sid)
    if not clean:
        return None
    if not _redis():
        st = _MEM.get(clean)
        return st if st and time.time() - st.get("createdAt", 0) < TTL_SEC else None
    try:
        val = _redis_cmd(["GET", f"nudocero:remote:{clean}"])
        return json.loads(val) if val else None
    except (httpx.HTTPError, ValueError, RuntimeError) as e:
        log_event("error", "redis_get_failed", errorType=type(e).__name__)
        return None


def _put(sid: str, st: dict) -> None:
    clean = normalize_sid(sid)
    if not clean:
        return
    if not _redis():
        _prune_mem()
        _MEM[clean] = st
        return
    try:
        _redis_cmd(["SET", f"nudocero:remote:{clean}", json.dumps(st, ensure_ascii=False), "EX", str(TTL_SEC)])
    except (httpx.HTTPError, ValueError, RuntimeError) as e:
        log_event("error", "redis_put_failed", errorType=type(e).__name__)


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
        "socialBenefitAnnualMClp": pb.socialBenefitAnnualMClp,
        "capexMClp": pb.capexMClp,
        "reinforcementCostMClp": pb.reinforcementCostMClp,
        "busesPerHourCaletera": A().demand.busesPerHourCaleteraEb,
    }


@lru_cache(maxsize=4)
def _table(mult: float) -> list[dict]:
    """Las 192 combinaciones ya evaluadas (precalculadas en optimize_table.json; si falta, se calculan)."""
    if TABLE_FILE.exists():
        data = json.loads(TABLE_FILE.read_text(encoding="utf-8"))
        if str(mult) in data:
            return data[str(mult)]
    from .engine.optimize import table
    req = preset_request("preset3_nudocero_refuerzo")
    return table(req.model_copy(update={"demandProfile": req.demandProfile.model_copy(update={"peakMultiplier": mult})}))


def parse_wish(text: str) -> dict | None:
    """Traduce la idea del juez a objetivo + condiciones. None si no reconoce nada (se usa el what-if libre)."""
    t = text.lower()
    if not re.search(_WISH, t):
        return None
    # el primer tema que nombra es el que más le importa ("más el taco que la plata" → taco)
    hits = sorted((m.start(), k) for k in ("plata", "obra", "taco") if (m := re.search(_KW[k], t)))
    obj = hits[0][1] if hits else None
    access = bool(re.search(_ACCESS, t)) and not re.search(_NO_ACCESS, t)
    mall = bool(re.search(_MALL, t))
    if obj is None and not access and not mall:
        return None
    return {"objective": obj or "taco", "needAccess": access, "mall": mall}


def _fmt_row(r: dict | None) -> dict | None:
    if not r:
        return None
    return {k: r[k] for k in ("label", "postDelayDeltaPct", "worksDelayDeltaPct", "totalCostMClp", "paybackMonths", "socialMClp", "access", "roadWorks")}


def optimize_for(st: dict, objective: str, need_access: bool, mall: bool, compare_fn) -> None:
    from .engine.optimize import pick
    mult = 1.25 if mall else 1.0
    res = pick(_table(mult), objective, need_access)
    w = res["winner"]
    if w is None:
        st.update({"optimizer": {**{k: v for k, v in res.items() if k not in ("winner", "alternative")}, "mall": mall,
                                 "winner": None, "alternative": _fmt_row(res["alternative"])}, "seq": st.get("seq", 0) + 1,
                   "stage": "ingenieria"})
        return
    req = C.SimulationRequest.model_validate(w["request"])
    _apply(st, "optimizer", compare_fn, req=req, focus="post_construction")
    opt = {**{k: v for k, v in res.items() if k not in ("winner", "alternative")}, "mall": mall,
           "winner": _fmt_row(w), "alternative": _fmt_row(res["alternative"])}
    from .ai import judge_narration
    opt["narrative"], opt["narrativeSource"] = judge_narration(opt)
    st.update({"label": "Optimizador: " + res["objectiveLabel"].lower(), "stage": "ingenieria", "optimizer": opt})


def create(compare_fn) -> dict:
    sid = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))
    st = {"sessionId": sid, "createdAt": time.time(), "seq": 0, "step": "A", "stage": "hoy", "choice": "hoy", "source": "preset"}
    _apply(st, "hoy", compare_fn)
    _put(sid, st)
    _seed_seq(sid, st["seq"])
    return st


def get(sid: str) -> dict | None:
    clean = normalize_sid(sid)
    return _get(clean) if clean else None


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
    clean = normalize_sid(sid)
    st = _get(clean) if clean else None
    if st is None:
        return None
    kind = action.get("type")
    if kind == "goto" and action.get("step") in STEPS:
        st["step"] = action["step"]
        _apply(st, STEPS[action["step"]], compare_fn)
    elif kind == "choose" and action.get("choice") in CHOICES:
        _apply(st, action["choice"], compare_fn)
    elif kind == "optimize":
        optimize_for(st, action.get("objective", "taco"), bool(action.get("needAccess")), bool(action.get("mall")), compare_fn)
    elif kind == "stage" and action.get("stage") in ("hoy", "ingenieria", "social"):
        if action["stage"] == "hoy":
            st.pop("optimizer", None)
            st.pop("question", None)
            _apply(st, "hoy", compare_fn)
        st["stage"] = action["stage"]
        st["seq"] = st.get("seq", 0) + 1
    elif kind == "ask" and (action.get("text") or "").strip() and parse_wish(action["text"]):
        w = parse_wish(action["text"][:300])
        optimize_for(st, w["objective"], w["needAccess"], w["mall"], compare_fn)
        st.update({"question": action["text"][:300], "source": "optimizer"})
    elif kind == "ask" and what_if_fn and (action.get("text") or "").strip():
        req, explanation, src = what_if_fn(action["text"][:300])
        if C.dump(req.model_copy(update={"phase": None})) == C.dump(_request_for("hoy").model_copy(update={"phase": None})):
            explanation = ("No reconocí un cambio concreto; prueba con «menos taco», «menos plata» o «menos molestia en la obra». "
                           + explanation)
        st.pop("optimizer", None)
        _apply(st, "custom", compare_fn, req=req, focus="post_construction")
        # stage "ingenieria" sin optimizer: el celular muestra la explicación y la pantalla no repite un momento juez viejo
        st.update({"label": "Escenario del juez", "question": action["text"][:300], "explanation": explanation, "source": src,
                   "stage": "ingenieria"})
    else:
        return st
    st["seq"] = _next_seq(st["sessionId"], st)
    _put(st["sessionId"], st)
    return st
