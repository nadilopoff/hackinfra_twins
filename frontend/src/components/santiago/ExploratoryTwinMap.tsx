"use client";

// Mapa satelital de un gemelo exploratorio con la misma apariencia que TrafficMapCanvas (portada):
// casing oscuro, línea por carga (fluido / denso / cola), brillo en las filas, chevrones de sentido,
// obra punteada y partículas. Los JSON exploratorios no traen vehículos por cuadro: las partículas
// son ilustrativas (densidad según el v/c del arco y velocidad según su velocidad mínima en la punta).
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CaseEdgeState, CaseNetworkEdge } from "@/lib/cases";

export interface TwinCamera {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

export type TwinEdge = CaseNetworkEdge & { freeFlowKmh?: number };
export type TwinEdgeState = CaseEdgeState & { peakOccupancy?: number; throughputVehH?: number };

export type BadgeTone = "neutral" | "red" | "amber" | "emerald";

interface Props {
  title: string;
  badgeText: string;
  badgeTone: BadgeTone;
  edges: TwinEdge[];
  states: Record<string, TwinEdgeState>;
  bbox: [number, number, number, number];
  isPlaying: boolean;
  syncedCamera?: TwinCamera | null;
  onCameraMove?: (cam: TwinCamera) => void;
  showLegend?: boolean;
  showControls?: boolean;
  testId?: string;
}

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const nf0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

function buildStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      satellite: {
        type: "raster",
        tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Imágenes © Esri, Maxar, Earthstar Geographics · Red © OpenStreetMap",
      },
      satelliteLabels: {
        type: "raster",
        tiles: [`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`],
        tileSize: 256,
        maxzoom: 19,
      },
    },
    layers: [
      { id: "basemap-bg", type: "background", paint: { "background-color": "#0a0f18" } },
      {
        id: "satellite-base",
        type: "raster",
        source: "satellite",
        paint: { "raster-brightness-max": 0.82, "raster-saturation": -0.2, "raster-contrast": 0.05 },
      },
      { id: "satellite-labels", type: "raster", source: "satelliteLabels", paint: { "raster-opacity": 0.55 } },
    ],
  };
}

function createChevron(fill: string, halo: string): ImageData | null {
  if (typeof document === "undefined") return null;
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(17, 12);
    ctx.lineTo(7, 19);
  };
  draw();
  ctx.strokeStyle = halo;
  ctx.lineWidth = 5.2;
  ctx.stroke();
  draw();
  ctx.strokeStyle = fill;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  return ctx.getImageData(0, 0, size, size);
}

// Carga visual 0–1 en la misma escala de colores que la portada (0,15 fluido · 0,52 denso · 0,8 cola).
// La fila manda: un arco con fila ≥ 15 m entra en "denso" y pasa a "cola" según la fracción del arco ocupada.
export function visualLoad(edge: TwinEdge, st: TwinEdgeState | undefined): number {
  if (!st) return 0.15;
  const vcSignal = Math.min(0.6, Math.max(0, st.loadVc) * 0.6);
  const qf = st.maxQueueM < 15 ? 0 : st.maxQueueM / Math.max(edge.realLengthM || 1, 1);
  const queueSignal = qf > 0 ? 0.52 + 0.43 * Math.min(1, qf / 0.75) : 0;
  return Math.min(1, Math.max(vcSignal, queueSignal));
}

function edgeVisible(edge: TwinEdge, st: TwinEdgeState | undefined): boolean {
  if (!Array.isArray(edge.coordinates) || edge.coordinates.length < 2) return false;
  if (!st) return false;
  if (edge.proposedOnly) return (st.throughputVehH ?? 0) > 0 || st.loadVc > 0;
  return true;
}

function roadsGeoJSON(edges: TwinEdge[], states: Record<string, TwinEdgeState>): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features = edges
    .filter((e) => edgeVisible(e, states[e.id]))
    .map((e) => {
      const st = states[e.id];
      const vl = visualLoad(e, st);
      return {
        type: "Feature" as const,
        properties: {
          id: e.id,
          name: e.corridorName,
          lanes: e.lanes,
          visualLoad: vl,
          queue: Math.round(st.maxQueueM),
          vc: st.loadVc,
          minSpeed: st.minSpeedKmh,
          works: st.underConstruction ? 1 : 0,
          proposed: e.proposedOnly ? 1 : 0,
        },
        geometry: { type: "LineString" as const, coordinates: e.coordinates },
      };
    })
    .sort((a, b) => a.properties.visualLoad - b.properties.visualLoad);
  return { type: "FeatureCollection", features };
}

