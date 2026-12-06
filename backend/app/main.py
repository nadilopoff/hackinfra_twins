"""API nud0. Correr: uvicorn backend.app.main:app --reload --port 8000"""
from __future__ import annotations

import hashlib
import json
import re
import time
from functools import lru_cache

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from . import ai
from . import contract as C
from .config import CACHE, ENGINE_VERSION, MOCK, network
from .integrations import croma, elevenlabs, firecrawl, mistral, velum
from .presets import PRESETS, closest_preset, preset_request

app = FastAPI(title="nud0 API", version=ENGINE_VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_origin_regex=r"(https://.*\.vercel\.app|http://(localhost|127\.0\.0\.1)(:\d+)?)",
    allow_methods=["*"],
    allow_headers=["*"],
)
@app.on_event("startup")
def _warm():
    """Precalcula los 3 presets para que el primer clic en la mesa sea instantáneo."""
    if CTM_COMPARE:
        for k in PRESETS:
            _engine().compare(preset_request(k))


INTEGRATIONS = (velum.client, croma.client, firecrawl.client, mistral.client, elevenlabs.client)


def canonical_hash(req: C.SimulationRequest) -> str:
    canon = json.dumps(C.dump(req), sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canon.encode()).hexdigest()


@lru_cache
def _mock(key: str) -> C.CompareSimulationResponse:
    return C.CompareSimulationResponse.model_validate_json((MOCK / f"{key}.json").read_text())


# Fases servidas por el CTM real. Si el motor fallara, poner CTM_COMPARE=False devuelve el mock del preset más cercano.
CTM_PHASES = {"base", "construction_raw", "construction_reinforced", "post_construction"}
CTM_COMPARE = True


def _engine():
    from .engine import simulate as sim

    return sim


@app.get("/api/health")
def health():
    caches = sorted(p.name for p in CACHE.glob("*.json"))
    return {
        "status": "ok",
        "engineVersion": ENGINE_VERSION,
        "engine": {"simulatePhasesCtm": sorted(CTM_PHASES), "compare": "ctm" if CTM_COMPARE else "mock"},
        "keys": {i.name: i.key_status() for i in INTEGRATIONS},
        "remoteStore": __import__("backend.app.remote", fromlist=["backend_name"]).backend_name(),
        "cache": {"files": caches, "mocks": sorted(p.stem for p in MOCK.glob("*.json"))},
    }


@app.get("/api/network")
def get_network():
    net = network()
    feats = [
        {
            "type": "Feature",
            "id": e["id"],
            "geometry": {"type": "LineString", "coordinates": e["coordinates"]},
            "properties": {k: v for k, v in e.items() if k != "coordinates"},
        }
        for e in net["edges"]
    ]
    feats += [
        {"type": "Feature", "geometry": {"type": "Point", "coordinates": s}, "properties": {"kind": "traffic_signal"}}
        for s in net["signals"]
    ]
    return {
        "type": "FeatureCollection",
        "features": feats,
        "properties": {"scenarioId": net["scenarioId"], "source": net["source"], "bbox": net["bbox"], "tagGantries": net["tagGantries"]},
    }


@app.get("/api/presets")
def get_presets():
    return {k: {"label": v["label"], "expect": v["expect"], "request": C.dump(preset_request(k))} for k, v in PRESETS.items()}


def _compare(req: C.SimulationRequest) -> C.CompareSimulationResponse:
    t0 = time.perf_counter()
    if CTM_COMPARE:
        res = _engine().compare(req)
    else:
        m = _mock(closest_preset(req))
        res = m.model_copy(update={"request": req})
    req_out = req.model_copy(update={"phase": None})
    return res.model_copy(update={
        "request": req_out,
        "reproducibleHash": canonical_hash(req_out),
        "computeTimeMs": round((time.perf_counter() - t0) * 1000, 2),
    })


@app.post("/api/simulate", response_model=C.SinglePhaseResult, response_model_exclude_none=True)
def simulate(req: C.SimulationRequest):
    if req.phase is None:
        raise HTTPException(422, "phase es requerido en /api/simulate")
    if req.phase in CTM_PHASES:
        return _engine().run_phase(req, req.phase)
    return getattr(_mock(closest_preset(req)).phases, req.phase)


@app.post("/api/simulate/compare", response_model=C.CompareSimulationResponse, response_model_exclude_none=True)
def simulate_compare(req: C.SimulationRequest):
    return _compare(req)


