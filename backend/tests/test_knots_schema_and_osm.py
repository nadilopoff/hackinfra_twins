"""Tests for KnotSpec v2 schema, OSM restriction parsing, U-turn guard, and add_signal."""
from __future__ import annotations

import math
from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.app.engine.ctm import run
from backend.app.knots import (
    ConstructionStageSpec,
    InterventionOptionSpec,
    KnotSpec,
    NodeSignalSpec,
    SignalPhaseSpec,
    build_knot_network,
    build_knot_phase_params,
    parse_osm_restrictions,
)

OSM_FIXTURE = Path(__file__).parent / "fixtures" / "osm_cortijo_main.osm"


def test_knot_spec_v2_validation_and_defaults():
    spec = KnotSpec(
        id="test_knot",
        name="Nudo Test",
        bbox=[-70.70, -33.37, -70.69, -33.36],
        dtSec=2.5,
        constructionStages=[
            ConstructionStageSpec(id="st1", name="Etapa 1", startMonth=0.0, durationMonths=4.0),
        ],
        interventions=[
            InterventionOptionSpec(
                id="opt1",
                name="Semáforo nuevo",
                dependencies=[],
                conflictsWith=["opt2"],
            ),
        ],
        signalPlans=[
            NodeSignalSpec(
                nodeId="n1",
                cycleSec=90.0,
                intergreenSec=6.0,
                phases=[SignalPhaseSpec(id="p1", edges=["e1"], greenShare=0.5)],
            )
        ],
    )
    assert spec.schemaVersion == "2.0"
    assert spec.dtSec == 2.5
    assert spec.demandPeriods[0].id == "am_peak"

    with pytest.raises(ValidationError):
        KnotSpec(id="bad", name="Bad", dtSec=0.0)


def test_parse_osm_restrictions_no_u_turn_and_only_straight(tmp_path: Path):
    osm_xml = """<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6">
  <bounds minlat="-33.370" minlon="-70.705" maxlat="-33.360" maxlon="-70.695"/>
  <node id="1" lat="-33.365" lon="-70.704"/>
  <node id="2" lat="-33.365" lon="-70.700"/>
  <node id="3" lat="-33.365" lon="-70.696"/>
  <node id="4" lat="-33.361" lon="-70.700"/>
  <node id="5" lat="-33.369" lon="-70.700"/>
  <way id="100">
    <nd ref="1"/><nd ref="2"/>
    <tag k="highway" v="primary"/><tag k="name" v="Av Principal"/><tag k="oneway" v="yes"/>
  </way>
  <way id="101">
    <nd ref="2"/><nd ref="1"/>
    <tag k="highway" v="primary"/><tag k="name" v="Av Principal"/><tag k="oneway" v="yes"/>
  </way>
  <way id="102">
    <nd ref="2"/><nd ref="3"/>
    <tag k="highway" v="primary"/><tag k="name" v="Av Principal"/><tag k="oneway" v="yes"/>
  </way>
  <way id="103">
    <nd ref="2"/><nd ref="4"/>
    <tag k="highway" v="secondary"/><tag k="name" v="Calle Norte"/><tag k="oneway" v="yes"/>
  </way>
  <relation id="900">
    <member type="way" ref="100" role="from"/>
    <member type="node" ref="2" role="via"/>
    <member type="way" ref="101" role="to"/>
    <tag k="type" v="restriction"/>
    <tag k="restriction" v="no_u_turn"/>
  </relation>
  <relation id="901">
    <member type="way" ref="100" role="from"/>
    <member type="node" ref="2" role="via"/>
    <member type="way" ref="102" role="to"/>
    <tag k="type" v="restriction"/>
    <tag k="restriction" v="only_straight_on"/>
  </relation>
</osm>"""
    osm_file = tmp_path / "restricted.osm"
    osm_file.write_text(osm_xml, encoding="utf-8")

    restrictions = parse_osm_restrictions(osm_file)
    assert len(restrictions) == 2
    assert {r["restriction"] for r in restrictions} == {"no_u_turn", "only_straight_on"}

    spec = KnotSpec(id="res_test", name="Restricted Knot", bbox=[-70.705, -33.370, -70.695, -33.360])
    net = build_knot_network(osm_file, spec)
    e_in = next(e for e in net["edges"] if e["role"] == "road" and "100" in e["osmWayIds"])
    e_uturn = next(e for e in net["edges"] if e["role"] == "road" and "101" in e["osmWayIds"])
    e_north = next(e for e in net["edges"] if e["role"] == "road" and "103" in e["osmWayIds"])
    assert net["autoTurnWeights"][e_in["id"]][e_uturn["id"]] == 0.0
    assert net["autoTurnWeights"][e_in["id"]][e_north["id"]] == 0.0


