"""Unit and API tests for GTFS bus transit coupling and IMIV/SECTRA technical ficha."""
from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.config import A
from backend.app.knots import (
    KnotSpec,
    build_knot_network,
    compute_bus_person_hours_delta,
    match_transit_to_corridors,
    parse_gtfs_stop_frequencies_csv,
)
from backend.app.main import app

client = TestClient(app)

OSM_FIXTURE_REL = "backend/tests/fixtures/osm_cortijo_main.osm"
OSM_FIXTURE_ABS = Path(__file__).resolve().parent / "fixtures" / "osm_cortijo_main.osm"


def test_gtfs_parser_corridor_matching_and_bus_hours():
    spec = KnotSpec(id="gtfs_test", name="GTFS Test", bbox=[-70.7000, -33.3725, -70.6915, -33.3648])
    net = build_knot_network(OSM_FIXTURE_ABS, spec)
    road = next(e for e in net["edges"] if e["role"] == "road" and len(e["coordinates"]) >= 2)
    lon0, lat0 = road["coordinates"][0]
    lon1, lat1 = road["coordinates"][-1]
    cid = road["corridor"]

    # Two consecutive stops on the exact same corridor -> should take max (24.0), NOT sum (44.0)
    csv_gtfs = (
        "paradero;nombre;lon;lat;buses_h;recorridos\n"
        f"PB503;Paradero A;{lon0};{lat0};20;429|B07\n"
        f"PB504;Paradero B;{lon1};{lat1};24;429|B07|B08\n"
    )
    stops = parse_gtfs_stop_frequencies_csv(csv_gtfs)
    assert len(stops) == 2
    assert stops[0].routes == ["429", "B07"]

    matched = match_transit_to_corridors(net, stops, max_radius_m=150.0)
    assert matched["matchedStopsCount"] == 2
    assert matched["byCorridor"][cid] == pytest.approx(24.0, rel=1e-6)
    assert matched["totalBusesPerHour"] == pytest.approx(24.0, rel=1e-6)

    # Exact bus-passenger person-hours formula anchored to A().demand.busOccupancyPax
    bus_occ = float(A().demand.busOccupancyPax)
    delta = compute_bus_person_hours_delta(
        matched["byCorridor"],
        base_corridor_delay_sec={cid: 90.0},
        phase_corridor_delay_sec={cid: 60.0},
        hours_per_day=3.0,
        working_days_per_month=22,
    )
    expected_hours = 24.0 * bus_occ * 3.0 * 22 / 3600.0 * 30.0
    assert delta["busOccupancyPax"] == bus_occ
    assert delta["monthlySavedBusPersonHours"] == pytest.approx(round(expected_hours, 1), abs=0.1)

    with pytest.raises(ValueError):
        parse_gtfs_stop_frequencies_csv("stop_id,lon,lat\nS1,-70.7,-33.37\n")
    with pytest.raises(ValueError):
        parse_gtfs_stop_frequencies_csv("stop_id,lon,lat,buses_h\nS1,-70.7,-33.37,-5\n")


def test_build_imiv_ficha_and_api_endpoint():
    base_spec = {
        "id": "cortijo_ficha_test",
        "name": "Nudo El Cortijo — Piloto IMIV",
        "bbox": [-70.7000, -33.3725, -70.6915, -33.3648],
        "osmPath": OSM_FIXTURE_REL,
        "dtSec": 5.0,
        "seed": 42,
        "horizonSec": 600.0,
        "horizonMonths": 24,
    }
    net = build_knot_network(OSM_FIXTURE_ABS, KnotSpec.model_validate(base_spec))
    road = next(e for e in net["edges"] if e["role"] == "road" and len(e["coordinates"]) >= 2)
    lon0, lat0 = road["coordinates"][0]
    e0 = road["id"]

    spec_payload = {
        **base_spec,
        "interventions": [
            {
                "id": "sig_adapt",
                "name": "Semáforos adaptativos",
                "requiresRoadWorks": False,
                "implementationMonths": 2.0,
                "actions": [{"type": "adaptive_signals"}],
            },
            {
                "id": "pista_nueva",
                "name": "Pista adicional",
                "requiresRoadWorks": True,
                "implementationMonths": 6.0,
                "actions": [{"type": "capacity", "addLanes": 1, "edges": {"ids": [e0]}}],
            },
        ],
        "constructionStages": [
            {
                "id": "etapa1",
                "name": "Faena calzada",
                "startMonth": 0.0,
                "durationMonths": 6.0,
                "works": [{"edges": {"ids": [e0]}, "closedLanes": 1}],
                "reinforcement": {"nightWorkOnly": True},
            }
        ],
    }

    gtfs_csv = f"stop_id,stop_name,lon,lat,buses_per_hour,routes\nPB503,El Cortijo,{lon0},{lat0},20,429|B07\n"
    req_body = {
        "spec": spec_payload,
        "selectedInterventions": ["sig_adapt", "pista_nueva"],
        "useReinforcement": True,
        "includeOptimization": True,
        "includeSequence": True,
        "gtfsCsvText": gtfs_csv,
    }

    r1 = client.post("/api/knots/ficha", json=req_body)
    r2 = client.post("/api/knots/ficha", json=req_body)
    assert r1.status_code == 200
    assert r2.status_code == 200

    f1, f2 = r1.json(), r2.json()
    assert len(f1["reproducibleHash"]) == 64
    assert f1["reproducibleHash"] == f2["reproducibleHash"]
    assert f1["markdown"] == f2["markdown"]
    assert "se paga" not in f1["markdown"].lower()
    assert "se paga" not in f1["executiveSummary"].lower()

    section_ids = [s["id"] for s in f1["sections"]]
    for expected_sec in (
        "identificacion",
        "calibracion_geh",
        "impacto_y_antispillback",
        "pareto_y_secuencia",
        "transporte_publico",
        "costos_y_supuestos",
    ):
        assert expected_sec in section_ids
