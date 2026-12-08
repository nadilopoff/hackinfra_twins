"""Invariantes físicos fundamentales del Cell Transmission Model (CTM)."""
from __future__ import annotations

from backend.app import contract as C
from backend.app.engine import simulate as S
from backend.app.engine.ctm import run
from backend.app.engine.phases import EdgeParams, PhaseParams, build_phase
from backend.app.presets import preset_request


def _simple_corridor(vfree_kmh: float = 60.0, vfree_base_kmh: float = 60.0, cars_per_hour: float = 60.0) -> PhaseParams:
    edges = [
        EdgeParams(
            id="e1", corridor="main", in_nudo=True, from_node="n0", to_node="n1",
            length_m=600.0, lanes=2, vfree_kmh=vfree_kmh, vfree_base_kmh=vfree_base_kmh,
        ),
        EdgeParams(
            id="e2", corridor="main", in_nudo=True, from_node="n1", to_node="n2",
            length_m=600.0, lanes=2, vfree_kmh=vfree_kmh, vfree_base_kmh=vfree_base_kmh,
        ),
    ]
    return PhaseParams(
        edges=edges,
        cars_per_hour={"e1": cars_per_hour},
        trucks_per_hour={"e1": 0.0},
        turn_cars={"e1": {"e2": 1.0}},
        turn_trucks={"e1": {"e2": 1.0}},
    )


def test_free_flow_zero_delay_and_zero_queue_invariant():
    """En flujo libre puro (60 autos/h, 0 camiones), demora y colas deben ser exactamente 0."""
    pp = _simple_corridor(vfree_kmh=60.0, vfree_base_kmh=60.0, cars_per_hour=60.0)
    out = run(pp, seed=42, horizon_sec=3600)
    kpis = S._kpis(out)

    assert kpis.avgDelaySec < 0.05
    assert out.max_queue_m == 0.0
    assert all(q == 0.0 for q in out.edge_queue_max_m.values())
    assert all(ex < 1e-6 for ex in out.corridor_excess_s.values())
    assert abs(kpis.avgSpeedKmh - 60.0) < 0.2

    # También en la red completa de El Cortijo con demanda baja (60 autos/h por fuente, 0 camiones, sin tráfico de paso)
    req = preset_request("preset3_nudocero_refuerzo")
    pp_cortijo = build_phase(req, "base")
    pp_cortijo.cars_per_hour = {k: 60.0 for k in pp_cortijo.cars_per_hour}
    pp_cortijo.trucks_per_hour = {k: 0.0 for k in pp_cortijo.trucks_per_hour}
    out_c = run(pp_cortijo, seed=42, horizon_sec=3600)
    kpis_c = S._kpis(out_c)
    corridor_delays = S._corridor_delay(out_c)

    assert kpis_c.avgDelaySec < 0.05
    assert out_c.max_queue_m == 0.0
    assert all(q == 0.0 for q in out_c.edge_queue_max_m.values())
    assert all(d < 0.05 for d in corridor_delays.values())


def test_work_zone_speed_drop_delay_without_false_queueing():
    """Bajar v_libre de 60 a 30 km/h en flujo libre genera demora proporcional a (1/v - 1/v_base) y cola 0."""
    pp = _simple_corridor(vfree_kmh=30.0, vfree_base_kmh=60.0, cars_per_hour=120.0)
    out = run(pp, seed=42, horizon_sec=3600)
    kpis = S._kpis(out)

    # 1.200 m: tiempo libre 72 s (60 km/h) vs obra 144 s (30 km/h) → ~72 s de demora por viaje completado
    assert out.max_queue_m == 0.0
    assert 60.0 <= kpis.avgDelaySec <= 75.0
    assert abs(kpis.avgSpeedKmh - 30.0) < 0.5


def test_vehicle_conservation_under_all_phases_and_severe_saturation():
    """Conservación exacta de vehículos en todas las fases y bajo saturación extrema (peakMultiplier=1.8)."""
    base_req = preset_request("preset3_nudocero_refuerzo")
    sat_req = base_req.model_copy(
        update={"demandProfile": base_req.demandProfile.model_copy(update={"peakMultiplier": 1.8})}
    )
    for req in (base_req, sat_req):
        for ph in C.PHASES:
            o = run(build_phase(req, ph), req.seed, req.demandProfile.horizonSec)
            assert abs(o.generated - (o.completed_cars + o.completed_trucks + o.pending)) < 1e-6


def test_monotonicity_demand_and_lane_closure():
    """Mayor demanda en red saturada no reduce demora; cerrar pistas en obra cruda siempre empeora vs base."""
    req = preset_request("preset2_obra_diurna_sin_refuerzo")
    r_low = S.compare(req.model_copy(update={"demandProfile": req.demandProfile.model_copy(update={"peakMultiplier": 0.9})}))
    r_mid = S.compare(req)
    r_high = S.compare(req.model_copy(update={"demandProfile": req.demandProfile.model_copy(update={"peakMultiplier": 1.25})}))

    assert r_low.phases.base.kpis.avgDelaySec <= r_mid.phases.base.kpis.avgDelaySec <= r_high.phases.base.kpis.avgDelaySec
    assert r_mid.phases.construction_raw.kpis.avgDelaySec > r_mid.phases.base.kpis.avgDelaySec


def test_severe_gridlock_denominator_stability():
    """Bajo colapso con pendientes > 0, avgDelaySec usa (completed + pending) y no explota dividiendo solo por completed."""
    req = preset_request("preset2_obra_diurna_sin_refuerzo")
    heavy = req.model_copy(update={"demandProfile": req.demandProfile.model_copy(update={"peakMultiplier": 1.5})})
    out = run(build_phase(heavy, "construction_raw"), heavy.seed, heavy.demandProfile.horizonSec)
    kpis = S._kpis(out)

    done = out.completed_cars + out.completed_trucks
    excess = max(0.0, out.veh_seconds - out.tff_seconds)
    assert out.pending > 100
    assert kpis.avgDelaySec == round(excess / (done + out.pending), 1)
    assert kpis.avgDelaySec < (excess / max(done, 1.0))
