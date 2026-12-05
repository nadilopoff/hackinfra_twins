"""Los 3 presets de la demo (brief sección 9)."""
from __future__ import annotations

from .contract import SimulationRequest

_DEMAND = {"carsPerHour": 2400, "trucksPerHour": 380, "horizonSec": 3600}

PRESETS: dict[str, dict] = {
    "preset1_acceso_sin_desaceleracion": {
        "label": "Acceso directo simple sin pista de desaceleración",
        "expect": "movedCongestion true en post_construction",
        "request": {
            "seed": 42, "scenarioId": "el_cortijo_vespucio", "demandProfile": _DEMAND,
            "intervention": {"directAccessRamp": True, "decelerationLane": False, "adaptiveSignals": False, "dedicatedTruckBay": False},
            "construction": {"durationMonths": 6, "closedLanes": 1, "nightWorkOnly": True, "truckOffPeakShiftPct": 20, "tempDetourActive": True, "tempSignalsActive": False},
        },
    },
    "preset2_obra_diurna_sin_refuerzo": {
        "label": "Acceso completo + obra diurna sin refuerzo",
        "expect": "post-obra excelente, colapso en obra, payback largo",
        "request": {
            "seed": 42, "scenarioId": "el_cortijo_vespucio", "demandProfile": _DEMAND,
            "intervention": {"directAccessRamp": True, "decelerationLane": True, "adaptiveSignals": True, "dedicatedTruckBay": True},
            "construction": {"durationMonths": 8, "closedLanes": 2, "nightWorkOnly": False, "truckOffPeakShiftPct": 0, "tempDetourActive": False, "tempSignalsActive": False},
        },
    },
    "preset3_nudocero_refuerzo": {
        "label": "Solución NudoCero + Plan de Refuerzo en Obra",
        "expect": "cero spillback, payback mínimo",
        "request": {
            "seed": 42, "scenarioId": "el_cortijo_vespucio", "demandProfile": _DEMAND,
            "intervention": {"directAccessRamp": True, "decelerationLane": True, "adaptiveSignals": True, "dedicatedTruckBay": True},
            "construction": {"durationMonths": 8, "closedLanes": 1, "nightWorkOnly": True, "truckOffPeakShiftPct": 35, "tempDetourActive": True, "tempSignalsActive": True},
        },
    },
}


def preset_request(key: str) -> SimulationRequest:
    return SimulationRequest.model_validate(PRESETS[key]["request"])


def closest_preset(req: SimulationRequest) -> str:
    """Preset más parecido (distancia de Hamming sobre intervención + obra)."""
    def vec(r: SimulationRequest):
        i, c = r.intervention, r.construction
        return [i.directAccessRamp, i.decelerationLane, i.adaptiveSignals, i.dedicatedTruckBay,
                c.closedLanes == 2, c.nightWorkOnly, c.truckOffPeakShiftPct >= 15, c.tempDetourActive, c.tempSignalsActive]
    v = vec(req)
    return min(PRESETS, key=lambda k: sum(a != b for a, b in zip(v, vec(preset_request(k)))))
