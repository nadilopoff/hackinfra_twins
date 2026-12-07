"""Carga de supuestos (assumptions.yaml) y red. Todo valor numérico del motor sale de aquí."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import yaml

BACKEND = Path(__file__).resolve().parents[1]
DATA = BACKEND / "data"
CACHE = DATA / "cache"
MOCK = DATA / "mock"
ENGINE_VERSION = "0.1.0"


@lru_cache
def assumptions_raw() -> dict:
    return yaml.safe_load((DATA / "assumptions.yaml").read_text(encoding="utf-8"))


class _A:
    """Acceso por puntos a los `value`: A.physics.dtSec -> 5."""

    def __init__(self, d: dict):
        self._d = d

    def __getattr__(self, k):
        v = self._d[k]
        if isinstance(v, dict) and "value" in v and "source" in v:
            return v["value"]
        return _A(v)


@lru_cache
def A() -> _A:
    return _A(assumptions_raw())


def unverified_assumptions() -> list[str]:
    out = []
    for sec, items in assumptions_raw().items():
        for k, v in items.items():
            if isinstance(v, dict) and v.get("verified") is False:
                out.append(f"{sec}.{k}: {v.get('source', '')}")
    return out


@lru_cache
def network() -> dict:
    return json.loads((DATA / "el_cortijo_network.json").read_text(encoding="utf-8"))
