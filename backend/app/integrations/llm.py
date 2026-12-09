"""Cliente LLM delgado y compartido (Mistral y Velum). Único punto de contacto con modelos de lenguaje.

Regla de oro: el LLM interpreta texto y redacta; NUNCA produce cifras del gemelo. Toda salida se valida con Pydantic y,
si falla, se usa el fallback determinista. Timeout 5 s. Caché en disco por (proveedor, modelo, mensajes).

- Mistral: API pública https://api.mistral.ai/v1/chat/completions (JSON mode con response_format).
- Velum: TODO(velum) formato NO confirmado por la organización. Se asume compatible con OpenAI
  (POST {VELUM_BASE_URL}/chat/completions). Si resulta distinto, cambiar SOLO `_velum_request`.
"""
from __future__ import annotations

import json
import os
from typing import Any

import httpx

from .base import TIMEOUT_SEC, Integration


class LLMError(RuntimeError):
    pass


def _use_gb10() -> bool:
    return os.getenv("NUD0_LLM_PROVIDER", "").strip().lower() == "gb10"


class LLMClient(Integration):
    def __init__(self, name: str, env_keys: tuple[str, ...], default_model: str):
        self.name = name
        self.env_keys = env_keys
        self.default_model = default_model

    @property
    def configured(self) -> bool:
        return True if _use_gb10() else super().configured

    # --- transporte por proveedor ---
    def _request(self, messages: list[dict], json_mode: bool, model: str) -> tuple[str, dict, dict]:
        raise NotImplementedError

    def _gb10_request(self, messages: list[dict], json_mode: bool, model: str) -> tuple[str, dict, dict]:
        body: dict[str, Any] = {"model": model, "messages": messages, "temperature": 0}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        base = (os.getenv("GB10_BASE_URL") or "http://127.0.0.1:11434/v1").rstrip("/")
        token = os.getenv("GB10_API_KEY") or "ollama"
        return (f"{base}/chat/completions",
                {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}, body)

    def chat(self, messages: list[dict], json_mode: bool = True, model: str | None = None, timeout: float = TIMEOUT_SEC) -> str:
        use_local = _use_gb10()
        if use_local:
            model = model or os.getenv("GB10_MODEL") or "qwen3.8:latest"
            key = {"provider": "gb10", "model": model, "messages": messages, "json": json_mode}
        else:
            model = model or os.getenv(f"{self.name.upper()}_MODEL") or self.default_model
            key = {"model": model, "messages": messages, "json": json_mode}
        cached = self.cache_get(key)
        if cached is not None and cached.get("value"):
            return cached["value"]
        if not self.configured:
            raise LLMError(f"{self.name}: keys ausentes")
        url, headers, body = self._gb10_request(messages, json_mode, model) if use_local else self._request(messages, json_mode, model)
        try:
            r = httpx.post(url, headers=headers, json=body, timeout=timeout)
        except httpx.HTTPError as e:
            raise LLMError(f"{self.name}: {type(e).__name__}") from e
        if r.status_code >= 400:
            raise LLMError(f"{self.name}: HTTP {r.status_code} {r.text[:200]}")
        try:
            content = r.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, ValueError) as e:
            raise LLMError(f"{self.name}: respuesta inesperada") from e
        if not isinstance(content, str) or not content.strip():  # vacío: no se cachea (si no, el reintento repite la falla)
            raise LLMError(f"{self.name}: respuesta vacía")
        self.cache_put(key, content)
        return content

    def chat_json(self, system: str, user: str, **kw) -> dict:
        txt = self.chat([{"role": "system", "content": system}, {"role": "user", "content": user}], json_mode=True, **kw)
        txt = txt.strip()
        if txt.startswith("```"):
            txt = txt.strip("`").split("\n", 1)[-1].rsplit("```", 1)[0]
        try:
            return json.loads(txt)
        except json.JSONDecodeError as e:
            raise LLMError(f"{self.name}: JSON inválido") from e


class MistralLLM(LLMClient):
    def __init__(self):
        super().__init__("mistral", ("MISTRAL_API_KEY",), "mistral-small-latest")

    def _request(self, messages, json_mode, model):
        body: dict[str, Any] = {"model": model, "messages": messages, "temperature": 0}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        return ("https://api.mistral.ai/v1/chat/completions",
                {"Authorization": f"Bearer {os.getenv('MISTRAL_API_KEY')}", "Content-Type": "application/json"}, body)


class VelumLLM(LLMClient):
    def __init__(self):
        super().__init__("velum", ("VELUM_API_KEY", "VELUM_BASE_URL"), os.getenv("VELUM_MODEL") or "default")

    def _request(self, messages, json_mode, model):  # TODO(velum): confirmar formato
        body: dict[str, Any] = {"model": model, "messages": messages, "temperature": 0}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        base = (os.getenv("VELUM_BASE_URL") or "").rstrip("/")
        return (f"{base}/chat/completions",
                {"Authorization": f"Bearer {os.getenv('VELUM_API_KEY')}", "Content-Type": "application/json"}, body)


mistral = MistralLLM()
velum = VelumLLM()
