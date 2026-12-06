"""ElevenLabs (TTS) para el backend: nota de voz del bot de WhatsApp.

Voz por defecto: "Esteban" (chilena, narración) de la biblioteca de ElevenLabs. Los mp3 se guardan en
data/cache/tts/<hash>.mp3 (versionados para las 12 decisiones típicas del juez), así en la mesa no hay latencia.
Si no hay key o falla, devuelve None y el bot manda solo el texto.
"""
from __future__ import annotations

import hashlib
import os
from pathlib import Path

import httpx

from .base import Integration

TTS_DIR = Path(__file__).resolve().parents[2] / "data" / "cache" / "tts"
DEFAULT_VOICE = "fawH90GsqqfRlrMoVpk5"
MODEL = "eleven_multilingual_v2"


class ElevenlabsClient(Integration):
    name = "elevenlabs"
    env_keys = ("ELEVENLABS_API_KEY",)

    def _path(self, text: str, voice: str) -> Path:
        return TTS_DIR / (hashlib.sha256(f"{MODEL}|{voice}|{text}".encode()).hexdigest()[:16] + ".mp3")

    def tts(self, text: str, timeout: float = 12.0) -> bytes | None:
        voice = os.getenv("ELEVENLABS_VOICE_ID") or DEFAULT_VOICE
        p = self._path(text, voice)
        if p.exists():
            return p.read_bytes()
        if not self.configured:
            return None
        try:
            r = httpx.post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}",
                           headers={"xi-api-key": os.getenv("ELEVENLABS_API_KEY") or "", "Accept": "audio/mpeg"},
                           json={"text": text, "model_id": MODEL, "voice_settings": {"stability": 0.5, "similarity_boost": 0.8}},
                           timeout=timeout)
        except httpx.HTTPError:
            return None
        if r.status_code >= 300 or not r.content:
            return None
        try:  # en Vercel el disco es de solo lectura: el caché es optimización
            TTS_DIR.mkdir(parents=True, exist_ok=True)
            p.write_bytes(r.content)
        except OSError:
            pass
        return r.content


client = ElevenlabsClient()
