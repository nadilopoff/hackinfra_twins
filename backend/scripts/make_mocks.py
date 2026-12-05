"""Genera los mocks de CompareSimulationResponse para los 3 presets DESDE EL MOTOR CTM REAL.

Los mocks son la salida precalculada del motor (computeTimeMs = 0 para que sean byte a byte reproducibles).
Uso: python -m backend.scripts.make_mocks
"""
from __future__ import annotations

import json

from backend.app.config import BACKEND, MOCK
from backend.app.contract import dump
from backend.app.engine.simulate import compare
from backend.app.presets import PRESETS, preset_request


def main():
    out_dirs = [MOCK]
    for cand in (BACKEND.parent / "public", BACKEND.parent / "web" / "public"):
        if cand.exists():
            out_dirs.append(cand / "mock")
    for key in PRESETS:
        r = compare(preset_request(key))
        body = json.dumps(dump(r), ensure_ascii=False, separators=(",", ":"))
        for d in out_dirs:
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{key}.json").write_text(body)
        p, pb = r.phases, r.payback
        print(f"{key}: moved(post)={p.post_construction.spillback.movedCongestion} score(post)={p.post_construction.spillback.spillbackScore} "
              f"payback raw/rei={pb.paybackMonthsRaw}/{pb.paybackMonthsReinforced} size={len(body)//1024}KB")
    scenario_mocks(out_dirs)


def scenario_mocks(out_dirs):
    """Mocks extra para escenarios del optimizador (para que 'Aplicar' funcione offline) + índice por hash."""
    from backend.app.config import CACHE
    from backend.app.contract import OptimizeResponse

    f = CACHE / "optimize_fallback.json"
    if not f.exists():
        return
    opt = OptimizeResponse.model_validate_json(f.read_text())
    index = []
    reqs = [("optimize_best", opt.bestConfig)] + [(f"pareto_{k}", c.config) for k, c in enumerate(opt.paretoCandidates)]
    for key in PRESETS:
        index.append({"key": key, "file": f"{key}.json", "hash": compare(preset_request(key)).reproducibleHash, "request": dump(preset_request(key))})
    for label, req in reqs:
        r = compare(req)
        name = f"scenario_{r.reproducibleHash[:12]}.json"
        if any(i["file"] == name for i in index):
            continue
        body = json.dumps(dump(r), ensure_ascii=False, separators=(",", ":"))
        for d in out_dirs:
            (d / name).write_text(body)
        index.append({"key": label, "file": name, "hash": r.reproducibleHash, "request": dump(r.request)})
    for d in out_dirs:
        (d / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))
    print("escenarios offline:", len(index))


if __name__ == "__main__":
    main()
