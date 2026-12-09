"""Constructor GENÉRICO de gemelos exploratorios: red vial real de OpenStreetMap + demanda supuesta + el mismo CTM.

No toca nada de El Cortijo: usa `engine.ctm.run` tal cual, con `PhaseParams`/`EdgeParams` de `engine.phases`.
Todo gemelo armado aquí se rotula EXPLORATORY_LABEL y sus supuestos salen en el JSON bajo "assumptions" con
verified=false. Formato del spec: ver backend/app/cases/README.md.

Flujo: fetch_osm(bbox) → build_network(osm, spec) → build_phase_params(net, spec, fase) ×4 → ctm.run → run_case(spec).
"""
from __future__ import annotations

import copy
import hashlib
import json
import math
import re
import time
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

from ..config import CACHE, A
from ..contract import PHASES
from ..engine.ctm import RunOutput, run
from ..engine.kpis import _pct
from ..engine.payback import _payback_after_works
from ..engine.phases import EdgeParams, PhaseParams
from ..engine.simulate import _kpis

EXPLORATORY_LABEL = "Exploratorio: red OSM real, demanda supuesta (sin aforos)"
OSM_API = "https://api.openstreetmap.org/api/0.6/map?bbox={w},{s},{e},{n}"
USER_AGENT = "nudocero-hackathon/1.0"
OSM_SOURCE = "OpenStreetMap (api.openstreetmap.org/api/0.6/map), © colaboradores de OSM, ODbL"

# clase OSM → (pistas por sentido si es de un sentido, pistas por sentido si es bidireccional, v libre km/h)
CLASS_DEFAULTS: dict[str, tuple[int, int, float]] = {
    "motorway": (3, 3, 80.0), "trunk": (2, 2, 70.0), "primary": (2, 2, 50.0), "secondary": (2, 1, 50.0),
    "tertiary": (1, 1, 40.0), "motorway_link": (1, 1, 50.0), "trunk_link": (1, 1, 40.0),
    "primary_link": (1, 1, 30.0), "secondary_link": (1, 1, 30.0), "tertiary_link": (1, 1, 30.0),
}
DEFAULTS = {
    "seed": 42,
    "horizonSec": 3600,
    "sourceVc": 0.9,  # v/c objetivo de punta en cada arco de entrada
    "truckShare": 0.08,
    "continueBonus": 2.0,  # peso extra para seguir por la misma vía en los giros
    "borderLengthM": 200.0,
    "queueThresholdM": 300.0,
    "poleMaxShare": 0.5,
    "maxInternalVc": 1.0,  # tope de v/c esperado (flujo libre) en el arco interno más cargado; None lo desactiva
    "horizonMonths": 24,
    "durationMonths": 6,
}


# ---------------------------------------------------------------- utilidades
def _hav(a, b) -> float:
    R = 6371000.0
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    dla, dlo = la2 - la1, math.radians(b[0] - a[0])
    h = math.sin(dla / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dlo / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1.0, h)))


def _plen(coords) -> float:
    return sum(_hav(p, q) for p, q in zip(coords, coords[1:]))


def _bearing(a, b) -> float:
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    dlo = math.radians(b[0] - a[0])
    x = math.sin(dlo) * math.cos(la2)
    y = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(dlo)
    return (math.degrees(math.atan2(x, y)) + 360) % 360


def _point_seg_dist(p, a, b) -> float:
    """Distancia (m) de p al segmento ab, en proyección local equirectangular."""
    k = math.cos(math.radians(p[1])) * 111320.0
    ax, ay, bx, by = (a[0] - p[0]) * k, (a[1] - p[1]) * 110540.0, (b[0] - p[0]) * k, (b[1] - p[1]) * 110540.0
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
    return math.hypot(ax + t * dx, ay + t * dy)


def _toward(a, b, dist_m):
    """Punto a dist_m de `a` en dirección a `b` (o `b` si está más cerca)."""
    d = _hav(a, b)
    if d <= dist_m or d == 0:
        return b
    t = dist_m / d
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_") or "sin_nombre"


def _r6(p):
    return [round(p[0], 6), round(p[1], 6)]


def _num(v, default=None):
    try:
        return float(str(v).split(";")[0].strip().split(" ")[0])
    except (TypeError, ValueError):
        return default


# ---------------------------------------------------------------- OSM
def _bbox_tuple(bbox) -> tuple[float, float, float, float]:
    if isinstance(bbox, dict):
        return (float(bbox["west"]), float(bbox["south"]), float(bbox["east"]), float(bbox["north"]))
    w, s, e, n = (float(x) for x in bbox)
    return (w, s, e, n)


def fetch_osm(bbox, cache_dir: Path | None = None, timeout: float = 60.0) -> Path:
    """Baja el .osm del bbox [W, S, E, N] desde la API oficial y lo cachea en data/cache/osm_case_<hash>.osm."""
    w, s, e, n = _bbox_tuple(bbox)
    key = f"{w:.5f},{s:.5f},{e:.5f},{n:.5f}"
    path = (cache_dir or CACHE) / f"osm_case_{hashlib.sha256(key.encode()).hexdigest()[:12]}.osm"
    if path.exists() and path.stat().st_size > 0:
        return path
    if (e - w) * (n - s) > 0.25:
        raise ValueError("bbox demasiado grande para la API de OSM (máx. 0,25 grados²); usa un bbox chico")
    req = urllib.request.Request(OSM_API.format(w=w, s=s, e=e, n=n), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310 (URL fija de la API oficial)
        data = r.read()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)
    return path


def _oneway(t: dict) -> int:
    """+1 solo sentido del dibujo, −1 solo contrario, 0 bidireccional."""
    ow = (t.get("oneway") or "").lower()
    if ow in ("yes", "true", "1"):
        return 1
    if ow == "-1":
        return -1
    if ow == "no":
        return 0
    if t.get("highway") in ("motorway", "motorway_link") or t.get("junction") in ("roundabout", "circular"):
        return 1
    return 0


