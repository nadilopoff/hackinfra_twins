"""Cell Transmission Model (Daganzo 1994) multiclase (autos/camiones en PCE), determinista.

- Cada arco se divide en n = floor(largo / (v_libre·dt)) celdas (mínimo 1): largo de celda ≥ v_libre·dt (CFL).
  Las fases solo BAJAN la velocidad, así que la condición se mantiene con la discretización de la red base.
  Arcos más cortos que v_libre·dt: 1 celda con v efectiva = largo/dt (no ocurre en la red actual).
- Por celda: Q = pistas·q_pista·factor (PCE/s), N_max = k_j·pistas·L (PCE), w = velocidad de onda.
  Sending S = min(v·N/L, Q)·dt ; Receiving R = min(Q, w·(N_max − N)/L)·dt ; flujo = min(S_aguas_arriba, R_aguas_abajo).
- Nodos (modelo genérico): demanda D_j = Σ_i S_i·β_ij. Si D_j > R_j la salida j está restringida y cada entrada i
  recibe max(p_ij·R_j, R_j − demanda de las otras), con p_ij ∝ capacidad (Daganzo). FIFO: si un ramal está
  bloqueado se frena TODO el flujo de la entrada (φ_i), y así el taco se propaga aguas arriba (spillback).
- Fuentes: cola vertical por clase en la entrada ("sin poder ingresar"); cuenta como pendiente y como cola fuera
  del nudo. Sumideros: descargan a su capacidad (El Cortijo: capacidad de recepción interna).
- Semáforos: Q de la última celda × fracción de verde. Adaptativo: verde ∝ cola entrante, recalculado cada ciclo.
- Clases: cada celda lleva autos y camiones; el flujo saliente se reparte en proporción a la PCE de cada clase (FIFO aprox.).
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from ..config import A
from .phases import PhaseParams


@dataclass
class RunOutput:
    frames: list  # [(tSec, [dict por arco])]
    completed_cars: float
    completed_trucks: float
    pending: float
    veh_seconds: float
    tff_seconds: float  # Σ salidas × tiempo libre (para restar)
    veh_km: float
    corridor_excess_s: dict
    corridor_served: dict
    corridor_queue_max_m: dict
    edge_queue_max_m: dict
    queue_vm_outside: float
    queue_vm_total: float
    max_queue_m: float
    sink_out: dict  # vehículos salidos por arco sumidero
    edge_out: dict  # vehículos salidos por arco
    generated: float


def run(pp: PhaseParams, seed: int, horizon_sec: float, frame_every_sec: int = 60) -> RunOutput:
    a = A()
    ph, dm = a.physics, a.demand
    dt = float(ph.dtSec)
    pce_t = float(ph.pceTruck)
    q_lane = float(ph.dischargePcePerSecPerLane)
    kj = float(ph.jamDensityPcePerKmPerLane) / 1000.0  # PCE/m/pista
    w = float(ph.waveSpeedKmh) / 3.6
    qm = float(ph.queueMetersPerPce)
    vq = float(ph.queueSpeedThresholdKmh) / 3.6

    E = pp.edges
    eid = {e.id: k for k, e in enumerate(E)}
    # ---- celdas ----
    start, ncell = [], []
    L, V, Q, NMAX, WV = [], [], [], [], []
    for e in E:
        vb = e.vfree_base_kmh / 3.6
        n = max(1, int(e.length_m // (vb * dt)))
        lc = e.length_m / n
        v = min(e.vfree_kmh / 3.6, lc / dt)
        q = e.lanes * q_lane * e.cap_factor + e.extra_cap_pce_s
        start.append(len(L))
        ncell.append(n)
        for _ in range(n):
            L.append(lc)
            V.append(v)
            Q.append(q)
            NMAX.append(kj * e.lanes * lc + (e.extra_cap_pce_s / q_lane) * kj * lc)
            WV.append(min(w, lc / dt))
    L, V, Q, NMAX, WV = map(lambda x: np.array(x, dtype=np.float64), (L, V, Q, NMAX, WV))
    C = len(L)
    first = np.array(start)
    last = first + np.array(ncell) - 1
    is_last = np.zeros(C, bool)
    is_last[last] = True
    up = np.array([c for c in range(C) if not is_last[c]], dtype=np.int64)
    dn = up + 1
    cell_edge = np.repeat(np.arange(len(E)), ncell)

    # ---- topología ----
    to_nodes = {e.to_node for e in E}
    from_nodes = {e.from_node for e in E}
    outs_of = {n: [k for k, e in enumerate(E) if e.from_node == n] for n in from_nodes}
    ins_of = {n: [k for k, e in enumerate(E) if e.to_node == n] for n in to_nodes}
    sources = [k for k, e in enumerate(E) if e.from_node not in to_nodes]
    sinks = [k for k, e in enumerate(E) if e.to_node not in from_nodes]
    nodes = [n for n in to_nodes if n in from_nodes]

    def ratios(turn, k):
        outs = outs_of[E[k].to_node]
        cfg = turn.get(E[k].id)
        if cfg:
            return np.array([cfg.get(E[j].id, 0.0) for j in outs])
        return np.full(len(outs), 1.0 / len(outs))

    node_data = []
    for n in nodes:
        ins, outs = ins_of[n], outs_of[n]
        bc = np.array([ratios(pp.turn_cars, i) for i in ins])  # [in, out]
        bt = np.array([ratios(pp.turn_trucks, i) for i in ins])
        node_data.append((np.array(ins), np.array(outs), bc, bt))

    # ---- demanda determinista ----
    steps = int(round(horizon_sec / dt))
    rng = np.random.default_rng(seed)
    minutes = int(math.ceil(horizon_sec / 60.0))
    src_ids = sorted(set(pp.cars_per_hour) | set(pp.trucks_per_hour))
    jitter = {s: 1 + dm.arrivalJitterPct * rng.uniform(-1, 1, size=minutes) for s in src_ids}  # mismo rng para todas las fases
    amp = float(dm.peakShapeAmplitude)
    tt = (np.arange(steps) + 0.5) * dt
    shape = 1 + amp * (np.sin(np.pi * tt / horizon_sec) - 2 / np.pi)
    minute_idx = np.minimum((tt // 60).astype(int), minutes - 1)

    # ---- semáforos ----
    sig_edges = [k for k, e in enumerate(E) if e.signal]
    g0 = float(ph.signalGreenShareDefault) + pp.green_boost
    green = {k: g0 for k in sig_edges}
    cycle_steps = max(1, int(round(ph.signalCycleSec / dt)))

    # ---- estado ----
    nc = np.zeros(C)  # autos (veh)
    nt = np.zeros(C)  # camiones (veh)
    qc = np.zeros(len(E))  # cola vertical en la entrada (veh)
    qt = np.zeros(len(E))
    src_k = {s: eid[s] for s in src_ids if s in eid}

    corr = [e.corridor for e in E]
    corr_names = sorted(set(corr))
    tff_e = np.array([e.length_m / (e.vfree_base_kmh / 3.6) for e in E])
    len_e = np.array([e.length_m for e in E])
    lanes_e = np.array([e.lanes for e in E], dtype=float)
    in_nudo = np.array([e.in_nudo for e in E])
    sink_cap = np.array([(e.sink_cap_pce_s if e.sink_cap_pce_s is not None else math.inf) for e in E])

    out_e = np.zeros(len(E))  # vehículos salidos de cada arco
    served = {c: 0.0 for c in corr_names}
    veh_s_corr = {c: 0.0 for c in corr_names}
    qmax_corr = {c: 0.0 for c in corr_names}
    qmax_edge = np.zeros(len(E))
    vm_out = vm_tot = 0.0
    veh_s = 0.0
    done_c = done_t = 0.0
    gen = 0.0
    sink_out = np.zeros(len(E))
    frames = []
    corr_idx = {c: np.array([k for k in range(len(E)) if corr[k] == c]) for c in corr_names}

    def edge_state(F_cell_out):
        """Cola (m) y velocidad (m/s) por celda a partir del flujo saliente del paso."""
        N = nc + pce_t * nt
        dens = np.where(N > 1e-9, N / L, 0.0)
        spd = np.where(dens > 1e-9, np.minimum(V, (F_cell_out / dt) / np.maximum(dens, 1e-12)), V)
        queued = np.where(spd < vq, N, 0.0)
        return N, spd, queued

    for s in range(steps):
        # arribos
        m = minute_idx[s]
        for sid, k in src_k.items():
            ac = pp.cars_per_hour.get(sid, 0.0) / 3600 * dt * shape[s] * jitter[sid][m]
            at = pp.trucks_per_hour.get(sid, 0.0) / 3600 * dt * shape[s] * jitter[sid][m]
            qc[k] += ac
            qt[k] += at
            gen += ac + at
        # semáforos adaptativos (cada ciclo)
        if pp.adaptive_signals and s % cycle_steps == 0:
            for k in sig_edges:
                cells = slice(first[k], last[k] + 1)
                qin = float((nc[cells] + pce_t * nt[cells]).sum())
                g = qin / (qin + float(ph.adaptiveCrossQueuePce)) if qin > 0 else g0
                green[k] = min(float(ph.adaptiveGreenMax), max(float(ph.adaptiveGreenMin), g0, g + pp.green_boost))  # adaptativo nunca da menos verde que el plan fijo

        N = nc + pce_t * nt
        Qs = Q.copy()
        for k in sig_edges:
            Qs[last[k]] *= green[k]
        S = np.minimum(V * N / L, Qs) * dt
        R = np.minimum(Q, WV * (NMAX - N) / L) * dt
        R = np.maximum(R, 0.0)
        S = np.maximum(np.minimum(S, N), 0.0)
        share_c = np.where(N > 1e-12, nc / np.maximum(N, 1e-12), 0.0)  # veh auto por PCE
        share_t = np.where(N > 1e-12, nt / np.maximum(N, 1e-12), 0.0)

        dnc = np.zeros(C)
        dnt = np.zeros(C)
        F_out = np.zeros(C)
        # interno a cada arco
        F = np.minimum(S[up], R[dn])
        fc, ft = F * share_c[up], F * share_t[up]
        dnc[up] -= fc
        dnt[up] -= ft
        dnc[dn] += fc
        dnt[dn] += ft
        F_out[up] = F
        R_left = R.copy()
        # nodos
        for ins, outs, bc, bt in node_data:
            li = last[ins]
            Si = S[li]
            # β por PCE según composición de la última celda
            pc = share_c[li][:, None] * bc
            pt = share_t[li][:, None] * pce_t * bt
            beta = pc + pt  # [in,out], filas suman 1 (si la celda tiene vehículos)
            fo = first[outs]
            Rj = R_left[fo]
            D = (Si[:, None] * beta).sum(axis=0)
            phi = np.ones(len(ins))
            qi = Q[li]
            for jj in range(len(outs)):
                if D[jj] <= Rj[jj] + 1e-12:
                    continue
                users = beta[:, jj] > 1e-12
                p = np.where(users, qi, 0.0)
                p = p / p.sum()
                for ii in np.nonzero(users)[0]:
                    want = Si[ii] * beta[ii, jj]
                    allowed = max(p[ii] * Rj[jj], Rj[jj] - (D[jj] - want))
                    phi[ii] = min(phi[ii], allowed / want)
            Fi = phi * Si
            for a_i, ci in enumerate(li):
                if Fi[a_i] <= 0:
                    continue
                vc, vt_ = Fi[a_i] * share_c[ci], Fi[a_i] * share_t[ci]
                dnc[ci] -= vc
                dnt[ci] -= vt_
                F_out[ci] += Fi[a_i]
                out_e[ins[a_i]] += vc + vt_
                ki = ins[a_i]
                for jj, kj_ in enumerate(outs):
                    tc_, tt_ = vc * bc[a_i, jj], vt_ * bt[a_i, jj]
                    if tc_ + tt_ <= 0:
                        continue
                    f0 = first[kj_]
                    dnc[f0] += tc_
                    dnt[f0] += tt_
                    R_left[f0] -= tc_ + pce_t * tt_
                    if corr[kj_] != corr[ki]:
                        served[corr[kj_]] += tc_ + tt_
        # fuentes
        for k in src_k.values():
            f0 = first[k]
            qp = qc[k] + pce_t * qt[k]
            if qp <= 1e-12:
                continue
            fin = min(qp, Q[f0] * dt, max(0.0, R_left[f0]))
            r = fin / qp
            ic, it = qc[k] * r, qt[k] * r
            qc[k] -= ic
            qt[k] -= it
            dnc[f0] += ic
            dnt[f0] += it
            R_left[f0] -= fin
            served[corr[k]] += ic + it
        # sumideros
        for k in sinks:
            lc_ = last[k]
            f = min(S[lc_], sink_cap[k] * dt)
            vc, vt_ = f * share_c[lc_], f * share_t[lc_]
            dnc[lc_] -= vc
            dnt[lc_] -= vt_
            F_out[lc_] += f
            out_e[k] += vc + vt_
            sink_out[k] += vc + vt_
            done_c += vc
            done_t += vt_

        nc = np.maximum(nc + dnc, 0.0)
        nt = np.maximum(nt + dnt, 0.0)

        # métricas
        Nn, spd, queued = edge_state(F_out)
        veh_cell = nc + nt
        veh_edge = np.bincount(cell_edge, weights=veh_cell, minlength=len(E)) + qc + qt
        veh_s += float(veh_edge.sum()) * dt
        for c in corr_names:
            veh_s_corr[c] += float(veh_edge[corr_idx[c]].sum()) * dt
        q_pce_edge = np.bincount(cell_edge, weights=queued, minlength=len(E)) + (qc + pce_t * qt)
        q_m_edge = q_pce_edge / lanes_e * qm
        qmax_edge = np.maximum(qmax_edge, q_m_edge)
        vm = q_m_edge * lanes_e
        vm_tot += float(vm.sum())
        vm_out += float(vm[~in_nudo].sum())

        t_now = (s + 1) * dt
        if s == 0 or int(round(t_now)) % frame_every_sec == 0:
            if s == 0:
                frames.append((0.0, _frame_edges(E, first, last, nc * 0, nt * 0, NMAX, L, V, np.zeros(len(E)))))
            if int(round(t_now)) % frame_every_sec == 0:
                frames.append((t_now, _frame_edges(E, first, last, nc, nt, NMAX, L, spd, q_m_edge, qc, qt, pce_t)))

    for c in corr_names:
        qmax_corr[c] = float(qmax_edge[corr_idx[c]].max())
    excess = {c: veh_s_corr[c] - float((out_e[corr_idx[c]] * tff_e[corr_idx[c]]).sum()) for c in corr_names}
    pending = float((nc + nt).sum() + (qc + qt).sum())
    return RunOutput(
        frames=frames, completed_cars=done_c, completed_trucks=done_t, pending=pending, veh_seconds=veh_s,
        tff_seconds=float((out_e * tff_e).sum()), veh_km=float((out_e * len_e).sum() / 1000), corridor_excess_s=excess,
        corridor_served=served, corridor_queue_max_m=qmax_corr, edge_queue_max_m={E[k].id: float(qmax_edge[k]) for k in range(len(E))},
        queue_vm_outside=vm_out, queue_vm_total=vm_tot, max_queue_m=float(qmax_edge.max()),
        sink_out={E[k].id: float(sink_out[k]) for k in sinks}, generated=gen,
        edge_out={E[k].id: float(out_e[k]) for k in range(len(E))},
    )


def _frame_edges(E, first, last, nc, nt, NMAX, L, spd, q_m_edge, qc=None, qt=None, pce_t=2.8):
    out = []
    for k, e in enumerate(E):
        sl = slice(first[k], last[k] + 1)
        cars, trucks = float(nc[sl].sum()), float(nt[sl].sum())
        nmax = float(NMAX[sl].sum())
        occ = (cars + pce_t * trucks) / nmax if nmax > 0 else 0.0
        # velocidad media espacial: largo / Σ (L_celda / v_celda)
        v = spd[sl] if hasattr(spd, "__len__") and len(spd) == len(NMAX) else np.full(last[k] - first[k] + 1, e.vfree_kmh / 3.6)
        tt = float((L[sl] / np.maximum(v, 0.3)).sum())
        vk = (float(L[sl].sum()) / tt) * 3.6 if tt > 0 else e.vfree_kmh
        out.append({
            "edgeId": e.id,
            "occupancy": round(min(1.0, max(0.0, occ)), 3),
            "queueMeters": round(float(q_m_edge[k]), 1),
            "speedKmh": round(min(vk, e.vfree_kmh), 1),
            "carsCount": round(cars + (float(qc[k]) if qc is not None else 0.0), 1),
            "trucksCount": round(trucks + (float(qt[k]) if qt is not None else 0.0), 1),
            "underConstruction": e.under_construction,
        })
    return out
