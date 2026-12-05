"use client";
import maplibregl, { type Map as MLMap, type StyleSpecification } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CompareSimulationResponse, SimulationPhase } from "@/lib/contract";
import type { GroundTruth, NetworkGeoJSON } from "@/lib/api";
import { fmt, fmtClock, PHASE_LABEL, PHASES } from "@/lib/format";
import { Segmented } from "./ui";

const BASEMAP = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const BLANK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "bg", type: "background", paint: { "background-color": "#121211" } }],
};
const BOUNDS: [[number, number], [number, number]] = [[-70.712, -33.374], [-70.681, -33.358]];
const CENTER: [number, number] = [-70.697, -33.367];
const HORIZON = 3600;
const STEP = 60;
const SIM_SEC_PER_REAL_SEC = 180; // 1 h punta en 20 s
type Transit = GroundTruth["transit"];

function transitCollection(tr: Transit): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const st of tr?.frontStops ?? []) {
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: [st.lon, st.lat] },
      properties: { kind: "bus", name: st.name, stopId: st.stopId, routes: st.routes.join(" · "), distanceM: st.distanceM } });
  }
  const m = tr?.metro;
  if (m && typeof m.lat === "number" && typeof m.lon === "number") {
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: [m.lon, m.lat] },
      properties: { kind: "metro", name: m.name, distanceM: m.distanceM } });
  }
  return { type: "FeatureCollection", features };
}

/** Si hay internet usamos el mapa base de Carto; si no, fondo liso (los arcos vienen del GeoJSON local). */
let stylePromise: Promise<StyleSpecification | string> | null = null;
function resolveStyle() {
  if (!stylePromise) {
    stylePromise = (async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return BLANK_STYLE;
      try {
        const ctl = new AbortController();
        const id = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch(BASEMAP, { signal: ctl.signal });
        clearTimeout(id);
        if (!r.ok) return BLANK_STYLE;
        return BASEMAP;
      } catch {
        return BLANK_STYLE;
      }
    })();
  }
  return stylePromise;
}

interface Series { occ: number[]; q: number[]; spd: number[]; cars: number[]; trucks: number[]; uc: boolean[] }
type PhaseSeries = Record<string, Series>;

function buildSeries(res: CompareSimulationResponse, phase: SimulationPhase): PhaseSeries {
  const out: PhaseSeries = {};
  const frames = res.phases[phase].frames;
  frames.forEach((f, i) => {
    for (const e of f.edges) {
      const s = (out[e.edgeId] ??= {
        occ: Array(frames.length).fill(NaN), q: Array(frames.length).fill(NaN), spd: Array(frames.length).fill(NaN),
        cars: Array(frames.length).fill(NaN), trucks: Array(frames.length).fill(NaN), uc: Array(frames.length).fill(false),
      });
      s.occ[i] = e.occupancy; s.q[i] = e.queueMeters; s.spd[i] = e.speedKmh;
      s.cars[i] = e.carsCount; s.trucks[i] = e.trucksCount; s.uc[i] = e.underConstruction;
    }
  });
  return out;
}

const lerp = (arr: number[], i: number, f: number) => {
  const a = arr[i], b = arr[Math.min(i + 1, arr.length - 1)];
  if (Number.isNaN(b)) return a;
  if (Number.isNaN(a)) return b;
  return a + (b - a) * f;
};

function frameCollection(net: NetworkGeoJSON, series: PhaseSeries | null, t: number): GeoJSON.FeatureCollection {
  const pos = t / STEP;
  const i = Math.min(Math.floor(pos), HORIZON / STEP);
  const f = pos - i;
  const features: GeoJSON.Feature[] = [];
  for (const feat of net.features) {
    if (feat.geometry.type !== "LineString") continue;
    const id = String(feat.properties.id);
    const s = series?.[id];
    if (!s || Number.isNaN(s.occ[i])) continue; // arco ausente en esta fase (ej. rampa directa antes de construirla)
    features.push({
      type: "Feature",
      geometry: feat.geometry,
      properties: {
        id,
        name: feat.properties.name,
        corridorId: feat.properties.corridorId,
        lanes: feat.properties.lanes,
        occupancy: lerp(s.occ, i, f),
        queueMeters: lerp(s.q, i, f),
        speedKmh: lerp(s.spd, i, f),
        carsCount: lerp(s.cars, i, f),
        trucksCount: lerp(s.trucks, i, f),
        underConstruction: s.uc[i],
      },
    });
  }
  return { type: "FeatureCollection", features };
}

