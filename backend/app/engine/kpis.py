"""KPIs del brief + auditoría Anti-Spillback por corredor (brief 5.3)."""
from __future__ import annotations

from ..config import A
from ..contract import CorridorSpillback, SpillbackSummary

CORRIDORS = ("vespucio_troncal", "caletera", "acceso_cortijo", "enlace_ruta5")
INTERVENED = ("acceso_cortijo", "caletera")  # corredores que la intervención busca aliviar


def _pct(base: float, phase: float) -> float:
    b = max(base, float(A().spillback.minBaseDelaySecForPct))
    return round((max(phase, 0.0) - max(base, 0.0)) / b * 100.0, 1)


def build_spillback(
    phase: str,
    base_delay: dict[str, float],
    phase_delay: dict[str, float],
    corridor_queue_m: dict[str, float],
    queue_vm_outside: float,
    queue_vm_total: float,
    base_queue_m: dict[str, float] | None = None,
    base_vm_outside: float | None = None,
) -> SpillbackSummary:
    s = A().spillback
    thr, names = s.corridorQueueThresholdM, s.corridorNames
    rows = []
    for c in CORRIDORS:
        d = _pct(base_delay[c], phase_delay[c])
        q = corridor_queue_m.get(c, 0.0)
        qb = (base_queue_m or {}).get(c, 0.0)
        queue_spill = q > thr[c] and (phase == "base" or q > qb * s.queueGrowthFactor)
        if (d > s.riskPct and phase_delay[c] - base_delay[c] > s.minRiskDeltaSec) or queue_spill:
            st = "spillback_risk"
        elif d <= s.improvedPct:
            st = "improved"
        else:
            st = "neutral"
        rows.append(
            CorridorSpillback(
                id=c, name=names[c], baseDelaySec=round(base_delay[c], 1), phaseDelaySec=round(phase_delay[c], 1),
                deltaDelayPct=d, maxQueueM=round(q, 1), status=st,
            )
        )
    improved = [r for r in rows if r.deltaDelayPct < s.interventionImprovesPct]
    risky = [r for r in rows if r.status == "spillback_risk"]
    # Traslado de fila = efecto de la INTERVENCIÓN: solo se evalúa en post_construction (en obra no hay intervención).
    moved = phase == "post_construction" and bool(improved) and any(r.id not in {i.id for i in improved} for r in risky)
    # spillbackScore: fracción de la cola fuera del nudo (veh·m) que es NUEVA respecto de base. 0 = no se trasladó fila.
    bo = queue_vm_outside if base_vm_outside is None else base_vm_outside
    new_out = max(0.0, queue_vm_outside - bo)
    score = 0.0 if phase == "base" or new_out <= 1e-9 else max(0.0, min(1.0, new_out / max(queue_vm_outside, 1e-9)))

    if phase == "base":
        verdict = "Situación actual: referencia para comparar con la misma demanda."
        if risky:
            verdict += " Hoy ya hay fila sobre el umbral en: " + ", ".join(r.name for r in risky) + "."
    elif moved:
        verdict = (
            "Movió el taco: mejora " + ", ".join(f"{r.name} ({r.deltaDelayPct:+.0f}%)" for r in improved)
            + " pero empeora " + ", ".join(f"{r.name} ({r.deltaDelayPct:+.0f}%)" for r in risky) + "."
        )
    elif risky and phase.startswith("construction"):
        verdict = "La obra derrama fila hacia: " + ", ".join(
            f"{r.name} ({r.deltaDelayPct:+.0f}%, cola {r.maxQueueM:.0f} m)" for r in risky) + "."
    elif risky:
        verdict = "Sin traslado neto de fila, pero hay riesgo de derrame en: " + ", ".join(
            f"{r.name} ({r.deltaDelayPct:+.0f}%, cola {r.maxQueueM:.0f} m)" for r in risky) + "."
    elif improved:
        verdict = "No movió el taco: mejora " + ", ".join(r.name for r in improved) + " sin empeorar otros corredores."
    else:
        verdict = "Sin cambios relevantes de fila entre corredores."
    return SpillbackSummary(movedCongestion=moved, spillbackScore=round(score, 3), verdict=verdict, byCorridor=rows)