interface Track {
  coords: [number, number][];
  cum: number[];
  total: number;
  dots: number;
  speed: number;
}

function buildTracks(edges: TwinEdge[], states: Record<string, TwinEdgeState>): Track[] {
  const tracks: Track[] = [];
  for (const e of edges) {
    const st = states[e.id];
    if (!edgeVisible(e, st) || st.loadVc <= 0.03) continue;
    const coords = e.coordinates;
    const cum = [0];
    for (let i = 1; i < coords.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]));
    }
    const total = cum[cum.length - 1];
    if (total <= 0) continue;
    const len = Math.max(30, e.realLengthM || 100);
    const dots = Math.max(1, Math.min(16, Math.round((Math.min(1.2, st.loadVc) * len * Math.max(1, e.lanes)) / 90)));
    const ff = e.freeFlowKmh && e.freeFlowKmh > 0 ? e.freeFlowKmh : 50;
    const ratio = Math.max(0.05, Math.min(1, st.minSpeedKmh / ff));
    // vueltas por segundo ≈ velocidad real / largo (acelerado ×3 para que se lea a simple vista)
    const speed = ((ratio * ff) / 3.6 / len) * 3;
    tracks.push({ coords, cum, total, dots, speed });
  }
  return tracks;
}

function pointAt(tr: Track, t: number): [number, number] {
  const target = (((t % 1) + 1) % 1) * tr.total;
  for (let i = 1; i < tr.cum.length; i++) {
    if (target <= tr.cum[i] || i === tr.cum.length - 1) {
      const seg = tr.cum[i] - tr.cum[i - 1];
      const r = seg > 0 ? (target - tr.cum[i - 1]) / seg : 0;
      const a = tr.coords[i - 1];
      const b = tr.coords[i];
      return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
    }
  }
  return tr.coords[tr.coords.length - 1];
}

function vehiclesGeoJSON(tracks: Track[], timeSec: number): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (const tr of tracks) {
    for (let i = 0; i < tr.dots; i++) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: pointAt(tr, i / tr.dots + timeSec * tr.speed) },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

const BADGE_DOT: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  red: "bg-red-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
};
const BADGE_TEXT: Record<BadgeTone, string> = {
  neutral: "text-slate-100",
  red: "text-red-200",
  amber: "text-amber-200",
  emerald: "text-emerald-200",
};

interface Hover {
  name: string;
  queue: number;
  vc: number;
  minSpeed: number;
  works: boolean;
  x: number;
  y: number;
}

