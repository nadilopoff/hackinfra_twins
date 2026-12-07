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
from .security import hash_phone, log_event, normalize_sid

CODE = re.compile(r"\b([A-Z0-9]{6})\b")
SITE = os.getenv("NUD0_SITE_URL", "https://nudocero.vercel.app")
_SEEN: dict[str, float] = {}
_SEEN_MAX = 5000
_SEEN_TTL_SEC = 86400
_LAST_MAX = 2000
_MAX_CODE_LOOKUPS = 5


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
    if len(_SEEN) >= _SEEN_MAX:
        stale = [k for k, ts in _SEEN.items() if now - ts >= _SEEN_TTL_SEC]
        for k in stale:
            _SEEN.pop(k, None)
        while len(_SEEN) >= _SEEN_MAX:
            _SEEN.pop(next(iter(_SEEN)), None)
    if message_id in _SEEN and now - _SEEN[message_id] < _SEEN_TTL_SEC:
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


def send_voice(to: str, audio: bytes) -> bool:
    """Sube el mp3 a WhatsApp (Kapso) y lo manda como audio."""
    base = f"https://api.kapso.ai/meta/whatsapp/v24.0/{os.getenv('KAPSO_PHONE_NUMBER_ID')}"
    hdr = {"X-API-Key": os.getenv("KAPSO_API_KEY") or ""}
    try:
        up = httpx.post(f"{base}/media", headers=hdr, data={"messaging_product": "whatsapp", "type": "audio/mpeg"},
                        files={"file": ("nud0.mp3", audio, "audio/mpeg")}, timeout=8)
        mid = up.json().get("id") if up.status_code < 300 else None
        if not mid:
            return False
        r = httpx.post(f"{base}/messages", headers={**hdr, "Content-Type": "application/json"},
                       json={"messaging_product": "whatsapp", "recipient_type": "individual", "to": to, "type": "audio",
                             "audio": {"id": mid}}, timeout=8)
        return r.status_code < 300
    except (httpx.HTTPError, ValueError):
        return False


def send_buttons(to: str, sid: str) -> bool:
    """Botones para seguir conversando con el gemelo (no cambian la pantalla de la mesa)."""
    buttons = [("alt", "Ver la alternativa"), ("mall", "¿Y si abre el mall?"), ("enc", "Para el encargado")]
    try:
        r = httpx.post(
            f"https://api.kapso.ai/meta/whatsapp/v24.0/{os.getenv('KAPSO_PHONE_NUMBER_ID')}/messages",
            headers={"X-API-Key": os.getenv("KAPSO_API_KEY") or "", "Content-Type": "application/json"},
            json={"messaging_product": "whatsapp", "recipient_type": "individual", "to": to, "type": "interactive",
                  "interactive": {"type": "button", "body": {"text": "¿Quieres explorar más con el gemelo?"},
                                  "action": {"buttons": [{"type": "reply", "reply": {"id": f"{k}:{sid}", "title": t}}
                                                         for k, t in buttons]}}},
            timeout=8,
        )
        return r.status_code < 300
    except httpx.HTTPError:
        return False


def _row_lines(w: dict) -> list[str]:
    return [f"• Demora de la red: *{_pct(w['postDelayDeltaPct'])}* vs hoy",
            f"• Mientras se construye: *{_pct(w['worksDelayDeltaPct'])}*" if w.get("roadWorks") else "• Sin obra vial: no cierra pistas",
            "• ¿Mueve el taco a otra calle? *NO*",
            f"• Costo estimado: {_n(w['totalCostMClp'])} MM CLP (por validar)"]


