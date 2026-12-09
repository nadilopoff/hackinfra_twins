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


def test_three_branch_merge_uses_full_receiving_capacity():
    """Merge de 3 ramas (1 liviana + 2 saturadas) debe usar ~100% de la capacidad receptora (Tampère 2011), sin desperdicio."""
    edges = [
        EdgeParams(id="in1", corridor="m", in_nudo=True, from_node="s1", to_node="j", length_m=300.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0),
        EdgeParams(id="in2", corridor="m", in_nudo=True, from_node="s2", to_node="j", length_m=300.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0),
        EdgeParams(id="in3", corridor="m", in_nudo=True, from_node="s3", to_node="j", length_m=300.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0),
        EdgeParams(id="out", corridor="m", in_nudo=True, from_node="j", to_node="sk", length_m=300.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0),
    ]
    # Capacidad de 1 pista ≈ 0.50 PCE/s (1800 veh/h). in1 pide solo 180 veh/h (0.05/s << 1/3); in2 e in3 piden 1600 veh/h c/u.
    # Con la fórmula vieja de 2 ramas, in2 e in3 se frenaban a 1/3 c/u (~1380 veh/h total); con water-filling debe saturar ~1800 veh/h.
    pp = PhaseParams(
        edges=edges,
        cars_per_hour={"in1": 180.0, "in2": 1600.0, "in3": 1600.0},
        trucks_per_hour={"in1": 0.0, "in2": 0.0, "in3": 0.0},
        turn_cars={"in1": {"out": 1.0}, "in2": {"out": 1.0}, "in3": {"out": 1.0}},
        turn_trucks={"in1": {"out": 1.0}, "in2": {"out": 1.0}, "in3": {"out": 1.0}},
    )
    out = run(pp, seed=42, horizon_sec=3600)
    assert abs(out.generated - (out.completed_cars + out.completed_trucks + out.pending)) < 1e-6
    # El flujo descargado en 1 hora (descontando llenado inicial de 300 m) debe superar ampliamente 1600 veh/h (cerca de 1800 veh/h).
    assert out.sink_out["out"] > 1650.0
    # Y la rama liviana (in1) debe pasar íntegra (sin cola artificial)
    assert out.edge_queue_max_m["in1"] < 1.0


def test_adaptive_signals_conserve_cycle_budget_at_shared_node():
    """Dos aproximaciones semaforizadas que convergen al mismo nodo deben respetar Σ green <= 1.0 bajo control adaptativo."""
    edges = [
        EdgeParams(id="a1", corridor="ns", in_nudo=True, from_node="s1", to_node="x", length_m=400.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=True),
        EdgeParams(id="a2", corridor="ew", in_nudo=True, from_node="s2", to_node="x", length_m=400.0, lanes=1, vfree_kmh=50.0, vfree_base_kmh=50.0, signal=True),
        EdgeParams(id="o1", corridor="ns", in_nudo=True, from_node="x", to_node="t1", length_m=400.0, lanes=2, vfree_kmh=50.0, vfree_base_kmh=50.0),
        EdgeParams(id="o2", corridor="ew", in_nudo=True, from_node="x", to_node="t2", length_m=400.0, lanes=2, vfree_kmh=50.0, vfree_base_kmh=50.0),
    ]
    # Ambas ramas saturadas (1800 veh/h c/u) con salidas amplias (2 pistas c/u) para aislar el tope semafórico del nodo x.
    # Sin conservación de ciclo, cada una tomaba green=0.70 (suma 1.40 -> ~2500 veh/h). Con Σ green <= 1.0, suma <= 1800 veh/h.
    pp = PhaseParams(
        edges=edges,
        cars_per_hour={"a1": 1800.0, "a2": 1800.0},
        trucks_per_hour={"a1": 0.0, "a2": 0.0},
        turn_cars={"a1": {"o1": 1.0, "o2": 0.0}, "a2": {"o1": 0.0, "o2": 1.0}},
        turn_trucks={"a1": {"o1": 1.0, "o2": 0.0}, "a2": {"o1": 0.0, "o2": 1.0}},
        adaptive_signals=True,
        green_boost=0.10,
    )
    out = run(pp, seed=42, horizon_sec=3600)
    combined_discharge = out.edge_out["a1"] + out.edge_out["a2"]
    # 1 pista = 0.50 PCE/s = 1800 veh/h de presupuesto total de ciclo compartido en el nodo x (+ tolerancia numérica pequeña)
    assert combined_discharge <= 1850.0
    assert abs(out.generated - (out.completed_cars + out.completed_trucks + out.pending)) < 1e-6


def test_ctm_optimized_matches_preset_kpis_and_conservation():
    """Pre-asignación de buffers mantiene determinismo, conservación exacta y latencia < 1.0 s/fase."""
    import time

    for key in ("preset3_nudocero_refuerzo", "preset2_obra_diurna_sin_refuerzo"):
        req = preset_request(key)
        for ph in C.PHASES:
            pp = build_phase(req, ph)
            t0 = time.perf_counter()
            out1 = run(pp, req.seed, req.demandProfile.horizonSec)
            elapsed = time.perf_counter() - t0
            out2 = run(pp, req.seed, req.demandProfile.horizonSec)

            assert elapsed < 1.0
            assert abs(out1.generated - (out1.completed_cars + out1.completed_trucks + out1.pending)) < 1e-6
            assert out1.max_queue_m >= 0.0
            assert S._kpis(out1).avgDelaySec == S._kpis(out2).avgDelaySec
            assert out1.max_queue_m == out2.max_queue_m
            assert out1.completed_cars == out2.completed_cars
            assert out1.completed_trucks == out2.completed_trucks
