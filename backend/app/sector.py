"""Sector El Cortijo, sitio del mall y "fichas al hacer clic" de cada intervención (costo, plazo, qué implica).

Todo sale del gemelo (tabla de 192 combinaciones ya evaluadas, misma demanda y semilla) y de assumptions.yaml.
Costos y plazos son SUPUESTOS marcados como no verificados (por validar con Patagónica).
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from .config import A
from .presets import preset_request

SECTOR_FILE = Path(__file__).resolve().parents[1] / "data" / "el_cortijo_sector.json"


def _row(rows, ramp, decel, bay, adaptive=False, reinforced=None):
    for r in rows:
        i, c = r["request"]["intervention"], r["request"]["construction"]
        has_ref = bool(c.get("nightWorkOnly") or c.get("truckOffPeakShiftPct") or c.get("tempDetourActive") or c.get("tempSignalsActive"))
        if (i["directAccessRamp"], i["decelerationLane"], i["dedicatedTruckBay"], i["adaptiveSignals"]) != (ramp, decel, bay, adaptive):
            continue
        if reinforced is None and not has_ref:
            return r
        if reinforced == "best" and has_ref and c.get("nightWorkOnly") and c.get("truckOffPeakShiftPct") and c.get("tempDetourActive") and not c.get("tempSignalsActive"):
            return r
    return None


def _card(rid, name, edges, what, row, months, months_note):
    e = A().economics
    return {
        "id": rid, "name": name, "edges": edges, "what": what,
        "costMClp": row["totalCostMClp"], "costVerified": False,
        "costNote": "Estimación del equipo, por validar con Patagónica / referencias MOP",
        "months": months, "monthsNote": months_note,
        "postDelayDeltaPct": row["postDelayDeltaPct"],
        "worksDelayDeltaPct": row["worksDelayDeltaPct"] if row["roadWorks"] else None,
        "movesCongestion": row["moved"],
        "paybackMonths": row["paybackMonths"],
        "ufNote": f"Valor del tiempo {e.socialValueTimeClpPerHour:,.0f} CLP/h-persona (MDSF 2026)".replace(",", ".") if hasattr(e, "socialValueTimeClpPerHour") else None,
    }


@lru_cache(maxsize=1)
def sector_info() -> dict:
    from .remote import _table  # 192 combinaciones precalculadas
    from .engine.simulate import _kpis, _run

    sec = json.loads(SECTOR_FILE.read_text()) if SECTOR_FILE.exists() else {}
    rows = _table(1.0)
    dur = preset_request("preset3_nudocero_refuerzo").construction.durationMonths
    bay_m = A().sequence.truckBayImplementationMonths
    cards = []
    pairs = [
        ("truck_bay", "Bahía de camiones (interna)", ["acc_yard"],
         "Patio de pre-acumulación dentro de El Cortijo: los camiones esperan adentro y no en la caletera. Obra dentro del predio, sin cerrar pistas.",
         _row(rows, False, False, True), bay_m, "Supuesto: obra interna, sin cierre de pistas"),
        ("ramp_no_decel", "Acceso directo SIN pista de desaceleración", ["acc_direct_ramp"],
         "Rampa desde la troncal de Vespucio Norte directo al sector. Sin pista de desaceleración, los autos frenan en la autopista.",
         _row(rows, True, False, False), dur, "Supuesto del equipo (preset): 8 meses de obra"),
        ("ramp_decel", "Acceso directo + pista de desaceleración + bahía de camiones (con plan de obra)", ["acc_direct_ramp"],
         "Paquete: la misma rampa con una pista para frenar fuera de la troncal, más la bahía de camiones (incluida en el costo) "
         "y plan de obra (faena nocturna, camiones fuera de punta, desvío). Según el gemelo, con la misma demanda, no traslada el taco; "
         "la rampa suma acceso para el mall, no más alivio que la bahía sola.",
         _row(rows, True, True, True, reinforced="best"), dur, "Supuesto del equipo (preset): 8 meses, faena nocturna + camiones fuera de punta + desvío"),
    ]
    for args in pairs:
        if args[4]:
            cards.append(_card(*args))

    # Mall abierto: misma red de hoy con +25% de demanda (sin obras)
    base_req = preset_request("preset3_nudocero_refuerzo")
    mall_req = base_req.model_copy(update={"demandProfile": base_req.demandProfile.model_copy(update={"peakMultiplier": 1.25})})
    kb, km = _kpis(_run(base_req, "base")), _kpis(_run(mall_req, "base"))
    mall_effect = {
        "demandPct": 25,
        "avgDelaySecToday": kb.avgDelaySec, "avgDelaySecWithMall": km.avgDelaySec,
        "maxQueueMetersToday": kb.maxQueueMeters, "maxQueueMetersWithMall": km.maxQueueMeters,
        "note": "Supuesto: el mall suma 25% de autos en punta (no hay IMIV público aún). Misma red de hoy, sin obras.",
    }
    return {
        "source": sec.get("source"),
        "sector": sec.get("sector"),
        "mallSite": {**(sec.get("mallSite") or {}), "effect": mall_effect},
        "internalRoads": sec.get("internalRoads", []),
        "interventions": cards,
    }
