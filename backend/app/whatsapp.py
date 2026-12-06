"""WhatsApp con Kapso: el juez (o el encargado de obra) escribe "nud0 ABC123" a nuestro número y recibe la decisión.

Flujo sin pedir ni guardar teléfonos: el celular del juez abre wa.me/<número>?text=nud0 <código>. Como la persona escribe
primero, podemos responder texto libre (ventana de 24 h de WhatsApp), sin plantillas aprobadas por Meta.
- Entrada: webhook de Kapso (kind "kapso", evento whatsapp.message.received), firmado con HMAC-SHA256 hex en
  X-Webhook-Signature usando KAPSO_WEBHOOK_SECRET.
- Salida: POST https://api.kapso.ai/meta/whatsapp/v24.0/{KAPSO_PHONE_NUMBER_ID}/messages con X-API-Key.
No se registran números en logs ni en disco.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import re
import time

import httpx

from . import remote

CODE = re.compile(r"\b([A-Z0-9]{6})\b")
SITE = os.getenv("NUD0_SITE_URL", "https://nudocero.vercel.app")
_SEEN: dict[str, float] = {}


def enabled() -> bool:
    return all(os.getenv(k) for k in ("KAPSO_API_KEY", "KAPSO_PHONE_NUMBER_ID", "KAPSO_WEBHOOK_SECRET"))


def public_number() -> str | None:
    return os.getenv("KAPSO_WHATSAPP_NUMBER")


def verify(raw: bytes, signature: str | None) -> bool:
    secret = os.getenv("KAPSO_WEBHOOK_SECRET") or ""
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(signature.strip().lower(), expected)


def _first_time(message_id: str) -> bool:
    """Kapso puede reintentar: responder una sola vez por mensaje (Redis si hay; si no, memoria)."""
    r = remote._redis()
    if r:
        try:
            # comando como arreglo JSON (API REST de Upstash): SET clave 1 NX EX 86400 → "OK" solo la primera vez
            resp = httpx.post(r[0], headers={"Authorization": f"Bearer {r[1]}"},
                              json=["SET", f"nud0:wa:{message_id}", "1", "NX", "EX", "86400"], timeout=3)
            data = resp.json()
            if "error" not in data:
                return data.get("result") == "OK"
        except httpx.HTTPError:
            pass
    now = time.time()
    if message_id in _SEEN:
        return False
    _SEEN[message_id] = now
    return True


def send_text(to: str, body: str) -> bool:
    try:
        r = httpx.post(
            f"https://api.kapso.ai/meta/whatsapp/v24.0/{os.getenv('KAPSO_PHONE_NUMBER_ID')}/messages",
            headers={"X-API-Key": os.getenv("KAPSO_API_KEY") or "", "Content-Type": "application/json"},
            json={"messaging_product": "whatsapp", "recipient_type": "individual", "to": to, "type": "text",
                  "text": {"preview_url": True, "body": body[:4000]}},
            timeout=8,
        )
        return r.status_code < 300
    except httpx.HTTPError:
        return False


def _n(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def _pct(x: float) -> str:
    return f"{'+' if x > 0 else '−' if x < 0 else ''}{abs(round(x))} %"


def _months(m: float) -> str:
    return "no se recupera" if m >= 999 else "menos de 1 mes" if m < 1 else f"{str(round(m, 1)).replace('.', ',')} meses"


def compose(st: dict) -> str:
    sid, s, opt = st["sessionId"], st.get("summary") or {}, st.get("optimizer")
    L = [f"*nud0 · Nudo Vespucio Norte / El Cortijo* (sesión {sid})", ""]
    if opt and opt.get("winner"):
        w = opt["winner"]
        cond = [c for c, on in (("con acceso directo", opt.get("needAccess")), ("con el mall abierto (+25 %)", opt.get("mall"))) if on]
        L += [f"*Prioridad del juez:* {opt['objectiveLabel']}" + (f" · {' · '.join(cond)}" if cond else ""),
              f"De {opt['evaluated']} combinaciones evaluadas, {opt['discardedMoved']} mueven el taco y se descartan.", "",
              f"✅ *Gana:* {w['label']}",
              f"• Demora de la red: *{_pct(w['postDelayDeltaPct'])}* vs hoy",
              f"• Mientras se construye: *{_pct(w['worksDelayDeltaPct'])}*" if w.get("roadWorks") else "• Sin obra vial: no cierra pistas",
              "• ¿Mueve el taco a otra calle? *NO*",
              f"• Costo estimado: {_n(w['totalCostMClp'])} MM CLP (por validar con Patagónica)"]
        if opt.get("narrative"):
            L += ["", f"_{opt['narrative']}_" + (" (redactado por Velum)" if opt.get("narrativeSource") == "velum" else "")]
    elif st.get("label"):
        L += [f"*Escenario:* {st['label']}"]
    if s:
        L += ["", "*Lo que gana la gente*",
              f"• {_n(s.get('monthlySavedHoursPost', 0))} horas-persona ahorradas al mes",
              f"• Demora media: {round(s.get('baseAvgDelaySec', 0))} s → {round(s.get('avgDelaySec', 0))} s por vehículo",
              ("• Sin obra vial: no hay horas perdidas en obra que recuperar"
               if (opt and opt.get("winner") and not opt["winner"].get("roadWorks")) or s.get("constructionLostHoursReinforced", 1) <= 0
               else f"• Recupera las horas perdidas en la obra en {_months(s.get('paybackMonthsReinforced', 999))}"),
              f"• ¿Mueve el taco? {'SÍ' if s.get('movedCongestion') else 'NO'}"]
    L += ["", f"Escenario reproducible: {str(s.get('reproducibleHash', ''))[:12]}", f"Ver el gemelo: {SITE}",
          "", "_Cifras del gemelo digital con la misma demanda y semilla. Costos y plazos: estimaciones por validar._"]
    return "\n".join(L)


HELP = ("Hola, soy *nud0*, el gemelo digital del nudo Vespucio Norte / El Cortijo.\n\n"
        "Escríbeme *nud0* y el código de 6 letras que aparece junto al QR de la pantalla (por ejemplo: nud0 ABC123) "
        f"y te mando la decisión con sus cifras.\n\nVer el gemelo: {SITE}")


def handle(event: dict) -> str:
    """Procesa un whatsapp.message.received. Devuelve qué hizo (sin datos personales)."""
    msg = event.get("message") or {}
    if (event.get("phone_number_id") or (event.get("conversation") or {}).get("phone_number_id")) not in (None, os.getenv("KAPSO_PHONE_NUMBER_ID")):
        return "otro-numero"
    to = msg.get("from") or (event.get("conversation") or {}).get("phone_number")
    mid = msg.get("id") or ""
    if not to or not mid or (msg.get("kapso") or {}).get("direction") == "outbound":
        return "ignorado"
    if not _first_time(mid):
        return "duplicado"
    text = ((msg.get("text") or {}).get("body") or (msg.get("kapso") or {}).get("content") or "").upper()
    m = CODE.search(text.replace("NUD0", " ").replace("NUDO", " "))
    st = remote.get(m.group(1)) if m else None
    ok = send_text(to, compose(st) if st else HELP)
    return ("enviado" if ok else "error-envio") + ("" if st else "-ayuda")
