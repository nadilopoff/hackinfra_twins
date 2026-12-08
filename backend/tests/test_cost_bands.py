"""Tests de bandas CAPEX ancladas a cost_benchmarks.json (integrado y auditado desde Spark 81f0669642)."""
from __future__ import annotations

import pytest

from backend.app.engine.cost_bands import benchmark_summary_by_category, intervention_capex_band
from backend.app.engine.payback import capex_mclp
from backend.app.presets import PRESETS, preset_request


def test_benchmark_summary_excludes_unverified_and_null_costs():
    summary = benchmark_summary_by_category()
    assert "enlace_desnivelado" in summary
    enlace_ids = summary["enlace_desnivelado"]["benchmarkIds"]
    assert "enlace_vespucio_independencia" not in enlace_ids
    assert "enlace_penuelas_2012" not in enlace_ids

    assert "semaforo_interseccion" in summary
    sem = summary["semaforo_interseccion"]
    assert sem["count"] == 4
    assert sem["minMClp"] <= sem["medianMClp"] <= sem["maxMClp"]


def test_zero_intervention_returns_zero_band():
    base = preset_request("preset3_nudocero_refuerzo")
    req = base.model_copy(
        update={
            "intervention": base.intervention.model_copy(
                update={
                    "directAccessRamp": False,
                    "decelerationLane": False,
                    "adaptiveSignals": False,
                    "dedicatedTruckBay": False,
                }
            )
        }
    )
    band = intervention_capex_band(req)
    assert band["pointEstimateMClp"] == 0.0
    assert band["lowMClp"] == 0.0
    assert band["highMClp"] == 0.0
    assert band["components"] == []


def test_all_presets_satisfy_band_ordering_and_capex_parity():
    for key in PRESETS:
        req = preset_request(key)
        band = intervention_capex_band(req)
        expected_capex = capex_mclp(req)
        assert band["pointEstimateMClp"] == pytest.approx(expected_capex, rel=1e-6)
        assert sum(c["pointMClp"] for c in band["components"]) == pytest.approx(expected_capex, rel=1e-6)
        assert band["lowMClp"] <= band["pointEstimateMClp"] <= band["highMClp"]
        if expected_capex > 0:
            assert band["lowMClp"] < band["pointEstimateMClp"] < band["highMClp"]


def test_deceleration_lane_ignored_without_direct_access_ramp():
    base = preset_request("preset3_nudocero_refuerzo")
    req = base.model_copy(
        update={
            "intervention": base.intervention.model_copy(
                update={
                    "directAccessRamp": False,
                    "decelerationLane": True,
                    "adaptiveSignals": False,
                    "dedicatedTruckBay": False,
                }
            )
        }
    )
    band = intervention_capex_band(req)
    assert capex_mclp(req) == 0.0
    assert band["pointEstimateMClp"] == 0.0
    assert band["components"] == []


def test_adding_component_monotonically_increases_band():
    base = preset_request("preset1_acceso_sin_desaceleracion")
    without_bay = base.model_copy(
        update={"intervention": base.intervention.model_copy(update={"dedicatedTruckBay": False})}
    )
    with_bay = base.model_copy(
        update={"intervention": base.intervention.model_copy(update={"dedicatedTruckBay": True})}
    )

    b0 = intervention_capex_band(without_bay)
    b1 = intervention_capex_band(with_bay)

    assert b1["lowMClp"] > b0["lowMClp"]
    assert b1["pointEstimateMClp"] > b0["pointEstimateMClp"]
    assert b1["highMClp"] > b0["highMClp"]
    bay_comp = next(c for c in b1["components"] if c["key"] == "dedicatedTruckBay")
    assert bay_comp["verifiedBenchmarkCount"] >= 1
    assert "epi_parqueadero_camiones_iquique" in bay_comp["benchmarkIds"]
