"""Los mocks validan con Pydantic y los campos de contract.py calzan 1:1 con src/types/contract.ts."""
import json
import re
from pathlib import Path

import pytest
from pydantic import BaseModel

from backend.app import contract as C

ROOT = Path(__file__).resolve().parents[2]
TS = (ROOT / "src" / "types" / "contract.ts").read_text()


def ts_interfaces() -> dict[str, set[str]]:
    out = {}
    for m in re.finditer(r"export interface (\w+) \{(.*?)\n\}", TS, re.S):
        body = m.group(2)
        # solo campos de primer nivel (profundidad de llaves 0)
        depth, fields = 0, set()
        for line in body.splitlines():
            if depth == 0:
                f = re.match(r"\s*(\w+)\??:", line)
                if f:
                    fields.add(f.group(1))
            depth += line.count("{") - line.count("}") + line.count("<{") * 0
        out[m.group(1)] = fields
    return out


TS_IF = ts_interfaces()
PAIRS = {
    "DemandProfile": C.DemandProfile, "InterventionConfig": C.InterventionConfig, "ConstructionConfig": C.ConstructionConfig,
    "SimulationRequest": C.SimulationRequest, "BriefKPIs": C.BriefKPIs, "CorridorSpillback": C.CorridorSpillback,
    "EdgeFrameState": C.EdgeFrameState, "SimulationFrame": C.SimulationFrame, "SinglePhaseResult": C.SinglePhaseResult,
    "PaybackAnalysis": C.PaybackAnalysis, "CompareSimulationResponse": C.CompareSimulationResponse,
}


def test_all_ts_interfaces_mirrored():
    assert set(TS_IF) == set(PAIRS)


@pytest.mark.parametrize("name", list(PAIRS))
def test_fields_match_ts(name):
    assert set(PAIRS[name].model_fields) == TS_IF[name], name


def test_nested_inline_types_match():
    assert set(C.SpillbackSummary.model_fields) == {"movedCongestion", "spillbackScore", "verdict", "byCorridor"}
    assert set(C.ConcessionImpact.model_fields) == {"tagRevenueDeltaAnnualMClp", "recommendedCoFunding", "incentiveSummary"}
    assert set(C.CoFunding.model_fields) == {"patagonicaPct", "concessionairePct", "publicImivPct"}
    assert set(C.MonthlyPoint.model_fields) == {"month", "netHoursRaw", "netHoursReinforced"}
    assert set(C.PhaseResults.model_fields) == set(C.PHASES)


MOCKS = sorted((ROOT / "backend" / "data" / "mock").glob("preset*.json"))


def test_three_mocks():
    assert len(MOCKS) == 3


@pytest.mark.parametrize("path", MOCKS, ids=lambda p: p.stem)
def test_mock_valid(path):
    raw = path.read_text()
    assert "NaN" not in raw and "Infinity" not in raw
    r = C.CompareSimulationResponse.model_validate_json(raw)
    for ph in C.PHASES:
        frames = getattr(r.phases, ph).frames
        assert [f.tSec for f in frames] == [60 * k for k in range(61)]
    pub = ROOT / "public" / "mock" / path.name
    assert pub.read_text() == raw


def test_mock_story():
    m = {p.stem: C.CompareSimulationResponse.model_validate_json(p.read_text()) for p in MOCKS}
    assert m["preset1_acceso_sin_desaceleracion"].phases.post_construction.spillback.movedCongestion
    p2, p3 = m["preset2_obra_diurna_sin_refuerzo"], m["preset3_nudocero_refuerzo"]
    assert not p3.phases.post_construction.spillback.movedCongestion
    assert p3.payback.paybackMonthsReinforced < p2.payback.paybackMonthsReinforced