@lru_cache(maxsize=32)
def _optimize_cached(body_json: str) -> C.OptimizeResponse:
    from .engine.optimize import optimize as run_opt

    body = C.OptimizeRequest.model_validate_json(body_json)
    res, _rows = run_opt(body, preset_request("preset3_nudocero_refuerzo"))
    return res


@app.post("/api/optimize", response_model=C.OptimizeResponse, response_model_exclude_none=True)
def optimize(body: C.OptimizeRequest):
    """Barrido determinista (192 combinaciones) contra el CTM. Velum, cuando esté disponible, redacta el razonamiento."""
    default = C.OptimizeRequest(demandProfile=preset_request("preset3_nudocero_refuerzo").demandProfile)
    snap = CACHE / "optimize_fallback.json"
    if C.dump(body) == C.dump(default) and snap.exists():  # caso por defecto: precalculado (instantáneo en la mesa y en Vercel)
        return ai.optimize_reasoning(C.OptimizeResponse.model_validate_json(snap.read_text()))
    try:
        det = _optimize_cached(json.dumps(C.dump(body), sort_keys=True))
    except Exception:  # noqa: BLE001 — la mesa nunca se cae: último recurso, snapshot
        det = C.OptimizeResponse.model_validate_json((CACHE / "optimize_fallback.json").read_text())
    return ai.optimize_reasoning(det)


_NUM = r"(\d+(?:[.,]\d+)?)"


def _rule_based_what_if(text: str) -> C.SimulationRequest:
    """Parser determinista de respaldo (sin Mistral)."""
    t = text.lower()
    base = preset_request("preset3_nudocero_refuerzo")
    d, i, c = base.demandProfile.model_dump(), base.intervention.model_dump(), base.construction.model_dump()
    if m := re.search(_NUM + r"\s*(?:autos|vehículos|vehiculos)", t):
        d["carsPerHour"] = float(m.group(1).replace(",", "."))
    if m := re.search(_NUM + r"\s*camiones", t):
        d["trucksPerHour"] = float(m.group(1).replace(",", "."))
    if m := re.search(_NUM + r"\s*%\s*(?:más|mas)", t):
        d["peakMultiplier"] = 1 + float(m.group(1).replace(",", ".")) / 100
    if "mall" in t:
        d["peakMultiplier"] = d.get("peakMultiplier") or 1.25
    if m := re.search(_NUM + r"\s*mes", t):
        c["durationMonths"] = float(m.group(1).replace(",", "."))
    if "sin pista" in t or "sin desaceleraci" in t:
        i["decelerationLane"] = False
    if "sin refuerzo" in t or "sin plan" in t:
        c.update(nightWorkOnly=False, truckOffPeakShiftPct=0, tempDetourActive=False, tempSignalsActive=False)
    if "diurn" in t or "de día" in t:
        c["nightWorkOnly"] = False
    if "dos pistas" in t or "2 pistas" in t:
        c["closedLanes"] = 2
    if "sin acceso" in t:
        i["directAccessRamp"] = False
    return C.SimulationRequest(seed=base.seed, demandProfile=d, intervention=i, construction=c)


@app.post("/api/what-if", response_model=C.WhatIfResponse, response_model_exclude_none=True)
def what_if(body: C.WhatIfRequest):
    rb = _rule_based_what_if(body.text)
    req, explanation, src = ai.what_if(body.text, preset_request("preset3_nudocero_refuerzo"), rb)
    return C.WhatIfResponse(request=req, explanation=explanation, source=src)


# ---------- Control remoto por QR (el juez guía el flujo desde su celular) ----------
def _remote_what_if(text: str):
    rb = _rule_based_what_if(text)
    return ai.what_if(text, preset_request("preset3_nudocero_refuerzo"), rb)


@app.post("/api/remote/session")
def remote_create():
    from . import remote

    st = remote.create(_compare)
    return {**st, "store": remote.backend_name()}


@app.get("/api/remote/{sid}")
def remote_get(sid: str):
    from . import remote

    st = remote.get(sid)
    if st is None:
        raise HTTPException(404, "sesión no encontrada o expirada")
    return st


@app.post("/api/remote/{sid}/action")
def remote_action(sid: str, action: dict):
    from . import remote

    st = remote.act(sid, action, _compare, _remote_what_if)
    if st is None:
        raise HTTPException(404, "sesión no encontrada o expirada")
    return st


