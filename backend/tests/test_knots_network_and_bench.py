"""Tests for POST /api/knots/network GeoJSON endpoint and multi-knot benchmark runner."""
from __future__ import annotations

import math

from fastapi.testclient import TestClient

from backend.app.main import app
from backend.scripts.benchmark_knots import run_multi_knot_benchmark

client = TestClient(app)


def test_knots_network_geojson_endpoint():
    r_tpl = client.get("/api/knots/templates")
    assert r_tpl.status_code == 200
    chicureo = next(t for t in r_tpl.json()["templates"] if t["id"] == "cruce-chicureo")

    r_net = client.post("/api/knots/network", json={"spec": chicureo["spec"]})
    assert r_net.status_code == 200
    fc = r_net.json()

    assert fc["type"] == "FeatureCollection"
    props = fc["properties"]
    assert props["knotId"] == "cruce-chicureo"
    assert len(props["bbox"]) == 4
    assert props["edgeCount"] > 0
    assert len(props["corridors"]) > 0

    lines = [f for f in fc["features"] if f["geometry"]["type"] == "LineString"]
    points = [f for f in fc["features"] if f["geometry"]["type"] == "Point"]
    assert len(lines) == props["edgeCount"]
    assert len(points) > 0
    for f in lines[:5]:
        assert "corridor" in f["properties"]
        assert f["properties"]["lanes"] >= 1
        assert f["properties"]["role"] in ("road", "source", "sink", "pole_in", "pole_out")
    for p in points:
        assert p["properties"]["kind"] == "traffic_signal"
        assert len(p["geometry"]["coordinates"]) == 2

    # Security guardrail: path traversal rejected with 400
    bad = client.post(
        "/api/knots/network",
        json={"spec": {"id": "bad", "name": "Bad", "osmPath": "../../etc/passwd"}},
    )
    assert bad.status_code == 400


def test_multi_knot_benchmark_runner():
    report = run_multi_knot_benchmark(horizon_sec=600.0)
    assert report["horizonSec"] == 600.0
    assert report["totalComputeMs"] > 0.0
    knots = report["knots"]

    for kid in ("cruce-chicureo", "cd-lo-aguirre"):
        assert kid in knots
        k = knots[kid]
        assert k["edgeCount"] > 0
        assert k["computeMs"] > 0.0
        assert math.isfinite(k["baseAvgDelaySec"]) and k["baseAvgDelaySec"] > 0.0
        assert math.isfinite(k["postAvgDelaySec"]) and k["postAvgDelaySec"] > 0.0
        assert k["evaluatedCount"] >= 2
        assert k["ctmRunsCount"] < k["evaluatedCount"] * 3
        assert k["bestSequenceId"] in ("allAtOnce", "noWorksFirst", "quickWinsOnly")