const WIDTH = ["interpolate", ["linear"], ["get", "queueMeters"], 0, 3, 300, 6, 1000, 10, 2500, 15] as const;
const OFFSET = ["interpolate", ["linear"], ["get", "queueMeters"], 0, 2, 300, 3.5, 1000, 5.5, 2500, 8] as const;
const COLOR = ["interpolate", ["linear"], ["get", "occupancy"], 0, "#0ca30c", 0.35, "#fab219", 0.7, "#d03b3b", 1, "#9b1c1c"] as const;

function addLayers(map: MLMap, net: NetworkGeoJSON) {
  map.addSource("edges", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addSource("signals", {
    type: "geojson",
    data: { type: "FeatureCollection", features: net.features.filter((f) => f.geometry.type === "Point") },
  });
  map.addLayer({
    id: "edges-casing", type: "line", source: "edges",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#0d0d0d", "line-width": ["+", WIDTH, 2.5] as never, "line-offset": OFFSET as never, "line-opacity": 0.9 },
  });
  map.addLayer({
    id: "edges", type: "line", source: "edges",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": COLOR as never, "line-width": WIDTH as never, "line-offset": OFFSET as never },
  });
  map.addLayer({
    id: "edges-construction", type: "line", source: "edges",
    filter: ["==", ["get", "underConstruction"], true],
    paint: {
      "line-color": "#f0efec", "line-width": 2, "line-offset": OFFSET as never,
      "line-dasharray": [1.2, 1.4],
    },
  });
  map.addSource("transit", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: "transit", type: "circle", source: "transit",
    paint: {
      "circle-radius": ["match", ["get", "kind"], "metro", 8, 6],
      "circle-color": ["match", ["get", "kind"], "metro", "#9085e9", "#199e70"],
      "circle-stroke-color": "#f0efec", "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: "signals", type: "circle", source: "signals",
    paint: { "circle-radius": 3.5, "circle-color": "#f0efec", "circle-stroke-color": "#0d0d0d", "circle-stroke-width": 1.5 },
  });
}

interface SideProps {
  transit: Transit;
  net: NetworkGeoJSON;
  series: PhaseSeries | null;
  t: number;
  onMap: (m: MLMap | null) => void;
}

function MapPane({ net, transit, series, t, onMap }: SideProps) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef({ series, t });
  latest.current = { series, t };

  useEffect(() => {
    let cancelled = false;
    let map: MLMap | null = null;
    resolveStyle().then((style) => {
      if (cancelled || !ref.current) return;
      map = new maplibregl.Map({
        container: ref.current, style, center: CENTER, zoom: 14, attributionControl: { compact: true },
        dragRotate: false, pitchWithRotate: false,
      });
      mapRef.current = map;
      onMap(map);
      map.on("error", (e) => {
        // Tiles caídos a mitad de camino: no rompe la demo, los arcos siguen.
        console.warn("[mapa]", e.error?.message);
      });
      map.on("load", () => {
        if (!map) return;
        map.fitBounds(BOUNDS, { padding: 16, duration: 0 });
        addLayers(map, net);
        const { series: s, t: tt } = latest.current;
        (map.getSource("edges") as maplibregl.GeoJSONSource).setData(frameCollection(net, s, tt));
        setReady(true);
        const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
        map.on("mousemove", "edges", (ev) => {
          const p = ev.features?.[0]?.properties;
          if (!p || !map) return;
          map.getCanvas().style.cursor = "pointer";
          popup.setLngLat(ev.lngLat).setHTML(
            `<div style="font-weight:600;margin-bottom:4px">${p.name}</div>
             <div>Ocupación: <b>${fmt(Number(p.occupancy) * 100)}%</b></div>
             <div>Fila: <b>${fmt(Number(p.queueMeters))} m</b> · Velocidad: <b>${fmt(Number(p.speedKmh))} km/h</b></div>
             <div>En el arco: ${fmt(Number(p.carsCount))} autos · ${fmt(Number(p.trucksCount))} camiones</div>
             ${String(p.underConstruction) === "true" ? '<div style="color:#fab219;margin-top:2px">⚠ Tramo en obra</div>' : ""}`,
          ).addTo(map);
        });
        map.on("mousemove", "transit", (ev) => {
          const p = ev.features?.[0]?.properties;
          if (!p || !map) return;
          map.getCanvas().style.cursor = "pointer";
          popup.setLngLat(ev.lngLat).setHTML(p.kind === "metro"
            ? `<div style="font-weight:600">Ⓜ Metro Los Libertadores (andén de buses)</div><div style="color:#c3c2b7">${p.name}</div><div>a ${fmt(Number(p.distanceM))} m de El Cortijo</div><div style="color:#898781;margin-top:2px">Red Movilidad vía Croma</div>`
            : `<div style="font-weight:600">🚌 ${p.name} (${p.stopId})</div><div>Recorridos: <b>${p.routes}</b></div><div>a ${fmt(Number(p.distanceM))} m de El Cortijo</div><div style="color:#898781;margin-top:2px">Red Movilidad vía Croma</div>`,
          ).addTo(map);
        });
        map.on("mouseleave", "transit", () => {
          if (!map) return;
          map.getCanvas().style.cursor = "";
          popup.remove();
        });
        map.on("mouseleave", "edges", () => {
          if (!map) return;
          map.getCanvas().style.cursor = "";
          popup.remove();
        });
      });
    });
    return () => {
      cancelled = true;
      onMap(null);
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("transit") as maplibregl.GeoJSONSource | undefined)?.setData(transitCollection(transit));
  }, [ready, transit]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("edges") as maplibregl.GeoJSONSource | undefined)?.setData(frameCollection(net, series, t));
  }, [ready, net, series, t]);

  // El wrapper absoluto evita que .maplibregl-map{position:relative} anule el tamaño.
  return (
    <div className="absolute inset-0">
      <div ref={ref} className="h-full w-full" />
    </div>
  );
}

