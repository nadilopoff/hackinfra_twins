"""Optimizador determinista: barre combinaciones de diseño + Plan de Refuerzo contra el CTM y arma el frente de Pareto.

Factoriza las corridas: la fase post depende solo de la intervención; la fase reforzada solo de la obra. Así 192
combinaciones cuestan ~30 corridas del CTM (base y raw se comparten). Velum (cuando llegue la key) solo propone
candidatos extra y redacta el razonamiento: la física y el ranking los decide el motor.
"""
from __future__ import annotations

import itertools

from ..contract import OptimizeRequest, OptimizeResponse, ParetoCandidate, SimulationRequest
from .kpis import build_spillback
from .payback import capex_mclp, compute_payback, reinforcement_mclp
from .simulate import _corridor_delay, _kpis, _run

INTERVENTIONS = [
    # (label, directAccessRamp, decelerationLane)
    ("Sin acceso directo", False, False),
    ("Acceso directo sin pista de desaceleración", True, False),
    ("Acceso directo + pista de desaceleración", True, True),
]


def _label(i, c) -> str:
    parts = [next(l for l, r, d in INTERVENTIONS if r == i.directAccessRamp and d == (i.decelerationLane and i.directAccessRamp))]
    if i.adaptiveSignals:
        parts.append("semáforos adaptativos")
    if i.dedicatedTruckBay:
        parts.append("bahía de camiones")
    ref = []
    if c.nightWorkOnly:
        ref.append("faena nocturna")
    if c.truckOffPeakShiftPct > 0:
        ref.append(f"{c.truckOffPeakShiftPct:.0f}% camiones fuera de punta")
    if c.tempDetourActive:
        ref.append("desvío temporal")
    if c.tempSignalsActive:
        ref.append("semáforos de contingencia")
    return " + ".join(parts) + (" · Refuerzo: " + ", ".join(ref) if ref else " · Sin refuerzo")


def candidates(base: SimulationRequest):
    for (_, ramp, decel), adaptive, bay in itertools.product(INTERVENTIONS, (False, True), (False, True)):
        for night, shift, detour, tsig in itertools.product((False, True), (0, 35), (False, True), (False, True)):
            yield base.model_copy(update={
                "phase": None,
                "intervention": base.intervention.model_copy(update={"directAccessRamp": ramp, "decelerationLane": decel, "adaptiveSignals": adaptive, "dedicatedTruckBay": bay}),
                "construction": base.construction.model_copy(update={"nightWorkOnly": night, "truckOffPeakShiftPct": shift, "tempDetourActive": detour, "tempSignalsActive": tsig}),
            })


def evaluate(req: SimulationRequest) -> dict:
    base, raw = _run(req, "base"), _run(req, "construction_raw")
    rei, post = _run(req, "construction_reinforced"), _run(req, "post_construction")
    kb, kr, ki, kp = _kpis(base), _kpis(raw), _kpis(rei), _kpis(post)
    spill = build_spillback("post_construction", _corridor_delay(base), _corridor_delay(post), post.corridor_queue_max_m,
                            post.queue_vm_outside, post.queue_vm_total, base.corridor_queue_max_m, base.queue_vm_outside)
    tr = sum(post.edge_out.get(s, 0) for s in ("vt_eb_w", "vt_wb_e")) - sum(base.edge_out.get(s, 0) for s in ("vt_eb_w", "vt_wb_e"))
    pb = compute_payback(req, {"base": kb.avgDelaySec, "construction_raw": kr.avgDelaySec, "construction_reinforced": ki.avgDelaySec,
                               "post_construction": kp.avgDelaySec}, base.completed_cars, base.completed_trucks, tr,
                         {"base": _corridor_delay(base)["caletera"], "construction_raw": _corridor_delay(raw)["caletera"],
                          "construction_reinforced": _corridor_delay(rei)["caletera"], "post_construction": _corridor_delay(post)["caletera"]})
    return {
        "req": req,
        "postDelayDeltaPct": round((kp.avgDelaySec - kb.avgDelaySec) / max(kb.avgDelaySec, 1e-9) * 100, 1),
        "worksDelayDeltaPct": round((ki.avgDelaySec - kb.avgDelaySec) / max(kb.avgDelaySec, 1e-9) * 100, 1),
        "moved": spill.movedCongestion,
        "payback": pb.paybackMonthsReinforced,
        "capex": capex_mclp(req),
        "totalCost": capex_mclp(req) + reinforcement_mclp(req),
        "social": pb.socialBenefitAnnualMClp,
        "verdict": spill.verdict,
    }


def _pareto(rows: list[dict]) -> list[dict]:
    """No dominados en (costo total ↓, payback ↓, demora post ↓) entre los que no mueven el taco."""
    ok = [r for r in rows if not r["moved"] and r["postDelayDeltaPct"] < 0]
    front = []
    for r in ok:
        dominated = any(
            o is not r and o["totalCost"] <= r["totalCost"] and o["payback"] <= r["payback"] and o["postDelayDeltaPct"] <= r["postDelayDeltaPct"]
            and (o["totalCost"], o["payback"], o["postDelayDeltaPct"]) != (r["totalCost"], r["payback"], r["postDelayDeltaPct"])
            for o in ok
        )
        if not dominated:
            front.append(r)
    # dedup por métricas (combinaciones equivalentes)
    seen, out = set(), []
    for r in sorted(front, key=lambda x: (x["payback"], x["totalCost"], x["postDelayDeltaPct"])):
        k = (r["totalCost"], r["payback"], r["postDelayDeltaPct"])
        if k not in seen:
            seen.add(k)
            out.append(r)
    return out


