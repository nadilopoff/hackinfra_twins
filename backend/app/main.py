"""API NudoCero. Correr: uvicorn backend.app.main:app --reload --port 8000"""
from __future__ import annotations

import hashlib
import json
import re
import time
from functools import lru_cache

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import contract as C
from .config import CACHE, ENGINE_VERSION, MOCK, network
from .integrations import croma, elevenlabs, firecrawl, mistral, velum
from .presets import PRESETS, closest_preset, preset_request

app = FastAPI(title="NudoCero API", version=ENGINE_VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*"],
)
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
    try:
        det = _optimize_cached(json.dumps(C.dump(body), sort_keys=True))
    except Exception:  # noqa: BLE001 — la mesa nunca se cae: último recurso, snapshot
        det = C.OptimizeResponse.model_validate_json((CACHE / "optimize_fallback.json").read_text())
    out, _src = velum.client.propose_variants(C.dump(body), det)
    return C.OptimizeResponse.model_validate(out) if isinstance(out, dict) else out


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
    out, src = mistral.client.complete_json({"task": "what-if", "text": body.text}, C.dump(rb))
    req = C.SimulationRequest.model_validate(out)
    return C.WhatIfResponse(request=req, explanation="Interpretación por reglas (respaldo sin IA)." if src == "mock" else "Interpretado con Mistral.",
                            source="rule_based" if src == "mock" else ("live" if src == "live" else "cached_snapshot"))


@app.get("/api/ground-truth", response_model=C.GroundTruthResponse, response_model_exclude_none=True)
def ground_truth():
    return C.GroundTruthResponse.model_validate_json((CACHE / "ground_truth_snapshot.json").read_text())


@app.post("/api/ficha", response_model=C.FichaResponse, response_model_exclude_none=True)
def ficha(req: C.SimulationRequest):
    from .ficha import build_template_ficha

    res = _compare(req)
    tpl = build_template_ficha(res)
    out, _src = mistral.client.complete_json({"task": "ficha", "hash": res.reproducibleHash}, C.dump(tpl))
    return C.FichaResponse.model_validate(out)
