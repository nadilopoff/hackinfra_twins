"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { Crosshair, Pin, X } from "lucide-react";
import {
  CorridorId,
  EdgeFrameState,
  NetworkEdge,
  NetworkGraph,
  NetworkLandmark,
} from "@/types/contract";

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

interface TrafficMapCanvasProps {
  title: string;
  badgeText: string;
  badgeTone: "neutral" | "red" | "amber" | "emerald" | "cyan";
  network: NetworkGraph;
  edgeStates: EdgeFrameState[];
  isPlaying: boolean;
  playbackSpeed: number;
  syncedCamera?: CameraState | null;
  onCameraMove?: (cam: CameraState) => void;
  compact?: boolean;
  /** Velocidad media horaria de la fase (KPI del motor de tráfico), si está disponible. */
  phaseAvgSpeedKmh?: number;
}

interface HoveredRoadState {
  edgeId: string;
  x: number;
  y: number;
}

interface PinnedRoadState {
  edgeId: string;
  lngLat: [number, number];
  x: number;
  y: number;
}

const DEFAULT_PITCH = 24;
const DEFAULT_BEARING = -8;
const PITCH_2D = 0;
const PITCH_3D = 42;

function createFlowChevronImageData(fillColor: string): ImageData | null {
  if (typeof document === "undefined") return null;
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Crisp directional chevron pointing east (+x) to match MapLibre line direction
  const drawChevron = () => {
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(17, 12);
    ctx.lineTo(7, 19);
  };

  // Dark contrast halo for legibility over green/amber/red lines
  drawChevron();
  ctx.strokeStyle = "rgba(8, 11, 17, 0.92)";
  ctx.lineWidth = 5.2;
  ctx.stroke();

  // Sharp inner chevron
  drawChevron();
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  return ctx.getImageData(0, 0, size, size);
}

const CORRIDOR_LABELS: Record<CorridorId, string> = {
  vespucio_troncal: "Vespucio Troncal",
  caletera: "Caletera Vespucio",
  acceso_cortijo: "Acceso El Cortijo",
  enlace_ruta5: "Enlace Ruta 5",
};

const LANDMARK_COMPACT_LABELS: Record<string, string> = {
  el_cortijo_hub: "El Cortijo",
  nudo_quilicura: "Nudo Quilicura",
  portico_p8: "Pórtico TAG P8",
  metro_libertadores: "Metro Libertadores",
};

const LANDMARK_ACCENTS: Record<
  NetworkLandmark["kind"],
  { dot: string; border: string; glow: string; anchor: maplibregl.PositionAnchor; offset: [number, number] }
> = {
  hub: {
    dot: "#22d3ee",
    border: "rgba(6, 182, 212, 0.55)",
    glow: "0 0 8px rgba(34, 211, 238, 0.75)",
    anchor: "top",
    offset: [0, 10],
  },
  junction: {
    dot: "#38bdf8",
    border: "rgba(56, 189, 248, 0.5)",
    glow: "0 0 8px rgba(56, 189, 248, 0.65)",
    anchor: "bottom",
    offset: [0, -10],
  },
  gantry: {
    dot: "#fbbf24",
    border: "rgba(245, 158, 11, 0.55)",
    glow: "0 0 8px rgba(251, 191, 36, 0.7)",
    anchor: "bottom",
    offset: [0, -10],
  },
  metro: {
    dot: "#c084fc",
    border: "rgba(168, 85, 247, 0.55)",
    glow: "0 0 8px rgba(192, 132, 252, 0.7)",
    anchor: "top",
    offset: [0, 10],
  },
  workzone: {
    dot: "#f59e0b",
    border: "rgba(245, 158, 11, 0.55)",
    glow: "0 0 8px rgba(245, 158, 11, 0.7)",
    anchor: "bottom",
    offset: [0, -10],
  },
};

function createLandmarkMarkerElement(landmark: NetworkLandmark, compact: boolean): HTMLDivElement {
  const accent = LANDMARK_ACCENTS[landmark.kind] ?? LANDMARK_ACCENTS.junction;

  const wrapper = document.createElement("div");
  wrapper.style.pointerEvents = "none";
  wrapper.style.userSelect = "none";
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.gap = "1px";
  wrapper.style.padding = compact ? "2px 6px" : "4px 8px";
  wrapper.style.borderRadius = "6px";
  wrapper.style.background = "rgba(8, 11, 17, 0.88)";
  wrapper.style.border = `1px solid ${accent.border}`;
  wrapper.style.boxShadow = "0 4px 14px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.05)";
  wrapper.style.backdropFilter = "blur(6px)";
  wrapper.style.fontFamily =
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  wrapper.style.whiteSpace = "nowrap";
  wrapper.style.lineHeight = "1.2";

  const titleRow = document.createElement("div");
  titleRow.style.display = "flex";
  titleRow.style.alignItems = "center";
  titleRow.style.gap = "5px";

  const dot = document.createElement("span");
  dot.style.width = compact ? "5px" : "6px";
  dot.style.height = compact ? "5px" : "6px";
  dot.style.borderRadius = "9999px";
  dot.style.backgroundColor = accent.dot;
  dot.style.boxShadow = accent.glow;
  dot.style.flexShrink = "0";

  const label = document.createElement("span");
  label.textContent = compact
    ? (LANDMARK_COMPACT_LABELS[landmark.id] ?? landmark.label)
    : landmark.label;
  label.style.fontSize = compact ? "9.5px" : "10.5px";
  label.style.fontWeight = "700";
  label.style.letterSpacing = "0.02em";
  label.style.color = "#f1f5f9";

  titleRow.appendChild(dot);
  titleRow.appendChild(label);
  wrapper.appendChild(titleRow);

  if (!compact && landmark.sublabel) {
    const sub = document.createElement("div");
    sub.textContent = landmark.sublabel;
    sub.style.fontSize = "9px";
    sub.style.color = "#94a3b8";
    sub.style.paddingLeft = "11px";
    wrapper.appendChild(sub);
  }

  return wrapper;
}

// Mapa base: SATELITAL por defecto (Esri World Imagery, oscurecido para que la fila roja resalte) con nombres de calles.
// `?mapa=oscuro` vuelve al vectorial CARTO Dark Matter. Sin red: fondo oscuro y las capas propias igual se dibujan.
const BASEMAP_STYLE_URL = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";

