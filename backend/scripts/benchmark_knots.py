"""Deterministic multi-knot CTM benchmark runner across real Chilean OSM cases."""
from __future__ import annotations

import json
import math
import time
from pathlib import Path
from typing import Any

from backend.app.knots import (
    build_knot_network,
    legacy_case_to_knot_spec,
    optimize_knot,
    run_knot_scenario,
    sequence_knot,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
CASE_SPECS = (
    REPO_ROOT / "backend" / "data" / "cases" / "cruce-chicureo.spec.yaml",
    REPO_ROOT / "backend" / "data" / "cases" / "cd-lo-aguirre.spec.yaml",
)


def _resolve_osm(osm_path: str) -> Path:
    p = Path(osm_path)
    return p if p.is_absolute() else REPO_ROOT / p


def run_multi_knot_benchmark(horizon_sec: float = 900.0) -> dict[str, Any]:
    """Evaluate all real cached Chilean knots (scenario, Pareto optimization, sequencing) and report timings."""
    results: dict[str, Any] = {}
    t_total = time.perf_counter()

    for spec_path in CASE_SPECS:
        t0 = time.perf_counter()
        spec = legacy_case_to_knot_spec(spec_path).model_copy(update={"horizonSec": float(horizon_sec)})
        osm_file = _resolve_osm(str(spec.osmPath))
        net = build_knot_network(osm_file, spec)

        sc = run_knot_scenario(net, spec, selected_interventions=["base_mitigation"], use_reinforcement=True)
        opt = optimize_knot(net, spec)
        seq = sequence_knot(net, spec, use_reinforcement=True)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        base_delay = float(sc["kpis"]["base"]["avgDelaySec"])
        post_delay = float(sc["postAvgDelaySec"])
        if not (math.isfinite(base_delay) and math.isfinite(post_delay)):
            raise ValueError(f"Non-finite delay detected in benchmark for {spec.id}")

        results[spec.id] = {
            "name": spec.name,
            "horizonSec": float(horizon_sec),
            "edgeCount": len(net.get("edges") or []),
            "corridorCount": len(net.get("corridors") or []),
            "baseAvgDelaySec": round(base_delay, 2),
            "postAvgDelaySec": round(post_delay, 2),
            "postDelayDeltaPct": float(sc["postDelayDeltaPct"]),
            "movedCongestion": bool(sc["movedCongestion"]),
            "evaluatedCount": int(opt["evaluatedCount"]),
            "ctmRunsCount": int(opt["ctmRunsCount"]),
            "discardedMovedCount": int(opt["discardedMovedCount"]),
            "paretoCount": len(opt["paretoCandidates"]),
            "bestSequenceId": seq["bestPath"]["pathId"] if seq.get("bestPath") else None,
            "computeMs": elapsed_ms,
        }

    return {
        "horizonSec": float(horizon_sec),
        "totalComputeMs": round((time.perf_counter() - t_total) * 1000.0, 1),
        "knots": results,
    }


if __name__ == "__main__":
    print(json.dumps(run_multi_knot_benchmark(), indent=2, ensure_ascii=False))
