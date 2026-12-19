"""Tests for SECTRA/IMIV traffic count CSV importer and inverse CTM GEH calibration engine."""
from __future__ import annotations

import math
from pathlib import Path

import pytest

from backend.app.engine.ctm import run
from backend.app.knots import (
    DemandPeriodSpec,
    KnotSpec,
    TrafficCountObservation,
    build_knot_network,
    build_knot_phase_params,
    calibrate_knot,
    evaluate_calibration_fit,
    geh_statistic,
    match_observations_to_network,
    parse_aforos_csv,
)

OSM_FIXTURE = Path(__file__).parent / "fixtures" / "osm_cortijo_main.osm"


def test_geh_statistic_and_csv_importer():
    assert geh_statistic(0.0, 0.0) == 0.0
    assert geh_statistic(1000.0, 1000.0) == 0.0
    assert geh_statistic(1100.0, 1000.0) == pytest.approx(math.sqrt(2.0 * 100.0**2 / 2100.0), rel=1e-6)

    # Semicolon CSV with UTF-8 BOM, Spanish aliases, and pct_pesados > 1.0 (percent -> fraction)
    csv_es = "\ufeffarco;flujo_veh_h;pct_pesados;velocidad_kmh;periodo\ne1;1200;15;42.5;am_peak\ne2;850;8;38.0;pm_peak\n"
    obs_es = parse_aforos_csv(csv_es)
    assert len(obs_es) == 2
    assert obs_es[0].edgeId == "e1"
    assert obs_es[0].observedVehPerHour == 1200.0
    assert obs_es[0].truckShare == pytest.approx(0.15, rel=1e-6)
    assert obs_es[0].observedSpeedKmh == 42.5
    assert obs_es[1].truckShare == pytest.approx(0.08, rel=1e-6)

    # Comma CSV with coordinates (no edgeId) and geographic map-matching onto real OSM fixture
    base_spec = KnotSpec(id="imp_test", name="Import Test", bbox=[-70.7000, -33.3725, -70.6915, -33.3648])
    net = build_knot_network(OSM_FIXTURE, base_spec)
    road = next(e for e in net["edges"] if e["role"] == "road" and len(e["coordinates"]) >= 2)
    mid_lon = (road["coordinates"][0][0] + road["coordinates"][-1][0]) / 2.0
    mid_lat = (road["coordinates"][0][1] + road["coordinates"][-1][1]) / 2.0

    csv_geo = f"lon,lat,veh_h,source\n{mid_lon},{mid_lat},950,uoct_2026\n"
    obs_geo = parse_aforos_csv(csv_geo)
    assert obs_geo[0].edgeId is None
    matched = match_observations_to_network(net, obs_geo, max_radius_m=150.0)
    assert len(matched) == 1
    assert matched[0].edgeId is not None
    assert matched[0].source == "uoct_2026"

    with pytest.raises(ValueError):
        parse_aforos_csv("edge_id,lon,lat\ne1,-70.7,-33.37\n")
    with pytest.raises(ValueError):
        parse_aforos_csv("edge_id,veh_h\ne1,-50\n")


def test_calibrate_knot_recovers_synthetic_ground_truth():
    bbox = [-70.7000, -33.3725, -70.6915, -33.3648]
    truth_spec = KnotSpec(
        id="cal_truth",
        name="Ground Truth",
        bbox=bbox,
        dtSec=5.0,
        seed=42,
        horizonSec=900.0,
        demandPeriods=[DemandPeriodSpec(sourceVc=0.95, maxInternalVc=None)],
    )
    net = build_knot_network(OSM_FIXTURE, truth_spec)
    pp_truth, _ = build_knot_phase_params(net, truth_spec, selected_interventions=[], stage=None, use_reinforcement=False)
    out_truth = run(pp_truth, truth_spec.seed, truth_spec.horizonSec)

    road_ids = {e["id"] for e in net["edges"] if e["role"] == "road"}
    observations = [
        TrafficCountObservation(edgeId=eid, observedVehPerHour=round(flow / 900.0 * 3600.0, 2))
        for eid, flow in sorted(out_truth.edge_out.items())
        if eid in road_ids and (flow / 900.0 * 3600.0) > 100.0
    ]
    assert len(observations) >= 4

    # Ground-truth fit itself must be exact (GEH == 0, R2 == 1.0)
    truth_fit = evaluate_calibration_fit(net, truth_spec, observations, horizon_sec=900.0)
    assert truth_fit["gehMean"] == 0.0
    assert truth_fit["r2"] == pytest.approx(1.0, abs=1e-4)

    # Deliberately biased prior (sourceVc=0.50 -> ~47% lower flow)
    biased_spec = KnotSpec(
        id="cal_biased",
        name="Biased Prior",
        bbox=bbox,
        dtSec=5.0,
        seed=42,
        horizonSec=900.0,
        demandPeriods=[DemandPeriodSpec(sourceVc=0.50, maxInternalVc=None)],
    )
    res1 = calibrate_knot(net, biased_spec, observations, max_evals=25, horizon_sec=900.0)
    res2 = calibrate_knot(net, biased_spec, observations, max_evals=25, horizon_sec=900.0)

    # Caller's spec must not be mutated
    assert biased_spec.demandPeriods[0].sourceOverrides == []
    assert biased_spec.calibrationLevel == "exploratory"

    assert res1["before"]["gehMean"] > 5.0
    assert res1["after"]["gehMean"] < res1["before"]["gehMean"] * 0.5
    assert res1["after"]["gehPassRatePct"] >= 85.0
    assert res1["after"]["meetsSectraStandard"] is True
    assert res1["after"]["r2"] > 0.90
    assert res1["calibrationLevel"] == "calibrated"
    assert res1["calibratedSpec"].calibrationLevel == "calibrated"
    assert len(res1["calibrationHash"]) == 64
    assert res1["calibrationHash"] == res2["calibrationHash"]
