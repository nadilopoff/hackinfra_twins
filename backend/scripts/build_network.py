"""Construye backend/data/el_cortijo_network.json a partir del crudo de Overpass.

Estrategia (documentada para el jurado):
- Corredores largos (troncal, caletera, Ruta 5, Autopista Central): se toma la cadena real de ways de OSM con
  ese nombre y sentido, y se recorta entre dos coordenadas de corte (interpolando el punto exacto).
- Ramales del enlace: camino más corto dirigido sobre el grafo OSM (respeta oneway) entre dos puntos.
- Acceso El Cortijo: la vialidad interna no está en las vías mayores de OSM; se define a mano
  (`geometrySource: "manual"`) siguiendo la ortofoto/OSM. El acceso directo desde la troncal NO existe hoy:
  es la propuesta, por eso es manual.

Uso: python -m backend.scripts.build_network
"""
from __future__ import annotations

import heapq
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "cache" / "osm_raw.json"
OUT = ROOT / "data" / "el_cortijo_network.json"

d = json.loads(RAW.read_text())
NODES = {e["id"]: e for e in d["elements"] if e["type"] == "node"}
WAYS = [e for e in d["elements"] if e["type"] == "way"]
SIGNALS = [(n["lon"], n["lat"]) for n in NODES.values() if n.get("tags", {}).get("highway") == "traffic_signals"]


def dist_m(a, b):
    return math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1])) * 111320, (b[1] - a[1]) * 110540)


def length_m(c):
    return sum(dist_m(a, b) for a, b in zip(c, c[1:]))


def chains(pred):
    ws = [w for w in WAYS if pred(w.get("tags", {}))]
    by_start = {}
    for w in ws:
        by_start.setdefault(w["nodes"][0], []).append(w)
    ends = {w["nodes"][-1] for w in ws}
    used, out = set(), []
    heads = [w for w in ws if w["nodes"][0] not in ends]
    for w in heads + ws:  # cabezas primero; después restos (loops)
        if w["id"] in used:
            continue
        ch = [w]
        used.add(w["id"])
        while True:
            nx = [x for x in by_start.get(ch[-1]["nodes"][-1], []) if x["id"] not in used]
            if not nx:
                break
            ch.append(nx[0])
            used.add(nx[0]["id"])
        out.append(ch)
    res = []
    for ch in out:
        ns = []
        for w in ch:
            ns += w["nodes"] if not ns else w["nodes"][1:]
        res.append({"coords": [(NODES[n]["lon"], NODES[n]["lat"]) for n in ns if n in NODES], "tags": ch[0]["tags"]})
    return res


def cut_lon(c, x0, x1):
    """Sub-polilínea de c entre los cruces con las longitudes x0 y x1 (en sentido de c). None si no cruza."""
    def cross(x):
        for k, (a, b) in enumerate(zip(c, c[1:])):
            if (a[0] - x) * (b[0] - x) <= 0 and a[0] != b[0]:
                f = (x - a[0]) / (b[0] - a[0])
                return k, (x, a[1] + f * (b[1] - a[1]))
        return None
    p0, p1 = cross(x0), cross(x1)
    if not p0 or not p1 or p1[0] < p0[0] or (p1[0] == p0[0] and abs(p1[1][0] - c[p0[0]][0]) < abs(p0[1][0] - c[p0[0]][0])):
        return None
    return [p0[1]] + c[p0[0] + 1 : p1[0] + 1] + [p1[1]]


def clip(pred, start, end):
    """Recorta la cadena (con sentido start→end). Si start/end traen lat=None, corta por longitud."""
    if start[1] is None:
        best = None
        for ch in chains(pred):
            sub = cut_lon(ch["coords"], start[0], end[0])
            if sub and (best is None or length_m(sub) > length_m(best[0])):
                best = (sub, ch["tags"])
        if best is None:
            raise RuntimeError(f"no chain crossing {start[0]}->{end[0]}")
        return best
    best = None
    for ch in chains(pred):
        c = ch["coords"]
        i = min(range(len(c)), key=lambda k: dist_m(c[k], start))
        j = min(range(len(c)), key=lambda k: dist_m(c[k], end))
        if j <= i:
            continue
        err = dist_m(c[i], start) + dist_m(c[j], end)
        if best is None or err < best[0]:
            best = (err, c[i : j + 1], ch["tags"])
    if best is None or best[0] > 400:
        raise RuntimeError(f"no chain for {start}->{end} (err={best and best[0]})")
    return best[1], best[2]


