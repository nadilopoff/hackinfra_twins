"""Robustez de los veredictos: mismos presets con otras semillas y otros niveles de demanda.

Responde la pregunta del jurado "¿y si la demanda es otra o el azar cambia?". Determinista y precalculable.
"""
from __future__ import annotations

from ..presets import PRESETS, preset_request
from .simulate import compare

SEEDS = (42, 7, 13, 101, 2026)
DEMAND = (0.8, 0.9, 1.0, 1.1, 1.25)


def _row(key: str, req) -> dict:
    r = compare(req)
    p, pb = r.phases, r.payback
    return {
        "preset": key, "seed": req.seed, "peakMultiplier": req.demandProfile.peakMultiplier or 1.0,
        "movedCongestionPost": p.post_construction.spillback.movedCongestion,
        "spillbackScorePost": p.post_construction.spillback.spillbackScore,
        "delayBaseSec": p.base.kpis.avgDelaySec, "delayPostSec": p.post_construction.kpis.avgDelaySec,
        "delayRawSec": p.construction_raw.kpis.avgDelaySec, "delayReinforcedSec": p.construction_reinforced.kpis.avgDelaySec,
        "paybackRaw": pb.paybackMonthsRaw, "paybackReinforced": pb.paybackMonthsReinforced,
    }


def run_sensitivity() -> dict:
    rows = []
    for key in PRESETS:
        base = preset_request(key)
        for s in SEEDS:
            rows.append(_row(key, base.model_copy(update={"seed": s})))
        for m in DEMAND:
            if m == 1.0:
                continue
            rows.append(_row(key, base.model_copy(update={"demandProfile": base.demandProfile.model_copy(update={"peakMultiplier": m})})))
    summary = {}
    for key in PRESETS:
        seed_rows = [r for r in rows if r["preset"] == key and r["peakMultiplier"] == 1.0]
        moved = [r["movedCongestionPost"] for r in seed_rows]
        pbs = [r["paybackReinforced"] for r in seed_rows]
        summary[key] = {
            "verdictStableAcrossSeeds": len(set(moved)) == 1,
            "movedCongestionPost": moved[0],
            "paybackReinforcedMin": min(pbs), "paybackReinforcedMax": max(pbs),
            "byDemand": {str(r["peakMultiplier"]): {"moved": r["movedCongestionPost"], "paybackReinforced": r["paybackReinforced"],
                                                    "postVsBasePct": round((r["delayPostSec"] - r["delayBaseSec"]) / max(r["delayBaseSec"], 1e-9) * 100, 1)}
                         for r in rows if r["preset"] == key and (r["seed"] == 42)},
        }
    return {"seeds": list(SEEDS), "demandMultipliers": list(DEMAND), "summary": summary, "rows": rows}