def answer_button(kind: str, st: dict) -> str:
    """Respuestas de los botones. Se calculan con la tabla del optimizador; la sesión de la mesa no se toca."""
    from .engine.optimize import pick
    opt, s = st.get("optimizer") or {}, st.get("summary") or {}
    obj, acc = opt.get("objective", "taco"), bool(opt.get("needAccess"))
    if kind == "alt":
        a = opt.get("alternative")
        if not a:
            return "No hay una alternativa que cumpla sin mover el taco."
        side = "con acceso directo" if a.get("access") else "sin acceso directo"
        return "\n".join([f"*La mejor opción {side}* (misma prioridad: {opt.get('objectiveLabel', '').lower()})", "", f"➡️ {a['label']}", *_row_lines(a),
                           "", "_Según el gemelo, con la misma demanda y semilla._"])
    if kind == "mall":
        res = pick(remote._table(1.25), obj, acc)
        w = res.get("winner")
        if not w:
            return "Con el mall abierto (+25 % de autos), ninguna combinación cumple esa prioridad sin mover el taco."
        return "\n".join(["*¿Y si abre el mall?* (+25 % de autos en punta, supuesto)", "",
                           f"De {res['evaluated']} combinaciones, {res['discardedMoved']} mueven el taco.", f"➡️ Gana: {w['label']}", *_row_lines(w),
                           "", "Sin hacer nada, la demora media de la red subiría de 49 a 265 s por vehículo (según el gemelo).",
                           "_Supuesto de demanda del mall por validar con su IMIV._"])
    if kind == "enc":
        w = opt.get("winner") or {}
        lines = ["Reenvía este mensaje al encargado de la obra 👇", "", "*Propuesta nud0 · Vespucio Norte / El Cortijo*"]
        if w:
            lines += [f"Obra recomendada: {w['label']}", *_row_lines(w)]
        if s:
            lines += [f"• Gente: {_n(s.get('monthlySavedHoursPost', 0))} horas-persona ahorradas al mes"]
        lines += ["", "Antes de licitar: validar geometría, costos y plazos con Patagónica; si es mitigación del mall, IMIV (Ley 20.958).",
                  f"Escenario: {_scenario_url(st.get('request'))}", "_Cifras del gemelo digital con la misma demanda; costos por validar._"]
        return "\n".join(lines)
    return HELP


TIP = ("💬 También puedes escribirme lo que quieras, por ejemplo: «¿qué conviene si no quiero gastar más de 1.000 millones?», "
       "«¿y si me importa más el taco que la plata?» o «¿qué es la bahía de camiones?». Te responde Velum con cifras del gemelo.")


def voice_text(st: dict) -> str | None:
    """Guion corto de la nota de voz (≈20 s): la frase de Velum + lo que gana la gente. Solo cifras del gemelo."""
    opt, s = st.get("optimizer") or {}, st.get("summary") or {}
    w = opt.get("winner")
    if not w:
        return None
    parts = [f"Hola, soy nud0. Para tu prioridad, {opt.get('objectiveLabel', '').lower()}, gana: {w['label'].split(' · ')[0].lower().replace(' + ', ' y ')}."]
    if opt.get("narrative"):
        parts.append(_thousands(opt["narrative"]))
    if s:
        parts.append(f"Según el gemelo, con la misma demanda, la gente ahorra {_n(s.get('monthlySavedHoursPost', 0))} horas al mes.")
    return " ".join(parts)