def optimize(body: OptimizeRequest, template: SimulationRequest) -> tuple[OptimizeResponse, list[dict]]:
    base = template.model_copy(update={"demandProfile": body.demandProfile})
    rows = [evaluate(c) for c in candidates(base)]
    feasible = [r for r in rows
                if (body.maxBudgetMClp is None or r["totalCost"] <= body.maxBudgetMClp)
                and (body.maxConstructionDelayPct is None or r["worksDelayDeltaPct"] <= body.maxConstructionDelayPct)]
    front = _pareto(feasible) or _pareto(rows)
    best = min(front, key=lambda r: (r["payback"], r["postDelayDeltaPct"], r["totalCost"])) if front else min(rows, key=lambda r: r["payback"])
    moved_count = sum(r["moved"] for r in rows)
    cands = [ParetoCandidate(label=_label(r["req"].intervention, r["req"].construction), config=r["req"], delayDeltaPct=r["postDelayDeltaPct"],
                             movedCongestion=r["moved"], paybackMonths=r["payback"], capexMClp=r["capex"]) for r in front[:8]]
    # incluir el peor caso que SÍ mueve el taco como contraejemplo didáctico
    mv = [r for r in rows if r["moved"]]
    if mv:
        w = min(mv, key=lambda r: r["totalCost"])
        cands.append(ParetoCandidate(label="Contraejemplo: " + _label(w["req"].intervention, w["req"].construction), config=w["req"],
                                     delayDeltaPct=w["postDelayDeltaPct"], movedCongestion=True, paybackMonths=w["payback"], capexMClp=w["capex"]))
    def n(x: float) -> str:
        return f"{x:,.0f}".replace(",", ".")

    no_works = not (best["req"].intervention.directAccessRamp or best["req"].intervention.decelerationLane)
    pb_txt = "beneficio inmediato (sin obra vial)" if no_works else f"payback {str(best['payback']).replace('.', ',')} meses tras la obra"
    reasoning = (
        f"Se evaluaron {len(rows)} combinaciones (3 diseños de acceso × semáforos × bahía × 16 planes de refuerzo) contra el gemelo CTM "
        f"con la misma demanda y semilla. {moved_count} combinaciones mueven el taco y se descartan. "
        f"La mejor sin traslado de fila: {_label(best['req'].intervention, best['req'].construction)} → {pb_txt}; "
        f"demora post-obra {best['postDelayDeltaPct']:+.0f}% vs hoy; impacto en obra {best['worksDelayDeltaPct']:+.0f}%; "
        f"costo total {n(best['totalCost'])} MM CLP."
    )
    return OptimizeResponse(evaluatedCount=len(rows), bestConfig=best["req"], paretoCandidates=cands, reasoning=reasoning), rows


# ---------- Modo juez: el juez dice qué le importa y el optimizador elige entre las 192 combinaciones ----------
OBJECTIVES = {
    "taco": "Menos taco",
    "plata": "Menos plata",
    "obra": "Menos molestia durante la obra",
}


def table(template: SimulationRequest) -> list[dict]:
    """Las 192 combinaciones evaluadas, serializables (para precalcular y para el control remoto)."""
    from ..contract import dump

    out = []
    for r in (evaluate(c) for c in candidates(template)):
        i = r["req"].intervention
        out.append({
            "label": _label(i, r["req"].construction),
            "request": dump(r["req"]),
            "access": bool(i.directAccessRamp),
            "roadWorks": bool(i.directAccessRamp or i.decelerationLane),
            "postDelayDeltaPct": r["postDelayDeltaPct"], "worksDelayDeltaPct": r["worksDelayDeltaPct"],
            "moved": r["moved"], "paybackMonths": r["payback"], "capexMClp": r["capex"],
            "totalCostMClp": r["totalCost"], "socialMClp": r["social"],
        })
    return out


def _has_reinforcement(row: dict) -> bool:
    c = row["request"]["construction"]
    return bool(c.get("nightWorkOnly") or c.get("truckOffPeakShiftPct") or c.get("tempDetourActive") or c.get("tempSignalsActive"))


def pick(rows: list[dict], objective: str = "taco", need_access: bool = False) -> dict:
    """Elige la mejor combinación para el objetivo del juez. Nunca elige una que mueva el taco."""
    pool = [r for r in rows if r["access"]] if need_access else rows
    moved = [r for r in pool if r["moved"]]
    # sin obra vial el plan de refuerzo no aplica: esas variantes son la misma solución, más cara
    ok = [r for r in pool if not r["moved"] and r["postDelayDeltaPct"] < 0 and (r["roadWorks"] or not _has_reinforcement(r))]
    keys = {
        "taco": lambda r: (r["postDelayDeltaPct"], r["worksDelayDeltaPct"], r["totalCostMClp"]),
        "plata": lambda r: (r["totalCostMClp"], r["postDelayDeltaPct"], r["worksDelayDeltaPct"]),
        "obra": lambda r: (r["worksDelayDeltaPct"], r["postDelayDeltaPct"], r["totalCostMClp"]),
    }
    key = keys.get(objective, keys["taco"])
    winner = min(ok, key=key) if ok else None
    # contraste honesto: lo mejor del otro lado (con acceso si no se exigió, sin acceso si se exigió)
    side = winner["access"] if winner else need_access
    other = [r for r in rows if r["access"] != side and not r["moved"] and r["postDelayDeltaPct"] < 0
             and (r["roadWorks"] or not _has_reinforcement(r))]
    alt = min(other, key=key) if other else None
    return {
        "objective": objective, "objectiveLabel": OBJECTIVES.get(objective, OBJECTIVES["taco"]), "needAccess": need_access,
        "evaluated": len(rows), "consideredCount": len(pool), "discardedMoved": len(moved), "feasibleCount": len(ok),
        "winner": winner, "alternative": alt,
    }
