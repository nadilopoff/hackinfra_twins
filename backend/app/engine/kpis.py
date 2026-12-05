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
    improved_ids = {r.id for r in improved}
    # Traslado de fila = efecto de la INTERVENCIÓN: solo se evalúa en post_construction (en obra no hay intervención).
    moved = phase == "post_construction" and bool(improved) and any(r.id not in improved_ids for r in risky)

    # spillbackScore (0..1): de la fila máxima total (suma de corredores), qué fracción es fila NUEVA vs base
    # en corredores en spillback_risk que no mejoraron. 0 = no se trasladó ni se derramó fila.
    qb = base_queue_m or {}
    total_q = sum(r.maxQueueM for r in rows)
    new_q = sum(max(0.0, r.maxQueueM - qb.get(r.id, 0.0)) for r in risky if r.id not in improved_ids)
    score = 0.0 if phase == "base" or total_q <= 1e-9 else max(0.0, min(1.0, new_q / total_q))

    def why(r) -> str:
        reasons = []
        if r.deltaDelayPct > s.riskPct and r.phaseDelaySec - r.baseDelaySec > s.minRiskDeltaSec:
            reasons.append(f"demora {r.deltaDelayPct:+.0f}%, {r.baseDelaySec:.0f}→{r.phaseDelaySec:.0f} s/veh")
        if r.maxQueueM > thr[r.id] and r.maxQueueM > qb.get(r.id, 0.0) * s.queueGrowthFactor:
            reasons.append(f"fila {r.maxQueueM:.0f} m vs {qb.get(r.id, 0.0):.0f} m hoy")
        return f"{r.name} ({', '.join(reasons) or 'riesgo'})"

    if phase == "base":
        verdict = "Situación actual: referencia para comparar con la misma demanda."
        if risky:
            verdict += " Hoy ya hay fila sobre el umbral en: " + ", ".join(r.name for r in risky) + "."
    elif moved:
        verdict = (
            "Movió el taco: mejora " + ", ".join(f"{r.name} ({r.deltaDelayPct:+.0f}%, {r.baseDelaySec:.0f}→{r.phaseDelaySec:.0f} s/veh)" for r in improved)
            + " pero empeora " + ", ".join(why(r) for r in risky if r.id not in improved_ids) + "."
        )
    elif risky and phase.startswith("construction"):
        verdict = "La obra derrama fila hacia: " + ", ".join(why(r) for r in risky) + "."
    elif risky:
        verdict = "Sin traslado neto de fila, pero hay riesgo de derrame en: " + ", ".join(why(r) for r in risky) + "."
    elif improved:
        verdict = "No movió el taco: mejora " + ", ".join(r.name for r in improved) + " sin empeorar otros corredores."
    else:
        verdict = "Sin cambios relevantes de fila entre corredores."
    return SpillbackSummary(movedCongestion=moved, spillbackScore=round(score, 3), verdict=verdict, byCorridor=rows)