def _lanes(t: dict, hw: str, ow: int, forward: bool) -> int:
    d1, d2, _ = CLASS_DEFAULTS[hw]
    if ow != 0:
        return max(1, int(_num(t.get("lanes"), d1)))
    tag = t.get("lanes:forward" if forward else "lanes:backward")
    if _num(tag) is not None:
        return max(1, int(_num(tag)))
    if _num(t.get("lanes")) is not None:
        return max(1, int(_num(t.get("lanes")) // 2))
    return d2


def _speed(t: dict, hw: str) -> float:
    v = _num(t.get("maxspeed"))
    return float(v) if v and 10 <= v <= 130 else CLASS_DEFAULTS[hw][2]


def _corridor(t: dict, hw: str) -> tuple[str, str]:
    name = t.get("name") or t.get("ref")
    if name:
        return slug(name), name
    if hw.endswith("_link"):
        return "enlaces", "Enlaces y ramales (sin nombre en OSM)"
    return f"{hw}_sin_nombre", f"Vía {hw} sin nombre"


# ---------------------------------------------------------------- red
def _sel_edges(edges: list[dict], sel: dict | None, roles=("road",)) -> list[dict]:
    """Selector de arcos del spec: ids | corridor | near [lon,lat] + radiusM | bearingDeg (±toleranceDeg) | maxEdges."""
    if not sel:
        return []
    out = [e for e in edges if e["role"] in roles]
    if sel.get("ids"):
        ids = set(sel["ids"])
        out = [e for e in out if e["id"] in ids]
    if sel.get("corridor"):
        c = slug(sel["corridor"])
        out = [e for e in out if e["corridor"] == c or slug(e["corridorName"]) == c]
    if sel.get("near"):
        p, rad = tuple(sel["near"]), float(sel.get("radiusM", 150))
        out = [e for e in out if min(_point_seg_dist(p, a, b) for a, b in zip(e["coordinates"], e["coordinates"][1:])) <= rad]
        out.sort(key=lambda e: min(_point_seg_dist(p, a, b) for a, b in zip(e["coordinates"], e["coordinates"][1:])))
    if sel.get("bearingDeg") is not None:
        b0, tol = float(sel["bearingDeg"]), float(sel.get("toleranceDeg", 45))
        out = [e for e in out if abs((_bearing(e["coordinates"][0], e["coordinates"][-1]) - b0 + 180) % 360 - 180) <= tol]
    if sel.get("maxEdges"):
        out = out[: int(sel["maxEdges"])]
    return out


def _parse_osm(osm_path: Path):
    root = ET.parse(osm_path).getroot()
    nodes, signals = {}, set()
    for n in root.iter("node"):
        nodes[n.get("id")] = (float(n.get("lon")), float(n.get("lat")))
        for tg in n.iter("tag"):
            if tg.get("k") == "highway" and tg.get("v") == "traffic_signals":
                signals.add(n.get("id"))
    ways = []
    for w in root.iter("way"):
        t = {x.get("k"): x.get("v") for x in w.iter("tag")}
        if t.get("highway") not in CLASS_DEFAULTS or t.get("area") == "yes":
            continue
        refs = [nd.get("ref") for nd in w.iter("nd") if nd.get("ref") in nodes]
        if len(refs) >= 2:
            ways.append((w.get("id"), t, refs))
    ways.sort(key=lambda x: int(x[0]))
    b = root.find("bounds")
    bounds = None if b is None else (float(b.get("minlon")), float(b.get("minlat")), float(b.get("maxlon")), float(b.get("maxlat")))
    return nodes, signals, ways, bounds


def _twin(i: dict, o: dict) -> bool:
    return o["from"] == i["to"] and o["to"] == i["from"] and o["corridor"] == i["corridor"]


def _contract(edges: list[dict]) -> list[dict]:
    """Une arcos consecutivos de la misma vía, mismas pistas y velocidad, en nodos de paso (sin intersección real)."""
    def compatible(i, o):
        return (i["role"] == o["role"] == "road" and i is not o and i["corridor"] == o["corridor"] and i["lanes"] == o["lanes"]
                and i["freeFlowKmh"] == o["freeFlowKmh"] and i["highway"] == o["highway"])

    while True:
        ins, outs = defaultdict(list), defaultdict(list)
        for e in edges:
            outs[e["from"]].append(e)
            ins[e["to"]].append(e)
        merged = False
        for n in sorted(set(ins) & set(outs)):
            I, O = ins[n], outs[n]
            if len(I) != len(O) or len(I) not in (1, 2):
                continue
            pairs = []
            for i in I:
                cand = [o for o in O if not _twin(i, o)]
                if len(cand) != 1:
                    break
                pairs.append((i, cand[0]))
            else:
                if len({id(o) for _, o in pairs}) != len(pairs):
                    continue
                if any(not compatible(i, o) or i["from"] == o["to"] for i, o in pairs):
                    continue
                drop = set()
                for i, o in pairs:
                    drop |= {id(i), id(o)}
                new = [{**i, "to": o["to"], "coordinates": i["coordinates"] + o["coordinates"][1:],
                        "realLengthM": i["realLengthM"] + o["realLengthM"], "signal": i["signal"] or o["signal"],
                        "osmWayIds": sorted(set(i["osmWayIds"]) | set(o["osmWayIds"]))} for i, o in pairs]
                edges = [e for e in edges if id(e) not in drop] + new
                merged = True
                break
        if not merged:
            return edges


def build_network(osm_path, spec: dict) -> dict:
    """Arcos dirigidos para el CTM desde las vías principales OSM del bbox del spec (más polo y arcos propuestos)."""
    osm_path = Path(osm_path)
    nodes, signals, ways, bounds = _parse_osm(osm_path)
    bbox = _bbox_tuple(spec["bbox"]) if spec.get("bbox") else bounds
    W, S, E, N = bbox
    blen = float(spec.get("network", {}).get("borderLengthM", DEFAULTS["borderLengthM"]))

    def inside(r):
        x, y = nodes[r]
        return W <= x <= E and S <= y <= N

    # 1) tramos de cada vía dentro del bbox
    runs = []
    for wid, t, refs in ways:
        cur, prev_out = [], None
        for k, r in enumerate(refs):
            if inside(r):
                if not cur:
                    prev_out = refs[k - 1] if k > 0 else None
                cur.append(r)
            else:
                if cur:
                    runs.append((wid, t, cur, prev_out, r))
                cur = []
        if cur:
            runs.append((wid, t, cur, prev_out, None))
    use = defaultdict(int)
    for _, _, rr, _, _ in runs:
        if len(rr) >= 2:
            for k, r in enumerate(rr):
                use[r] += 2 if k in (0, len(rr) - 1) else 1
    # un tramo de 1 nodo solo sirve si conecta con otra vía dentro del bbox (la vía cruza el borde justo ahí)
    runs = [x for x in runs if len(x[2]) >= 2 or use[x[2][0]] > 0]

    # 2) segmentos entre intersecciones → arcos dirigidos
    edges: list[dict] = []
    for wid, t, rr, prev_out, next_out in runs:
        hw = t["highway"]
        ow = _oneway(t)
        cid, cname = _corridor(t, hw)
        v = _speed(t, hw)
        cuts = [0] + [k for k in range(1, len(rr) - 1) if use[rr[k]] >= 2] + [len(rr) - 1]
        for a, b in zip(cuts, cuts[1:]) if len(rr) >= 2 else ():
            seg = rr[a: b + 1]
            coords = [nodes[r] for r in seg]
            for fwd in (True, False):
                if (fwd and ow == -1) or (not fwd and ow == 1):
                    continue
                path = seg if fwd else seg[::-1]
                edges.append({
                    "from": path[0], "to": path[-1], "coordinates": coords if fwd else coords[::-1],
                    "realLengthM": _plen(coords), "lanes": _lanes(t, hw, ow, fwd), "freeFlowKmh": v, "highway": hw,
                    "corridor": cid, "corridorName": cname, "signal": any(r in signals for r in path[1:]),
                    "role": "road", "osmWayIds": [wid], "proposedOnly": False,
                })
        # 3) bordes: fuentes (entran al bbox) y sumideros (salen)
        for at_start, end, out_ref in ((True, rr[0], prev_out), (False, rr[-1], next_out)):
            if out_ref is None:
                continue
            far = _toward(nodes[end], nodes[out_ref], blen)
            for fwd in (True, False):
                if (fwd and ow == -1) or (not fwd and ow == 1):
                    continue
                entering = fwd == at_start  # sentido del dibujo entrando por el inicio, o contrario entrando por el final
                ext = f"ext:{wid}:{end}:{'in' if entering else 'out'}"
                edges.append({
                    "from": ext if entering else end, "to": end if entering else ext,
                    "coordinates": [far, nodes[end]] if entering else [nodes[end], far],
                    "realLengthM": blen, "lanes": _lanes(t, hw, ow, fwd), "freeFlowKmh": v, "highway": hw,
                    "corridor": cid, "corridorName": cname, "signal": False,
                    "role": "source" if entering else "sink", "osmWayIds": [wid], "proposedOnly": False,
                })

    edges = _contract(edges)
    # orden estable e ids cortos
    role_order = {"source": 0, "road": 1, "sink": 2}
    edges.sort(key=lambda e: (role_order[e["role"]], e["corridor"], e["osmWayIds"][0], str(e["from"]), str(e["to"])))
    for k, e in enumerate(edges):
        e["id"] = {"source": "src", "road": "e", "sink": "snk"}[e["role"]] + f"{k:04d}"

    road_nodes = sorted({e["from"] for e in edges if e["role"] == "road"} | {e["to"] for e in edges if e["role"] == "road"})

    def nearest(p):
        return min(road_nodes, key=lambda r: _hav(nodes[r], p))

    # 4) polo generador
    pole = None
    ps = spec.get("pole")
    if ps:
        p = tuple(ps["location"])
        n_in = nearest(tuple(ps.get("accessPoint", p)))
        n_out = nearest(tuple(ps.get("exitPoint", ps.get("accessPoint", p))))
        name = ps.get("name", "Polo generador")
        for nid, role, eid in ((n_in, "pole_in", "pole_in"), (n_out, "pole_out", "pole_out")):
            coords = [nodes[nid], p] if role == "pole_in" else [p, nodes[nid]]
            edges.append({
                "id": eid, "from": nid if role == "pole_in" else "pole:ext:out", "to": "pole:ext:in" if role == "pole_in" else nid,
                "coordinates": coords, "realLengthM": max(50.0, _hav(nodes[nid], p)), "lanes": int(ps.get("lanes", 1)),
                "freeFlowKmh": float(ps.get("freeFlowKmh", 30)), "highway": "pole", "corridor": "polo", "corridorName": name,
                "signal": False, "role": role, "osmWayIds": [], "proposedOnly": False,
            })
        pole = {"name": name, "location": list(p), "node": n_in, "exitNode": n_out}

    # 5) arcos nuevos de la intervención (proposedOnly)
    for k, op in enumerate(spec.get("intervention", {}).get("actions", [])):
        if op.get("type") != "new_edge":
            continue
        a = nearest(tuple(op["from"]))
        to_pole = op.get("to") == "pole"
        if to_pole and not pole:
            raise ValueError("new_edge con to='pole' requiere un 'pole' en el spec")
        b_coord = tuple(pole["location"]) if to_pole else nodes[nearest(tuple(op["to"]))]
        b = "pole:ext:in" if to_pole else nearest(tuple(op["to"]))
        coords = [nodes[a]] + [tuple(c) for c in op.get("via", [])] + [b_coord]
        cid = slug(op.get("corridor", op.get("id", f"propuesto_{k}")))
        edges.append({
            "id": op.get("id", f"new{k:02d}"), "from": a, "to": b, "coordinates": coords,
            "realLengthM": float(op.get("lengthM") or max(50.0, _plen(coords))), "lanes": int(op.get("lanes", 1)),
            "freeFlowKmh": float(op.get("freeFlowKmh", 40)), "highway": "proposed", "corridor": cid,
            "corridorName": op.get("name", op.get("corridor", "Arco propuesto")), "signal": bool(op.get("signal", False)),
            "role": "pole_in" if to_pole else "road", "osmWayIds": [], "proposedOnly": True,
            "share": op.get("share"), "poleShare": op.get("poleShare"),
        })

    corridors = {}
    for e in edges:
        corridors.setdefault(e["corridor"], {"id": e["corridor"], "name": e["corridorName"], "lengthM": 0.0})
        if e["role"] in ("road", "pole_in"):
            corridors[e["corridor"]]["lengthM"] += e["realLengthM"]
    for e in edges:
        e["coordinates"] = [_r6(c) for c in e["coordinates"]]
        e["realLengthM"] = round(e["realLengthM"], 1)
    return {
        "source": OSM_SOURCE, "osmFile": osm_path.name, "bbox": list(bbox), "edges": edges, "pole": pole,
        "corridors": sorted(({**c, "lengthM": round(c["lengthM"], 1)} for c in corridors.values()), key=lambda c: c["id"]),
        "signals": sum(1 for e in edges if e["signal"]),
        "nodeCount": len({e["from"] for e in edges} | {e["to"] for e in edges}),
    }


# ---------------------------------------------------------------- fases
def _demand_cfg(spec: dict) -> dict:
    d = {**{k: DEFAULTS[k] for k in ("sourceVc", "truckShare")}, **spec.get("demand", {})}
    return d


def _turns(edges: list[EdgeParams], cont_bonus: float, exclude_out: set[str],
           weights: dict | None = None) -> dict[str, dict[str, float]]:
    """Giros supuestos. `weights` (spec network.turnWeights) = {arco_entrada: {arco_salida: factor}}: multiplica el peso
    de ese giro (0 = prohibido, p. ej. un retorno de doble calzada que la regla 'sin vueltas en U' no detecta)."""
    weights = weights or {}
    outs_of = defaultdict(list)
    for e in edges:
        outs_of[e.from_node].append(e)
    turn = {}
    for i in edges:
        outs = [o for o in outs_of.get(i.to_node, []) if o.id not in exclude_out]
        if not outs:
            continue
        cand = [o for o in outs if not (o.to_node == i.from_node and o.corridor == i.corridor)] or outs
        w = {o.id: o.lanes * (cont_bonus if o.corridor == i.corridor else 1.0) * float(weights.get(i.id, {}).get(o.id, 1.0))
             for o in cand}
        s = sum(w.values())
        if s <= 0:  # todos los giros anulados: vuelve al reparto por pistas
            w = {o.id: float(o.lanes) for o in cand}
            s = sum(w.values())
        turn[i.id] = {o.id: (w.get(o.id, 0.0) / s) for o in outs}
    return turn


def _propagate(edges: list[EdgeParams], demand: dict[str, float], turn: dict) -> dict[str, float]:
    """Flujo esperado por arco sin congestión (veh/h): f = d + Σ f_i·β_ij (iteración de punto fijo)."""
    f = defaultdict(float, demand)
    for _ in range(1000):
        new = defaultdict(float, demand)
        for i, outs in turn.items():
            fi = f.get(i, 0.0)
            if fi:
                for j, b in outs.items():
                    new[j] += fi * b
        if max((abs(new[k] - f.get(k, 0.0)) for k in new), default=0.0) < 1e-6:
            return new
        f = new
    return f


def _divert(turn: dict, node_ins: list[str], target: str, share: float):
    """Fija la fracción `share` de cada arco entrante hacia `target`, reescalando el resto."""
    for i in node_ins:
        outs = turn.get(i)
        if not outs or target not in outs:
            continue
        rest = {k: v for k, v in outs.items() if k != target}
        s = sum(rest.values())
        if s <= 0:
            turn[i] = {**{k: 0.0 for k in rest}, target: 1.0}
            continue
        turn[i] = {**{k: v / s * (1 - share) for k, v in rest.items()}, target: share}


def _edge_params(raw: list[dict]) -> dict[str, EdgeParams]:
    dt = float(A().physics.dtSec)
    eps: dict[str, EdgeParams] = {}
    for e in raw:
        L = max(e["realLengthM"], e["freeFlowKmh"] / 3.6 * dt)  # mínimo una celda completa (evita celdas cuello de botella)
        eps[e["id"]] = EdgeParams(
            id=e["id"], corridor=e["corridor"], in_nudo=e["role"] in ("road", "pole_in", "pole_out"),
            from_node=str(e["from"]), to_node=str(e["to"]), length_m=L, lanes=int(e["lanes"]), vfree_kmh=e["freeFlowKmh"],
            vfree_base_kmh=e["freeFlowKmh"], signal=bool(e["signal"]),
        )
    return eps


def short_edge_stats(net: dict) -> dict:
    """Reporta estadísticas de arcos cortos ajustados al mínimo CFL (v_free * dt)."""
    dt = float(A().physics.dtSec)
    road_edges = [e for e in net.get("edges", []) if e.get("role") in ("road", "pole_in") and not e.get("proposedOnly")]
    short_count = 0
    real_total = 0.0
    eff_total = 0.0
    for e in road_edges:
        real_l = float(e["realLengthM"])
        cfl_min = float(e["freeFlowKmh"]) / 3.6 * dt
        eff_l = max(real_l, cfl_min)
        if real_l < cfl_min:
            short_count += 1
        real_total += real_l
        eff_total += eff_l
    return {
        "dtSec": dt,
        "totalRoadEdges": len(road_edges),
        "shortEdgeCount": short_count,
        "realLengthTotalM": round(real_total, 1),
        "effectiveCflLengthTotalM": round(eff_total, 1),
        "cflPaddingM": round(eff_total - real_total, 1),
        "cflPaddingPct": round((eff_total - real_total) / max(real_total, 1e-9) * 100.0, 2),
    }


def _base_demand(net: dict, spec: dict) -> dict:
    """Demanda supuesta por arco fuente (veh/h), igual en las 4 fases.

    1) cada fuente inyecta sourceVc × capacidad de su arco (o sourceVcByClass / sourceOverrides);
    2) si con los giros supuestos algún arco interno quedaría sobre maxInternalVc en flujo libre (capacidad × verde
       si tiene semáforo), todas las fuentes de borde se escalan por igual para que el más cargado quede en ese v/c.
       Evita un atasco total artificial por sumar entradas al 0,9 sin conocer el origen-destino. El polo no se escala.
    """
    a = A()
    ph = a.physics
    q_lane, pce_t, g0 = float(ph.dischargePcePerSecPerLane), float(ph.pceTruck), float(ph.signalGreenShareDefault)
    dcfg = _demand_cfg(spec)
    ts = float(dcfg["truckShare"])
    by_class = dcfg.get("sourceVcByClass", {})
    overrides = {o["edgeId"]: o for o in dcfg.get("sourceOverrides", [])}
    raw = [e for e in net["edges"] if not e["proposedOnly"]]
    veh = {}
    for e in raw:
        if e["role"] != "source":
            continue
        vc = float(by_class.get(e["highway"], dcfg["sourceVc"]))
        veh[e["id"]] = e["lanes"] * q_lane * 3600 * vc / (1 - ts + ts * pce_t)
        if e["id"] in overrides:
            veh[e["id"]] = float(overrides[e["id"]]["vehPerHour"])
    pole = spec.get("pole") or {}
    pole_veh = float(pole.get("outVehPerHour", 0)) if pole else 0.0
    scale, worst = 1.0, None
    max_vc = dcfg.get("maxInternalVc", DEFAULTS["maxInternalVc"])
    if max_vc is not None:
        eps = _edge_params(raw)
        edges = list(eps.values())
        turn = _turns(edges, float(spec.get("network", {}).get("continueBonus", DEFAULTS["continueBonus"])),
                      exclude_out={e["id"] for e in raw if e["role"] == "pole_in"},
                      weights=spec.get("network", {}).get("turnWeights"))
        pce_per_veh = 1 - ts + ts * pce_t
        f_src = _propagate(edges, veh, turn)
        f_pole = _propagate(edges, {"pole_out": pole_veh} if pole_veh and "pole_out" in eps else {}, turn)
        ratio = 0.0
        for e in raw:
            if e["role"] != "road":
                continue
            cap = e["lanes"] * q_lane * 3600 * (g0 if e["signal"] else 1.0)
            vc_src, vc_pole = f_src.get(e["id"], 0.0) * pce_per_veh / cap, f_pole.get(e["id"], 0.0) * pce_per_veh / cap
            room = float(max_vc) - vc_pole
            if vc_src > 0 and room > 0 and vc_src / room > ratio:
                ratio, worst = vc_src / room, {"edgeId": e["id"], "vcBeforeScale": round(vc_src + vc_pole, 3)}
        if ratio > 1.0:
            scale = 1.0 / ratio
    cars = {k: v * scale * (1 - ts) for k, v in veh.items()}
    trucks = {k: v * scale * ts for k, v in veh.items()}
    if pole_veh:
        pts = float(pole.get("truckShare", ts))
        cars["pole_out"], trucks["pole_out"] = pole_veh * (1 - pts), pole_veh * pts
    return {"cars": cars, "trucks": trucks, "scale": round(scale, 4), "worstEdge": worst}


def build_phase_params(net: dict, spec: dict, phase: str) -> tuple[PhaseParams, dict]:
    """PhaseParams compatibles con engine.ctm.run para una de las 4 fases + info de demanda/giros aplicada."""
    a = A()
    ph, cons = a.physics, a.construction
    netcfg = spec.get("network", {})
    cont_bonus = float(netcfg.get("continueBonus", DEFAULTS["continueBonus"]))
    c_spec = spec.get("construction", {}) or {}
    works = c_spec.get("works", [])
    rein = c_spec.get("reinforcement", {}) or {}
    actions = spec.get("intervention", {}).get("actions", [])
    post = phase == "post_construction"
    in_works = phase.startswith("construction") and bool(works)
    reinforced = phase == "construction_reinforced" and bool(works)
    night = reinforced and bool(rein.get("nightWorkOnly"))

    raw = [e for e in net["edges"] if post or not e["proposedOnly"]]
    eps = _edge_params(raw)
    pole_gate = (spec.get("pole") or {}).get("gateCapacityPceS")
    for e in raw:
        if e["role"] == "pole_in" and pole_gate is not None:
            eps[e["id"]].sink_cap_pce_s = float(pole_gate)

    # obra
    if in_works:
        for w in works:
            for e in _sel_edges(raw, w.get("edges"), roles=("road", "source", "sink", "pole_in", "pole_out")):
                p = eps[e["id"]]
                p.under_construction = True
                if night:
                    p.cap_factor = float(cons.nightWorkCapacityFactor)
                    p.vfree_kmh = min(p.vfree_kmh, float(cons.nightWorkFreeFlowKmh))
                    continue
                closed = int(w.get("closedLanes", 1))
                full = closed >= p.lanes
                p.lanes = max(1, p.lanes - closed)
                p.cap_factor = float(w["capFactor"]) if w.get("capFactor") is not None else float(cons.rawCapacityFactor) * (float(cons.fullClosureCapacityFactor) if full else 1.0)
                p.vfree_kmh = min(p.vfree_kmh, float(w.get("freeFlowKmh") or cons.rawFreeFlowKmh))
        if reinforced:
            for x in rein.get("extraCapacity", []):
                for e in _sel_edges(raw, x.get("edges")):
                    eps[e["id"]].extra_cap_pce_s += float(x.get("extraCapPceS", cons.tempDetourCapacityGainPce))

    adaptive = False
    if post:
        g0 = float(ph.signalGreenShareDefault)
        for op in actions:
            t = op.get("type")
            if t == "capacity":
                for e in _sel_edges(raw, op.get("edges")):
                    p = eps[e["id"]]
                    p.lanes += int(op.get("addLanes", 0))
                    p.cap_factor *= float(op.get("capFactor", 1.0))
            elif t == "signal_green":
                for e in _sel_edges(raw, op.get("edges")):
                    if e["signal"]:
                        eps[e["id"]].cap_factor *= (g0 + float(op.get("greenBoost", 0.1))) / g0
            elif t == "adaptive_signals":
                adaptive = True
            elif t == "pole_gate":
                for e in raw:
                    if e["role"] == "pole_in":
                        eps[e["id"]].sink_cap_pce_s = float(op["capPceS"])
    edges = list(eps.values())

    # demanda supuesta (calculada sobre la red BASE: misma demanda en las 4 fases)
    dem = _base_demand(net, spec)
    cars, trucks = dict(dem["cars"]), dict(dem["trucks"])
    if "pole_out" not in eps:
        cars.pop("pole_out", None)
        trucks.pop("pole_out", None)
    if reinforced and "pole_out" in trucks:
        # el corrimiento de camiones a valle aplica a la logística del polo, no al tráfico de paso
        trucks["pole_out"] *= 1 - float(rein.get("truckOffPeakShiftPct", 0)) / 100.0
    pole = spec.get("pole")

    # giros: peso ∝ pistas, bonificación por seguir la misma vía, sin vueltas en U; el polo con fracción calibrada
    pole_edges = {e.id for e in edges if any(r["id"] == e.id and r["role"] == "pole_in" for r in raw)}
    turn = _turns(edges, cont_bonus, exclude_out=pole_edges | {r["id"] for r in raw if r["proposedOnly"]},
                  weights=netcfg.get("turnWeights"))
    # los arcos propuestos se agregan con su `share` (o por capacidad si no la trae)
    ins_of = defaultdict(list)
    for e in edges:
        ins_of[e.to_node].append(e.id)
    info = {"poleTargetInVehH": 0.0, "poleExpectedInVehH": 0.0, "newEdgeExpectedVehH": {}}
    demand_tot = {k: cars.get(k, 0.0) + trucks.get(k, 0.0) for k in set(cars) | set(trucks)}
    for r in raw:
        if not r["proposedOnly"] or r["id"] not in eps:
            continue
        p = eps[r["id"]]
        node_ins = [i for i in ins_of[p.from_node] if i != p.id]
        for i in ins_of[p.from_node]:
            turn.setdefault(i, {})
            turn[i][p.id] = 0.0
        if r["role"] == "pole_in" and r.get("poleShare") is not None and pole:
            f = _propagate(edges, demand_tot, turn)
            F = sum(f.get(i, 0.0) for i in ins_of[p.from_node])
            target = float(pole.get("inVehPerHour", 0)) * float(r["poleShare"])
            share = min(float(pole.get("maxShare", DEFAULTS["poleMaxShare"])), target / F) if F > 0 else 0.0
        elif r.get("share") is not None:
            share = float(r["share"])
        else:
            share = p.lanes / (p.lanes + sum(eps[j].lanes for j in turn.get(node_ins[0], {}) if j != p.id)) if node_ins else 0.0
        _divert(turn, node_ins, p.id, share)
        info["newEdgeExpectedVehH"][p.id] = round(_propagate(edges, demand_tot, turn).get(p.id, 0.0), 1)
    if pole and "pole_in" in eps:
        pin = eps["pole_in"]
        node_ins = [i for i in ins_of[pin.from_node] if i != "pole_out"]
        for i in node_ins:
            turn.setdefault(i, {})[pin.id] = 0.0
        f = _propagate(edges, demand_tot, turn)
        F = sum(f.get(i, 0.0) for i in node_ins)
        already = sum(v for k, v in info["newEdgeExpectedVehH"].items() if any(r["id"] == k and r["role"] == "pole_in" for r in raw))
        target = max(0.0, float(pole.get("inVehPerHour", 0)) - already)
        share = min(float(pole.get("maxShare", DEFAULTS["poleMaxShare"])), target / F) if F > 0 else 0.0
        _divert(turn, node_ins, pin.id, share)
        info["poleTargetInVehH"] = round(float(pole.get("inVehPerHour", 0)), 1)
        info["poleExpectedInVehH"] = round(_propagate(edges, demand_tot, turn).get(pin.id, 0.0) + already, 1)
        info["poleShareAtNode"] = round(share, 4)
    # limpieza: cada fila de giros suma 1 sobre arcos activos
    for i in list(turn):
        s = sum(turn[i].values())
        if s <= 0:
            outs = list(turn[i])
            turn[i] = {k: 1.0 / len(outs) for k in outs}
        else:
            turn[i] = {k: v / s for k, v in turn[i].items()}

    pp = PhaseParams(
        edges=edges, cars_per_hour=cars, trucks_per_hour=trucks, turn_cars=turn, turn_trucks=copy.deepcopy(turn),
        adaptive_signals=adaptive,
        green_boost=float(cons.tempSignalsGreenBoost) if (reinforced and rein.get("tempSignalsActive")) else 0.0,
        notes=[f"fase {phase}: gemelo exploratorio"],
    )
    info["demandVehH"] = round(sum(demand_tot.values()), 1)
    info["sourceScale"] = dem["scale"]
    info["sourceScaleWorstEdge"] = dem["worstEdge"]
    return pp, info


# ---------------------------------------------------------------- KPIs y auditoría
def _corridor_delay(o: RunOutput, corridors) -> dict[str, float]:
    return {c: max(0.0, o.corridor_excess_s.get(c, 0.0)) / max(1.0, o.corridor_served.get(c, 0.0)) for c in corridors}


def spillback_generic(phase, corridors: list[dict], base_delay, phase_delay, queue_m, base_queue_m) -> dict:
    """Misma lógica de umbrales que engine.kpis.build_spillback (A().spillback), para corredores arbitrarios.

    build_spillback no se puede reutilizar tal cual: itera los 4 corredores fijos de El Cortijo y su contrato
    (CorridorId) solo admite esos ids. Aquí se replica la regla sin modificar el original.
    """
    s = A().spillback
    rows = []
    for c in corridors:
        cid, thr = c["id"], float(c["queueThresholdM"])
        d = _pct(base_delay[cid], phase_delay[cid])
        q, qb = queue_m.get(cid, 0.0), base_queue_m.get(cid, 0.0)
        queue_spill = q > thr and (phase == "base" or q > qb * s.queueGrowthFactor)
        if (d > s.riskPct and phase_delay[cid] - base_delay[cid] > s.minRiskDeltaSec) or queue_spill:
            st = "spillback_risk"
        elif d <= s.improvedPct:
            st = "improved"
        else:
            st = "neutral"
        rows.append({"id": cid, "name": c["name"], "targeted": c["targeted"], "baseDelaySec": round(base_delay[cid], 1),
                     "phaseDelaySec": round(phase_delay[cid], 1), "deltaDelayPct": d, "maxQueueM": round(q, 1),
                     "baseMaxQueueM": round(qb, 1), "queueThresholdM": thr, "status": st})
    improved = [r for r in rows if r["deltaDelayPct"] < s.interventionImprovesPct]
    risky = [r for r in rows if r["status"] == "spillback_risk"]
    imp_ids = {r["id"] for r in improved}
    moved = phase == "post_construction" and bool(improved) and any(r["id"] not in imp_ids for r in risky)
    total_q = sum(r["maxQueueM"] for r in rows)
    new_q = sum(max(0.0, r["maxQueueM"] - r["baseMaxQueueM"]) for r in risky if r["id"] not in imp_ids)
    score = 0.0 if phase == "base" or total_q <= 1e-9 else max(0.0, min(1.0, new_q / total_q))

    def why(r):
        reasons = []
        if r["deltaDelayPct"] > s.riskPct and r["phaseDelaySec"] - r["baseDelaySec"] > s.minRiskDeltaSec:
            reasons.append(f"demora {r['deltaDelayPct']:+.0f}%, {r['baseDelaySec']:.0f}→{r['phaseDelaySec']:.0f} s/veh")
        if r["maxQueueM"] > r["queueThresholdM"] and r["maxQueueM"] > r["baseMaxQueueM"] * s.queueGrowthFactor:
            reasons.append(f"fila {r['maxQueueM']:.0f} m vs {r['baseMaxQueueM']:.0f} m hoy")
        return f"{r['name']} ({', '.join(reasons) or 'riesgo'})"

    if phase == "base":
        verdict = "Situación actual (supuesta): referencia para comparar con la misma demanda."
        if risky:
            verdict += " Ya hay fila sobre el umbral en: " + ", ".join(r["name"] for r in risky) + "."
    elif moved:
        verdict = ("Movió el taco: mejora " + ", ".join(f"{r['name']} ({r['deltaDelayPct']:+.0f}%)" for r in improved)
                   + " pero empeora " + ", ".join(why(r) for r in risky if r["id"] not in imp_ids) + ".")
    elif risky and phase.startswith("construction"):
        verdict = "La obra derrama fila hacia: " + ", ".join(why(r) for r in risky) + "."
    elif risky:
        verdict = "Sin traslado neto de fila, pero hay riesgo de derrame en: " + ", ".join(why(r) for r in risky) + "."
    elif improved:
        verdict = "No movió el taco: mejora " + ", ".join(r["name"] for r in improved) + " sin empeorar otros corredores."
    else:
        verdict = "Sin cambios relevantes de fila entre corredores."
    targets = [r for r in rows if r["targeted"]]
    return {"movedCongestion": moved, "spillbackScore": round(score, 3), "verdict": verdict,
            "targetsImproved": bool(targets) and all(r["id"] in imp_ids for r in targets), "byCorridor": rows}


def _edge_states(o: RunOutput, pp: PhaseParams, horizon: float, base: RunOutput | None) -> dict:
    q_lane = float(A().physics.dischargePcePerSecPerLane)
    occ, spd = defaultdict(float), {}
    for _, es in o.frames[1:]:
        for s in es:
            occ[s["edgeId"]] = max(occ[s["edgeId"]], s["occupancy"])
            spd[s["edgeId"]] = min(spd.get(s["edgeId"], 1e9), s["speedKmh"])
    out = {}
    for e in pp.edges:
        thr = o.edge_out.get(e.id, 0.0) / horizon * 3600
        cap = (e.lanes * q_lane * e.cap_factor + e.extra_cap_pce_s) * 3600
        q = o.edge_queue_max_m.get(e.id, 0.0)
        out[e.id] = {
            "maxQueueM": round(q, 1), "peakOccupancy": round(occ[e.id], 3), "minSpeedKmh": round(spd.get(e.id, e.vfree_kmh), 1),
            "throughputVehH": round(thr, 1), "loadVc": round(thr / cap, 3) if cap > 0 else 0.0,
            "underConstruction": e.under_construction,
            "deltaQueueM": round(q - (base.edge_queue_max_m.get(e.id, 0.0) if base else 0.0), 1),
        }
    return out


def _person_hours(delay: dict[str, float], base: RunOutput, duration: float, horizon_months: int) -> dict:
    """Misma fórmula que engine.payback: horas-persona = vehículos × ocupación × demora × horas punta × días."""
    a = A()
    dm, ec = a.demand, a.economics
    trips = base.completed_cars * dm.occupancyPersonsPerCar + base.completed_trucks * dm.occupancyPersonsPerTruck
    per_month = trips * dm.peakHoursPerDay * dm.workingDaysPerMonth / 3600.0
    loss_raw = (delay["construction_raw"] - delay["base"]) * per_month
    loss_rei = (delay["construction_reinforced"] - delay["base"]) * per_month
    saved = (delay["base"] - delay["post_construction"]) * per_month
    curve, cr, ci = [{"month": 0, "netHoursRaw": 0.0, "netHoursReinforced": 0.0}], 0.0, 0.0
    for m in range(1, horizon_months + 1):
        w = max(0.0, min(1.0, duration - (m - 1)))
        cr += -loss_raw * w + saved * (1 - w)
        ci += -loss_rei * w + saved * (1 - w)
        curve.append({"month": m, "netHoursRaw": round(cr, 1), "netHoursReinforced": round(ci, 1)})
    max_h, sentinel = int(ec.maxHorizonMonths), float(ec.noPaybackSentinel)
    lost_raw, lost_rei = max(0.0, loss_raw * duration), max(0.0, loss_rei * duration)
    return {
        "personTripsPeakHour": round(trips, 1), "durationMonths": duration,
        "monthlyLossHoursRaw": round(loss_raw, 1), "monthlyLossHoursReinforced": round(loss_rei, 1),
        "monthlySavedHoursPost": round(saved, 1),
        "constructionLostHoursRaw": round(lost_raw, 1), "constructionLostHoursReinforced": round(lost_rei, 1),
        "paybackMonthsRaw": _payback_after_works(lost_raw, saved, duration, max_h, sentinel),
        "paybackMonthsReinforced": _payback_after_works(lost_rei, saved, duration, max_h, sentinel),
        "monthlyCurve": curve,
    }


def _assumptions(spec: dict, net: dict) -> list[dict]:
    dcfg = _demand_cfg(spec)
    nc = spec.get("network", {})
    out = [
        {"key": "demand.sourceVc", "value": dcfg["sourceVc"], "unit": "v/c",
         "source": "Supuesto: cada arco de entrada en el borde del bbox inyecta este v/c de punta (sin aforos)", "verified": False},
        {"key": "demand.maxInternalVc", "value": dcfg.get("maxInternalVc", DEFAULTS["maxInternalVc"]), "unit": "v/c",
         "source": "Supuesto: si con los giros supuestos un arco interno superaría este v/c en flujo libre, todas las entradas de borde se escalan por igual (evita un atasco total artificial)", "verified": False},
        {"key": "demand.sourceScale", "value": _base_demand(net, spec)["scale"], "unit": "x",
         "source": "Factor aplicado a todas las entradas de borde por demand.maxInternalVc (1 = sin escalar)", "verified": False},
        {"key": "demand.truckShare", "value": dcfg["truckShare"], "unit": "fracción", "source": "Supuesto: proporción de camiones en la demanda", "verified": False},
        {"key": "network.laneDefaults", "value": {k: {"onewayLanes": v[0], "twoWayLanesPerDir": v[1]} for k, v in CLASS_DEFAULTS.items()},
         "unit": "pistas", "source": "Supuesto por clase OSM cuando la vía no trae el tag lanes", "verified": False},
        {"key": "network.freeFlowKmhDefaults", "value": {k: v[2] for k, v in CLASS_DEFAULTS.items()}, "unit": "km/h",
         "source": "Supuesto por clase OSM cuando la vía no trae maxspeed", "verified": False},
        {"key": "network.continueBonus", "value": nc.get("continueBonus", DEFAULTS["continueBonus"]), "unit": "x",
         "source": "Supuesto de giros: reparto ∝ pistas, seguir por la misma vía pesa este factor, sin vueltas en U (sin conteos de giro)", "verified": False},
        {"key": "network.borderLengthM", "value": nc.get("borderLengthM", DEFAULTS["borderLengthM"]), "unit": "m",
         "source": "Largo nominal de los arcos de entrada/salida en el borde del bbox", "verified": False},
        {"key": "network.minEdgeLength", "value": "v_libre·dt", "unit": "m",
         "source": "Arcos más cortos que una celda CTM se modelan con largo de una celda (evita cuellos artificiales)", "verified": False},
        {"key": "audit.queueThresholdM", "value": spec.get("audit", {}).get("defaultQueueThresholdM", DEFAULTS["queueThresholdM"]), "unit": "m",
         "source": "Umbral de derrame por corredor (por defecto; el spec puede fijarlo por corredor)", "verified": False},
    ]
    if dcfg.get("sourceOverrides"):
        out.append({"key": "demand.sourceOverrides", "value": dcfg["sourceOverrides"], "unit": "veh/h",
                    "source": dcfg.get("overridesSource", "Supuesto del spec: volumen de punta por arco de entrada (sin aforos)"), "verified": False})
    if nc.get("turnWeights"):
        out.append({"key": "network.turnWeights", "value": nc["turnWeights"], "unit": "x",
                    "source": nc.get("turnWeightsSource", "Supuesto del spec: factores sobre giros puntuales (0 = prohibido)"), "verified": False})
    if spec.get("pole"):
        p = spec["pole"]
        out.append({"key": "pole.demand", "value": {"inVehPerHour": p.get("inVehPerHour", 0), "outVehPerHour": p.get("outVehPerHour", 0)},
                    "unit": "veh/h", "source": p.get("demandSource", "Supuesto del spec: demanda de entrada y salida del polo en punta"), "verified": False})
        if p.get("gateCapacityPceS") is not None:
            out.append({"key": "pole.gateCapacityPceS", "value": p["gateCapacityPceS"], "unit": "PCE/s",
                        "source": "Supuesto del spec: capacidad de recepción del polo", "verified": False})
    for k, w in enumerate((spec.get("construction") or {}).get("works", [])):
        out.append({"key": f"construction.works[{k}]", "value": w, "unit": "-", "source": w.get("source", "Supuesto del spec: alcance de la obra"), "verified": False})
    for k, op in enumerate(spec.get("intervention", {}).get("actions", [])):
        out.append({"key": f"intervention.actions[{k}]", "value": op, "unit": "-", "source": op.get("source", "Supuesto del spec: intervención propuesta"), "verified": False})
    out.append({"key": "engine.assumptions", "value": "backend/data/assumptions.yaml", "unit": "-",
                "source": "Física CTM, factores de obra, umbrales de auditoría y ocupación: los mismos supuestos de El Cortijo", "verified": False})
    return out


# ---------------------------------------------------------------- API principal
def load_spec(path) -> dict:
    p = Path(path)
    text = p.read_text(encoding="utf-8")
    if p.suffix in (".yaml", ".yml"):
        import yaml
        return yaml.safe_load(text)
    return json.loads(text)


def _audit_corridors(spec: dict, net: dict) -> list[dict]:
    au = spec.get("audit", {})
    thr0 = float(au.get("defaultQueueThresholdM", DEFAULTS["queueThresholdM"]))
    known = {c["id"]: c for c in net["corridors"]}
    by_slug = {slug(c["name"]): c["id"] for c in net["corridors"]}

    def resolve(x):
        s = slug(x)
        return s if s in known else by_slug.get(s)

    entries = au.get("corridors")
    if entries:
        items = [(resolve(e["id"] if isinstance(e, dict) else e), e if isinstance(e, dict) else {}) for e in entries]
        missing = [raw for (cid, _), raw in zip(items, entries) if cid is None]
        if missing:
            raise ValueError(f"corredores del spec no encontrados en la red: {missing}")
    else:
        items = [(c["id"], {}) for c in net["corridors"]]
    targets = {resolve(t) for t in au.get("targets", [])}
    seen, out = set(), []
    for cid, e in items:
        if cid in seen:
            continue
        seen.add(cid)
        out.append({"id": cid, "name": e.get("name", known[cid]["name"]), "queueThresholdM": float(e.get("queueThresholdM", thr0)),
                    "targeted": cid in targets})
    return out


def run_case(spec: dict, osm_path=None) -> dict:
    """Corre las 4 fases con la misma semilla y demanda. Devuelve KPIs, auditoría, horas-persona, geometría y estado por arco."""
    t0 = time.perf_counter()
    osm = Path(osm_path or spec.get("osmPath") or fetch_osm(spec["bbox"]))
    net = build_network(osm, spec)
    seed = int(spec.get("seed", DEFAULTS["seed"]))
    horizon = float(spec.get("horizonSec", DEFAULTS["horizonSec"]))
    corridors = _audit_corridors(spec, net)
    cids = [c["id"] for c in corridors]

    pps, infos, outs = {}, {}, {}
    for phase in PHASES:
        pps[phase], infos[phase] = build_phase_params(net, spec, phase)
        outs[phase] = run(pps[phase], seed, horizon)
    base = outs["base"]
    bd = _corridor_delay(base, cids)
    phases = {}
    for phase in PHASES:
        o = outs[phase]
        k = _kpis(o).model_dump()
        k["generated"] = round(float(o.generated), 1)
        pdl = _corridor_delay(o, cids)
        phases[phase] = {
            "kpis": k,
            "corridorDelaySec": {c: round(v, 1) for c, v in pdl.items()},
            "corridorMaxQueueM": {c: round(o.corridor_queue_max_m.get(c, 0.0), 1) for c in cids},
            "spillback": spillback_generic(phase, corridors, bd, pdl, o.corridor_queue_max_m, base.corridor_queue_max_m),
            "edges": _edge_states(o, pps[phase], horizon, base),
            "demandInfo": infos[phase],
        }
    c_spec = spec.get("construction") or {}
    duration = float(c_spec.get("durationMonths", DEFAULTS["durationMonths"]))
    hours = _person_hours({p: phases[p]["kpis"]["avgDelaySec"] for p in PHASES}, base, duration,
                          int(spec.get("horizonMonths", DEFAULTS["horizonMonths"])))
    osm_norm = osm.read_bytes().replace(b"\r\n", b"\n")
    canon = json.dumps(spec, sort_keys=True, ensure_ascii=False, default=str) + hashlib.sha256(osm_norm).hexdigest()
    return {
        "case": {
            "id": spec.get("id", slug(spec.get("name", "caso"))), "name": spec.get("name", "Caso exploratorio"),
            "description": spec.get("description", ""), "label": EXPLORATORY_LABEL, "exploratory": True,
            "sources": spec.get("sources", []), "bbox": net["bbox"],
        },
        "seed": seed, "horizonSec": horizon,
        "reproducibleHash": hashlib.sha256(canon.encode()).hexdigest(),
        "network": {
            "source": net["source"], "osmFile": net["osmFile"], "nodeCount": net["nodeCount"], "signals": net["signals"],
            "pole": net["pole"],
            "corridors": [{**c, "audited": c["id"] in cids, "targeted": any(x["id"] == c["id"] and x["targeted"] for x in corridors)} for c in net["corridors"]],
            "edges": [{k: e[k] for k in ("id", "corridor", "corridorName", "highway", "role", "lanes", "freeFlowKmh", "realLengthM",
                                          "signal", "proposedOnly", "osmWayIds", "coordinates")} for e in net["edges"]],
            "cflPadding": short_edge_stats(net),
        },
        "assumptions": _assumptions(spec, net),
        "phases": phases,
        "personHours": hours,
        "computeTimeMs": round((time.perf_counter() - t0) * 1000),
    }