# Grafo dirigido para ramales
ADJ: dict[int, list[tuple[int, float]]] = {}
HW_OK = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link"}
for w in WAYS:
    t = w.get("tags", {})
    if t.get("highway") not in HW_OK:
        continue
    ow = t.get("oneway", "yes" if t["highway"].startswith("motorway") else "no")
    ns = [n for n in w["nodes"] if n in NODES]
    for a, b in zip(ns, ns[1:]):
        dd = dist_m((NODES[a]["lon"], NODES[a]["lat"]), (NODES[b]["lon"], NODES[b]["lat"]))
        ADJ.setdefault(a, []).append((b, dd))
        if ow in ("no", "-1"):
            ADJ.setdefault(b, []).append((a, dd))


def route(start, end, k=6):
    cand = sorted(ADJ, key=lambda n: dist_m((NODES[n]["lon"], NODES[n]["lat"]), start))[:k]
    tgt = sorted(NODES, key=lambda n: dist_m((NODES[n]["lon"], NODES[n]["lat"]), end))[:k]
    tgt_set = set(tgt)
    best = None
    for s in cand:
        dist, prev, pq = {s: 0.0}, {}, [(0.0, s)]
        while pq:
            dd, u = heapq.heappop(pq)
            if u in tgt_set:
                path = [u]
                while path[-1] in prev:
                    path.append(prev[path[-1]])
                c = [(NODES[n]["lon"], NODES[n]["lat"]) for n in reversed(path)]
                if best is None or dd < best[0]:
                    best = (dd, c)
                break
            if dd > dist.get(u, 1e18) or dd > 3000:
                continue
            for v, w in ADJ.get(u, []):
                nd = dd + w
                if nd < dist.get(v, 1e18):
                    dist[v], prev[v] = nd, u
                    heapq.heappush(pq, (nd, v))
    if best is None:
        raise RuntimeError(f"no route {start}->{end}")
    return best[1]


def name_is(name, hw=None):
    return lambda t: t.get("name") == name and (hw is None or t.get("highway") in hw)


VN = name_is("Autopista Vespucio Norte", {"motorway"})
CAL = lambda t: t.get("name") == "Avenida Américo Vespucio" and t.get("highway") in {"secondary", "tertiary", "primary"}  # noqa: E731
R5 = name_is("Ruta 5 Norte", {"motorway"})
AC = name_is("Autopista Central", {"motorway"})

# Puntos de corte (lon, lat) aproximados; el recorte se ajusta al nodo OSM más cercano.
X_W, X_R5, X_CORT, X_E = -70.7140, -70.7030, -70.6935, -70.6810
GATE = (-70.695494, -33.36801)  # portón: fin de la calle interna principal del sector El Cortijo (nodo OSM). Validar en terreno
YARD = (-70.69638, -33.36933)  # patio de camiones junto al Centro de Distribución (nodo OSM)
X_DIV = -70.6990  # divergencia del acceso directo propuesto en la troncal oriente
X_CAL_ACC = -70.6956  # ingreso a El Cortijo desde la caletera oriente