export function ExploratoryTwinMap({
  title,
  badgeText,
  badgeTone,
  edges,
  states,
  bbox,
  isPlaying,
  syncedCamera,
  onCameraMove,
  showLegend = true,
  showControls = true,
  testId,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const readyRef = useRef(false);
  const syncingRef = useRef(false);
  const lastEmittedRef = useRef<TwinCamera | null>(null);
  const onCameraMoveRef = useRef(onCameraMove);
  const playingRef = useRef(isPlaying);
  const tracksRef = useRef<Track[]>([]);
  const edgesRef = useRef(edges);
  const statesRef = useRef(states);
  const [hover, setHover] = useState<Hover | null>(null);

  onCameraMoveRef.current = onCameraMove;
  playingRef.current = isPlaying;
  edgesRef.current = edges;
  statesRef.current = states;

  const roads = useMemo(() => roadsGeoJSON(edges, states), [edges, states]);
  const tracks = useMemo(() => buildTracks(edges, states), [edges, states]);
  tracksRef.current = tracks;
  const hasWorkzone = useMemo(() => Object.values(states).some((s) => s.underConstruction), [states]);

  // MapLibre una sola vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const [w, s, e, n] = bbox;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(),
      bounds: [
        [w, s],
        [e, n],
      ],
      fitBoundsOptions: { padding: 28 },
      attributionControl: { compact: true },
      maxZoom: 19,
      dragRotate: false,
    });
    mapRef.current = map;

    map.on("load", () => {
      readyRef.current = true;
      // Atribución compacta plegada: así no tapa la leyenda
      containerRef.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      map.addSource("roads", { type: "geojson", data: roadsGeoJSON(edgesRef.current, statesRef.current) });
      map.addSource("vehicles", { type: "geojson", data: vehiclesGeoJSON(tracksRef.current, 0) });

      map.addLayer({
        id: "roads-glow",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 6, 0.9, 14],
          "line-blur": 4,
          "line-opacity": ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 0, 0.8, 0.32],
          "line-color": ["interpolate", ["linear"], ["get", "visualLoad"], 0.18, "#10b981", 0.52, "#f59e0b", 0.76, "#ef4444"],
        },
      });
      map.addLayer({
        id: "roads-hover",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "id"], ""],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-width": 12, "line-color": "#e2e8f0", "line-blur": 2, "line-opacity": 0.45 },
      });
      map.addLayer({
        id: "roads-casing",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["zoom"], 14, ["+", 3.2, ["*", 0.7, ["get", "lanes"]]], 18, ["+", 6, ["*", 1.6, ["get", "lanes"]]]],
          "line-color": "#080b11",
          "line-opacity": 0.85,
        },
      });
      map.addLayer({
        id: "roads-core",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["zoom"], 14, ["+", 1.8, ["*", 0.5, ["get", "lanes"]]], 18, ["+", 3.6, ["*", 1.2, ["get", "lanes"]]]],
          "line-opacity": 0.96,
          "line-color": ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, "#10b981", 0.52, "#f59e0b", 0.8, "#ef4444"],
        },
      });
      map.addLayer({
        id: "roads-proposed-outline",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "proposed"], 1],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-width": 11, "line-color": "#06b6d4", "line-opacity": 0.35 },
      });
      map.addLayer({
        id: "roads-workzone",
        type: "line",
        source: "roads",
        filter: ["==", ["get", "works"], 1],
        layout: { "line-cap": "butt", "line-join": "round" },
        paint: { "line-width": 4, "line-color": "#fbbf24", "line-dasharray": [2.2, 1.8], "line-opacity": 0.95 },
      });
      const chev = createChevron("rgba(243, 244, 246, 0.92)", "rgba(11, 12, 14, 0.94)");
      if (chev && !map.hasImage("twin-chevron")) map.addImage("twin-chevron", chev, { pixelRatio: 2 });
      if (map.hasImage("twin-chevron")) {
        map.addLayer({
          id: "roads-flow-arrows",
          type: "symbol",
          source: "roads",
          layout: {
            "symbol-placement": "line",
            "symbol-spacing": 96,
            "icon-image": "twin-chevron",
            "icon-size": 0.72,
            "icon-rotation-alignment": "map",
            "icon-pitch-alignment": "map",
            "icon-keep-upright": false,
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
          paint: { "icon-opacity": 0.42 },
        });
      }
      map.addLayer({
        id: "vehicles",
        type: "circle",
        source: "vehicles",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 2, 18, 3.6],
          "circle-color": "#e2e8f0",
          "circle-stroke-width": 1,
          "circle-stroke-color": "#080b11",
          "circle-opacity": 0.95,
        },
      });
      map.addLayer({
        id: "roads-hit",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-width": 18, "line-opacity": 0 },
      });

      map.on("mousemove", "roads-hit", (ev) => {
        const f = ev.features?.[0];
        if (!f) return;
        const p = f.properties as { id: string; name: string; queue: number; vc: number; minSpeed: number; works: number };
        map.getCanvas().style.cursor = "pointer";
        map.setFilter("roads-hover", ["==", ["get", "id"], String(p.id)]);
        setHover({
          name: String(p.name || "Tramo"),
          queue: Number(p.queue),
          vc: Number(p.vc),
          minSpeed: Number(p.minSpeed),
          works: Number(p.works) === 1,
          x: ev.point.x,
          y: ev.point.y,
        });
      });
      map.on("mouseleave", "roads-hit", () => {
        map.getCanvas().style.cursor = "";
        map.setFilter("roads-hover", ["==", ["get", "id"], ""]);
        setHover(null);
      });
    });

    map.on("move", () => {
      const cb = onCameraMoveRef.current;
      if (syncingRef.current || !cb) return;
      const c = map.getCenter();
      const cam: TwinCamera = { center: [c.lng, c.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
      lastEmittedRef.current = cam;
      cb(cam);
    });
    map.on("dragstart", () => setHover(null));

    // Animación: partículas y pulso suave del brillo en las filas
    let raf = 0;
    let lastDraw = 0;
    let simTime = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!readyRef.current) return;
      // ~22 cuadros por segundo bastan para las partículas y alivian la CPU con dos mapas
      if (lastDraw && now - lastDraw < 45) return;
      const dt = lastDraw ? Math.min(0.15, (now - lastDraw) / 1000) : 0;
      lastDraw = now;
      if (playingRef.current) simTime += dt;
      const src = map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined;
      if (src && playingRef.current) src.setData(vehiclesGeoJSON(tracksRef.current, simTime));
      if (map.getLayer("roads-glow")) {
        const pulse = playingRef.current ? 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(now / 420)) : 0.32;
        map.setPaintProperty("roads-glow", "line-opacity", ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 0, 0.8, pulse]);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Controles de zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !showControls) return;
    const ctrl = new maplibregl.NavigationControl({ showCompass: false });
    map.addControl(ctrl, "bottom-right");
    return () => {
      if (mapRef.current === map) map.removeControl(ctrl);
    };
  }, [showControls]);

  // Datos por fase
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource("roads") as maplibregl.GeoJSONSource | undefined)?.setData(roads);
    (map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined)?.setData(vehiclesGeoJSON(tracks, 0));
  }, [roads, tracks]);

  // Cámara sincronizada con el mapa vecino
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !syncedCamera || syncedCamera === lastEmittedRef.current) return;
    syncingRef.current = true;
    map.jumpTo({ center: syncedCamera.center, zoom: syncedCamera.zoom, bearing: syncedCamera.bearing, pitch: syncedCamera.pitch });
    syncingRef.current = false;
  }, [syncedCamera]);

  // Recalcular tamaño si cambia el contenedor (grilla responsiva)
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hudSurface = "border-[#22262C] bg-[#121417]/[0.92] text-slate-100";

  return (
    <div
      className="relative h-full min-h-[280px] w-full overflow-hidden rounded-lg border border-[#22262C] bg-[#0B0C0E]"
      data-testid={testId}
      onMouseLeave={() => setHover(null)}
    >
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
        <div title={title} className={`inline-flex max-w-[92%] items-center gap-2 rounded-md border px-2.5 py-1.5 backdrop-blur-sm ${hudSurface}`}>
          <span className={`h-2 w-2 shrink-0 rounded-full ${BADGE_DOT[badgeTone]}`} />
          <span className="truncate text-[11px] font-semibold text-slate-300">{title}</span>
          <span className="hidden h-3.5 w-px shrink-0 bg-[#2B3038] sm:inline" />
          <span className={`hidden truncate text-[11px] font-semibold sm:inline ${BADGE_TEXT[badgeTone]}`}>{badgeText}</span>
          {hasWorkzone && (
            <>
              <span className="h-3.5 w-px shrink-0 bg-[#2B3038]" />
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Obra
              </span>
            </>
          )}
        </div>
      </div>

      {hover && (
        <div
          className="pointer-events-none absolute z-20 w-[230px] rounded-md border border-[#2B3038] bg-[#121417]/95 p-2.5 text-slate-100 shadow-lg backdrop-blur-sm"
          style={{
            left: hover.x + 250 > (containerRef.current?.clientWidth ?? 9999) ? Math.max(8, hover.x - 244) : hover.x + 14,
            top: Math.max(8, Math.min(hover.y - 18, (containerRef.current?.clientHeight ?? 9999) - 170)),
          }}
        >
          <div className="text-xs font-semibold leading-snug">{hover.name}</div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded bg-[#0B0C0E] px-2 py-1">
              <div className="text-[10px] text-slate-400">Fila máx.</div>
              <div className="font-mono font-semibold tabular-nums">≈ {nf0.format(hover.queue)} m</div>
            </div>
            <div className="rounded bg-[#0B0C0E] px-2 py-1">
              <div className="text-[10px] text-slate-400">Carga v/c</div>
              <div className="font-mono font-semibold tabular-nums">≈ {nf2.format(hover.vc)}</div>
            </div>
            <div className="col-span-2 rounded bg-[#0B0C0E] px-2 py-1">
              <div className="text-[10px] text-slate-400">Velocidad mínima en la punta</div>
              <div className="font-mono font-semibold tabular-nums">≈ {nf0.format(hover.minSpeed)} km/h</div>
            </div>
          </div>
          {hover.works && <div className="mt-1.5 text-[10.5px] font-medium text-amber-300">Tramo en obra (supuesto)</div>}
          <div className="mt-1.5 border-t border-[#22262C] pt-1 text-[10px] text-amber-200/80">Exploratorio: demanda supuesta</div>
        </div>
      )}

      {showLegend && (
        <div className={`pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex flex-wrap items-center gap-2.5 rounded-md border px-2 py-1 text-[10px] backdrop-blur-sm ${hudSurface}`}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Fluido
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Denso
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            Cola
          </span>
          <span className="inline-flex items-center gap-1.5 border-l border-[#22262C] pl-2">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-200" />
            Vehículos (ilustrativo)
          </span>
        </div>
      )}
    </div>
  );
}
