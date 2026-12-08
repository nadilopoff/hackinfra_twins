"""Tests unitarios de cotas Pydantic y guardrails anti-DoS en contract.py (Spark 94cd73afeb, 92/100)."""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from backend.app.contract import ConstructionConfig, DemandProfile, SimulationRequest
from backend.app.presets import preset_request


def test_demand_profile_rejects_out_of_bounds_nan_and_extra_fields():
    for kwargs in (
        {"carsPerHour": -1},
        {"carsPerHour": 12001},
        {"trucksPerHour": -1},
        {"horizonSec": 14401},
        {"horizonSec": 299},
        {"carsPerHour": float("nan")},
        {"carsPerHour": float("inf")},
        {"extraField": 1},
    ):
        with pytest.raises(ValidationError):
            DemandProfile(**kwargs)


def test_construction_config_rejects_invalid_lanes_duration_and_shift():
    valid = dict(
        durationMonths=8,
        closedLanes=1,
        nightWorkOnly=True,
        truckOffPeakShiftPct=35,
        tempDetourActive=False,
        tempSignalsActive=False,
    )
    for override in (
        {"closedLanes": 3},
        {"durationMonths": 0},
        {"durationMonths": 61},
        {"truckOffPeakShiftPct": -1},
        {"truckOffPeakShiftPct": 61},
    ):
        with pytest.raises(ValidationError):
            ConstructionConfig(**{**valid, **override})


def test_simulation_request_rejects_negative_seed_and_bad_scenario():
    base = preset_request("preset3_nudocero_refuerzo").model_dump()
    for override in ({"seed": -1}, {"scenarioId": "otro"}):
        with pytest.raises(ValidationError):
            SimulationRequest(**{**base, **override})