# id, nombre, corredor, inNudo, underConstruction, from_node, to_node, geometría
SPEC = [
    # Troncal oriente (EB)
    ("vt_eb_w", "Vespucio Norte troncal → oriente (poniente del enlace)", "vespucio_troncal", False, False, "n_w_vt", "n_r5_vt_eb", ("clip", VN, (X_W, None), (X_R5, None))),
    ("vt_eb_nudo", "Vespucio Norte troncal → oriente (tramo El Cortijo)", "vespucio_troncal", True, True, "n_r5_vt_eb", "n_cort_vt_eb", ("clip", VN, (X_R5, None), (X_DIV, None))),
    ("vt_eb_e", "Vespucio Norte troncal → oriente (oriente del nudo)", "vespucio_troncal", False, False, "n_cort_vt_eb", "n_e_vt", ("clip", VN, (X_DIV, None), (X_E, None))),
    # Troncal poniente (WB)
    ("vt_wb_e", "Vespucio Norte troncal → poniente (oriente del nudo)", "vespucio_troncal", False, False, "n_e_vt_wb", "n_cort_vt_wb", ("clip", VN, (X_E, None), (X_CORT, None))),
    ("vt_wb_nudo", "Vespucio Norte troncal → poniente (tramo El Cortijo)", "vespucio_troncal", True, True, "n_cort_vt_wb", "n_r5_vt_wb", ("clip", VN, (X_CORT, None), (X_R5, None))),
    ("vt_wb_w", "Vespucio Norte troncal → poniente (poniente del enlace)", "vespucio_troncal", False, False, "n_r5_vt_wb", "n_w_vt_wb", ("clip", VN, (X_R5, None), (X_W, None))),
    # Caletera oriente
    ("cal_eb_w", "Caletera Américo Vespucio → oriente (poniente)", "caletera", False, False, "n_w_cal", "n_r5_cal_eb", ("clip", CAL, (X_W, None), (-70.7012, None))),
    ("cal_eb_nudo", "Caletera Américo Vespucio → oriente (frente a El Cortijo)", "caletera", True, True, "n_r5_cal_eb", "n_cort_cal_eb", ("clip", CAL, (-70.6984, None), (X_CAL_ACC, None))),
    ("cal_eb_e", "Caletera Américo Vespucio → oriente (oriente)", "caletera", False, False, "n_cort_cal_eb", "n_e_cal", ("clip", CAL, (X_CAL_ACC, None), (X_E, None))),
    # Caletera poniente
    ("cal_wb_e", "Caletera Américo Vespucio → poniente (oriente)", "caletera", False, False, "n_e_cal_wb", "n_cort_cal_wb", ("clip", CAL, (X_E, None), (X_CORT, None))),
    ("cal_wb_nudo", "Caletera Américo Vespucio → poniente (frente a El Cortijo)", "caletera", True, True, "n_cort_cal_wb", "n_r5_cal_wb", ("clip", CAL, (X_CORT, None), (-70.7045, None))),
    ("cal_wb_w", "Caletera Américo Vespucio → poniente (poniente)", "caletera", False, False, "n_r5_cal_wb", "n_w_cal_wb", ("clip", CAL, (-70.7062, None), (X_W, None))),
    # Enlace Ruta 5 / Autopista Central (Nudo Quilicura)
    ("r5_sb_in", "Ruta 5 Norte → sur (llegada al nudo)", "enlace_ruta5", False, False, "n_n_r5", "n_r5_sb", ("clip", R5, (-70.7060, -33.3537), (-70.7014, -33.3640))),
    ("r5_nb_out", "Ruta 5 Norte → norte (salida del nudo)", "enlace_ruta5", False, False, "n_r5_nb", "n_n_r5_out", ("clip", R5, (-70.7011, -33.3641), (-70.7061, -33.3530))),
    ("ac_nb_in", "Autopista Central → norte (llegada al nudo)", "enlace_ruta5", False, False, "n_s_ac", "n_r5_nb", ("clip", AC, (-70.6954, -33.3768), (-70.7011, -33.3641))),
    ("ac_sb_out", "Autopista Central → sur (salida del nudo)", "enlace_ruta5", False, False, "n_r5_sb", "n_s_ac_out", ("clip", AC, (-70.7014, -33.3640), (-70.6950, -33.3783))),
    ("ramp_vt_r5", "Ramal Vespucio oriente → Ruta 5 Norte", "enlace_ruta5", True, False, "n_r5_vt_eb", "n_r5_nb", ("route", (-70.7022, -33.3674), (-70.7011, -33.3641))),
    ("ramp_r5_vt", "Ramal Ruta 5 sur → Vespucio oriente", "enlace_ruta5", True, False, "n_r5_sb", "n_r5_vt_eb", ("route", (-70.7014, -33.3649), (-70.6990, -33.3668))),
    ("ramp_ac_cal", "Ramal Autopista Central → Caletera (hacia El Cortijo)", "enlace_ruta5", True, False, "n_ac_cal", "n_r5_cal_eb", ("route", (-70.6971, -33.3707), (-70.6988, -33.3694))),
    # Acceso El Cortijo
    ("acc_in", "Ingreso El Cortijo desde caletera", "acceso_cortijo", True, True, "n_cort_cal_eb", "n_gate", ("manual", ["@cal_eb_nudo.end", (-70.6955, -33.3670), GATE])),
    ("acc_out", "Egreso El Cortijo hacia caletera oriente", "acceso_cortijo", True, False, "n_cortijo_origin", "n_cort_cal_eb", ("manual", [GATE, (-70.6948, -33.3673), "@cal_eb_e.start"])),
    ("acc_yard", "Vialidad interna / bahía de camiones El Cortijo", "acceso_cortijo", True, False, "n_gate", "n_yard", ("manual", [GATE, (-70.6958, -33.3686), YARD])),
    ("acc_direct_ramp", "Acceso directo propuesto desde Vespucio Norte troncal", "acceso_cortijo", True, True, "n_cort_vt_eb", "n_gate", ("manual", ["@vt_eb_nudo.end", (-70.6978, -33.3667), (-70.6963, -33.3673), GATE])),
]

