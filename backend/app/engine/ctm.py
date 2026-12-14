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
    dt = float(pp.dt_sec if pp.dt_sec is not None else ph.dtSec)
    if dt <= 0 or not math.isfinite(dt):
        raise ValueError("dt_sec must be positive and finite")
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
    L, V, VB, Q, NMAX, WV = [], [], [], [], [], []
    for e in E:
        vb = e.vfree_base_kmh / 3.6
        n = max(1, int(e.length_m // (vb * dt)))
        lc = e.length_m / n
        vb_eff = min(vb, lc / dt)
        v = min(e.vfree_kmh / 3.6, lc / dt)
        q = e.lanes * q_lane * e.cap_factor + e.extra_cap_pce_s
        start.append(len(L))
        ncell.append(n)
        for _ in range(n):
            L.append(lc)
            V.append(v)
            VB.append(vb_eff)
            Q.append(q)
            NMAX.append(kj * e.lanes * lc + (e.extra_cap_pce_s / q_lane) * kj * lc)
            WV.append(min(w, lc / dt))
    L, V, VB, Q, NMAX, WV = map(lambda x: np.array(x, dtype=np.float64), (L, V, VB, Q, NMAX, WV))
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

    Ql = Q.tolist()
    first_l, last_l = first.tolist(), last.tolist()
    node_py = [
        (list(map(int, ins)), [last_l[i] for i in ins], list(map(int, outs)), [first_l[j] for j in outs],
         bc.tolist(), bt.tolist(), [Ql[last_l[i]] for i in ins], [E[i].corridor for i in ins], [E[j].corridor for j in outs])
        for ins, outs, bc, bt in node_data
    ]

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
    
    # Handle signal plans
    planned_edge_set: set[int] = set()
    if pp.signal_plans:
        for plan in pp.signal_plans.values():
            for phase in plan.phases:
                for edge_id in phase.edges:
                    if edge_id in eid:
                        planned_edge_set.add(eid[edge_id])
    
    # Separate legacy and planned edges
    legacy_sig_edges = [k for k in sig_edges if k not in planned_edge_set]
    sig_by_node: dict[str, list[int]] = {}
    for k in legacy_sig_edges:
        sig_by_node.setdefault(E[k].to_node, []).append(k)
    
    g0 = float(ph.signalGreenShareDefault) + pp.green_boost
    green = {k: g0 for k in sig_edges}  # Initialize all signal edges (legacy and planned)
    
    cycle_steps = max(1, int(round(ph.signalCycleSec / dt)))
    
    # Handle adaptive signal plans
    node_cycle_steps: dict[str, int] = {}
    if pp.signal_plans:
        for node_id, plan in pp.signal_plans.items():
            node_cycle_steps[node_id] = max(1, int(round(float(plan.cycle_sec) / dt)))
    
    # Apply fixed signal plans at initialization (before step loop)
    if pp.signal_plans:
        for node_id, plan in pp.signal_plans.items():
            # Filter phase groups to those with at least one edge ID present in eid
            active_groups = []
            for group in plan.phases:
                group_edges = [eid[edge_id] for edge_id in group.edges if edge_id in eid]
                if group_edges:
                    active_groups.append((group, group_edges))
            
            if not active_groups:
                continue
            
            # Compute effective green budget
            budget = max(0.1, min(1.0, 1.0 - float(plan.intergreen_sec) / max(float(plan.cycle_sec), 1.0)))
            
            # Fixed allocation: compute initial allocation for each group
            raw_g = [max(0.0, float(g.green_share)) for g, _ in active_groups]
            if sum(raw_g) > budget and sum(raw_g) > 0:
                scale = budget / sum(raw_g)
                alloc_g = [g * scale for g in raw_g]
            elif sum(raw_g) <= 0:
                # Split budget equally
                alloc_g = [budget / len(active_groups)] * len(active_groups)
            else:
                alloc_g = raw_g
            
            # Assign green to each edge in the group
            for i, (_, group_edges) in enumerate(active_groups):
                for k in group_edges:
                    green[k] = alloc_g[i]
    
    # Apply all_sig_edges for signal calculations
    all_sig_edges = list(dict.fromkeys(sig_edges + list(planned_edge_set)))
    
    # Legacy signal normalization (must be done AFTER applying fixed plans)
    for ks in sig_by_node.values():
        if len(ks) >= 2:
            tot_g = sum(green[k] for k in ks)
            if tot_g > 1.0:
                for k in ks:
                    green[k] /= tot_g

    # ---- estado ----
    nc = np.zeros(C)  # autos (veh)
    nt = np.zeros(C)  # camiones (veh)
    qc = [0.0] * len(E)  # cola vertical en la entrada (veh)
    qt = [0.0] * len(E)
    src_k = {s: eid[s] for s in src_ids if s in eid}

    corr = [e.corridor for e in E]
    corr_names = sorted(set(corr))
    tff_e = np.array([e.length_m / (e.vfree_base_kmh / 3.6) for e in E])
    len_e = np.array([e.length_m for e in E])
    lanes_e = np.array([e.lanes for e in E], dtype=float)
    in_nudo = np.array([e.in_nudo for e in E])
    sink_cap = np.array([(e.sink_cap_pce_s if e.sink_cap_pce_s is not None else math.inf) for e in E])

    out_l = [0.0] * len(E)  # vehículos salidos de cada arco
    served = {c: 0.0 for c in corr_names}
    excess_corr = {c: 0.0 for c in corr_names}
    qmax_corr = {c: 0.0 for c in corr_names}
    qmax_edge = np.zeros(len(E))
    vm_out = vm_tot = 0.0
    veh_s = 0.0
    total_delay_s = 0.0
    veh_km_acc = 0.0
    done_c = done_t = 0.0
    gen = 0.0
    sink_l = [0.0] * len(E)
    src_py = [(k, first_l[k], E[k].corridor) for k in src_k.values()]
    sink_py = [(k, last_l[k], float(sink_cap[k])) for k in sinks]
    frames = []
    corr_of_edge = np.array([corr_names.index(c) for c in corr])
    corr_idx = {c: np.array([k for k in range(len(E)) if corr[k] == c]) for c in corr_names}
    L_div_VB = L / VB
    dnc = np.zeros(C)
    dnt = np.zeros(C)
    F_out = np.zeros(C)
    bd_c = np.zeros(C)
    bd_t = np.zeros(C)
    bF = np.zeros(C)
    Qs = Q.copy()

    def edge_state(N_pre, F_cell_out):
        """Cola (m) y velocidad (m/s) por celda usando densidad pre-actualización consistente con F_cell_out."""
        dens = np.where(N_pre > 1e-9, N_pre / L, 0.0)
        spd = np.where(dens > 1e-9, np.minimum(V, (F_cell_out / dt) / np.maximum(dens, 1e-12)), V)
        queued = np.where(spd < vq, N_pre, 0.0)
        return N_pre, spd, queued



    for s in range(steps):
        # arribos
        m = minute_idx[s]
        for sid, k in src_k.items():
            ac = pp.cars_per_hour.get(sid, 0.0) / 3600 * dt * shape[s] * jitter[sid][m]
            at = pp.trucks_per_hour.get(sid, 0.0) / 3600 * dt * shape[s] * jitter[sid][m]
            qc[k] += ac
            qt[k] += at
            gen += ac + at
        # semáforos adaptativos (cada ciclo) con conservación de ciclo en nodos compartidos (Σ green ≤ 1.0)
        if pp.adaptive_signals and s % cycle_steps == 0:
            for k in legacy_sig_edges:
                cells = slice(first[k], last[k] + 1)
                qin = float((nc[cells] + pce_t * nt[cells]).sum())
                g = qin / (qin + float(ph.adaptiveCrossQueuePce)) if qin > 0 else g0
                green[k] = min(float(ph.adaptiveGreenMax), max(float(ph.adaptiveGreenMin), g0, g + pp.green_boost))  # adaptativo nunca da menos verde que el plan fijo
            for ks in sig_by_node.values():
                if len(ks) >= 2:
                    tot_g = sum(green[k] for k in ks)
                    if tot_g > 1.0:
                        for k in ks:
                            green[k] /= tot_g
        
        # Adaptive signal plans (if any)
        if pp.adaptive_signals and pp.signal_plans:
            for node_id, plan in pp.signal_plans.items():
                if s % node_cycle_steps[node_id] == 0:
                    # Get all edges belonging to this node
                    node_edges = [k for k in planned_edge_set if E[k].to_node == node_id]
                    if not node_edges:
                        continue
                    
                    # Filter phase groups to those with active edges
                    active_groups = []
                    group_edge_indices = []  # list of (group_index, edge_indices)
                    
                    for i, group in enumerate(plan.phases):
                        group_edges = [eid[edge_id] for edge_id in group.edges if edge_id in eid]
                        active_edge_indices = [k for k in group_edges if k in planned_edge_set]
                        
                        if active_edge_indices:
                            active_groups.append((group, active_edge_indices))
                            group_edge_indices.append((i, active_edge_indices))
                    
                    if not active_groups:
                        continue
                    
                    # Compute effective green budget
                    budget = max(0.1, min(1.0, 1.0 - float(plan.intergreen_sec) / max(float(plan.cycle_sec), 1.0)))
                    
                    # Adaptive reallocation
                    Q_g = []
                    for i, (_, edge_indices) in enumerate(active_groups):
                        Q_group = sum(float((nc[first[k]:last[k]+1] + pce_t * nt[first[k]:last[k]+1]).sum()) + qc[k] + pce_t * qt[k] for k in edge_indices)
                        Q_g.append(Q_group)
                    
                    if sum(Q_g) > 1e-6:
                        # Proportional allocation
                        raw_g = [budget * (q / sum(Q_g)) if sum(Q_g) > 0 else 0.0 for q in Q_g]
                        
                        # Clamp to min/max green
                        alloc_g = []
                        for i, q in enumerate(Q_g):
                            g = raw_g[i]
                            g = max(active_groups[i][0].min_green, min(active_groups[i][0].max_green, g))
                            alloc_g.append(g)
                        
                        # Ensure total budget is respected
                        total = sum(alloc_g)
                        if total > budget:
                            scale = budget / total
                            alloc_g = [g * scale for g in alloc_g]
                    else:
                        # Keep initial allocation
                        alloc_g = [float(g.green_share) for g, _ in active_groups]
                        if sum(alloc_g) > budget and sum(alloc_g) > 0:
                            scale = budget / sum(alloc_g)
                            alloc_g = [g * scale for g in alloc_g]
                        elif sum(alloc_g) <= 0:
                            alloc_g = [budget / len(active_groups)] * len(active_groups)
                    
                    # Assign greens to edges
                    for i, (_, edge_indices) in enumerate(active_groups):
                        for k in edge_indices:
                            green[k] = alloc_g[i]

        N = nc + pce_t * nt
        np.copyto(Qs, Q)
        for k in all_sig_edges:
            Qs[last[k]] *= green[k]
        S = np.minimum(V * N / L, Qs) * dt
        R = np.minimum(Q, WV * (NMAX - N) / L) * dt
        R = np.maximum(R, 0.0)
        S = np.maximum(np.minimum(S, N), 0.0)
        N_safe = np.maximum(N, 1e-12)
        N_pos = N > 1e-12
        share_c = np.where(N_pos, nc / N_safe, 0.0)  # veh auto por PCE
        share_t = np.where(N_pos, nt / N_safe, 0.0)

        dnc.fill(0.0)
        dnt.fill(0.0)
        F_out.fill(0.0)
        # interno a cada arco
        F = np.minimum(S[up], R[dn])
        fc, ft = F * share_c[up], F * share_t[up]
        dnc[up] -= fc
        dnt[up] -= ft
        dnc[dn] += fc
        dnt[dn] += ft
        F_out[up] = F
        # --- nodos, fuentes y sumideros en floats de Python (arreglos chicos: más rápido que numpy) ---
        Sl, Rl, scl, stl = S.tolist(), R.tolist(), share_c.tolist(), share_t.tolist()
        bd_c.fill(0.0)
        bd_t.fill(0.0)
        bF.fill(0.0)
        for ins, li, outs, fo, bc, bt, qi, ci_corr, co_corr in node_py:
            ni, no = len(ins), len(outs)
            Si = [Sl[c] for c in li]
            beta = [[scl[li[i]] * bc[i][j] + stl[li[i]] * pce_t * bt[i][j] for j in range(no)] for i in range(ni)]
            Rj = [Rl[c] for c in fo]
            phi = [1.0] * ni
            for j in range(no):
                D = 0.0
                for i in range(ni):
                    D += Si[i] * beta[i][j]
                if D <= Rj[j] + 1e-12:
                    continue
                # Water-filling iterativo (Tampère 2011): idéntico a Daganzo para ni=2 y aprovecha 100% de Rj para ni>=3
                active = [i for i in range(ni) if beta[i][j] > 1e-12 and Si[i] > 1e-12]
                rem_r = Rj[j]
                alloc = [0.0] * ni
                while active and rem_r > 1e-12:
                    qs = sum(qi[i] for i in active)
                    if qs <= 1e-12:
                        break
                    unconstrained = []
                    for i in active:
                        want = Si[i] * beta[i][j]
                        share = (qi[i] / qs) * rem_r
                        if want <= share + 1e-12:
                            alloc[i] = want
                            rem_r -= want
                            unconstrained.append(i)
                    if not unconstrained:
                        for i in active:
                            alloc[i] = (qi[i] / qs) * rem_r
                        rem_r = 0.0
                        break
                    active = [i for i in active if i not in unconstrained]
                for i in range(ni):
                    want = Si[i] * beta[i][j]
                    if want > 1e-12:
                        r_ = min(1.0, alloc[i] / want)
                        if r_ < phi[i]:
                            phi[i] = r_
            for i in range(ni):
                Fi = phi[i] * Si[i]
                if Fi <= 0:
                    continue
                c0 = li[i]
                vc, vt_ = Fi * scl[c0], Fi * stl[c0]
                bd_c[c0] -= vc
                bd_t[c0] -= vt_
                bF[c0] += Fi
                out_l[ins[i]] += vc + vt_
                for j in range(no):
                    tc_, tt_ = vc * bc[i][j], vt_ * bt[i][j]
                    if tc_ + tt_ <= 0:
                        continue
                    f0 = fo[j]
                    bd_c[f0] += tc_
                    bd_t[f0] += tt_
                    Rl[f0] -= tc_ + pce_t * tt_
                    if co_corr[j] != ci_corr[i]:
                        served[co_corr[j]] += tc_ + tt_
        for k, f0, ck in src_py:
            qp = qc[k] + pce_t * qt[k]
            if qp <= 1e-12:
                continue
            fin = min(qp, Ql[f0] * dt, max(0.0, Rl[f0]))
            r = fin / qp
            ic, it = qc[k] * r, qt[k] * r
            qc[k] -= ic
            qt[k] -= it
            bd_c[f0] += ic
            bd_t[f0] += it
            Rl[f0] -= fin
            served[ck] += ic + it
        for k, lc_, cap in sink_py:
            f = min(Sl[lc_], cap * dt)
            vc, vt_ = f * scl[lc_], f * stl[lc_]
            bd_c[lc_] -= vc
            bd_t[lc_] -= vt_
            bF[lc_] += f
            out_l[k] += vc + vt_
            sink_l[k] += vc + vt_
            done_c += vc
            done_t += vt_
        dnc += bd_c
        dnt += bd_t
        F_out += bF

        # métricas pre-actualización (consistentes con F_out del mismo paso; definición exacta de Edie/CTM)
        Nn, spd, queued = edge_state(N, F_out)
        veh_pre = nc + nt
        F_veh_out = F_out * (share_c + share_t)
        cell_delay_s = np.maximum(0.0, veh_pre * dt - F_veh_out * L_div_VB)
        veh_km_acc += float((F_veh_out * L).sum()) / 1000.0

        nc = np.maximum(nc + dnc, 0.0)
        nt = np.maximum(nt + dnt, 0.0)

        qca, qta = np.array(qc), np.array(qt)
        veh_edge = np.bincount(cell_edge, weights=veh_pre, minlength=len(E)) + qca + qta
        veh_s += float(veh_edge.sum()) * dt
        edge_delay_s = np.bincount(cell_edge, weights=cell_delay_s, minlength=len(E)) + (qca + qta) * dt
        total_delay_s += float(edge_delay_s.sum())
        dcorr = np.bincount(corr_of_edge, weights=edge_delay_s, minlength=len(corr_names))
        for ci_, c in enumerate(corr_names):
            excess_corr[c] += float(dcorr[ci_])
        q_pce_edge = np.bincount(cell_edge, weights=queued, minlength=len(E)) + (qca + pce_t * qta)
        q_m_edge = q_pce_edge / lanes_e * qm
        qmax_edge = np.maximum(qmax_edge, q_m_edge)
        vm = q_m_edge * lanes_e
        vm_tot += float(vm.sum())
        vm_out += float(vm[~in_nudo].sum())

        t_now = (s + 1) * dt
        if s == 0 or abs(t_now - round(t_now)) < 1e-6 and int(round(t_now)) % frame_every_sec == 0:
            if s == 0:
                frames.append((0.0, _frame_edges(E, first, last, nc * 0, nt * 0, NMAX, L, V, np.zeros(len(E)))))
            if abs(t_now - round(t_now)) < 1e-6 and int(round(t_now)) % frame_every_sec == 0:
                frames.append((t_now, _frame_edges(E, first, last, nc, nt, NMAX, L, spd, q_m_edge, qca, qta, pce_t)))

    out_e = np.array(out_l)
    for c in corr_names:
        qmax_corr[c] = float(qmax_edge[corr_idx[c]].max())
    pending = float((nc + nt).sum() + sum(qc) + sum(qt))
    return RunOutput(
        frames=frames, completed_cars=done_c, completed_trucks=done_t, pending=pending, veh_seconds=veh_s,
        tff_seconds=max(0.0, veh_s - total_delay_s), veh_km=veh_km_acc, corridor_excess_s=excess_corr,
        corridor_served=served, corridor_queue_max_m=qmax_corr, edge_queue_max_m={E[k].id: float(qmax_edge[k]) for k in range(len(E))},
        queue_vm_outside=vm_out, queue_vm_total=vm_tot, max_queue_m=float(qmax_edge.max()),
        sink_out={E[k].id: float(sink_l[k]) for k in sinks}, generated=gen,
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
