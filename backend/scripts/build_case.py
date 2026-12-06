"""Construye y simula un gemelo EXPLORATORIO desde su spec.

Uso (desde la raíz del repo):
    .venv/bin/python -m backend.scripts.build_case <id>
    .venv/bin/python backend/scripts/build_case.py <id>

Lee backend/data/cases/<id>.spec.yaml, corre las 4 fases con backend.app.cases.run_case (mismo CTM que El Cortijo)
y escribe backend/data/cases/<id>.json. Si el punto existe en backend/data/cases/santiago_points.json, copia sus fuentes
(problema y decisión pendiente) al resultado en `point`.

Opcional en el spec: `variants`, lista de alternativas a la intervención ({id, name, description, actions | extraActions}).
Cada una se corre con la misma demanda y se guarda su fase post_construction resumida en `variants`.
Opcional: `review` (texto del equipo: confianza y plausibilidad), que se copia tal cual al resultado.

Todo resultado queda rotulado "Exploratorio: red OSM real, demanda supuesta (sin aforos)".
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.cases import EXPLORATORY_LABEL, load_spec, run_case  # noqa: E402

CASES = ROOT / "backend" / "data" / "cases"
POINTS = CASES / "santiago_points.json"
POINT_KEYS = ("id", "name", "comuna", "lat", "lon", "problem", "problemSources", "pendingDecision", "decisionSources",
              "nud0Question", "dataNeeded", "exploratoryFit")


def _point(case_id: str) -> dict | None:
    if not POINTS.exists():
        return None
    for p in json.loads(POINTS.read_text(encoding="utf-8")).get("points", []):
        if p.get("id") == case_id:
            return {k: p[k] for k in POINT_KEYS if k in p}
    return None


def _variant(spec: dict, v: dict) -> dict:
    s = copy.deepcopy(spec)
    s.pop("variants", None)
    s.pop("review", None)
    acts = v["actions"] if "actions" in v else spec.get("intervention", {}).get("actions", []) + v.get("extraActions", [])
    s["intervention"] = {"actions": acts}
    r = run_case(s, osm_path=s["osmPath"])
    post = r["phases"]["post_construction"]
    return {
        "id": v["id"], "name": v.get("name", v["id"]), "description": v.get("description", ""),
        "label": EXPLORATORY_LABEL, "actions": acts,
        "post": {"kpis": post["kpis"], "corridorDelaySec": post["corridorDelaySec"],
                 "corridorMaxQueueM": post["corridorMaxQueueM"], "spillback": post["spillback"]},
        # solo la operación post: la obra propia de la variante no se modela, así que no se informa recuperación
        "personHours": {"monthlySavedHoursPost": r["personHours"]["monthlySavedHoursPost"],
                        "note": "Ahorro mensual de operación vs. la base. La obra propia de la variante no se modela."},
    }


def build(case_id: str) -> dict:
    spec_path = CASES / f"{case_id}.spec.yaml"
    spec = load_spec(spec_path)
    if spec.get("osmPath"):
        p = Path(spec["osmPath"])
        spec["osmPath"] = str(p if p.is_absolute() else ROOT / p)
    res = run_case({k: v for k, v in spec.items() if k not in ("variants", "review")}, osm_path=spec.get("osmPath"))
    assert res["case"]["label"] == EXPLORATORY_LABEL
    assert all(a.get("verified") is False for a in res["assumptions"])
    if spec.get("osmPath"):
        res["network"]["osmFile"] = Path(spec["osmPath"]).name
    res["specFile"] = str(spec_path.relative_to(ROOT))
    pt = _point(case_id)
    if pt:
        res["point"] = pt
    if spec.get("variants"):
        res["variants"] = [_variant(spec, v) for v in spec["variants"]]
    if spec.get("review"):  # revisión de plausibilidad escrita por el equipo (texto, no cifras del modelo)
        res["review"] = spec["review"]
    out = CASES / f"{case_id}.json"
    out.write_text(json.dumps(res, ensure_ascii=False, indent=1, allow_nan=False) + "\n", encoding="utf-8")
    return res


def _summary(res: dict) -> str:
    lines = [f"{res['case']['name']} — {res['case']['label']}"]
    for ph, d in res["phases"].items():
        k = d["kpis"]
        lines.append(f"  {ph:24s} demora {k['avgDelaySec']:7.1f} s  fila máx {k['maxQueueMeters']:7.0f} m  "
                     f"completados {k['completedTrips']:6.0f}  pendientes {k['pendingTrips']:5.0f}  "
                     f"escala {d['demandInfo'].get('sourceScale')}  → {d['spillback'].get('verdict', '')[:90]}")
    for v in res.get("variants", []):
        k = v["post"]["kpis"]
        lines.append(f"  variante {v['id']:15s} demora {k['avgDelaySec']:7.1f} s  fila máx {k['maxQueueMeters']:7.0f} m  "
                     f"→ {v['post']['spillback'].get('verdict', '')[:90]}")
    return "\n".join(lines)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("uso: build_case.py <id>   (lee backend/data/cases/<id>.spec.yaml)")
    print(_summary(build(sys.argv[1])))
