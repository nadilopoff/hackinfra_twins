"""Gemelo exploratorio CD Lo Aguirre: el .json versionado está rotulado, sin NaN y se reproduce desde su spec."""
import json
from pathlib import Path

from backend.app.cases import EXPLORATORY_LABEL, load_spec, run_case
from backend.app.contract import PHASES

ROOT = Path(__file__).resolve().parents[2]
CASE = ROOT / "backend/data/cases/cd-lo-aguirre.json"
SPEC = ROOT / "backend/data/cases/cd-lo-aguirre.spec.yaml"


def test_case_json_labelled_and_unverified():
    d = json.loads(CASE.read_text())
    json.dumps(d, allow_nan=False)
    assert d["case"]["label"] == EXPLORATORY_LABEL and d["case"]["exploratory"] is True
    assert d["case"]["point"]["problemSources"] and d["case"]["point"]["decisionSources"]
    assert all(a["verified"] is False for a in d["assumptions"])
    assert set(d["phases"]) == set(PHASES)
    assert d["plausibility"]["allPass"]


def test_case_reproducible_from_spec():
    spec = load_spec(SPEC)
    r = run_case(spec, osm_path=ROOT / spec["osmPath"])
    d = json.loads(CASE.read_text())
    for p in PHASES:
        assert r["phases"][p]["kpis"] == d["phases"][p]["kpis"]
    assert r["reproducibleHash"] == d["reproducibleHash"]