def _n(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def _pct(x: float) -> str:
    return f"{'+' if x > 0 else '−' if x < 0 else ''}{abs(round(x))} %"


def _months(m: float) -> str:
    return "no se recupera" if m >= 999 else "menos de 1 mes" if m < 1 else f"{str(round(m, 1)).replace('.', ',')} meses"


def _scenario_url(req: dict | None) -> str:
    """Link que abre exactamente el escenario del juez (mismos parámetros que frontend/src/lib/reproUrl.ts)."""
    if not req:
        return SITE
    d, i, c = req.get("demandProfile", {}), req.get("intervention", {}), req.get("construction", {})
    b = lambda x: "1" if x else "0"
    q = {"seed": req.get("seed", 42), "ph": "post_construction", "cars": round(d.get("carsPerHour", 2400)),
         "trucks": round(d.get("trucksPerHour", 380)), "hor": round(d.get("horizonSec", 3600)),
         "ramp": b(i.get("directAccessRamp")), "decel": b(i.get("decelerationLane")), "sig": b(i.get("adaptiveSignals")),
         "bay": b(i.get("dedicatedTruckBay")), "dur": c.get("durationMonths", 8), "lanes": c.get("closedLanes", 1),
         "night": b(c.get("nightWorkOnly")), "shift": round(c.get("truckOffPeakShiftPct", 0)),
         "detour": b(c.get("tempDetourActive")), "tsig": b(c.get("tempSignalsActive"))}
    if d.get("peakMultiplier"):
        q["peak"] = d["peakMultiplier"]
    return SITE + "/?" + "&".join(f"{k}={v}" for k, v in q.items())


def _thousands(text: str) -> str:
    """Velum a veces escribe 2530; en es-CL va 2.530 (solo números de 4+ cifras sin separador)."""
    return re.sub(r"(?<![\d.,])(\d{1,3})(\d{3})(?![\d.,])", r"\1.\2", text)


def compose(st: dict) -> str:
    sid, s, opt = st["sessionId"], st.get("summary") or {}, st.get("optimizer")
    L = [f"*nud0 · gemelo digital para nudos con congestión*", f"Caso piloto: Vespucio Norte / El Cortijo (sesión {sid})", ""]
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
            L += ["", f"_{_thousands(opt['narrative'])}_" + (" (redactado por Velum)" if opt.get("narrativeSource") == "velum" else "")]
    elif st.get("label"):
        L += [f"*Escenario:* {st['label']}"]
    if s:
        L += ["", "*Lo que gana la gente*",
              f"• {_n(s.get('monthlySavedHoursPost', 0))} horas-persona ahorradas al mes",
              f"• Demora media: {round(s.get('baseAvgDelaySec', 0))} s → {round(s.get('avgDelaySec', 0))} s por vehículo",
              ("• Sin obra vial: no hay horas perdidas en obra que recuperar"
               if (opt and opt.get("winner") and not opt["winner"].get("roadWorks"))
               else "• Según el gemelo, la obra reforzada no suma demora: nada que recuperar"
               if s.get("constructionLostHoursReinforced", 1) <= 0
               else f"• Recupera las horas perdidas en la obra en {_months(s.get('paybackMonthsReinforced', 999))}")]
        w = (opt or {}).get("winner") or {}
        cost = w.get("totalCostMClp")
        if cost:
            L.append(f"• Costo estimado: {_n(cost)} MM CLP (por validar)")
        L.append(f"• ¿Mueve el taco? {'SÍ' if s.get('movedCongestion') else 'NO'}")
    L += ["", "*Próximos pasos*",
          "1. Validar geometría, costos y plazos con Patagónica y la concesionaria.",
          "2. Si es mitigación del mall: IMIV (Ley 20.958, DS 30 MTT).",
          "3. Quién paga: precedente DS MOP 133 (Walmart en Autopista Central)."]
    L += ["", f"Escenario reproducible: {str(s.get('reproducibleHash', ''))[:12]}", f"Abrir tu escenario: {_scenario_url(st.get('request'))}",
          "", "_Cifras del gemelo digital con la misma demanda y semilla. Costos y plazos: estimaciones por validar._"]
    return "\n".join(L)


HELP = ("Hola, soy *nud0*: un gemelo digital que prueba obras viales antes de construirlas, en cualquier nudo con "
        "congestión. Nuestro caso piloto es Vespucio Norte / El Cortijo.\n\n"
        "Escríbeme *nud0* y el código de 6 letras que aparece junto al QR de la pantalla (por ejemplo: nud0 ABC123) "
        f"y te mando la decisión con sus cifras.\n\nVer el gemelo: {SITE}")


def _phone_key(to: str) -> str:
    return "nud0:wa:last:" + hash_phone(to)  # HMAC-SHA256 con pepper de servidor (sin número en claro)


_LAST: dict[str, str] = {}


def _remember(to: str, sid: str) -> None:
    r = remote._redis()
    if r:
        try:
            httpx.post(r[0], headers={"Authorization": f"Bearer {r[1]}"}, json=["SET", _phone_key(to), sid, "EX", "21600"], timeout=3)
            return
        except httpx.HTTPError:
            pass
    if len(_LAST) >= _LAST_MAX:
        _LAST.pop(next(iter(_LAST)), None)
    _LAST[_phone_key(to)] = sid


def _recall(to: str) -> str | None:
    r = remote._redis()
    if r:
        try:
            return httpx.post(r[0], headers={"Authorization": f"Bearer {r[1]}"}, json=["GET", _phone_key(to)], timeout=3).json().get("result")
        except (httpx.HTTPError, ValueError):
            pass
    return _LAST.get(_phone_key(to))


def handle(event: dict) -> str:
    """Procesa un whatsapp.message.received. Devuelve qué hizo (sin datos personales)."""
    msg = event.get("message") or {}
    expected_pid = os.getenv("KAPSO_PHONE_NUMBER_ID")
    actual_pid = event.get("phone_number_id") or (event.get("conversation") or {}).get("phone_number_id")
    if expected_pid and str(actual_pid or "") != str(expected_pid):
        log_event("warn", "whatsapp_wrong_phone_number_id")
        return "otro-numero"
    to = msg.get("from") or (event.get("conversation") or {}).get("phone_number")
    mid = msg.get("id") or ""
    if not to or not mid or (msg.get("kapso") or {}).get("direction") == "outbound":
        return "ignorado"
    if not _first_time(mid):
        return "duplicado"
    # Respuesta a un botón: id "alt:SID" | "mall:SID" | "enc:SID"
    inter = msg.get("interactive") or {}
    reply = inter.get("button_reply") or {}
    if msg.get("type") == "interactive" and ":" in (reply.get("id") or ""):
        kind, raw_bsid = reply["id"].split(":", 1)
        bsid = normalize_sid(raw_bsid)
        bst = remote.get(bsid) if bsid else None
        ok = send_text(to, answer_button(kind, bst) if bst else HELP)
        res = ("boton-" + kind) if ok else "error-envio"
        log_event("info", "whatsapp_handled", outcome=res)
        return res
    raw = (msg.get("text") or {}).get("body") or (msg.get("kapso") or {}).get("content") or ""
    text = raw.upper()
    # el código es el primer token de 6 caracteres que corresponde a una sesión real ("QUIERO" no es un código)
    st = None
    candidates = list(dict.fromkeys(CODE.findall(text.replace("NUD0", " ").replace("NUDO", " "))))[:_MAX_CODE_LOOKUPS]
    for tok in candidates:
        st = remote.get(tok)
        if st:
            break
    if not st:
        prev = _recall(to)
        if prev and raw.strip():
            from .ai import velum_whatsapp
            answer, src = velum_whatsapp(raw, remote.get(prev))
            ok = send_text(to, answer + ("\n\n_Respuesta redactada por Velum con cifras del gemelo._" if src == "velum" else ""))
            res = ("conversa-" + src) if ok else "error-envio"
            log_event("info", "whatsapp_handled", outcome=res)
            return res
    if st:
        _remember(to, st["sessionId"])
    ok = send_text(to, compose(st) if st else HELP)
    voice = ""
    if ok and st:
        from .integrations.elevenlabs import client as eleven
        vt = voice_text(st)
        audio = eleven.tts(vt) if vt else None
        if audio:
            voice = "+voz" if send_voice(to, audio) else "+voz-error"
        if st.get("optimizer"):
            voice += "+botones" if send_buttons(to, st["sessionId"]) else "+botones-error"
        send_text(to, TIP)
    outcome = ("enviado" if ok else "error-envio") + ("" if st else "-ayuda") + voice
    log_event("info", "whatsapp_handled", outcome=outcome)
    return outcome