function PhaseKpiBadge({ res, phase }: { res: CompareSimulationResponse; phase: SimulationPhase }) {
  const k = res.phases[phase].kpis;
  return (
    <div className="rounded-md border border-grid bg-page/85 px-2 py-1 text-[11px] text-ink-2 backdrop-blur tabular">
      Demora media <b className="text-ink">{fmt(k.avgDelaySec)} s</b> · Fila máx. <b className="text-ink">{fmt(k.maxQueueMeters)} m</b>
    </div>
  );
}

export interface MapScene { key: number; left: SimulationPhase; right: SimulationPhase; t?: number; play?: boolean }

export function SplitMap({ net, res, transit, scene, id }: {
  net: NetworkGeoJSON | null; res: CompareSimulationResponse | null; transit?: Transit; scene?: MapScene | null; id?: string;
}) {
  const busesEb = transit?.busesPerHourCaleteraEb;
  const [left, setLeft] = useState<SimulationPhase>("base");
  const [right, setRight] = useState<SimulationPhase>("post_construction");
  const [t, setT] = useState(1800);
  const [playing, setPlaying] = useState(false);
  const maps = useRef<[MLMap | null, MLMap | null]>([null, null]);

  // Escena impuesta desde afuera (modo demo de mesa).
  useEffect(() => {
    if (!scene) return;
    setLeft(scene.left);
    setRight(scene.right);
    if (scene.t !== undefined) setT(scene.t);
    setPlaying(!!scene.play);
  }, [scene]);
  const syncing = useRef(false);

  const seriesL = useMemo(() => (res ? buildSeries(res, left) : null), [res, left]);
  const seriesR = useMemo(() => (res ? buildSeries(res, right) : null), [res, right]);

  const bindSync = useCallback((idx: 0 | 1) => (m: MLMap | null) => {
    maps.current[idx] = m;
    if (!m) return;
    m.on("move", () => {
      if (syncing.current) return;
      const other = maps.current[idx === 0 ? 1 : 0];
      if (!other) return;
      syncing.current = true;
      other.jumpTo({ center: m.getCenter(), zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() });
      syncing.current = false;
    });
  }, []);
  const onLeft = useMemo(() => bindSync(0), [bindSync]);
  const onRight = useMemo(() => bindSync(1), [bindSync]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((prev) => {
        const nx = prev + dt * SIM_SEC_PER_REAL_SEC;
        return nx >= HORIZON ? 0 : nx;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const phaseOpts = PHASES.map((p) => ({ value: p as SimulationPhase, label: PHASE_LABEL[p] }));

  return (
    <div id={id} className="flex scroll-mt-16 flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {([[left, setLeft, seriesL, onLeft], [right, setRight, seriesR, onRight]] as const).map(([ph, setPh, ser, onMap], idx) => (
          <div key={idx} className="relative h-[420px] overflow-hidden rounded-xl border border-grid bg-[#121211]">
            {net ? <MapPane net={net} transit={transit} series={ser} t={t} onMap={onMap} /> : <div className="p-4 text-sm text-muted">Cargando red…</div>}
            <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start justify-between gap-2">
              <div className="pointer-events-auto rounded-lg bg-page/80 backdrop-blur">
                <Segmented size="sm" value={ph} options={phaseOpts} onChange={setPh} />
              </div>
              {res && <PhaseKpiBadge res={res} phase={ph} />}
            </div>
            {ph.startsWith("construction") && busesEb !== undefined && (
              <div className="pointer-events-none absolute left-2 top-[72px] rounded-md border border-warning/40 bg-page/85 px-2 py-1 text-[11px] text-warning backdrop-blur">
                🚌 {fmt(busesEb)} buses/h en la caletera en obra <span className="text-muted">· Red Movilidad</span>
              </div>
            )}
            <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-page/85 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink">
              {idx === 0 ? "A" : "B"} · {PHASE_LABEL[ph]}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-grid bg-surface px-3 py-2">
        <button
          type="button" onClick={() => setPlaying((p) => !p)}
          className="flex h-8 w-20 items-center justify-center gap-1.5 rounded-md bg-s1 text-xs font-semibold text-white hover:brightness-110"
        >
          {playing ? "❚❚ Pausa" : "▶ Play"}
        </button>
        <span className="w-24 font-mono text-sm tabular text-ink">{fmtClock(t)} <span className="text-[10px] text-muted">min</span></span>
        <input
          type="range" min={0} max={HORIZON} step={1} value={t}
          onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }}
          className="min-w-[160px] flex-1" aria-label="Tiempo dentro de la hora punta"
        />
        <span className="text-[11px] text-muted">Hora punta · 61 cuadros cada 60 s, interpolados</span>
        <Legend />
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-2">
      <span className="flex items-center gap-1.5">
        Ocupación
        <span className="h-2 w-20 rounded-full" style={{ background: "linear-gradient(90deg,#0ca30c,#fab219 50%,#d03b3b)" }} />
        <span className="text-muted">0 → 100%</span>
      </span>
      <span className="flex items-center gap-1.5">
        Grosor = largo de fila
        <span className="inline-block h-[3px] w-4 rounded bg-ink-2" />
        <span className="inline-block h-[9px] w-4 rounded bg-ink-2" />
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block w-5 border-t-2 border-dashed border-ink" /> Tramo en obra
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-ink" /> Semáforo
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-ink bg-s3" /> Paradero de bus
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-full border-2 border-ink" style={{ background: "#9085e9" }} /> Metro Los Libertadores (andén de buses)
      </span>
    </div>
  );
}
