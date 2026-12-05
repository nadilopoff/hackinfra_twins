"""Diagnóstico rápido: KPIs por fase y preset. python -m backend.scripts.probe"""
import time
from backend.app.presets import PRESETS, preset_request
from backend.app.engine import simulate as S

for k in PRESETS:
    req = preset_request(k)
    t = time.perf_counter(); r = S.compare(req); ms = (time.perf_counter() - t) * 1000
    print(f"== {k}  ({ms:.0f} ms)")
    for ph in ("base", "construction_raw", "construction_reinforced", "post_construction"):
        p = getattr(r.phases, ph); kp = p.kpis
        print(f"  {ph:24} delay={kp.avgDelaySec:6.1f}s q={kp.maxQueueMeters:6.0f}m done={kp.completedTrips:5.0f} pend={kp.pendingTrips:5.0f} v={kp.avgSpeedKmh:5.1f} moved={p.spillback.movedCongestion} score={p.spillback.spillbackScore}")
        print("     ", " | ".join(f"{c.id[:8]} {c.phaseDelaySec:5.0f}s {c.deltaDelayPct:+6.0f}% q{c.maxQueueM:5.0f} {c.status[:5]}" for c in p.spillback.byCorridor))
    pb = r.payback
    print(f"  payback raw={pb.paybackMonthsRaw} rei={pb.paybackMonthsReinforced} lost={pb.constructionLostHoursRaw:.0f}/{pb.constructionLostHoursReinforced:.0f} saved/mes={pb.monthlySavedHoursPost:.0f} curve={len(pb.monthlyCurve)} tag={pb.concessionImpact.tagRevenueDeltaAnnualMClp}")
