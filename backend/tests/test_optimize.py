"""Tests unitarios del optimizador determinista (frente de Pareto, pick de juez y etiquetas es-CL)."""
from __future__ import annotations

from backend.app.engine.optimize import _has_reinforcement, _label, _pareto, pick
from backend.app.presets import preset_request


def _row(
    label: str,
    *,
    access: bool = True,
    road_works: bool = True,
    post: float = -30.0,
    works: float = 20.0,
    cost: float = 2000.0,
    moved: bool = False,
    night: bool = False,
) -> dict:
    return {
        "label": label,
        "request": {
            "construction": {
                "nightWorkOnly": night,
                "truckOffPeakShiftPct": 0,
                "tempDetourActive": False,
                "tempSignalsActive": False,
            }
        },
        "access": access,
        "roadWorks": road_works,
        "postDelayDeltaPct": post,
        "worksDelayDeltaPct": works,
        "moved": moved,
        "paybackMonths": 8.0,
        "capexMClp": cost,
        "totalCostMClp": cost,
        "socialMClp": 500.0,
    }


def test_pareto_excludes_moved_non_improving_dominated_and_deduplicates():
    rows = [
        {"label": "moved", "moved": True, "postDelayDeltaPct": -80.0, "totalCost": 100.0, "payback": 1.0},
        {"label": "no_gain", "moved": False, "postDelayDeltaPct": 0.0, "totalCost": 100.0, "payback": 1.0},
        {"label": "worse", "moved": False, "postDelayDeltaPct": 5.0, "totalCost": 100.0, "payback": 1.0},
        {"label": "front_fast", "moved": False, "postDelayDeltaPct": -40.0, "totalCost": 1500.0, "payback": 4.0},
        {"label": "front_fast_dup", "moved": False, "postDelayDeltaPct": -40.0, "totalCost": 1500.0, "payback": 4.0},
        {"label": "dominated", "moved": False, "postDelayDeltaPct": -35.0, "totalCost": 1600.0, "payback": 6.0},
        {"label": "front_cheap", "moved": False, "postDelayDeltaPct": -25.0, "totalCost": 500.0, "payback": 7.0},
    ]
    front = _pareto(rows)
    assert [r["label"] for r in front] == ["front_fast", "front_cheap"]


def test_pick_respects_all_three_objectives():
    rows = [
        _row("win_taco", post=-55.0, works=40.0, cost=2500.0),
        _row("win_plata", post=-20.0, works=30.0, cost=400.0),
        _row("win_obra", post=-25.0, works=5.0, cost=1800.0),
    ]
    assert pick(rows, "taco")["winner"]["label"] == "win_taco"
    assert pick(rows, "plata")["winner"]["label"] == "win_plata"
    assert pick(rows, "obra")["winner"]["label"] == "win_obra"


def test_pick_never_selects_moved_and_strips_reinforcement_without_road_works():
    rows = [
        _row("moved_cheap", access=False, road_works=False, post=-90.0, works=0.0, cost=50.0, moved=True),
        _row("no_works_with_reinf", access=False, road_works=False, post=-80.0, works=0.0, cost=100.0, night=True),
        _row("valid_bay", access=False, road_works=False, post=-30.0, works=0.0, cost=260.0, night=False),
    ]
    res = pick(rows, "plata", need_access=False)
    assert res["winner"]["label"] == "valid_bay"
    assert res["discardedMoved"] == 1
    assert res["feasibleCount"] == 1


def test_pick_need_access_and_honest_cross_side_alternative():
    rows = [
        _row("bay_only", access=False, road_works=False, post=-30.0, works=0.0, cost=260.0),
        _row("full_access", access=True, road_works=True, post=-50.0, works=15.0, cost=2400.0),
    ]
    with_access = pick(rows, "plata", need_access=True)
    assert with_access["winner"]["label"] == "full_access"
    assert with_access["alternative"]["label"] == "bay_only"

    any_side = pick(rows, "plata", need_access=False)
    assert any_side["winner"]["label"] == "bay_only"
    assert any_side["alternative"]["label"] == "full_access"


def test_pick_returns_none_winner_when_all_rows_move_congestion():
    rows = [
        _row("m1", moved=True, post=-40.0),
        _row("m2", moved=True, post=-50.0),
    ]
    res = pick(rows, "taco")
    assert res["winner"] is None
    assert res["feasibleCount"] == 0
    assert res["discardedMoved"] == 2


def test_label_and_has_reinforcement_helpers():
    p3 = preset_request("preset3_nudocero_refuerzo")
    lbl3 = _label(p3.intervention, p3.construction)
    assert "Acceso directo + pista de desaceleración" in lbl3
    assert "Refuerzo:" in lbl3

    p2 = preset_request("preset2_obra_diurna_sin_refuerzo")
    lbl2 = _label(p2.intervention, p2.construction)
    assert "Sin refuerzo" in lbl2

    assert _has_reinforcement(_row("on", night=True)) is True
    assert _has_reinforcement(_row("off", night=False)) is False
