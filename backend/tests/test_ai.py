"""La capa de IA nunca deja pasar cifras inventadas ni requests inválidos (LLM simulado)."""
import json

from backend.app import ai
from backend.app import contract as C
from backend.app.engine.simulate import compare
from backend.app.ficha import build_template_ficha
from backend.app.integrations.llm import LLMError
from backend.app.presets import preset_request

BASE = preset_request("preset3_nudocero_refuerzo")


def fake(monkeypatch, client, payload=None, exc=None):
    def chat_json(system, user, **kw):
        if exc:
            raise exc
        return payload(user) if callable(payload) else payload
    monkeypatch.setattr(client, "chat_json", chat_json)


def test_what_if_live_valid(monkeypatch):
    req = C.dump(BASE)
    req["construction"]["durationMonths"] = 12
    fake(monkeypatch, ai.mistral, {"request": req, "explanation": "Obra de 12 meses."})
    r, expl, src = ai.what_if("obra de 12 meses", BASE, BASE)
    assert src == "live" and r.construction.durationMonths == 12 and r.seed == BASE.seed


def test_what_if_invalid_falls_back(monkeypatch):
    fake(monkeypatch, ai.mistral, {"request": {"seed": 1, "nope": True}, "explanation": "x"})
    r, _, src = ai.what_if("lo que sea", BASE, BASE)
    assert src == "rule_based" and r == BASE


def test_what_if_llm_down(monkeypatch):
    fake(monkeypatch, ai.mistral, exc=LLMError("timeout"))
    assert ai.what_if("x", BASE, BASE)[2] == "rule_based"


def test_ficha_rejects_invented_numbers(monkeypatch):
    tpl = build_template_ficha(compare(BASE))
    bad = json.loads(json.dumps(C.dump(tpl)))
    bad["sections"][0]["body"] += " Ahorra 987654 horas."
    fake(monkeypatch, ai.mistral, bad)
    assert ai.ficha(tpl).source == "template"


def test_ficha_accepts_rewrite_with_same_numbers(monkeypatch):
    tpl = build_template_ficha(compare(BASE))
    good = json.loads(json.dumps(C.dump(tpl)))
    good["sections"][0]["body"] = "En resumen: " + good["sections"][0]["body"]
    fake(monkeypatch, ai.mistral, good)
    assert ai.ficha(tpl).source == "live"


def test_gb10_local_provider_switch(monkeypatch):
    from backend.app.integrations import llm

    monkeypatch.setenv("NUD0_LLM_PROVIDER", "gb10")
    monkeypatch.setenv("GB10_BASE_URL", "http://127.0.0.1:11434/v1")
    monkeypatch.setenv("GB10_MODEL", "qwen3.8:latest")
    monkeypatch.delenv("VELUM_API_KEY", raising=False)
    monkeypatch.delenv("VELUM_BASE_URL", raising=False)
    assert llm.velum.configured is True
    url, headers, body = llm.velum._gb10_request([{"role": "user", "content": "hola"}], True, "qwen3.8:latest")
    assert url == "http://127.0.0.1:11434/v1/chat/completions"
    assert headers["Authorization"] == "Bearer ollama"
    assert body["model"] == "qwen3.8:latest" and body["response_format"] == {"type": "json_object"}
