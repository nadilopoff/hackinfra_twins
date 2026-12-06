import hashlib
import hmac
import json

from fastapi.testclient import TestClient

from backend.app import whatsapp
from backend.app.main import app

client = TestClient(app)


def _sign(raw: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()


def test_webhook_flow(monkeypatch):
    monkeypatch.setenv("KAPSO_WEBHOOK_SECRET", "test_secret")
    monkeypatch.setenv("KAPSO_PHONE_NUMBER_ID", "999")
    sent = []
    monkeypatch.setattr(whatsapp, "send_text", lambda to, body: sent.append((to, body)) or True)
    monkeypatch.setattr(whatsapp, "send_voice", lambda to, audio: True)
    monkeypatch.setattr(whatsapp, "send_buttons", lambda to, sid: True)
    sid = client.post("/api/remote/session").json()["sessionId"]
    client.post(f"/api/remote/{sid}/action", json={"type": "optimize", "objective": "obra", "needAccess": True})
    event = {"message": {"id": "wamid.T1", "type": "text", "from": "56900000000", "text": {"body": f"nud0 {sid.lower()}"},
                         "kapso": {"direction": "inbound"}}, "phone_number_id": "999"}
    raw = json.dumps(event).encode()
    assert client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": "mala"}).status_code == 401
    r = client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": _sign(raw, "test_secret")})
    assert r.status_code == 200 and r.json()["results"][0].startswith("enviado")
    to, body = sent[0]
    assert to == "56900000000" and "Gana:" in body and "NO" in body and sid in body
    # reintento de Kapso con el mismo id: no se responde dos veces
    n_before = len(sent)
    r2 = client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": _sign(raw, "test_secret")})
    assert r2.json()["results"] == ["duplicado"] and len(sent) == n_before == 2  # ficha + tip; el reintento no manda nada
    # ya tiene sesión recordada: un texto libre pasa a la conversación con Velum (sin key en tests → plantilla)
    ev2 = {**event, "message": {**event["message"], "id": "wamid.T2", "text": {"body": "hola"}}}
    raw2 = json.dumps(ev2).encode()
    assert client.post("/api/whatsapp/webhook", content=raw2, headers={"X-Webhook-Signature": _sign(raw2, "test_secret")}).json()["results"][0].startswith("conversa-")


def test_buttons(monkeypatch):
    monkeypatch.setenv("KAPSO_WEBHOOK_SECRET", "test_secret")
    monkeypatch.setenv("KAPSO_PHONE_NUMBER_ID", "999")
    sent = []
    monkeypatch.setattr(whatsapp, "send_text", lambda to, body: sent.append(body) or True)
    sid = client.post("/api/remote/session").json()["sessionId"]
    client.post(f"/api/remote/{sid}/action", json={"type": "optimize", "objective": "obra", "needAccess": True})
    before = client.get(f"/api/remote/{sid}").json()["seq"]
    for i, kind in enumerate(("alt", "mall", "enc")):
        ev = {"message": {"id": f"wamid.B{i}", "type": "interactive", "from": "56900000000",
                          "interactive": {"type": "button_reply", "button_reply": {"id": f"{kind}:{sid}", "title": "x"}},
                          "kapso": {"direction": "inbound"}}, "phone_number_id": "999"}
        raw = json.dumps(ev).encode()
        r = client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": _sign(raw, "test_secret")})
        assert r.json()["results"] == [f"boton-{kind}"]
    assert "sin acceso directo" in sent[0] and "mall" in sent[1] and "encargado" in sent[2]
    assert client.get(f"/api/remote/{sid}").json()["seq"] == before  # la pantalla de la mesa no cambia


def test_conversa_con_velum(monkeypatch):
    monkeypatch.setenv("KAPSO_WEBHOOK_SECRET", "test_secret")
    monkeypatch.setenv("KAPSO_PHONE_NUMBER_ID", "999")
    sent = []
    monkeypatch.setattr(whatsapp, "send_text", lambda to, body: sent.append(body) or True)
    monkeypatch.setattr(whatsapp, "send_voice", lambda to, audio: True)
    monkeypatch.setattr(whatsapp, "send_buttons", lambda to, sid: True)
    from backend.app import ai
    monkeypatch.setattr(ai, "velum_whatsapp", lambda q, st: ("respuesta de prueba", "velum"))
    sid = client.post("/api/remote/session").json()["sessionId"]
    client.post(f"/api/remote/{sid}/action", json={"type": "optimize", "objective": "taco"})

    def post(mid, body):
        ev = {"message": {"id": mid, "type": "text", "from": "56911111111", "text": {"body": body}, "kapso": {"direction": "inbound"}},
              "phone_number_id": "999"}
        raw = json.dumps(ev).encode()
        return client.post("/api/whatsapp/webhook", content=raw, headers={"X-Webhook-Signature": _sign(raw, "test_secret")}).json()["results"][0]

    assert post("wamid.C1", f"nud0 {sid}").startswith("enviado")
    assert post("wamid.C2", "QUIERO saber qué pasa si abre el mall") == "conversa-velum"  # "QUIERO" no es un código
    assert "respuesta de prueba" in sent[-1]
