"""Endpoints /api/cases: El Cortijo como piloto, exploratorios rotulados y candidatos con fuentes."""
from fastapi.testclient import TestClient

from backend.app.cases import EXPLORATORY_LABEL
from backend.app.main import app

client = TestClient(app)


def test_cases_list_kinds():
    r = client.get("/api/cases")
    assert r.status_code == 200
    cases = r.json()["cases"]
    kinds = {c["id"]: c["kind"] for c in cases}
    assert kinds["el-cortijo"] == "piloto"
    assert kinds["cruce-chicureo"] == "exploratorio" and kinds["cd-lo-aguirre"] == "exploratorio"
    assert set(kinds.values()) == {"piloto", "exploratorio", "candidato"}
    for c in cases:
        assert c["problemSources"] and c["decisionSources"]
        if c["kind"] == "exploratorio":
            assert c["label"] == EXPLORATORY_LABEL


def test_case_detail_and_404():
    r = client.get("/api/cases/cd-lo-aguirre")
    assert r.status_code == 200 and r.json()["case"]["label"] == EXPLORATORY_LABEL
    assert client.get("/api/cases/rotonda-piedra-roja").status_code == 404
    assert client.get("/api/cases/santiago_points").status_code == 404
