"""Tests unitarios de ficha.py (formato es-CL e higiene epistémica) y kpis.py (anti-spillback)."""
from __future__ import annotations

from backend.app.config import A
from backend.app.engine.kpis import _pct, build_spillback
from backend.app.engine.simulate import compare
from backend.app.ficha import _n, _pb, build_template_ficha
from backend.app.presets import PRESETS, preset_request


def test_ficha_chilean_formatters():
    assert _n(1850) == "1.850"
    assert _n(1234.56, 1) == "1.234,6"
    assert _pb(999) == "no se recupera en 60 meses"
    assert _pb(10.7) == "10,7 meses tras la obra"


def test_build_template_ficha_all_presets_structure_and_epistemic_hygiene():
    for key in PRESETS:
        res = compare(preset_request(key)).model_copy(update={"reproducibleHash": "abcdef1234567890"})
        ficha = build_template_ficha(res)
        assert len(ficha.sections) == 7
        assert ficha.source == "template"
        assert "abcdef123456" in ficha.subtitle
        assert len(ficha.unverifiedAssumptions) > 0
        all_text = " ".join([ficha.title, ficha.subtitle, *(s.body for s in ficha.sections)]).lower()
        assert "se paga" not in all_text


def test_spillback_pct_clamps_small_base_delay():
    min_base = float(A().spillback.minBaseDelaySecForPct)
    assert _pct(0.0, 10.0) == round(10.0 / min_base * 100.0, 1)


def test_spillback_base_phase_never_marks_moved_and_zero_score():
    delays = {"vespucio_troncal": 10.0, "caletera": 120.0, "acceso_cortijo": 25.0, "enlace_ruta5": 20.0}
    queues = {"vespucio_troncal": 50.0, "caletera": 900.0, "acceso_cortijo": 80.0, "enlace_ruta5": 40.0}
    res = build_spillback("base", delays, delays, queues, 100.0, 500.0, queues, 100.0)
    assert res.movedCongestion is False
    assert res.spillbackScore == 0.0
    assert "Situación actual" in res.verdict


def test_spillback_post_construction_detects_moved_congestion():
    base_d = {"vespucio_troncal": 10.0, "caletera": 20.0, "acceso_cortijo": 100.0, "enlace_ruta5": 20.0}
    post_d = {"vespucio_troncal": 10.0, "caletera": 20.0, "acceso_cortijo": 30.0, "enlace_ruta5": 60.0}
    base_q = {"vespucio_troncal": 50.0, "caletera": 50.0, "acceso_cortijo": 300.0, "enlace_ruta5": 50.0}
    post_q = {"vespucio_troncal": 50.0, "caletera": 50.0, "acceso_cortijo": 60.0, "enlace_ruta5": 500.0}
    res = build_spillback("post_construction", base_d, post_d, post_q, 500.0, 660.0, base_q, 50.0)
    assert res.movedCongestion is True
    assert 0.0 < res.spillbackScore <= 1.0
    assert "Movió el taco" in res.verdict


def test_spillback_post_construction_clean_improvement_not_moved():
    base_d = {"vespucio_troncal": 15.0, "caletera": 80.0, "acceso_cortijo": 90.0, "enlace_ruta5": 20.0}
    post_d = {"vespucio_troncal": 15.0, "caletera": 30.0, "acceso_cortijo": 25.0, "enlace_ruta5": 20.0}
    base_q = {"vespucio_troncal": 40.0, "caletera": 500.0, "acceso_cortijo": 250.0, "enlace_ruta5": 40.0}
    post_q = {"vespucio_troncal": 40.0, "caletera": 80.0, "acceso_cortijo": 50.0, "enlace_ruta5": 40.0}
    res = build_spillback("post_construction", base_d, post_d, post_q, 80.0, 210.0, base_q, 80.0)
    assert res.movedCongestion is False
    assert res.spillbackScore == 0.0
    assert "No movió el taco" in res.verdict


def test_spillback_construction_phase_reports_work_spillover_not_moved():
    base_d = {"vespucio_troncal": 15.0, "caletera": 30.0, "acceso_cortijo": 50.0, "enlace_ruta5": 20.0}
    raw_d = {"vespucio_troncal": 15.0, "caletera": 95.0, "acceso_cortijo": 35.0, "enlace_ruta5": 20.0}
    base_q = {"vespucio_troncal": 30.0, "caletera": 100.0, "acceso_cortijo": 120.0, "enlace_ruta5": 30.0}
    raw_q = {"vespucio_troncal": 30.0, "caletera": 650.0, "acceso_cortijo": 90.0, "enlace_ruta5": 30.0}
    res = build_spillback("construction_raw", base_d, raw_d, raw_q, 60.0, 800.0, base_q, 60.0)
    assert res.movedCongestion is False
    assert "La obra derrama fila" in res.verdict
