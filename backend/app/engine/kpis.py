"""KPIs del brief + auditoría Anti-Spillback por corredor (brief 5.3)."""
from __future__ import annotations

from ..config import A
from ..contract import CorridorSpillback, SpillbackSummary

CORRIDORS = ("vespucio_troncal", "caletera", "acceso_cortijo", "enlace_ruta5")
INTERVENED = ("acceso_cortijo", "caletera")  # corredores que la intervención busca aliviar


def _pct(base: float, phase: float) -> float:
    if base <= 1e-9:
        return 0.0
    return round((phase - base) / base * 100.0, 1)


def build_spillback(
    phase: str,
    base_delay: dict[str, float],
    phase_delay: dict[str, float],
    corridor_queue_m: dict[str, float],
    queue_vm_outside: float,
    queue_vm_total: float,
) -> SpillbackSummary:
    s = A().spillback
    thr, names = s.corridorQueueThresholdM, s.corridorNames
    rows = []
    for c in CORRIDORS:
        d = _pct(base_delay[c], phase_delay[c])
        q = corridor_queue_m.get(c, 0.0)
        if d > s.riskPct or q > thr[c]:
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
    moved = bool(improved) and any(r.id not in {i.id for i in improved} for r in risky)
    score = 0.0 if queue_vm_total <= 1e-9 else max(0.0, min(1.0, queue_vm_outside / queue_vm_total))

    if phase == "base":
        verdict = "Situación actual: referencia para comparar con la misma demanda."
        if risky:
            verdict += " Hoy ya hay fila sobre el umbral en: " + ", ".join(r.name for r in risky) + "."
    elif moved:
        verdict = (
            "Movió el taco: mejora " + ", ".join(f"{r.name} ({r.deltaDelayPct:+.0f}%)" for r in improved)
            + " pero empeora " + ", ".join(f"{r.name} ({r.deltaDelayPct:+.0f}%)" for r in risky) + "."
        )
    elif risky:
        verdict = "Sin traslado neto de fila, pero hay riesgo de derrame en: " + ", ".join(
            f"{r.name} ({r.deltaDelayPct:+.0f}%, cola {r.maxQueueM:.0f} m)" for r in risky) + "."
    elif improved:
        verdict = "No movió el taco: mejora " + ", ".join(r.name for r in improved) + " sin empeorar otros corredores."
    else:
        verdict = "Sin cambios relevantes de fila entre corredores."
    return SpillbackSummary(movedCongestion=moved, spillbackScore=round(score, 3), verdict=verdict, byCorridor=rows)
