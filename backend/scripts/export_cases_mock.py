"""Copia /api/cases y cada /api/cases/{id} a frontend/public/mock/ (respaldo sin red para la vista /santiago).

Uso: .venv/bin/python backend/scripts/export_cases_mock.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from backend.app.cases.catalog import get_case, list_cases  # noqa: E402

OUT = ROOT / "frontend" / "public" / "mock"


def main() -> None:
    listing = list_cases()
    (OUT / "cases").mkdir(parents=True, exist_ok=True)
    (OUT / "cases.json").write_text(json.dumps(listing, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
    for c in listing["cases"]:
        if c["kind"] != "exploratorio":
            continue
        d = get_case(c["id"])
        (OUT / "cases" / f"{c['id']}.json").write_text(json.dumps(d, ensure_ascii=False, allow_nan=False) + "\n",
                                                       encoding="utf-8")
        print("→", OUT / "cases" / f"{c['id']}.json")
    print("→", OUT / "cases.json", f"({len(listing['cases'])} puntos)")


if __name__ == "__main__":
    main()