@app.get("/api/remote-choices")
def remote_choices():
    from . import remote

    return {"steps": remote.STEPS, "choices": {k: v["label"] for k, v in remote.CHOICES.items()}}


@app.get("/api/agent/engineer/cached")
def agent_engineer_cached():
    """Corridas pre-generadas de Velum, el agente ingeniero (instantáneas y offline en la mesa)."""
    from . import agent

    return {"items": agent.list_cached()}


@app.post("/api/agent/engineer")
def agent_engineer(body: dict):
    """Velum propone planes de obra, el gemelo los evalúa (CLAUDE.md 7.2). Ninguna cifra la inventa el LLM.

    Body: {objective: taco|plata|obra, needAccess: bool, mall: bool}. Si está en caché, sale al instante.
    """
    from . import agent

    objective = body.get("objective") if body.get("objective") in ("taco", "plata", "obra") else "taco"
    try:
        return agent.run_engineer(objective, bool(body.get("needAccess")), bool(body.get("mall")), deadline_sec=50.0)
    except Exception as e:  # noqa: BLE001 — la mesa nunca ve un 500 crudo
        raise HTTPException(status_code=503, detail=f"El agente no pudo correr: {type(e).__name__}") from e


@app.post("/api/sequence")
def sequence(req: C.SimulationRequest):
    """'No elijas una obra, elige una secuencia': curvas acumuladas de 3 caminos (no es parte del contrato 6.2)."""
    from .engine.sequence import run_sequence

    return run_sequence(req)


@app.get("/api/whatsapp/info")
def whatsapp_info():
    """Número público de WhatsApp (Kapso) para el botón "Recibe la ficha en tu WhatsApp"."""
    from . import whatsapp
    return {"enabled": whatsapp.enabled(), "number": whatsapp.public_number()}


@app.post("/api/whatsapp/webhook")
async def whatsapp_webhook(request: Request):
    """Webhook de Kapso (whatsapp.message.received). Firma HMAC-SHA256 en X-Webhook-Signature."""
    from . import whatsapp
    raw = await request.body()
    if not whatsapp.verify(raw, request.headers.get("X-Webhook-Signature")):
        raise HTTPException(status_code=401, detail="firma inválida")
    try:
        body = json.loads(raw)
    except ValueError:
        raise HTTPException(status_code=400, detail="JSON inválido")
    events = body.get("data") if isinstance(body.get("data"), list) else [body]  # con buffer llegan en lote
    return {"results": [whatsapp.handle(e) for e in events]}


@app.get("/api/sector")
def sector():
    """Sector El Cortijo (polígono OSM), sitio aproximado del mall y fichas por intervención (no es parte del contrato 6.2)."""
    from .sector import sector_info
    return sector_info()


@app.get("/api/sensitivity")
def sensitivity():
    """Robustez: veredictos de los 3 presets con 5 semillas y 5 niveles de demanda (precalculado; no es parte del contrato 6.2)."""
    f = CACHE / "sensitivity.json"
    if f.exists():
        return json.loads(f.read_text())
    from .engine.sensitivity import run_sensitivity

    return run_sensitivity()


@app.get("/api/ground-truth", response_model=C.GroundTruthResponse, response_model_exclude_none=True)
def ground_truth():
    return C.GroundTruthResponse.model_validate_json((CACHE / "ground_truth_snapshot.json").read_text())


@app.post("/api/ficha", response_model=C.FichaResponse, response_model_exclude_none=True)
def ficha(req: C.SimulationRequest):
    from .ficha import build_template_ficha

    res = _compare(req)
    return ai.ficha(build_template_ficha(res))


@app.get("/api/cases")
def cases():
    """Nudos de Santiago: El Cortijo (piloto modelado), gemelos exploratorios y candidatos con fuentes (no es parte del contrato 6.2)."""
    from .cases.catalog import list_cases

    return list_cases()


@app.get("/api/cases/{case_id}")
def case_detail(case_id: str):
    """Gemelo EXPLORATORIO precalculado: red OSM real, demanda supuesta (sin aforos). No es parte del contrato 6.2."""
    from .cases.catalog import get_case

    d = get_case(case_id)
    if d is None:
        raise HTTPException(status_code=404, detail=f"No hay gemelo exploratorio para '{case_id}'")
    return d
