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


if __name__ == "__main__":
    main()
