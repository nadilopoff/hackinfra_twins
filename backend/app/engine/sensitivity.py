"""Robustez de los veredictos: mismos presets con otras semillas y otros niveles de demanda.

Responde la pregunta del jurado "¿y si la demanda es otra o el azar cambia?". Determinista y precalculable.
"""
from __future__ import annotations

from ..config import assumptions_raw
from ..presets import PRESETS, preset_request
from .ctm import run
from .phases import build_phase
from .simulate import _kpis, compare

SEEDS = (42, 7, 13, 101, 2026)
DEMAND = (0.8, 0.9, 1.0, 1.1, 1.25)
YARD_CAPACITIES = (0.085, 0.12, 0.16, 0.22)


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


def run_yard_capacity_sensitivity(capacities: tuple[float, ...] = YARD_CAPACITIES) -> list[dict]:
    """Barrido de sensibilidad epistémica sobre yardCapacityPcePerSec (supuesto no verificado)."""
    entry = assumptions_raw()["physics"]["yardCapacityPcePerSec"]
    original_val = entry["value"]
    rows: list[dict] = []
    try:
        base_req = preset_request("preset3_nudocero_refuerzo")
        bay_only_req = base_req.model_copy(
            update={
                "phase": None,
                "intervention": base_req.intervention.model_copy(
                    update={
                        "directAccessRamp": False,
                        "decelerationLane": False,
                        "adaptiveSignals": False,
                        "dedicatedTruckBay": True,
                    }
                ),
            }
        )
        for cap in capacities:
            entry["value"] = float(cap)
            o_base = run(build_phase(base_req, "base"), base_req.seed, base_req.demandProfile.horizonSec)
            o_bay = run(build_phase(bay_only_req, "post_construction"), bay_only_req.seed, bay_only_req.demandProfile.horizonSec)
            base_delay = _kpis(o_base).avgDelaySec
            bay_delay = _kpis(o_bay).avgDelaySec
            cal_q = round(float(o_base.corridor_queue_max_m.get("caletera", 0.0)), 1)
            bay_benefit_pct = round((bay_delay - base_delay) / max(base_delay, 1e-9) * 100.0, 1)
            rows.append(
                {
                    "yardCapacityPcePerSec": float(cap),
                    "baseDelaySec": base_delay,
                    "baseCaleteraQueueM": cal_q,
                    "bayOnlyDelaySec": bay_delay,
                    "bayBenefitPct": bay_benefit_pct,
                }
            )
    finally:
        entry["value"] = original_val
    return rows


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
    return {
        "seeds": list(SEEDS),
        "demandMultipliers": list(DEMAND),
        "summary": summary,
        "rows": rows,
        "yardCapacitySensitivity": run_yard_capacity_sensitivity(),
    }
