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



def test_optimizer_judge_flow():
    sid = client.post("/api/remote/session").json()["sessionId"]
    act = lambda body: client.post(f"/api/remote/{sid}/action", json=body).json()
    free = act({"type": "optimize", "objective": "taco"})
    opt = free["optimizer"]
    assert free["stage"] == "ingenieria" and opt["evaluated"] == 192 and opt["discardedMoved"] > 0
    assert free["summary"]["movedCongestion"] is False and opt["winner"]["postDelayDeltaPct"] < 0
    assert opt["narrative"] and opt["narrativeSource"] in ("velum", "plantilla")
    # exigir el acceso: gana un diseño con acceso y pista; barato vs sin molestia difieren en la obra
    cheap = act({"type": "optimize", "objective": "plata", "needAccess": True})["optimizer"]["winner"]
    calm = act({"type": "optimize", "objective": "obra", "needAccess": True})["optimizer"]["winner"]
    assert cheap["access"] and calm["access"] and calm["worksDelayDeltaPct"] < cheap["worksDelayDeltaPct"]
    assert cheap["totalCostMClp"] <= calm["totalCostMClp"]
    wish = act({"type": "ask", "text": "Quiero el acceso desde Vespucio pero lo más barato posible"})
    assert wish["optimizer"]["objective"] == "plata" and wish["optimizer"]["needAccess"] is True
    soc = act({"type": "stage", "stage": "social"})
    assert soc["stage"] == "social" and soc["summary"]["socialBenefitAnnualMClp"] >= 0
    back = act({"type": "stage", "stage": "hoy"})
    assert back["stage"] == "hoy" and "optimizer" not in back


def test_parse_wish():
    from backend.app.remote import parse_wish
    assert parse_wish("obra de día sin refuerzo de 12 meses") is None
    assert parse_wish("me importa más el taco que la plata") == {"objective": "taco", "needAccess": False, "mall": False}
    assert parse_wish("prefiero que moleste menos a los vecinos")["objective"] == "obra"
    assert parse_wish("lo mejor si abre el mall")["mall"] is True
