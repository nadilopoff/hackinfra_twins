"""Tests de sensibilidad epistémica sobre yardCapacityPcePerSec (integrado de Spark c7ea9ef398)."""
from __future__ import annotations

import pytest

from backend.app.config import assumptions_raw
from backend.app.engine import sensitivity as sens_mod
from backend.app.engine.sensitivity import YARD_CAPACITIES, run_sensitivity, run_yard_capacity_sensitivity


def test_yard_capacity_default_grid():
    assert YARD_CAPACITIES == (0.085, 0.12, 0.16, 0.22)


def test_yard_capacity_sensitivity_shows_monotonic_cliff():
    """Menor capacidad de recepción en patio produce mayor cola base y mayor beneficio relativo de la bahía."""
    rows = run_yard_capacity_sensitivity((0.085, 0.12, 0.16))
    assert len(rows) == 3
    for row in rows:
        assert {"yardCapacityPcePerSec", "baseDelaySec", "baseCaleteraQueueM", "bayOnlyDelaySec", "bayBenefitPct"} <= set(row)

    assert rows[0]["baseDelaySec"] > rows[2]["baseDelaySec"]
    assert rows[0]["baseCaleteraQueueM"] > rows[2]["baseCaleteraQueueM"]
    assert rows[0]["bayBenefitPct"] < rows[2]["bayBenefitPct"]


def test_yard_capacity_sensitivity_restores_assumption_on_error(monkeypatch):
    """El valor original de yardCapacityPcePerSec siempre se restaura aunque falle la simulación."""
    orig = assumptions_raw()["physics"]["yardCapacityPcePerSec"]["value"]

    def boom(*_args, **_kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(sens_mod, "run", boom)
    with pytest.raises(RuntimeError, match="boom"):
        run_yard_capacity_sensitivity((0.12,))

    assert assumptions_raw()["physics"]["yardCapacityPcePerSec"]["value"] == orig


def test_run_sensitivity_includes_yard_capacity_without_breaking_legacy_keys(monkeypatch):
    """run_sensitivity conserva las claves históricas y agrega yardCapacitySensitivity."""

    def fake_row(key: str, req) -> dict:
        return {
            "preset": key,
            "seed": req.seed,
            "peakMultiplier": req.demandProfile.peakMultiplier or 1.0,
            "movedCongestionPost": False,
            "spillbackScorePost": 10.0,
            "delayBaseSec": 45.0,
            "delayPostSec": 20.0,
            "delayRawSec": 80.0,
            "delayReinforcedSec": 55.0,
            "paybackRaw": 12.0,
            "paybackReinforced": 6.0,
        }

    monkeypatch.setattr(sens_mod, "_row", fake_row)
    result = run_sensitivity()

    assert set(result.keys()) == {"seeds", "demandMultipliers", "summary", "rows", "yardCapacitySensitivity"}
    assert len(result["yardCapacitySensitivity"]) == len(YARD_CAPACITIES)
    for row in result["yardCapacitySensitivity"]:
        assert {"yardCapacityPcePerSec", "baseDelaySec", "baseCaleteraQueueM", "bayOnlyDelaySec", "bayBenefitPct"} <= set(row)
