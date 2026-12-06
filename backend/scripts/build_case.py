"""Construye y simula un gemelo EXPLORATORIO desde su spec: backend/data/cases/<id>.spec.yaml → <id>.json.

Uso:  .venv/bin/python backend/scripts/build_case.py <id> [--fetch]

- Red: el .osm de `osmPath` del spec (versionado en backend/data/cache/). Si falta, con --fetch lo baja de la API
  oficial de OSM para el `bbox` (User-Agent nudocero-hackathon/1.0).
- Corre las 4 fases con `backend.app.cases.run_case` (mismo CTM, misma semilla, misma demanda) y, si el spec trae
  `variants`, corre cada alternativa y compara su fase post contra la MISMA base del caso.
- Agrega la ficha del punto (fuentes del problema y de la decisión; de santiago_points.json si existe) y chequeos
  automáticos de plausibilidad. Todo queda rotulado "Exploratorio: red OSM real, demanda supuesta (sin aforos)".
- Variantes: `intervention` (reemplaza la intervención), `actions` (ídem, lista directa), `extraActions` (se suman a
  la intervención del caso) y/o `pole` (cambia la demanda del polo). Texto en `note` o `description`.
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from backend.app.cases import EXPLORATORY_LABEL, fetch_osm, load_spec, run_case  # noqa: E402
from backend.app.cases import explore as X  # noqa: E402

CASES = ROOT / "backend/data/cases"
POINT_KEYS = ("comuna", "location", "problem", "pendingDecision", "nud0Question", "dataNeeded", "decisionSources")
MAX_SANE_DELAY_S = 600.0  # demora media por vehículo sobre esto = resultado absurdo para una hora punta


def _point(spec: dict) -> dict:
    """Ficha del punto: lo del spec, completado con santiago_points.json (puntos con fuente)."""
    pt = {k: spec[k] for k in POINT_KEYS if k in spec}
    pts = CASES / "santiago_points.json"
    if pts.exists():
        data = json.loads(pts.read_text())
        items = data.get("points", data) if isinstance(data, dict) else data
        for p in items if isinstance(items, list) else []:
            if p.get("id") == spec.get("id"):
                for k in ("comuna", "problem", "problemSources", "pendingDecision", "decisionSources", "nud0Question",
                          "dataNeeded", "exploratoryFit"):
                    pt.setdefault(k, p.get(k))
                pt.setdefault("location", [p.get("lon"), p.get("lat")])
    pt.setdefault("problemSources", spec.get("sources", []))
    return pt


def _bbox_diag_m(bbox) -> float:
    w, s, e, n = bbox
    return X._hav((w, s), (e, n))


def _plausibility(res: dict) -> dict:
    ph = res["phases"]
    base, raw = ph["base"]["kpis"], ph["construction_raw"]["kpis"]
    diag = _bbox_diag_m(res["case"]["bbox"])
    worst = max(ph[p]["kpis"]["avgDelaySec"] for p in ph)
    worst_q = max(ph[p]["kpis"]["maxQueueMeters"] for p in ph)
    checks = {
        "baseHasQueue": base["maxQueueMeters"] >= 100.0,
        "rawWorseThanBase": raw["avgDelaySec"] > base["avgDelaySec"],
        "delaysSane": worst <= MAX_SANE_DELAY_S,
        "queuesWithinBbox": worst_q <= diag,
    }
    return {"checks": checks, "allPass": all(checks.values()), "maxAvgDelaySec": worst, "maxQueueM": worst_q,
            "bboxDiagonalM": round(diag, 1)}


def _variant(spec: dict, var: dict, res: dict, osm: Path) -> dict:
    s = _variant_spec(spec, var)
    r = run_case(s, osm_path=osm)
    post = r["phases"]["post_construction"]
    base = res["phases"]["base"]
    net = X.build_network(osm, spec)
    corridors = X._audit_corridors(spec, net)
    spill = X.spillback_generic("post_construction", corridors, base["corridorDelaySec"], post["corridorDelaySec"],
                                post["corridorMaxQueueM"], base["corridorMaxQueueM"])
    bk, pk = base["kpis"], post["kpis"]
    return {
        "id": var["id"], "name": var.get("name", var["id"]), "note": var.get("note", var.get("description", "")),
        "label": EXPLORATORY_LABEL,
        "intervention": s.get("intervention"), "poleOverride": var.get("pole"),
        "changesPoleDemand": bool(var.get("pole")),
        "post": {"kpis": pk, "corridorDelaySec": post["corridorDelaySec"], "corridorMaxQueueM": post["corridorMaxQueueM"],
                 "spillback": spill, "demandInfo": post["demandInfo"]},
        "vsBase": {
            "avgDelaySec": round(pk["avgDelaySec"] - bk["avgDelaySec"], 1),
            "avgDelayPct": round(X._pct(bk["avgDelaySec"], pk["avgDelaySec"]), 1),
            "maxQueueMeters": round(pk["maxQueueMeters"] - bk["maxQueueMeters"], 1),
            "totalHoursLostPeak": round(pk["totalHoursLostPeak"] - bk["totalHoursLostPeak"], 1),
        },
        # solo la operación post: la obra propia de la variante no se modela, así que no se informa recuperación
        "personHours": {"monthlySavedHoursPost": r["personHours"]["monthlySavedHoursPost"],
                        "note": "Ahorro mensual de operación vs. la base. La obra propia de la variante no se modela."},
    }


def _variant_spec(spec: dict, var: dict) -> dict:
    s = copy.deepcopy(spec)
    s.pop("variants", None)
    s.pop("review", None)
    if "intervention" in var:
        s["intervention"] = var["intervention"]
    elif "actions" in var:
        s["intervention"] = {**s.get("intervention", {}), "actions": var["actions"]}
    elif "extraActions" in var:
        base_acts = list(s.get("intervention", {}).get("actions", []))
        s["intervention"] = {**s.get("intervention", {}), "actions": base_acts + list(var["extraActions"])}
    if var.get("pole"):
        s["pole"] = {**s.get("pole", {}), **var["pole"]}
    return s


def _seed_check(spec: dict, osm: Path, seeds) -> dict:
    """Demora media (s/veh) por semilla en base, obra sin plan, post y cada variante. Diferencias pareadas (misma semilla)."""
    from backend.app.engine.ctm import run
    from backend.app.engine.simulate import _kpis

    net = X.build_network(osm, spec)
    horizon = float(spec.get("horizonSec", 3600))

    def delays(s, phase):
        n = X.build_network(osm, s) if s is not spec else net
        pp, _ = X.build_phase_params(n, s, phase)
        return [round(_kpis(run(pp, sd, horizon)).avgDelaySec, 1) for sd in seeds]

    base = delays(spec, "base")
    rows = {"base": base, "construction_raw": delays(spec, "construction_raw"),
            "post_construction": delays(spec, "post_construction")}
    for v in spec.get("variants", []):
        rows[f"variant:{v['id']}"] = delays(_variant_spec(spec, v), "post_construction")
    out = {"seeds": list(seeds), "avgDelaySec": rows, "pairedDiffVsBase": {}}
    for k, vals in rows.items():
        if k == "base":
            continue
        d = [round(a - b, 1) for a, b in zip(vals, base)]
        out["pairedDiffVsBase"][k] = {"values": d, "mean": round(sum(d) / len(d), 1), "min": min(d), "max": max(d),
                                      "sameSignAllSeeds": all(x < 0 for x in d) or all(x > 0 for x in d)}
    return out


def build(case_id: str, fetch: bool = False) -> dict:
    spec_path = CASES / f"{case_id}.spec.yaml"
    spec = load_spec(spec_path)
    osm = ROOT / spec["osmPath"] if spec.get("osmPath") else None
    if osm is None or not osm.exists():
        if not fetch:
            raise SystemExit(f"Falta el .osm ({osm}); vuelve a correr con --fetch para bajarlo de la API de OSM.")
        osm = fetch_osm(spec["bbox"])
    res = run_case(spec, osm_path=osm)
    res["case"]["label"] = EXPLORATORY_LABEL
    res["case"]["point"] = _point(spec)
    res["case"]["specFile"] = str(spec_path.relative_to(ROOT))
    res["intervention"] = {k: spec.get("intervention", {}).get(k) for k in ("name", "note")}
    res["construction"] = {"durationMonths": (spec.get("construction") or {}).get("durationMonths"),
                           "works": (spec.get("construction") or {}).get("works", []),
                           "reinforcement": (spec.get("construction") or {}).get("reinforcement") or {}}
    res["variants"] = [_variant(spec, v, res, osm) for v in spec.get("variants", [])]
    res["plausibility"] = _plausibility(res)
    res["seedCheck"] = _seed_check(spec, osm, spec.get("checkSeeds", [1, 7, 42, 99, 123]))
    if spec.get("review"):
        res["review"] = spec["review"]
    out = CASES / f"{case_id}.json"
    out.write_text(json.dumps(res, ensure_ascii=False, indent=1, allow_nan=False, default=float) + "\n")
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("case_id")
    ap.add_argument("--fetch", action="store_true", help="bajar el .osm si no está en caché")
    a = ap.parse_args()
    res = build(a.case_id, a.fetch)
    print(f"{res['case']['name']}  [{res['case']['label']}]")
    print(f"{'fase':<26}{'demora s/veh':>13}{'fila máx m':>12}{'completados':>12}{'pendientes':>11}{'h perdidas':>11}")
    for p, d in res["phases"].items():
        k = d["kpis"]
        print(f"{p:<26}{k['avgDelaySec']:>13.1f}{k['maxQueueMeters']:>12.0f}{k['completedTrips']:>12.0f}"
              f"{k['pendingTrips']:>11.0f}{k['totalHoursLostPeak']:>11.1f}")
    for p, d in res["phases"].items():
        print(f"  {p}: {d['spillback']['verdict']}")
    for v in res["variants"]:
        print(f"variante {v['id']}: demora {v['post']['kpis']['avgDelaySec']} s/veh ({v['vsBase']['avgDelayPct']:+.1f}% vs base)"
              f" · {v['post']['spillback']['verdict']}")
    print("plausibilidad:", res["plausibility"])
    for k, d in res["seedCheck"]["pairedDiffVsBase"].items():
        print(f"  semillas {k}: Δdemora vs base {d['values']} (media {d['mean']:+.1f} s, mismo signo: {d['sameSignAllSeeds']})")
    print(f"→ {CASES / (a.case_id + '.json')}  ({res['computeTimeMs']} ms)")


if __name__ == "__main__":
    main()