def test_geometric_uturn_ban_on_divided_corridor(tmp_path: Path):
    osm_xml = """<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6">
  <bounds minlat="-33.370" minlon="-70.705" maxlat="-33.360" maxlon="-70.695"/>
  <node id="1" lat="-33.3650" lon="-70.704"/>
  <node id="2" lat="-33.3650" lon="-70.700"/>
  <node id="3" lat="-33.3652" lon="-70.704"/>
  <node id="4" lat="-33.3650" lon="-70.696"/>
  <way id="200">
    <nd ref="1"/><nd ref="2"/>
    <tag k="highway" v="primary"/><tag k="name" v="Corredor Doble"/><tag k="oneway" v="yes"/>
  </way>
  <way id="201">
    <nd ref="2"/><nd ref="3"/>
    <tag k="highway" v="primary"/><tag k="name" v="Corredor Doble"/><tag k="oneway" v="yes"/>
  </way>
  <way id="202">
    <nd ref="2"/><nd ref="4"/>
    <tag k="highway" v="primary"/><tag k="name" v="Corredor Doble"/><tag k="oneway" v="yes"/>
  </way>
</osm>"""
    osm_file = tmp_path / "divided.osm"
    osm_file.write_text(osm_xml, encoding="utf-8")

    spec = KnotSpec(id="div", name="Divided", bbox=[-70.705, -33.370, -70.695, -33.360])
    net = build_knot_network(osm_file, spec)
    e_in = next(e for e in net["edges"] if e["role"] == "road" and "200" in e["osmWayIds"])
    e_ret = next(e for e in net["edges"] if e["role"] == "road" and "201" in e["osmWayIds"])
    assert net["autoTurnWeights"][e_in["id"]][e_ret["id"]] == 0.0


def test_add_signal_action_builds_signal_plans_and_conserves_vehicles():
    spec = KnotSpec(
        id="cortijo_knot",
        name="El Cortijo KnotSpec v2",
        bbox=[-70.7000, -33.3725, -70.6915, -33.3648],
        dtSec=2.5,
        interventions=[
            InterventionOptionSpec(
                id="new_sig",
                name="Nuevo semáforo en nudo",
                actions=[],
            )
        ],
    )
    net = build_knot_network(OSM_FIXTURE, spec)
    road_edges = [e for e in net["edges"] if e["role"] == "road"]
    assert len(road_edges) >= 2
    e_a, e_b = road_edges[0], road_edges[1]
    spec.interventions[0].actions = [
        {
            "type": "add_signal",
            "nodeId": str(e_a["to"]),
            "cycleSec": 90.0,
            "intergreenSec": 9.0,
            "phases": [
                {"id": "p1", "edges": [e_a["id"]], "greenShare": 0.55},
                {"id": "p2", "edges": [e_b["id"]], "greenShare": 0.35},
            ],
        },
        {"type": "adaptive_signals"},
    ]

    pp, info = build_knot_phase_params(net, spec, selected_interventions=["new_sig"], dt_sec=2.5)
    assert pp.dt_sec == 2.5
    assert pp.signal_plans is not None
    assert str(e_a["to"]) in pp.signal_plans
    assert info["demandVehH"] > 0

    out = run(pp, seed=42, horizon_sec=900)
    assert abs(out.generated - (out.completed_cars + out.completed_trucks + out.pending)) < 1e-6
    assert math.isfinite(out.completed_cars)
    assert out.completed_cars > 0