const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: "raster",
      tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Imágenes © Esri, Maxar, Earthstar Geographics",
    },
    labels: {
      type: "raster",
      tiles: [`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#0a0f18" } },
    {
      id: "satellite",
      type: "raster",
      source: "satellite",
      paint: { "raster-brightness-max": 0.82, "raster-saturation": -0.2, "raster-contrast": 0.05 },
    },
    { id: "labels", type: "raster", source: "labels", paint: { "raster-opacity": 0.55 } },
  ],
};

// Respaldo sin red: solo fondo oscuro; las capas propias se agregan igual en "style.load"
const FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "bg", type: "background", paint: { "background-color": "#0a0f18" } }],
};

function wantsDarkBasemap(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("mapa") === "oscuro";
  } catch {
    return false;
  }
}

async function loadBasemapStyle(timeoutMs = 4000): Promise<maplibregl.StyleSpecification> {
  if (!wantsDarkBasemap()) return SATELLITE_STYLE;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(BASEMAP_STYLE_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as maplibregl.StyleSpecification;
    if (!json || json.version !== 8 || !Array.isArray(json.layers)) throw new Error("estilo inválido");
    return json;
  } catch {
    return FALLBACK_STYLE;
  } finally {
    clearTimeout(timer);
  }
}

// Desplazamiento lateral (px) de cada calzada hacia la derecha de su sentido de avance.
// La geometría OSM sigue el sentido del flujo, así que las calzadas opuestas se separan.
const ROAD_OFFSET_STOPS: [number, number][] = [
  [12, 3],
  [13, 4],
  [14, 4.5],
  [16, 7],
  [18, 12],
];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ROAD_OFFSET: any = ["interpolate", ["linear"], ["zoom"], ...ROAD_OFFSET_STOPS.flat()];

function roadOffsetPxAtZoom(zoom: number): number {
  const stops = ROAD_OFFSET_STOPS;
  if (zoom <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [z0, v0] = stops[i];
    const [z1, v1] = stops[i + 1];
    if (zoom <= z1) return v0 + ((zoom - z0) / (z1 - z0)) * (v1 - v0);
  }
  return stops[stops.length - 1][1];
}

// Chevrons: icon-offset se multiplica por icon-size, así que se divide para igualar el desplazamiento en px
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function chevronOffsetExpr(iconSize: number): any {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ...ROAD_OFFSET_STOPS.flatMap(([z, px]) => [z, ["literal", [0, Number((px / iconSize).toFixed(2))]]]),
  ];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Severidad visual del tramo: combina ocupación, cola relativa al largo y caída de velocidad. */
function edgeSeverity(edge: NetworkEdge, st: EdgeFrameState | undefined): number | null {
  if (!st) return null;
  const occ = Number.isFinite(st.occupancy) ? st.occupancy : 0;
  const queueRatio = clamp01((st.queueMeters ?? 0) / Math.max(edge.lengthM, 1));
  const speedDrop =
    st.carsCount + st.trucksCount > 0
      ? clamp01(1 - (st.speedKmh ?? edge.freeFlowKmh) / Math.max(edge.freeFlowKmh, 1)) * 0.9
      : 0;
  return Math.max(occ, queueRatio, speedDrop);
}

function networkBounds(network: NetworkGraph): [[number, number], [number, number]] | null {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  const push = (c: [number, number]) => {
    if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return;
    minLon = Math.min(minLon, c[0]);
    maxLon = Math.max(maxLon, c[0]);
    minLat = Math.min(minLat, c[1]);
    maxLat = Math.max(maxLat, c[1]);
  };
  // Se encuadra el eje Vespucio (troncal, caletera y acceso) más los hitos: ahí se forman las colas.
  // Los ramales largos de Ruta 5 / Autopista Central (norte-sur) pueden salir del cuadro.
  const isAxis = (e: NetworkEdge) => e.corridor !== "enlace_ruta5";
  const axisEdges = network.edges.filter((e) => !e.isProposedRamp && !e.isDetour && isAxis(e));
  const framedEdges = axisEdges.length > 0 ? axisEdges : network.edges;
  for (const e of framedEdges) {
    for (const c of e.coordinates ?? []) push(c);
  }
  for (const lm of network.landmarks) push(lm.coordinates);
  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) return null;
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}

function computeFramedCamera(
  map: maplibregl.Map,
  network: NetworkGraph,
  bearing: number,
  compact: boolean
): { center: [number, number]; zoom: number } {
  const fallback = { center: network.center, zoom: compact ? network.zoom - 0.35 : network.zoom };
  const bounds = networkBounds(network);
  if (!bounds) return fallback;
  try {
    const cam = map.cameraForBounds(bounds, {
      // Margen derecho mayor: la etiqueta del Metro (extremo oriente) se dibuja centrada sobre su punto
      padding: { top: 76, bottom: 52, left: 20, right: 44 },
      bearing,
    });
    if (!cam || !cam.center || typeof cam.zoom !== "number" || !Number.isFinite(cam.zoom)) return fallback;
    const c = maplibregl.LngLat.convert(cam.center);
    return { center: [c.lng, c.lat], zoom: Math.min(cam.zoom, network.zoom) };
  } catch {
    return fallback;
  }
}

function interpolatePolyline(coords: [number, number][], t: number): [number, number] {
  if (coords.length === 0) return [-70.6959, -33.3666];
  if (coords.length === 1) return coords[0];
  const clamped = ((t % 1) + 1) % 1;

  // Compute segment lengths
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const dx = coords[i + 1][0] - coords[i][0];
    const dy = coords[i + 1][1] - coords[i][1];
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    total += len;
  }
  if (total === 0) return coords[0];

  let target = clamped * total;
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? target / segLengths[i] : 0;
      return [
        coords[i][0] + (coords[i + 1][0] - coords[i][0]) * ratio,
        coords[i][1] + (coords[i + 1][1] - coords[i][1]) * ratio,
      ];
    }
    target -= segLengths[i];
  }
  return coords[coords.length - 1];
}

function interpolatePolylineOffset(
  coords: [number, number][],
  t: number,
  offsetMeters: number
): [number, number] {
  if (coords.length < 2 || offsetMeters === 0) return interpolatePolyline(coords, t);
  const clamped = ((t % 1) + 1) % 1;
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const len = Math.hypot(coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1]);
    segLengths.push(len);
    total += len;
  }
  if (total === 0) return coords[0];
  let target = clamped * total;
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const ratio = segLengths[i] > 0 ? target / segLengths[i] : 0;
      const a = coords[i];
      const b = coords[i + 1];
      const lon = a[0] + (b[0] - a[0]) * ratio;
      const lat = a[1] + (b[1] - a[1]) * ratio;
      // Vector del segmento en metros (este, norte) y normal a la derecha (dy, -dx)
      const mPerDegLat = 111_320;
      const mPerDegLon = 111_320 * Math.cos((lat * Math.PI) / 180);
      const dx = (b[0] - a[0]) * mPerDegLon;
      const dy = (b[1] - a[1]) * mPerDegLat;
      const len = Math.hypot(dx, dy);
      if (len === 0) return [lon, lat];
      const nx = dy / len;
      const ny = -dx / len;
      return [lon + (nx * offsetMeters) / mPerDegLon, lat + (ny * offsetMeters) / mPerDegLat];
    }
    target -= segLengths[i];
  }
  return coords[coords.length - 1];
}

function metersPerPixel(zoom: number, lat: number): number {
  return (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * Math.pow(2, zoom));
}

function vehicleOffsetMeters(map: maplibregl.Map): number {
  const zoom = map.getZoom();
  return roadOffsetPxAtZoom(zoom) * metersPerPixel(zoom, map.getCenter().lat);
}

function buildRoadsGeoJSON(
  edges: NetworkEdge[],
  stateById: Map<string, EdgeFrameState>
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {
    type: "FeatureCollection",
    features: edges
      .filter((edge) => {
        if (!Array.isArray(edge.coordinates) || edge.coordinates.length < 2) return false;
        const st = stateById.get(edge.id);
        if (edge.isProposedRamp || edge.isDetour) {
          return Boolean(
            st && (st.carsCount + st.trucksCount > 0 || st.occupancy > 0 || st.underConstruction)
          );
        }
        return true;
      })
      .map((edge) => {
        const st = stateById.get(edge.id);
        const severity = edgeSeverity(edge, st);
        return {
          type: "Feature",
          properties: {
            id: edge.id,
            name: edge.name,
            corridor: edge.corridor,
            hasState: st ? 1 : 0,
            occupancy: st?.occupancy ?? 0,
            severity: severity ?? 0,
            speedKmh: st?.speedKmh ?? edge.freeFlowKmh,
            queueMeters: st?.queueMeters ?? 0,
            carsCount: st?.carsCount ?? 0,
            trucksCount: st?.trucksCount ?? 0,
            underConstruction: st?.underConstruction ? 1 : 0,
            isProposedRamp: edge.isProposedRamp ? 1 : 0,
            isDetour: edge.isDetour ? 1 : 0,
          },
          geometry: {
            type: "LineString",
            coordinates: edge.coordinates,
          },
        };
      }),
  };
}

function buildVehiclesGeoJSON(
  edges: NetworkEdge[],
  stateById: Map<string, EdgeFrameState>,
  phaseOffset: number,
  offsetMeters = 0
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];

  for (const edge of edges) {
    if (!Array.isArray(edge.coordinates) || edge.coordinates.length < 2) continue;
    const st = stateById.get(edge.id);
    if (!st || (st.carsCount <= 0.05 && st.trucksCount <= 0.05)) continue;

    // Render capped number of sharp particles proportional to real vehicle density
    const carDots = st.carsCount > 0.05 ? Math.min(14, Math.max(1, Math.round(st.carsCount / 4))) : 0;
    const truckDots = st.trucksCount > 0.05 ? Math.min(6, Math.max(1, Math.round(st.trucksCount / 3))) : 0;
    const speedFactor = Math.max(0.08, st.speedKmh / 75);

    for (let i = 0; i < carDots; i++) {
      const t = (i / carDots + phaseOffset * speedFactor) % 1;
      features.push({
        type: "Feature",
        properties: { kind: "car", occ: st.occupancy },
        geometry: {
          type: "Point",
          coordinates: interpolatePolylineOffset(edge.coordinates, t, offsetMeters),
        },
      });
    }

    for (let i = 0; i < truckDots; i++) {
      const t = (i / truckDots + 0.13 + phaseOffset * speedFactor * 0.78) % 1;
      features.push({
        type: "Feature",
        properties: { kind: "truck", occ: st.occupancy },
        geometry: {
          type: "Point",
          coordinates: interpolatePolylineOffset(edge.coordinates, t, offsetMeters),
        },
      });
    }
  }

  return { type: "FeatureCollection", features };
}

function buildLandmarksGeoJSON(network: NetworkGraph): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: network.landmarks.map((lm) => ({
      type: "Feature",
      properties: {
        id: lm.id,
        label: lm.label,
        sublabel: lm.sublabel,
        kind: lm.kind,
      },
      geometry: {
        type: "Point",
        coordinates: lm.coordinates,
      },
    })),
  };
}

export function TrafficMapCanvas({
  title,
  badgeText,
  badgeTone,
  network,
  edgeStates,
  isPlaying,
  playbackSpeed,
  syncedCamera,
  onCameraMove,
  compact = false,
  phaseAvgSpeedKmh,
}: TrafficMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const readyRef = useRef(false);
  const syncingRef = useRef(false);
  const phaseRef = useRef(0);
  const lastEmittedCameraRef = useRef<CameraState | null>(null);
  const onCameraMoveRef = useRef(onCameraMove);
  const edgeStatesRef = useRef(edgeStates);
  const playingRef = useRef(isPlaying);
  const speedRef = useRef(playbackSpeed);
  const networkRef = useRef(network);
  const [hoveredRoad, setHoveredRoad] = useState<HoveredRoadState | null>(null);
  const [pinnedRoad, setPinnedRoad] = useState<PinnedRoadState | null>(null);
  const [is3DView, setIs3DView] = useState<boolean>(true);
  const [mapEpoch, setMapEpoch] = useState(0);
  const compactRef = useRef(compact);
  compactRef.current = compact;
  const pinnedRoadRef = useRef<PinnedRoadState | null>(null);

  pinnedRoadRef.current = pinnedRoad;

  const networkSignature = useMemo(() => {
    const firstId = network.edges[0]?.id ?? "";
    const lastId = network.edges[network.edges.length - 1]?.id ?? "";
    return [
      network.scenarioId,
      network.edges.length,
      firstId,
      lastId,
      network.center[0].toFixed(5),
      network.center[1].toFixed(5),
      network.zoom.toFixed(2),
    ].join("|");
  }, [network]);

  const prevNetworkSigRef = useRef(networkSignature);

  onCameraMoveRef.current = onCameraMove;
  edgeStatesRef.current = edgeStates;
  playingRef.current = isPlaying;
  speedRef.current = playbackSpeed;
  networkRef.current = network;

  // Initialize MapLibre once (estilo vectorial remoto con respaldo local si no hay red)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    let createdMap: maplibregl.Map | null = null;

    const initMap = (style: maplibregl.StyleSpecification) => {
      if (!containerRef.current) return;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: network.center,
        zoom: compact ? network.zoom - 0.35 : network.zoom,
        pitch: DEFAULT_PITCH,
        bearing: DEFAULT_BEARING,
        attributionControl: { compact: true },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      mapRef.current = map;

      // Las capas propias se agregan apenas el estilo está parseado ("style.load"), sin esperar
      // los tiles del mapa base: el evento "load" no se dispara mientras haya un tile colgado
      // (wifi lento o portal cautivo) y el mapa quedaba sin calles ni vehículos.
      const initLayers = () => {
        if (readyRef.current || mapRef.current !== map) return;
        readyRef.current = true;
        const stateMap = new Map(edgeStatesRef.current.map((e) => [e.edgeId, e]));

        map.addSource("roads", {
          type: "geojson",
          promoteId: "id",
          data: buildRoadsGeoJSON(networkRef.current.edges, stateMap),
        });

        map.addSource("vehicles", {
          type: "geojson",
          data: buildVehiclesGeoJSON(
            networkRef.current.edges,
            stateMap,
            phaseRef.current,
            vehicleOffsetMeters(map)
          ),
        });

        map.addSource("landmarks", {
          type: "geojson",
          promoteId: "id",
          data: buildLandmarksGeoJSON(networkRef.current),
        });

        // Soft congestion halo
        map.addLayer({
          id: "roads-glow",
          type: "line",
          source: "roads",
          layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "severity"] },
          paint: {
            "line-width": ["interpolate", ["linear"], ["get", "queueMeters"], 0, 6, 1500, 10],
            "line-offset": ROAD_OFFSET,
            "line-blur": 6,
            "line-opacity": 0.36,
            "line-color": [
              "case",
              ["==", ["get", "hasState"], 0],
              "#475569",
              [
                "interpolate",
                ["linear"],
                ["get", "severity"],
                0.15,
                "#10b981",
                0.55,
                "#f59e0b",
                0.82,
                "#ef4444",
              ],
            ],
          },
        });

        // Hovered road subtle luminous highlight
        map.addLayer({
          id: "roads-hover",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "id"], ""],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-width": 12,
            "line-offset": ROAD_OFFSET,
            "line-color": "#e2e8f0",
            "line-blur": 2,
            "line-opacity": 0.45,
          },
        });

        // Pinned road crisp cyan tactical highlight
        map.addLayer({
          id: "roads-pinned",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "id"], ""],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-width": 14,
            "line-offset": ROAD_OFFSET,
            "line-color": "#22d3ee",
            "line-blur": 2.5,
            "line-opacity": 0.65,
          },
        });

        // Dark casing separates parallel dual carriageways cleanly on real OSM geometry
        map.addLayer({
          id: "roads-casing",
          type: "line",
          source: "roads",
          layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "severity"] },
          paint: {
            "line-width": ["interpolate", ["linear"], ["get", "queueMeters"], 0, 4.6, 1500, 7.8],
            "line-offset": ROAD_OFFSET,
            "line-color": "#080b11",
            "line-opacity": 0.85,
          },
        });

        // Main crisp corridor line
        map.addLayer({
          id: "roads-core",
          type: "line",
          source: "roads",
          layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "severity"] },
          paint: {
            // Grosor por cola (m), color por severidad (ocupación, cola relativa y caída de velocidad)
            "line-width": ["interpolate", ["linear"], ["get", "queueMeters"], 0, 2.8, 1500, 6],
            "line-offset": ROAD_OFFSET,
            "line-opacity": 0.96,
            "line-color": [
              "case",
              ["==", ["get", "hasState"], 0],
              "#64748b",
              [
                "interpolate",
                ["linear"],
                ["get", "severity"],
                0.15,
                "#10b981",
                0.52,
                "#f59e0b",
                0.8,
                "#ef4444",
              ],
            ],
          },
        });

        // Proposed ramp cyan outline highlight
        map.addLayer({
          id: "roads-proposed-outline",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "isProposedRamp"], 1],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-width": 11,
            "line-offset": ROAD_OFFSET,
            "line-color": "#06b6d4",
            "line-opacity": 0.35,
          },
        });

        // Construction zone striped warning overlay
        map.addLayer({
          id: "roads-workzone",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "underConstruction"], 1],
          layout: { "line-cap": "butt", "line-join": "round" },
          paint: {
            "line-width": 4,
            "line-offset": ROAD_OFFSET,
            "line-color": "#fbbf24",
            "line-dasharray": [2.2, 1.8],
            "line-opacity": 0.95,
          },
        });

        // Temporary reinforcement detour dashed cyan overlay
        map.addLayer({
          id: "roads-detour",
          type: "line",
          source: "roads",
          filter: ["==", ["get", "isDetour"], 1],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-width": 3,
            "line-offset": ROAD_OFFSET,
            "line-color": "#22d3ee",
            "line-dasharray": [3, 2],
            "line-opacity": 0.9,
          },
        });

        // Invisible wide hit-target layer for responsive hover and click-to-pin inspection
        map.addLayer({
          id: "roads-hit",
          type: "line",
          source: "roads",
          // El tramo más severo queda arriba para que el hover no lo tape la calzada opuesta
          layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "severity"] },
          paint: {
            "line-width": 9,
            "line-offset": ROAD_OFFSET,
            "line-opacity": 0,
          },
        });

        // Runtime directional flow chevrons (no external sprite/glyphs required)
        const baseChevron = createFlowChevronImageData("rgba(248, 250, 252, 0.92)");
        const activeChevron = createFlowChevronImageData("#22d3ee");
        if (baseChevron && !map.hasImage("flow-chevron")) {
          map.addImage("flow-chevron", baseChevron, { pixelRatio: 2 });
        }
        if (activeChevron && !map.hasImage("flow-chevron-active")) {
          map.addImage("flow-chevron-active", activeChevron, { pixelRatio: 2 });
        }

        if (map.hasImage("flow-chevron")) {
          map.addLayer({
            id: "roads-flow-arrows",
            type: "symbol",
            source: "roads",
            layout: {
              "symbol-placement": "line",
              "symbol-spacing": 96,
              "icon-image": "flow-chevron",
              "icon-size": 0.72,
              "icon-offset": chevronOffsetExpr(0.72),
              "icon-rotation-alignment": "map",
              "icon-pitch-alignment": "map",
              "icon-keep-upright": false,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
            paint: {
              "icon-opacity": 0.44,
            },
          });
        }

        if (map.hasImage("flow-chevron-active")) {
          map.addLayer({
            id: "roads-flow-arrows-active",
            type: "symbol",
            source: "roads",
            filter: ["==", ["get", "id"], ""],
            layout: {
              "symbol-placement": "line",
              "symbol-spacing": 52,
              "icon-image": "flow-chevron-active",
              "icon-size": 0.95,
              "icon-offset": chevronOffsetExpr(0.95),
              "icon-rotation-alignment": "map",
              "icon-pitch-alignment": "map",
              "icon-keep-upright": false,
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
            },
            paint: {
              "icon-opacity": 0.96,
            },
          });
        }

        // Live vehicle particles: Cars
        map.addLayer({
          id: "vehicles-cars",
          type: "circle",
          source: "vehicles",
          filter: ["==", ["get", "kind"], "car"],
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 12.5, 1.5, 14, 2.2, 16, 2.9],
            "circle-color": "#e2e8f0",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 12.5, 0.5, 15, 1],
            "circle-stroke-color": "#080b11",
            "circle-opacity": 0.95,
          },
        });

        // Live vehicle particles: Heavy Trucks (El Cortijo logistics!)
        map.addLayer({
          id: "vehicles-trucks",
          type: "circle",
          source: "vehicles",
          filter: ["==", ["get", "kind"], "truck"],
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 12.5, 2.2, 14, 3.1, 16, 4.4],
            "circle-color": "#fbbf24",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 12.5, 0.6, 15, 1.4],
            "circle-stroke-color": "#080b11",
            "circle-opacity": 0.98,
          },
        });

        // Key landmarks pins
        map.addLayer({
          id: "landmarks-dots",
          type: "circle",
          source: "landmarks",
          paint: {
            "circle-radius": 6,
            "circle-color": [
              "match",
              ["get", "kind"],
              "hub",
              "#06b6d4",
              "junction",
              "#38bdf8",
              "gantry",
              "#f59e0b",
              "metro",
              "#a855f7",
              "#64748b",
            ],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#080b11",
          },
        });

        // Atribución plegada (botón "i") para que no quede bajo la leyenda inferior
        map
          .getContainer()
          .querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show")
          ?.classList.remove("maplibregl-compact-show");

        // Mantener las partículas alineadas con la calzada desplazada al cambiar el zoom (también en pausa)
        map.on("zoomend", () => {
          const vSrc = map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined;
          if (!vSrc) return;
          const sm = new Map(edgeStatesRef.current.map((st) => [st.edgeId, st]));
          vSrc.setData(
            buildVehiclesGeoJSON(networkRef.current.edges, sm, phaseRef.current, vehicleOffsetMeters(map))
          );
        });

        // Encuadrar toda la red (incluye el poniente de Vespucio, donde se forma la cola)
        {
          const framed = computeFramedCamera(map, networkRef.current, DEFAULT_BEARING, compactRef.current);
          syncingRef.current = true;
          map.jumpTo({ center: framed.center, zoom: framed.zoom, bearing: DEFAULT_BEARING, pitch: DEFAULT_PITCH });
          syncingRef.current = false;
        }

        map.on("mousemove", "roads-hit", (e) => {
          const feat = e.features?.[0];
          const edgeId = feat?.properties?.id;
          if (!edgeId) return;
          map.getCanvas().style.cursor = "pointer";
          setHoveredRoad({
            edgeId: String(edgeId),
            x: e.point.x,
            y: e.point.y,
          });
        });

        map.on("mouseleave", "roads-hit", () => {
          map.getCanvas().style.cursor = "";
          setHoveredRoad(null);
        });

        map.on("click", (e) => {
          const hits = map.getLayer("roads-hit")
            ? map.queryRenderedFeatures(e.point, { layers: ["roads-hit"] })
            : [];
          const feat = hits[0];
          const edgeId = feat?.properties?.id ? String(feat.properties.id) : null;
          if (edgeId) {
            setPinnedRoad((prev) =>
              prev?.edgeId === edgeId
                ? null
                : {
                    edgeId,
                    lngLat: [e.lngLat.lng, e.lngLat.lat],
                    x: e.point.x,
                    y: e.point.y,
                  }
            );
          } else {
            setPinnedRoad(null);
          }
        });
      };
      map.once("style.load", initLayers);
      map.once("load", initLayers); // respaldo idempotente

      // Los tiles del mapa base que fallan (sin red) no deben llenar la consola
      map.on("error", (e) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const err = (e as any)?.error;
        const msg = String(err?.url ?? err?.message ?? "");
        if (/cartocdn|arcgisonline|Failed to fetch|AJAXError/i.test(msg)) return;
        console.warn(err ?? e);
      });

      map.on("dragstart", () => {
        setHoveredRoad(null);
      });

      map.on("pitchend", () => {
        setIs3DView(map.getPitch() > 8);
      });

      map.on("move", () => {
        const pinned = pinnedRoadRef.current;
        if (pinned) {
          const pt = map.project(pinned.lngLat);
          if (Math.abs(pt.x - pinned.x) >= 0.5 || Math.abs(pt.y - pinned.y) >= 0.5) {
            setPinnedRoad((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));
          }
        }

        const cb = onCameraMoveRef.current;
        if (syncingRef.current || !cb) return;
        const c = map.getCenter();
        const nextCam: CameraState = {
          center: [c.lng, c.lat],
          zoom: map.getZoom(),
          bearing: map.getBearing(),
          pitch: map.getPitch(),
        };
        lastEmittedCameraRef.current = nextCam;
        cb(nextCam);
      });

      createdMap = map;
      setMapEpoch((n) => n + 1);
    };

    void loadBasemapStyle().then((style) => {
      if (cancelled || mapRef.current) return;
      initMap(style);
    });

    return () => {
      cancelled = true;
      readyRef.current = false;
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      createdMap?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render dark tactical HUD HTML markers for network landmarks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = network.landmarks.map((lm) => {
      const accent = LANDMARK_ACCENTS[lm.kind] ?? LANDMARK_ACCENTS.junction;
      const el = createLandmarkMarkerElement(lm, compact);
      return new maplibregl.Marker({
        element: el,
        anchor: accent.anchor,
        offset: accent.offset,
      })
        .setLngLat(lm.coordinates)
        .addTo(map);
    });

    return () => {
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
    };
  }, [network, compact, mapEpoch]);

  // Update hovered, pinned, and active flow-chevron highlight layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const hoverId = hoveredRoad?.edgeId ?? "";
    const pinnedId = pinnedRoad?.edgeId ?? "";
    const activeArrowId = pinnedId || hoverId;

    if (map.getLayer("roads-hover")) {
      map.setFilter("roads-hover", ["==", ["get", "id"], hoverId !== pinnedId ? hoverId : ""]);
    }
    if (map.getLayer("roads-pinned")) {
      map.setFilter("roads-pinned", ["==", ["get", "id"], pinnedId]);
    }
    if (map.getLayer("roads-flow-arrows-active")) {
      map.setFilter("roads-flow-arrows-active", ["==", ["get", "id"], activeArrowId]);
    }
  }, [hoveredRoad?.edgeId, pinnedRoad?.edgeId]);

  // Allow Escape key to release a pinned road tooltip quickly
  useEffect(() => {
    if (!pinnedRoad) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinnedRoad(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pinnedRoad]);

  // Sync camera from peer split-screen map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !syncedCamera || syncedCamera === lastEmittedCameraRef.current) return;
    syncingRef.current = true;
    map.jumpTo({
      center: syncedCamera.center,
      zoom: syncedCamera.zoom,
      bearing: syncedCamera.bearing,
      pitch: syncedCamera.pitch,
    });
    setIs3DView(syncedCamera.pitch > 8);
    if (pinnedRoadRef.current) {
      const pt = map.project(pinnedRoadRef.current.lngLat);
      setPinnedRoad((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));
    }
    syncingRef.current = false;
  }, [syncedCamera]);

  // Update road, vehicle, and landmark GeoJSON sources whenever frame or network changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const stateMap = new Map(edgeStates.map((e) => [e.edgeId, e]));

    const roadsSrc = map.getSource("roads") as maplibregl.GeoJSONSource | undefined;
    if (roadsSrc) {
      roadsSrc.setData(buildRoadsGeoJSON(network.edges, stateMap));
    }

    const vehiclesSrc = map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined;
    if (vehiclesSrc) {
      vehiclesSrc.setData(
        buildVehiclesGeoJSON(network.edges, stateMap, phaseRef.current, vehicleOffsetMeters(map))
      );
    }

    const landmarksSrc = map.getSource("landmarks") as maplibregl.GeoJSONSource | undefined;
    if (landmarksSrc) {
      landmarksSrc.setData(buildLandmarksGeoJSON(network));
    }
  }, [edgeStates, network]);

  // Smoothly re-frame map and clear stale hover when network topology changes (e.g. fallback -> OSM)
  useEffect(() => {
    if (networkSignature === prevNetworkSigRef.current) return;
    prevNetworkSigRef.current = networkSignature;

    setHoveredRoad(null);
    setPinnedRoad(null);
    const map = mapRef.current;
    if (!map) return;

    map.getCanvas().style.cursor = "";
    if (readyRef.current) {
      if (map.getLayer("roads-hover")) {
        map.setFilter("roads-hover", ["==", ["get", "id"], ""]);
      }
      if (map.getLayer("roads-pinned")) {
        map.setFilter("roads-pinned", ["==", ["get", "id"], ""]);
      }
      if (map.getLayer("roads-flow-arrows-active")) {
        map.setFilter("roads-flow-arrows-active", ["==", ["get", "id"], ""]);
      }
    }

    // Suppress peer-sync echo while both split-screen instances re-frame to the same new network
    syncingRef.current = true;
    let releaseTimer = 0;
    const releaseSync = () => {
      syncingRef.current = false;
      if (releaseTimer) {
        window.clearTimeout(releaseTimer);
        releaseTimer = 0;
      }
    };
    map.once("moveend", releaseSync);
    releaseTimer = window.setTimeout(releaseSync, 750);
    const framed = computeFramedCamera(map, network, DEFAULT_BEARING, compact);
    map.easeTo({
      center: framed.center,
      zoom: framed.zoom,
      bearing: DEFAULT_BEARING,
      pitch: DEFAULT_PITCH,
      duration: 600,
    });

    return () => {
      map.off("moveend", releaseSync);
      releaseSync();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkSignature]);

  // Reencuadrar al pasar de vista única a split (o al revés): cambia el ancho del contenedor
  const prevCompactRef = useRef(compact);
  useEffect(() => {
    if (prevCompactRef.current === compact) return;
    prevCompactRef.current = compact;
    const map = mapRef.current;
    if (!map) return;
    const raf = requestAnimationFrame(() => {
      map.resize();
      const keep2D = map.getPitch() < 15;
      const bearing = keep2D ? 0 : DEFAULT_BEARING;
      const framed = computeFramedCamera(map, networkRef.current, bearing, compact);
      syncingRef.current = true;
      map.jumpTo({ center: framed.center, zoom: framed.zoom, bearing, pitch: map.getPitch() });
      syncingRef.current = false;
    });
    return () => cancelAnimationFrame(raf);
  }, [compact]);

  // Smooth 30-60fps particle animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (playingRef.current) {
        phaseRef.current = (phaseRef.current + dt * 0.14 * speedRef.current) % 1;
        const map = mapRef.current;
        if (map && readyRef.current) {
          const vSrc = map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined;
          if (vSrc) {
            const stateMap = new Map(edgeStatesRef.current.map((e) => [e.edgeId, e]));
            vSrc.setData(
              buildVehiclesGeoJSON(
                networkRef.current.edges,
                stateMap,
                phaseRef.current,
                vehicleOffsetMeters(map)
              )
            );
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleTogglePitch = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const go3D = map.getPitch() < 15;
    setIs3DView(go3D);
    map.easeTo({
      pitch: go3D ? PITCH_3D : PITCH_2D,
      bearing: go3D ? DEFAULT_BEARING : 0,
      duration: 520,
    });
  }, []);

  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    setHoveredRoad(null);
    const keep2D = map.getPitch() < 15;
    const bearing = keep2D ? 0 : DEFAULT_BEARING;
    const framed = computeFramedCamera(map, network, bearing, compact);
    map.easeTo({
      center: framed.center,
      zoom: framed.zoom,
      bearing,
      pitch: keep2D ? PITCH_2D : DEFAULT_PITCH,
      duration: 500,
    });
  }, [network, compact]);

  const activeRoad = pinnedRoad ?? hoveredRoad;
  const isRoadPinned = Boolean(pinnedRoad);

  const inspectedRoadDetail = useMemo(() => {
    if (!activeRoad) return null;
    const edge = network.edges.find((e) => e.id === activeRoad.edgeId);
    if (!edge) return null;
    const st = edgeStates.find((s) => s.edgeId === activeRoad.edgeId);
    if ((edge.isProposedRamp || edge.isDetour) && (!st || (st.carsCount + st.trucksCount <= 0 && st.occupancy <= 0 && !st.underConstruction))) {
      return null;
    }
    const severity = edgeSeverity(edge, st);
    return {
      edge,
      hasState: Boolean(st),
      occupancyPct: st ? Math.round(st.occupancy * 100) : null,
      severityPct: severity === null ? null : Math.round(severity * 100),
      speedKmh: st ? Math.round(st.speedKmh) : null,
      queueMeters: Math.round(st?.queueMeters ?? 0),
      carsCount: Math.round(st?.carsCount ?? 0),
      trucksCount: Math.round(st?.trucksCount ?? 0),
      underConstruction: Boolean(st?.underConstruction),
      x: activeRoad.x,
      y: activeRoad.y,
    };
  }, [activeRoad, network.edges, edgeStates]);

  const tooltipPosition = useMemo(() => {
    if (!inspectedRoadDetail) return null;
    const tooltipW = 248;
    const tooltipH = inspectedRoadDetail.underConstruction ? 196 : 172;
    const cw = containerRef.current?.clientWidth ?? 600;
    const ch = containerRef.current?.clientHeight ?? 400;

    let left = inspectedRoadDetail.x + 14;
    if (left + tooltipW > cw - 8) {
      left = Math.max(8, inspectedRoadDetail.x - tooltipW - 14);
    }

    let top = inspectedRoadDetail.y - 18;
    if (top + tooltipH > ch - 8) {
      top = Math.max(8, ch - tooltipH - 8);
    }
    top = Math.max(8, top);

    return { left, top };
  }, [inspectedRoadDetail]);

  const hasWorkzone = edgeStates.some((e) => e.underConstruction);
  // Velocidad del instante ponderada por vehículos en cada tramo (null si el cuadro no trae vehículos)
  const instantSpeed = useMemo(() => {
    let sumW = 0;
    let sumVW = 0;
    for (const e of edgeStates) {
      const w = e.carsCount + e.trucksCount;
      if (!(w > 0) || !Number.isFinite(e.speedKmh)) continue;
      sumW += w;
      sumVW += e.speedKmh * w;
    }
    return sumW > 0 ? Math.round(sumVW / sumW) : null;
  }, [edgeStates]);
  const hasPhaseSpeed = typeof phaseAvgSpeedKmh === "number" && Number.isFinite(phaseAvgSpeedKmh);
  const instantSpeedText = instantSpeed === null ? "—" : `${instantSpeed} km/h`;

  const badgeStyles: Record<TrafficMapCanvasProps["badgeTone"], string> = {
    neutral: "border-slate-700 bg-slate-900/90 text-slate-200",
    red: "border-red-500/50 bg-red-950/90 text-red-200",
    amber: "border-amber-500/50 bg-amber-950/90 text-amber-200",
    emerald: "border-emerald-500/50 bg-emerald-950/90 text-emerald-200",
    cyan: "border-cyan-500/50 bg-cyan-950/90 text-cyan-200",
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-xl border border-slate-800/90 bg-[#0a0f18]"
      onMouseLeave={() => setHoveredRoad(null)}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top HUD overlay */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2">
        <div className="min-w-0 rounded-lg border border-slate-800/90 bg-[#080b11]/88 px-3 py-2 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
              {title}
            </span>
          </div>
          <div className={`mt-1 flex gap-1.5 ${compact ? "flex-col items-start" : "items-center"}`}>
            <span
              title={badgeText}
              className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 font-mono font-semibold ${
                compact ? "max-w-[190px] truncate text-[10px]" : "text-[11px]"
              } ${badgeStyles[badgeTone]}`}
            >
              {badgeText}
            </span>
            {hasWorkzone && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                FAENA ACTIVA
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div
            className="pointer-events-auto rounded-lg border border-slate-800/90 bg-[#080b11]/88 px-2.5 py-1.5 text-right font-mono backdrop-blur-md"
            title={
              hasPhaseSpeed
                ? "Media horaria: KPI del motor de tráfico para esta fase. Instante: velocidad de los tramos ponderada por vehículos en este cuadro."
                : "Velocidad de los tramos ponderada por vehículos en este cuadro."
            }
          >
            {hasPhaseSpeed ? (
              <>
                <div className="text-[10px] text-slate-400">VEL. MEDIA (HORA)</div>
                <div className="text-sm font-bold text-slate-100">
                  {(phaseAvgSpeedKmh as number).toFixed(1).replace(".", ",")} km/h
                </div>
                <div className="text-[9px] text-slate-500">instante: {instantSpeedText}</div>
              </>
            ) : (
              <>
                <div className="text-[10px] text-slate-400">VEL. TRAMOS (INSTANTE)</div>
                <div className="text-sm font-bold text-slate-100">{instantSpeedText}</div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePitch}
              title={
                is3DView
                  ? "Cambiar a planta cenital 2D (pitch 0°)"
                  : "Cambiar a perspectiva táctica 3D (pitch 42°)"
              }
              aria-label="Alternar vista 2D y 3D"
              aria-pressed={is3DView}
              className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-slate-800/90 bg-[#080b11]/85 px-2 py-1 font-mono text-[10px] font-medium text-slate-400 backdrop-blur-md transition-colors hover:border-cyan-500/60 hover:bg-slate-900/95 hover:text-cyan-200 active:scale-[0.98]"
            >
              <span className={!is3DView ? "font-bold text-cyan-300" : "text-slate-500"}>2D</span>
              <span className="text-slate-600">/</span>
              <span className={is3DView ? "font-bold text-cyan-300" : "text-slate-500"}>3D</span>
            </button>

            <button
              type="button"
              onClick={handleRecenter}
              title="Centrar vista en el nudo El Cortijo"
              aria-label="Centrar mapa"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-slate-800/90 bg-[#080b11]/85 px-2 py-1 font-mono text-[10px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-cyan-500/60 hover:bg-slate-900/95 hover:text-cyan-200 active:scale-[0.98]"
            >
              <Crosshair className="h-3 w-3 text-cyan-400" />
              Centrar
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Road Segment Hover / Pinned Tooltip */}
      {inspectedRoadDetail && tooltipPosition && (
        <div
          className={`absolute z-20 w-[248px] rounded-lg border bg-[#080b11]/95 p-2.5 font-mono shadow-2xl backdrop-blur-md ${
            isRoadPinned
              ? "pointer-events-auto border-cyan-500/70 shadow-cyan-950/50"
              : "pointer-events-none border-slate-700/90"
          }`}
          style={{ left: tooltipPosition.left, top: tooltipPosition.top }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-slate-400">
                <span className="truncate">{CORRIDOR_LABELS[inspectedRoadDetail.edge.corridor]}</span>
                {isRoadPinned && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-cyan-500/50 bg-cyan-500/15 px-1 py-[1px] text-[8.5px] font-bold tracking-wider text-cyan-300">
                    <Pin className="h-2.5 w-2.5" />
                    FIJADO
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold leading-snug text-slate-100">
                {inspectedRoadDetail.edge.name}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {inspectedRoadDetail.underConstruction && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                  EN OBRA
                </span>
              )}
              {isRoadPinned && (
                <button
                  type="button"
                  onClick={() => setPinnedRoad(null)}
                  title="Soltar tramo fijado"
                  aria-label="Cerrar inspección de tramo"
                  className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-700/80 bg-slate-900/90 text-slate-400 transition-colors hover:border-cyan-500/60 hover:text-cyan-200"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Occupancy bar: el % es la ocupación; el color usa la misma severidad que el mapa */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400">OCUPACIÓN</span>
              <span
                className={
                  inspectedRoadDetail.severityPct === null
                    ? "font-bold text-slate-400"
                    : inspectedRoadDetail.severityPct >= 80
                      ? "font-bold text-red-400"
                      : inspectedRoadDetail.severityPct >= 52
                        ? "font-bold text-amber-400"
                        : "font-bold text-emerald-400"
                }
              >
                {inspectedRoadDetail.occupancyPct === null ? "sin dato" : `${inspectedRoadDetail.occupancyPct}%`}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={
                  inspectedRoadDetail.severityPct === null
                    ? "h-full rounded-full bg-slate-600"
                    : inspectedRoadDetail.severityPct >= 80
                      ? "h-full rounded-full bg-red-500"
                      : inspectedRoadDetail.severityPct >= 52
                        ? "h-full rounded-full bg-amber-500"
                        : "h-full rounded-full bg-emerald-500"
                }
                style={{
                  width: `${Math.min(100, Math.max(4, inspectedRoadDetail.occupancyPct ?? 0))}%`,
                }}
              />
            </div>
          </div>

          {/* Telemetry metrics grid */}
          <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-slate-800/90 pt-2 text-[10px]">
            <div className="rounded bg-slate-900/75 px-2 py-1">
              <div className="text-[9px] text-slate-400">VELOCIDAD</div>
              <div className="font-bold text-slate-100">
                {inspectedRoadDetail.speedKmh === null ? "sin dato" : `${inspectedRoadDetail.speedKmh} km/h`}
              </div>
            </div>
            <div className="rounded bg-slate-900/75 px-2 py-1">
              <div className="text-[9px] text-slate-400">COLA</div>
              <div className="font-bold text-slate-100">
                {inspectedRoadDetail.hasState
                  ? `${inspectedRoadDetail.queueMeters.toLocaleString("es-CL")} m`
                  : "sin dato"}
              </div>
            </div>
            <div className="flex items-center justify-between rounded bg-slate-900/75 px-2 py-1">
              <span className="inline-flex items-center gap-1 text-[9px] text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-200" />
                AUTOS
              </span>
              <span className="font-bold text-slate-100">{inspectedRoadDetail.carsCount}</span>
            </div>
            <div className="flex items-center justify-between rounded bg-slate-900/75 px-2 py-1">
              <span className="inline-flex items-center gap-1 text-[9px] text-slate-400">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                CAMIONES
              </span>
              <span className="font-bold text-amber-300">{inspectedRoadDetail.trucksCount}</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between border-t border-slate-800/70 pt-1 text-[9px] text-slate-500">
            <span>{isRoadPinned ? "Clic fuera o Esc para soltar" : "Clic en tramo para fijar"}</span>
            <span className="text-cyan-400/80">→ sentido flujo</span>
          </div>
        </div>
      )}

      {/* Bottom Legend HUD */}
      <div
        className={`pointer-events-none absolute bottom-3 left-3 right-12 z-10 flex w-fit max-w-[calc(100%-3.75rem)] items-center rounded-lg border border-slate-800/80 bg-[#080b11]/85 px-2.5 py-1.5 font-mono text-slate-300 backdrop-blur-md ${
          compact ? "gap-2 whitespace-nowrap text-[9px]" : "flex-wrap gap-3 text-[10px]"
        }`}
        title="Color: severidad (ocupación, cola y caída de velocidad). Grosor: largo de la cola."
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Fluido
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Denso
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" /> {compact ? "Cola" : "Cola / Spillback"}
        </span>
        <span className={`inline-flex items-center gap-1.5 border-l border-slate-700 ${compact ? "pl-1.5" : "pl-2"}`}>
          <span className="h-2 w-2 rounded-full bg-slate-200" /> Autos
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Camiones
        </span>
      </div>
    </div>
  );
}
