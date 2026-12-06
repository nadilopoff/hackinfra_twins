from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_remote_flow():
    st = client.post("/api/remote/session").json()
    sid = st["sessionId"]
    assert st["step"] == "A" and st["summary"]["focus"] == "base"
    s2 = client.post(f"/api/remote/{sid}/action", json={"type": "choose", "choice": "sin_pista"}).json()
    assert s2["seq"] == st["seq"] + 1 and s2["summary"]["movedCongestion"] is True
    s3 = client.post(f"/api/remote/{sid}/action", json={"type": "goto", "step": "C"}).json()
    assert s3["summary"]["movedCongestion"] is False and s3["summary"]["paybackMonthsReinforced"] < 12
    got = client.get(f"/api/remote/{sid.lower()}").json()
    assert got["seq"] == s3["seq"] and got["request"]["seed"] == 42
    assert client.get("/api/remote/NOEXISTE").status_code == 404
    s4 = client.post(f"/api/remote/{sid}/action", json={"type": "ask", "text": "obra de día sin refuerzo de 12 meses"}).json()
    assert s4["choice"] == "custom" and s4["request"]["construction"]["durationMonths"] == 12
