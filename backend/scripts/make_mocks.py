"""Genera mocks SINTÉTICOS pero coherentes de CompareSimulationResponse para los 3 presets.

Sirven para que el frontend avance mientras el CTM madura. Usan la red real (edgeId de /api/network), la misma
lógica de spillback (engine/kpis.py) y de payback (engine/payback.py) que el motor real.
Uso: python -m backend.scripts.make_mocks
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil

from backend.app.config import MOCK, BACKEND, network
from backend.app.contract import (
    BriefKPIs, CompareSimulationResponse, EdgeFrameState, PhaseResults, SimulationFrame, SinglePhaseResult, dump,
)
from backend.app.engine.kpis import CORRIDORS, build_spillback
from backend.app.engine.payback import compute_payback
from backend.app.presets import PRESETS, preset_request

# severidad 0..1 por corredor (troncal, caletera, acceso, enlace)
SEV = {
    "base": (0.45, 0.55, 0.60, 0.40),
    "preset1_acceso_sin_desaceleracion": {
        "construction_raw": (0.62, 0.72, 0.78, 0.55),
        "construction_reinforced": (0.52, 0.60, 0.66, 0.45),
        "post_construction": (0.66, 0.36, 0.24, 0.63),
    },
    "preset2_obra_diurna_sin_refuerzo": {
        "construction_raw": (0.86, 0.92, 0.92, 0.88),
        "construction_reinforced": (0.86, 0.92, 0.92, 0.88),
        "post_construction": (0.30, 0.30, 0.20, 0.30),
    },
    "preset3_nudocero_refuerzo": {
        "construction_raw": (0.76, 0.82, 0.86, 0.78),
        "construction_reinforced": (0.50, 0.57, 0.60, 0.42),
        "post_construction": (0.28, 0.28, 0.18, 0.30),
    },
}
WEIGHT = {"vespucio_troncal": 0.45, "caletera": 0.25, "acceso_cortijo": 0.10, "enlace_ruta5": 0.20}


def delay_of(sev: float) -> float:
    return 20 + 260 * sev**2


def phase_result(preset: str, phase: str, base_cd: dict, req) -> tuple[SinglePhaseResult, dict]:
    sev = SEV["base"] if phase == "base" else SEV[preset][phase]
    sevc = dict(zip(CORRIDORS, sev))
    cd = {c: delay_of(s) for c, s in sevc.items()}
    net = network()
    edges = [e for e in net["edges"] if not (e["proposedOnly"] and (phase == "base" or not req.intervention.directAccessRamp or phase.startswith("construction")))]
    in_works = phase.startswith("construction")
    frames, cq = [], {c: 0.0 for c in CORRIDORS}
    vm_out = vm_tot = 0.0
    for k in range(61):
        t = k * 60
        env = math.exp(-((t - 2400) / 1100) ** 2)  # pico de congestión ~min 40
        es = []
        for e in edges:
            s = sevc[e["corridorId"]]
            if e["inNudo"]:
                s = min(1.0, s * 1.08)
            occ = max(0.03, min(0.98, 0.15 + 0.85 * s * (0.35 + 0.65 * env)))
            jam = max(0.0, occ - 0.45) / 0.55
            q = round(min(e["lengthM"], jam * e["lengthM"]), 1)
            ff = e["freeFlowKmh"] * (0.3 if in_works and e["underConstruction"] and phase == "construction_raw" else 1)
            spd = round(max(4.0, ff * (1 - 0.85 * jam) * (1 - 0.2 * occ)), 1)
            veh = e["lengthM"] / 1000 * e["lanes"] * 140 * occ
            tr = 0.25 if e["corridorId"] == "acceso_cortijo" else 0.12
            cq[e["corridorId"]] = max(cq[e["corridorId"]], q)
            vm = q * e["lanes"]
            vm_tot += vm
            if not e["inNudo"]:
                vm_out += vm
            es.append(EdgeFrameState(edgeId=e["id"], occupancy=round(occ, 3), queueMeters=q, speedKmh=spd,
                                     carsCount=round(veh * (1 - tr)), trucksCount=round(veh * tr / 2.8),
                                     underConstruction=bool(in_works and e["underConstruction"])))
        frames.append(SimulationFrame(tSec=t, edges=es))
    sv = sum(WEIGHT[c] * s for c, s in sevc.items())
    total = req.demandProfile.carsPerHour + req.demandProfile.trucksPerHour
    pending = round(total * 0.28 * sv**2)
    avg = sum(WEIGHT[c] * cd[c] for c in CORRIDORS)
    kpis = BriefKPIs(avgDelaySec=round(avg, 1), maxQueueMeters=round(max(cq.values()), 1), completedTrips=total - pending,
                     pendingTrips=pending, avgSpeedKmh=round(78 * (1 - 0.8 * sv), 1),
                     totalHoursLostPeak=round(avg * (total - pending) / 3600, 1))
    spill = build_spillback(phase, base_cd or cd, cd, cq, vm_out, vm_tot)
    return SinglePhaseResult(phase=phase, kpis=kpis, spillback=spill, frames=frames), cd


def main():
    out_dirs = [MOCK]
    for cand in (BACKEND.parent / "public", BACKEND.parent / "web" / "public"):
        if cand.exists():
            out_dirs.append(cand / "mock")
    for key in PRESETS:
        req = preset_request(key)
        res, base_cd = {}, None
        for ph in ("base", "construction_raw", "construction_reinforced", "post_construction"):
            r, cd = phase_result(key, ph, base_cd, req)
            if ph == "base":
                base_cd = cd
            res[ph] = r
        delays = {ph: r.kpis.avgDelaySec for ph, r in res.items()}
        persons = res["base"].kpis.completedTrips * 1.35
        tr_delta = res["post_construction"].kpis.completedTrips - res["base"].kpis.completedTrips
        pb = compute_payback(req, delays, persons, tr_delta * 0.6)
        canon = json.dumps(dump(req), sort_keys=True, separators=(",", ":"))
        resp = CompareSimulationResponse(reproducibleHash=hashlib.sha256(canon.encode()).hexdigest(), request=req,
                                         phases=PhaseResults(**res), payback=pb, computeTimeMs=0)
        body = json.dumps(dump(resp), ensure_ascii=False, separators=(",", ":"))
        for d in out_dirs:
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{key}.json").write_text(body)
        p = resp.phases
        print(f"{key}: moved(post)={p.post_construction.spillback.movedCongestion} delay base/raw/rei/post="
              f"{delays['base']}/{delays['construction_raw']}/{delays['construction_reinforced']}/{delays['post_construction']} "
              f"payback raw/rei={pb.paybackMonthsRaw}/{pb.paybackMonthsReinforced} lost raw/rei={pb.constructionLostHoursRaw:.0f}/{pb.constructionLostHoursReinforced:.0f} "
              f"saved/mes={pb.monthlySavedHoursPost:.0f} curve={len(pb.monthlyCurve)} size={len(body)//1024}KB")
        for ph in ("construction_raw", "post_construction"):
            print("   ", ph, [(c.id, c.deltaDelayPct, c.status) for c in getattr(p, ph).spillback.byCorridor])


if __name__ == "__main__":
    main()
