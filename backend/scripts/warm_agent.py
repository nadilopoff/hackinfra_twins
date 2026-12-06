"""Pre-genera las corridas típicas de Velum, el agente ingeniero (3 prioridades × acceso sí/no, sin mall).

Uso: .venv/bin/python -m backend.scripts.warm_agent [--force] [--mall]
Escribe backend/data/cache/agent/<hash>.json (lo sirve la API al instante) y una copia legible en
frontend/public/mock/agent/<prioridad>-<acceso>-<mall>.json (respaldo del front si la API no responde).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

from backend.app import agent  # noqa: E402

MOCK = ROOT / "frontend" / "public" / "mock" / "agent"


def mock_name(objective: str, need_access: bool, mall: bool) -> str:
    return f"{objective}-{'acceso' if need_access else 'sin-acceso'}-{'mall' if mall else 'hoy'}.json"


def main() -> None:
    force = "--force" in sys.argv
    malls = (False, True) if "--mall" in sys.argv else (False,)
    MOCK.mkdir(parents=True, exist_ok=True)
    for mall in malls:
        for objective in ("taco", "plata", "obra"):
            for need in (False, True):
                if force:
                    agent.cache_path(objective, need, mall).unlink(missing_ok=True)
                res = agent.run_engineer(objective, need, mall, deadline_sec=120.0)
                if res.get("status") not in ("ok", "no_works"):
                    print(f"!! {objective} acceso={need} mall={mall}: {res.get('status')} {res.get('note')}")
                    continue
                res = {**res, "fromCache": True}
                (MOCK / mock_name(objective, need, mall)).write_text(json.dumps(res, ensure_ascii=False, indent=1))
                imp = res.get("improvement")
                print(objective, "acceso" if need else "sin acceso", "mall" if mall else "hoy", res["status"],
                      "MEJORA" if res["improved"] else "no mejora",
                      f"{imp['label']}: {imp['grid']} -> {imp['agent']} ({imp['delta']} {imp['unit']})" if imp else "",
                      "|", res["conclusionSource"], "|", res["conclusion"])
    (MOCK / "index.json").write_text(json.dumps(agent.list_cached(), ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