LANES_DEFAULT = {"vespucio_troncal": 3, "caletera": 2, "enlace_ruta5": 3, "acceso_cortijo": 1}
FREEFLOW = {"vespucio_troncal": 100, "caletera": 50, "enlace_ruta5": 100, "acceso_cortijo": 30}


_SECTOR = Path(__file__).resolve().parents[1] / "data" / "el_cortijo_sector.json"
SECTOR_ROUTES = ({k: v["coordinates"] for k, v in json.loads(_SECTOR.read_text())["accessRoutes"].items()}
                 if _SECTOR.exists() else {})


def main():
    edges = []
    for eid, name, corr, in_nudo, uc, fn, tn, geo in SPEC:
        kind = geo[0]
        tags = {}
        if kind == "clip":
            coords, tags = clip(geo[1], geo[2], geo[3])
            src = "osm"
        elif kind == "route":
            coords = route(geo[1], geo[2])
            src = "osm"
        else:
            coords = []
            for pt in geo[1]:
                if isinstance(pt, str):
                    ref, which = pt[1:].split(".")
                    rc = next(e for e in edges if e["id"] == ref)["coordinates"]
                    pt = tuple(rc[0] if which == "start" else rc[-1])
                coords.append(pt)
            src = "manual"
            # Accesos de El Cortijo por sus calles internas reales (OSM, scripts/build_cortijo_sector.py)
            sec = SECTOR_ROUTES.get(eid)
            if sec:
                coords, src = [tuple(c) for c in sec], "osm"
            elif eid == "acc_direct_ramp" and "acc_in" in SECTOR_ROUTES:
                # rampa propuesta: baja de la troncal al frontis y entra por la misma calle interna que acc_in
                coords = [coords[0]] + [tuple(c) for c in SECTOR_ROUTES["acc_in"][1:]]
        lanes = int(str(tags.get("lanes", LANES_DEFAULT[corr])).split(";")[0])
        if eid.startswith("ramp_"):
            lanes = 1
        if corr == "enlace_ruta5" and not eid.startswith("ramp_"):
            lanes = max(lanes, 3)
        ff = FREEFLOW[corr] if not eid.startswith("ramp_") else 60
        has_signal = any(dist_m(coords[-1], s) < 60 for s in SIGNALS) or eid in ("cal_eb_nudo", "cal_wb_nudo")
        edges.append(
            {
                "id": eid,
                "name": name,
                "corridorId": corr,
                "inNudo": in_nudo,
                "underConstruction": uc,
                "fromNode": fn,
                "toNode": tn,
                "lanes": lanes,
                "freeFlowKmh": ff,
                "lengthM": round(length_m(coords), 1),
                "hasSignal": has_signal,
                "proposedOnly": eid == "acc_direct_ramp",
                "geometrySource": src,
                "coordinates": [[round(x, 6), round(y, 6)] for x, y in coords],
            }
        )
    net = {
        "scenarioId": "el_cortijo_vespucio",
        "source": "OpenStreetMap (Overpass API, © OpenStreetMap contributors, ODbL) + arcos manuales marcados",
        "bbox": {"south": -33.376, "west": -70.715, "north": -33.356, "east": -70.678},
        "tagGantries": [],  # OSM no tiene highway=toll_gantry en el bbox; pórticos P8/P13 quedan en assumptions.yaml
        "signals": [[round(x, 6), round(y, 6)] for x, y in SIGNALS],
        "edges": edges,
    }
    OUT.write_text(json.dumps(net, ensure_ascii=False, indent=1))
    for e in edges:
        print(f"{e['id']:16} {e['corridorId']:17} {e['lengthM']:7.0f} m  lanes={e['lanes']} ff={e['freeFlowKmh']} sig={int(e['hasSignal'])} {e['geometrySource']:6} {e['name']}")


if __name__ == "__main__":
    main()
