"""Sector El Cortijo desde OpenStreetMap (API oficial, bbox chico; crudo cacheado en data/cache/osm_cortijo_sector.osm).

Genera data/el_cortijo_sector.json con:
- sector: polígono del Parque Industrial / Centro Empresarial El Cortijo (envolvente de su red vial privada + el
  polígono OSM "Centro Empresarial El Cortijo"). Es un SECTOR, no un punto.
- mallSite: franja del frontis sobre Vespucio donde la prensa ubica el mall abierto de Patagónica (ubicación aproximada).
- internalRoads: calles privadas reales del sector (para dibujar).
- accessRoutes: trazado real (por calles OSM) de los arcos acc_in / acc_out / acc_yard, solo para DIBUJAR. El largo que usa
  el CTM sigue siendo el calibrado de el_cortijo_network.json (se informa la diferencia).
Uso: python -m backend.scripts.build_cortijo_sector
"""
from __future__ import annotations

import heapq
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data"
RAW = ROOT / "cache" / "osm_cortijo_sector.osm"
OUT = ROOT / "el_cortijo_sector.json"
# Caja del parque: al sur de Vespucio, entre Av. Frei Montalva (oeste) y el borde residencial (este)
BOX = (-70.6992, -33.3740, -70.6938, -33.3660)
MALL_ANCHOR = "DKo Home"  # tienda de Patagónica en el frontis (dkohome.cl)


def hav(a, b):
    R = 6371000.0
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    dla, dlo = la2 - la1, math.radians(b[0] - a[0])
    h = math.sin(dla / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dlo / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))


def hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3:
        return pts
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def inbox(p):
    return BOX[0] <= p[0] <= BOX[2] and BOX[1] <= p[1] <= BOX[3]


def main():
    r = ET.parse(RAW).getroot()
    nodes = {n.get("id"): (float(n.get("lon")), float(n.get("lat"))) for n in r.iter("node")}
    ways = []
    for w in r.iter("way"):
        t = {x.get("k"): x.get("v") for x in w.iter("tag")}
        ids = [n.get("ref") for n in w.iter("nd") if n.get("ref") in nodes]
        ways.append((w.get("id"), t, ids))

    private = [(wid, t, ids) for wid, t, ids in ways if t.get("highway") == "service" and t.get("access") in ("private", None)
               and t.get("service") != "parking_aisle" and any(inbox(nodes[i]) for i in ids)]
    commercial = next(((wid, t, ids) for wid, t, ids in ways if t.get("name") == "Centro Empresarial El Cortijo"), None)
    pts = [nodes[i] for _, _, ids in private for i in ids if inbox(nodes[i])]
    if commercial:
        pts += [nodes[i] for i in commercial[2]]
    poly = hull([(round(x, 6), round(y, 6)) for x, y in pts])

    # grafo vial (servicio + calles) para trazar los accesos por calles reales
    G: dict[str, list[tuple[str, float]]] = {}
    for _, t, ids in ways:
        if t.get("highway") in ("service", "unclassified", "residential", "secondary", "primary", "tertiary") and t.get("service") != "parking_aisle":
            for a, b in zip(ids, ids[1:]):
                d = hav(nodes[a], nodes[b])
                G.setdefault(a, []).append((b, d))
                G.setdefault(b, []).append((a, d))

    def near(p, pool=None):
        cand = pool if pool is not None else G.keys()
        return min(cand, key=lambda i: hav(nodes[i], p))

    def path(a, b):
        dist, prev, q = {a: 0.0}, {}, [(0.0, a)]
        while q:
            d, u = heapq.heappop(q)
            if u == b:
                break
            if d > dist.get(u, 1e18):
                continue
            for v, w in G.get(u, []):
                if d + w < dist.get(v, 1e18):
                    dist[v], prev[v] = d + w, u
                    heapq.heappush(q, (d + w, v))
        out, u = [b], b
        while u != a:
            u = prev[u]
            out.append(u)
        return [nodes[i] for i in reversed(out)], dist[b]

    net = json.loads((ROOT / "el_cortijo_network.json").read_text())
    E = {e["id"]: e for e in net["edges"]}
    sector_nodes = [i for i in G if inbox(nodes[i])]
    routes = {}
    for eid in ("acc_in", "acc_out", "acc_yard"):
        c = E[eid]["coordinates"]
        a, b = near(tuple(c[0]), sector_nodes), near(tuple(c[-1]), sector_nodes)
        coords, length = path(a, b)
        coords = [tuple(c[0])] + coords + [tuple(c[-1])]
        routes[eid] = {"coordinates": [[round(x, 6), round(y, 6)] for x, y in coords],
                       "drawnLengthM": round(sum(hav(p, q) for p, q in zip(coords, coords[1:])), 1),
                       "modelLengthM": E[eid]["lengthM"]}

    anchor = next((ids for _, t, ids in ways if t.get("name") == MALL_ANCHOR), None)
    if anchor:
        ax = sum(nodes[i][0] for i in anchor) / len(anchor)
        ay = sum(nodes[i][1] for i in anchor) / len(anchor)
    else:
        ax, ay = -70.6954, -33.3666
    mall = [[ax - 0.0011, ay + 0.0004], [ax + 0.0009, ay + 0.0004], [ax + 0.0009, ay - 0.0007], [ax - 0.0011, ay - 0.0007]]

    out = {
        "source": "OpenStreetMap (api.openstreetmap.org/api/0.6/map), © colaboradores de OSM, ODbL",
        "sector": {
            "name": "Sector El Cortijo",
            "description": "Parque industrial y Centro Empresarial El Cortijo (Av. Américo Vespucio 2680, Conchalí), de Patagónica. "
                           "Es un sector de bodegas, oficinas y centros de distribución con calles internas privadas; "
                           "el gemelo modela sus accesos desde la caletera de Vespucio Norte.",
            "address": "Av. Américo Vespucio 2680, Conchalí",
            "sources": ["https://elcortijo.cl/", "https://www.openstreetmap.org/way/194980763"],
            "polygon": [[x, y] for x, y in poly] + [list(poly[0])],
        },
        "mallSite": {
            "name": "Mall abierto proyectado (Patagónica)",
            "description": "US$ 25,2 M en un mall abierto en el frontis del parque industrial El Cortijo; ingresado a la "
                           "Municipalidad de Conchalí (prensa, enero 2026). Ubicación APROXIMADA: el frontis sobre Vespucio.",
            "approximate": True,
            "sources": ["https://www.df.cl/regiones/magallanes/holding-patagonica-de-magallanes-proyecta-invertir-us-25-millones-para",
                        "https://www.adnradio.cl/2026/01/23/este-es-el-nuevo-mall-abierto-que-podria-abrir-en-santiago-inversion-de-us-25-millones/"],
            "polygon": [[round(x, 6), round(y, 6)] for x, y in mall] + [[round(mall[0][0], 6), round(mall[0][1], 6)]],
        },
        "internalRoads": [{"osmId": wid, "coordinates": [[round(nodes[i][0], 6), round(nodes[i][1], 6)] for i in ids]}
                          for wid, _, ids in private],
        "accessRoutes": routes,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(f"ok {OUT.name}: sector {len(poly)} vértices, {len(private)} calles internas")
    for k, v in routes.items():
        print(f"  {k}: dibujado {v['drawnLengthM']} m vs modelo {v['modelLengthM']} m")


if __name__ == "__main__":
    main()
