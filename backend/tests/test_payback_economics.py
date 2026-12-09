"""Tests económicos de refuerzo proporcional a duración y contabilidad unificada de buses en secuencia."""
from __future__ import annotations

import pytest

from backend.app.config import assumptions_raw
from backend.app.engine import sequence as seq_mod
from backend.app.engine.payback import reinforcement_mclp
from backend.app.engine.sequence import run_sequence
from backend.app.presets import preset_request


def test_reinforcement_operating_costs_scale_with_duration():
    """Faena nocturna y desvío de camiones escalan linealmente con durationMonths / referenceDurationMonths."""
    base = preset_request("preset3_nudocero_refuerzo")

    def req_for(months: int):
        return base.model_copy(
            update={
                "construction": base.construction.model_copy(
                    update={
                        "durationMonths": months,
                        "nightWorkOnly": True,
                        "truckOffPeakShiftPct": 35,
                        "tempDetourActive": False,
                        "tempSignalsActive": False,
                    }
                )
            }
        )

    c4, c8, c12 = reinforcement_mclp(req_for(4)), reinforcement_mclp(req_for(8)), reinforcement_mclp(req_for(12))
    assert c8 == pytest.approx(70.0 + 35 * 1.2, rel=1e-6)
    assert c4 == pytest.approx(0.5 * c8, rel=1e-6)
    assert c12 == pytest.approx(1.5 * c8, rel=1e-6)


def test_reinforcement_setup_costs_are_fixed_across_duration():
    """Desvío temporal y semáforos de contingencia son inversiones fijas de instalación."""
    base = preset_request("preset3_nudocero_refuerzo")

    def req_for(months: int):
        return base.model_copy(
            update={
                "construction": base.construction.model_copy(
                    update={
                        "durationMonths": months,
                        "nightWorkOnly": False,
                        "truckOffPeakShiftPct": 0,
                        "tempDetourActive": True,
                        "tempSignalsActive": True,
                    }
                )
            }
        )

    c4, c8, c12 = reinforcement_mclp(req_for(4)), reinforcement_mclp(req_for(8)), reinforcement_mclp(req_for(12))
    assert c4 == pytest.approx(70.0, rel=1e-6)
    assert c4 == pytest.approx(c8, rel=1e-6) == pytest.approx(c12, rel=1e-6)


def test_reinforcement_default_8_months_matches_baseline():
    """Con duración de referencia (8 meses), preset3 mantiene el costo exacto sin regresiones."""
    req = preset_request("preset3_nudocero_refuerzo")
    c = req.construction
    expected = (
        (70.0 if c.nightWorkOnly else 0.0)
        + (45.0 if c.tempDetourActive else 0.0)
        + (25.0 if c.tempSignalsActive else 0.0)
        + c.truckOffPeakShiftPct * 1.2
    )
    assert req.construction.durationMonths == 8
    assert reinforcement_mclp(req) == pytest.approx(expected, rel=1e-6)


def test_sequence_includes_caletera_bus_passengers_per_path(monkeypatch):
    """run_sequence incluye pasajeros de buses Red Movilidad en caletera con calendario propio por ruta."""
    req = preset_request("preset3_nudocero_refuerzo")
    res_with = run_sequence(req)

    monkeypatch.setitem(assumptions_raw()["demand"]["busesPerHourCaleteraEb"], "value", 0.0)
    res_zero = run_sequence(req)

    delta_a = res_with["paths"]["allAtOnce"]["cumulativeHours60"] - res_zero["paths"]["allAtOnce"]["cumulativeHours60"]
    delta_b = (
        res_with["paths"]["nudoceroSequence"]["cumulativeHours60"]
        - res_zero["paths"]["nudoceroSequence"]["cumulativeHours60"]
    )
    delta_c = (
        res_with["paths"]["truckBayOnly"]["cumulativeHours60"] - res_zero["paths"]["truckBayOnly"]["cumulativeHours60"]
    )

    assert delta_a > 0.0
    assert delta_b > 0.0
    assert delta_c > 0.0
    # Cada ruta debe usar su propio calendario de demora en caletera (no uno fijo compartido)
    assert abs(delta_a - delta_b) > 100.0
    assert abs(delta_a - delta_c) > 100.0


def test_sequence_runs_exactly_five_ctm_simulations(monkeypatch):
    """run_sequence ejecuta exactamente 5 corridas CTM (4 vía _run + 1 vía run), sin duplicaciones."""
    calls: list[str] = []
    orig_run = seq_mod.run
    orig__run = seq_mod._run

    def spy_run(*args, **kwargs):
        calls.append("run")
        return orig_run(*args, **kwargs)

    def spy__run(*args, **kwargs):
        calls.append("_run")
        return orig__run(*args, **kwargs)

    monkeypatch.setattr(seq_mod, "run", spy_run)
    monkeypatch.setattr(seq_mod, "_run", spy__run)

    run_sequence(preset_request("preset3_nudocero_refuerzo"))
    assert len(calls) == 5
    assert calls.count("_run") == 4
    assert calls.count("run") == 1


def test_concession_tag_tariffs_match_el_cortijo_p10_p11():
    """Las tarifas TAG corresponden a los pórticos reales P10 y P11 frente a El Cortijo."""
    from backend.app.config import A

    tariffs = A().concession.tagTariffs
    assert len(tariffs) == 2
    assert tariffs[0]["gantry"].startswith("P10")
    assert tariffs[1]["gantry"].startswith("P11")
    for t in tariffs:
        assert t["peakClp"] == pytest.approx(602.93)
        assert t["offPeakClp"] < t["peakClp"] < t["saturationClp"]


def test_compute_payback_tag_revenue_scales_with_troncal_delta():
    """El ingreso TAG proyectado escala proporcionalmente con el delta de viajes troncal."""
    from backend.app.engine.payback import compute_payback

    req = preset_request("preset3_nudocero_refuerzo")
    delays = {"base": 50.0, "construction_raw": 80.0, "construction_reinforced": 60.0, "post_construction": 20.0}
    pb100 = compute_payback(req, delays, cars_peak=2400.0, trucks_peak=380.0, troncal_trips_delta_peak=100.0)
    pb200 = compute_payback(req, delays, cars_peak=2400.0, trucks_peak=380.0, troncal_trips_delta_peak=200.0)

    assert pb100.concessionImpact.tagRevenueDeltaAnnualMClp > 0.0
    assert pb200.concessionImpact.tagRevenueDeltaAnnualMClp == pytest.approx(
        2.0 * pb100.concessionImpact.tagRevenueDeltaAnnualMClp, abs=0.2
    )
