"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { SectorInfoCard, type InfoTarget, type SectorData } from "@/components/SectorInfoCard";
import { getApiBaseUrl } from "@/lib/api";
import { Crosshair, Pin, X } from "lucide-react";
import {
  CorridorId,
  EdgeFrameState,
  NetworkEdge,
  NetworkGraph,
  NetworkLandmark,
} from "@/types/contract";

export interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

/** Imperative camera sync bus between split-screen maps (zero React re-renders during drag/zoom). */
export class CameraSyncBus {
  private listeners = new Set<(cam: CameraState, sender: symbol) => void>();
  subscribe(fn: (cam: CameraState, sender: symbol) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  emit(cam: CameraState, sender: symbol): void {
    this.listeners.forEach((fn) => fn(cam, sender));
  }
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
  cameraBus?: CameraSyncBus | null;
  compact?: boolean;
  projectorMode?: boolean;
  showLegend?: boolean;
  showControls?: boolean;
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

function createFlowChevronImageData(fillColor: string, haloColor: string): ImageData | null {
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

  const drawChevron = () => {
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(17, 12);
    ctx.lineTo(7, 19);
  };

  drawChevron();
  ctx.strokeStyle = haloColor;
  ctx.lineWidth = 5.2;
  ctx.stroke();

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
  portico_p8: "TAG P8",
  metro_libertadores: "Metro Libertadores",
};

const LANDMARK_ACCENTS: Record<
  NetworkLandmark["kind"],
  { dotDark: string; dotLight: string; anchor: maplibregl.PositionAnchor; offset: [number, number] }
> = {
  hub: {
    dotDark: "#38bdf8",
    dotLight: "#0284c7",
    anchor: "top",
    offset: [0, 8],
  },
  junction: {
    dotDark: "#94a3b8",
    dotLight: "#334155",
    anchor: "bottom",
    offset: [0, -8],
  },
  gantry: {
    dotDark: "#f59e0b",
    dotLight: "#b45309",
    anchor: "bottom",
    offset: [0, -8],
  },
  metro: {
    dotDark: "#a78bfa",
    dotLight: "#6d28d9",
    anchor: "top",
    offset: [0, 8],
  },
  workzone: {
    dotDark: "#f59e0b",
    dotLight: "#b45309",
    anchor: "bottom",
    offset: [0, -8],
  },
};

function createLandmarkMarkerElement(
  landmark: NetworkLandmark,
  compact: boolean,
  projectorMode: boolean
): HTMLDivElement {
  const accent = LANDMARK_ACCENTS[landmark.kind] ?? LANDMARK_ACCENTS.junction;

  const wrapper = document.createElement("div");
  wrapper.style.pointerEvents = "none";
  wrapper.style.userSelect = "none";
  wrapper.style.display = "inline-flex";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "4px";
  wrapper.style.padding = compact ? "1.5px 5px" : "2px 6px";
  wrapper.style.borderRadius = "4px";
  wrapper.style.background = projectorMode ? "rgba(255, 255, 255, 0.9)" : "rgba(18, 20, 23, 0.84)";
  wrapper.style.border = projectorMode ? "1px solid rgba(203, 213, 225, 0.9)" : "1px solid rgba(34, 38, 44, 0.95)";
  wrapper.style.boxShadow = projectorMode
    ? "0 1px 4px rgba(15, 23, 42, 0.1)"
    : "0 1px 6px rgba(0, 0, 0, 0.35)";
  wrapper.style.backdropFilter = "blur(3px)";
  wrapper.style.fontFamily =
    'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  wrapper.style.whiteSpace = "nowrap";
  wrapper.style.lineHeight = "1.15";

  const dot = document.createElement("span");
  dot.style.width = "4.5px";
  dot.style.height = "4.5px";
  dot.style.borderRadius = "9999px";
  dot.style.backgroundColor = projectorMode ? accent.dotLight : accent.dotDark;
  dot.style.flexShrink = "0";

  const label = document.createElement("span");
  label.textContent = LANDMARK_COMPACT_LABELS[landmark.id] ?? landmark.label;
  label.style.fontSize = compact ? "9px" : "9.5px";
  label.style.fontWeight = "500";
  label.style.color = projectorMode ? "#0f172a" : "#e5e7eb";

  wrapper.appendChild(dot);
  wrapper.appendChild(label);

  return wrapper;
}


let sectorPromise: Promise<SectorData | null> | null = null;
/** /api/sector (polígono OSM del sector, sitio del mall y fichas). Respaldo: /mock/sector.json precalculado. */
function loadSectorData(): Promise<SectorData | null> {
  if (!sectorPromise) {
    sectorPromise = (async () => {
      for (const url of [`${getApiBaseUrl()}/api/sector`, "/mock/sector.json"]) {
        try {
          const ctl = new AbortController();
          const t = setTimeout(() => ctl.abort(), 6000);
          const r = await fetch(url, { signal: ctl.signal });
          clearTimeout(t);
          if (r.ok) return (await r.json()) as SectorData;
        } catch {
          /* siguiente fuente */
        }
      }
      return null;
    })();
  }
  return sectorPromise;
}

/** Si el punto tocado quedaría bajo la ficha (anclada a la derecha), desplaza el mapa para dejarlo a la vista. */
function revealUnderCard(map: maplibregl.Map, pt: { x: number; y: number }) {
  const w = map.getCanvas().clientWidth;
  const cardW = Math.min(w * 0.92, 340) + 20; // ficha + margen
  const free = w - cardW;
  if (free < 80 || pt.x < free - 20) return; // ya visible, o el mapa es demasiado angosto
  map.panBy([pt.x - free / 2, 0], { duration: 450 });
}

const CARTO_API_KEY = (process.env.NEXT_PUBLIC_CARTO_API_KEY || "").trim();

function cartoTileUrl(sub: "a" | "b" | "c", theme: "dark_all" | "light_all"): string {
  const base = `https://${sub}.basemaps.cartocdn.com/${theme}/{z}/{x}/{y}@2x.png`;
  return CARTO_API_KEY ? `${base}?key=${encodeURIComponent(CARTO_API_KEY)}` : base;
}

// Mapa base por defecto: SATELITAL (Esri World Imagery, oscurecido para que la fila roja resalte) + nombres de vías.
// Modo proyector: Esri Canvas gris claro (sin API key). `?mapa=oscuro`: Esri Canvas gris oscuro.
// Si hay NEXT_PUBLIC_CARTO_API_KEY se usa CARTO (con key no aparece la marca "API KEY REQUIRED").
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";

function wantsDarkBasemap(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("mapa") === "oscuro";
  } catch {
    return false;
  }
}

function buildDualBasemapStyle(initialProjectorMode: boolean): maplibregl.StyleSpecification {
  const dark = wantsDarkBasemap();
  return {
    version: 8,
    sources: {
      satellite: {
        type: "raster",
        tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Imágenes © Esri, Maxar, Earthstar Geographics",
      },
      satelliteLabels: {
        type: "raster",
        tiles: [`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`],
        tileSize: 256,
        maxzoom: 19,
      },
      cartoDark: CARTO_API_KEY
        ? {
            type: "raster",
            tiles: [cartoTileUrl("a", "dark_all"), cartoTileUrl("b", "dark_all"), cartoTileUrl("c", "dark_all")],
            tileSize: 256,
            minzoom: 0,
            maxzoom: 19,
            attribution: "© OpenStreetMap · © CARTO",
          }
        : {
            type: "raster",
            tiles: [`${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`],
            tileSize: 256,
            minzoom: 0,
            maxzoom: 16, // Canvas solo tiene teselas nativas hasta ~z16: MapLibre sobre-amplía
            attribution: "Mapa base © Esri, HERE, Garmin, © OpenStreetMap",
          },
      cartoLight: CARTO_API_KEY
        ? {
            type: "raster",
            tiles: [cartoTileUrl("a", "light_all"), cartoTileUrl("b", "light_all"), cartoTileUrl("c", "light_all")],
            tileSize: 256,
            minzoom: 0,
            maxzoom: 19,
            attribution: "© OpenStreetMap · © CARTO",
          }
        : {
            type: "raster",
            tiles: [`${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`],
            tileSize: 256,
            minzoom: 0,
            maxzoom: 16,
            attribution: "Mapa base © Esri, HERE, Garmin, © OpenStreetMap",
          },
    },
    layers: [
      { id: "basemap-bg", type: "background", paint: { "background-color": "#0a0f18" } },
      {
        id: "satellite-base",
        type: "raster",
        source: "satellite",
        layout: { visibility: initialProjectorMode || dark ? "none" : "visible" },
        paint: { "raster-brightness-max": 0.82, "raster-saturation": -0.2, "raster-contrast": 0.05 },
      },
      {
        id: "satellite-labels",
        type: "raster",
        source: "satelliteLabels",
        layout: { visibility: initialProjectorMode || dark ? "none" : "visible" },
        paint: { "raster-opacity": 0.55 },
      },
      {
        id: "carto-dark-base",
        type: "raster",
        source: "cartoDark",
        layout: {
          visibility: !initialProjectorMode && dark ? "visible" : "none",
        },
        paint: {
          "raster-opacity": 0.9,
          "raster-contrast": 0.06,
        },
      },
      {
        id: "carto-light-base",
        type: "raster",
        source: "cartoLight",
        layout: {
          visibility: initialProjectorMode ? "visible" : "none",
        },
        paint: {
          "raster-opacity": 0.96,
          "raster-contrast": 0.1,
        },
      },
    ],
  };
}

function applyMapTheme(map: maplibregl.Map, projectorMode: boolean) {
  const dark = wantsDarkBasemap();
  for (const id of ["satellite-base", "satellite-labels"]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", projectorMode || dark ? "none" : "visible");
  }
  if (map.getLayer("carto-dark-base")) {
    map.setLayoutProperty("carto-dark-base", "visibility", !projectorMode && dark ? "visible" : "none");
  }
  if (map.getLayer("carto-light-base")) {
    map.setLayoutProperty("carto-light-base", "visibility", projectorMode ? "visible" : "none");
  }

  const roadColorExpr: maplibregl.ExpressionSpecification = projectorMode
    ? ["interpolate", ["linear"], ["get", "visualLoad"], 0.18, "#059669", 0.52, "#d97706", 0.76, "#dc2626"]
    : ["interpolate", ["linear"], ["get", "visualLoad"], 0.18, "#10b981", 0.52, "#f59e0b", 0.76, "#ef4444"];

  const roadOpacityExpr: maplibregl.ExpressionSpecification = projectorMode
    ? ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 0.84, 0.72, 1.0]
    : ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 0.78, 0.72, 0.98];

  const glowOpacityExpr: maplibregl.ExpressionSpecification = projectorMode
    ? ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 0, 0.8, 0.16]
    : ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 0, 0.8, 0.24];

  if (map.getLayer("roads-glow")) {
    map.setPaintProperty("roads-glow", "line-opacity", glowOpacityExpr);
    map.setPaintProperty("roads-glow", "line-color", roadColorExpr);
  }
  if (map.getLayer("roads-hover")) {
    map.setPaintProperty("roads-hover", "line-color", projectorMode ? "#0f172a" : "#e5e7eb");
    map.setPaintProperty("roads-hover", "line-opacity", projectorMode ? 0.3 : 0.35);
    map.setPaintProperty("roads-hover", "line-width", projectorMode ? 13 : 11);
  }
  if (map.getLayer("roads-pinned")) {
    map.setPaintProperty("roads-pinned", "line-color", projectorMode ? "#0284c7" : "#38bdf8");
    map.setPaintProperty("roads-pinned", "line-opacity", projectorMode ? 0.45 : 0.5);
    map.setPaintProperty("roads-pinned", "line-width", projectorMode ? 15 : 13);
  }
  if (map.getLayer("roads-casing")) {
    map.setPaintProperty("roads-casing", "line-color", projectorMode ? "#ffffff" : "#0b0c0e");
    map.setPaintProperty("roads-casing", "line-opacity", projectorMode ? 0.96 : 0.92);
    map.setPaintProperty(
      "roads-casing",
      "line-width",
      projectorMode
        ? ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 5.8, 0.85, 11.0]
        : ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 4.4, 0.85, 8.6]
    );
  }
  if (map.getLayer("roads-core")) {
    map.setPaintProperty("roads-core", "line-color", roadColorExpr);
    map.setPaintProperty("roads-core", "line-opacity", roadOpacityExpr);
    map.setPaintProperty(
      "roads-core",
      "line-width",
      projectorMode
        ? ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 3.2, 0.85, 7.8]
        : ["interpolate", ["linear"], ["get", "visualLoad"], 0.15, 2.4, 0.85, 6.2]
    );
  }
  if (map.getLayer("roads-proposed-outline")) {
    map.setPaintProperty("roads-proposed-outline", "line-color", projectorMode ? "#0284c7" : "#38bdf8");
    map.setPaintProperty("roads-proposed-outline", "line-opacity", projectorMode ? 0.32 : 0.24);
    map.setPaintProperty("roads-proposed-outline", "line-width", projectorMode ? 12 : 10);
  }
  if (map.getLayer("roads-workzone")) {
    map.setPaintProperty("roads-workzone", "line-color", projectorMode ? "#b45309" : "#f59e0b");
    map.setPaintProperty("roads-workzone", "line-width", projectorMode ? 4.5 : 3.5);
  }
  if (map.getLayer("roads-detour")) {
    map.setPaintProperty("roads-detour", "line-color", projectorMode ? "#0284c7" : "#38bdf8");
    map.setPaintProperty("roads-detour", "line-width", projectorMode ? 3.8 : 3);
  }
  if (map.getLayer("roads-flow-arrows")) {
    const img = projectorMode ? "flow-chevron-light" : "flow-chevron-dark";
    if (map.hasImage(img)) {
      map.setLayoutProperty("roads-flow-arrows", "icon-image", img);
    }
    map.setPaintProperty("roads-flow-arrows", "icon-opacity", projectorMode ? 0.62 : 0.42);
  }
  if (map.getLayer("roads-flow-arrows-active")) {
    const img = projectorMode ? "flow-chevron-active-light" : "flow-chevron-active-dark";
    if (map.hasImage(img)) {
      map.setLayoutProperty("roads-flow-arrows-active", "icon-image", img);
    }
  }
  if (map.getLayer("vehicles-cars")) {
    map.setPaintProperty("vehicles-cars", "circle-radius", projectorMode ? 3.2 : 2.6);
    map.setPaintProperty("vehicles-cars", "circle-color", projectorMode ? "#0f172a" : "#e5e7eb");
    map.setPaintProperty("vehicles-cars", "circle-stroke-color", projectorMode ? "#ffffff" : "#0b0c0e");
  }
  if (map.getLayer("vehicles-trucks")) {
    map.setPaintProperty("vehicles-trucks", "circle-radius", projectorMode ? 4.8 : 4.2);
    map.setPaintProperty("vehicles-trucks", "circle-color", projectorMode ? "#b45309" : "#f59e0b");
    map.setPaintProperty("vehicles-trucks", "circle-stroke-color", projectorMode ? "#ffffff" : "#0b0c0e");
  }
  if (map.getLayer("landmarks-dots")) {
    map.setPaintProperty("landmarks-dots", "circle-radius", projectorMode ? 6.5 : 5.5);
    map.setPaintProperty("landmarks-dots", "circle-stroke-color", projectorMode ? "#ffffff" : "#0b0c0e");
    map.setPaintProperty(
      "landmarks-dots",
      "circle-color",
      projectorMode
        ? ["match", ["get", "kind"], "hub", "#0284c7", "junction", "#334155", "gantry", "#b45309", "metro", "#6d28d9", "#475569"]
        : ["match", ["get", "kind"], "hub", "#38bdf8", "junction", "#94a3b8", "gantry", "#f59e0b", "metro", "#a78bfa", "#64748b"]
    );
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

function computeVisualLoad(edge: NetworkEdge, st: EdgeFrameState | undefined): number {
  const occ = st?.occupancy ?? 0.2;
  if (!st) return occ;
  const speedDrop = edge.freeFlowKmh > 0 ? Math.max(0, 1 - st.speedKmh / edge.freeFlowKmh) : 0;
  const queueSignal =
    st.queueMeters >= 80 && speedDrop > 0.35
      ? Math.min(0.92, 0.5 + Math.min(1, st.queueMeters / Math.max(180, edge.lengthM * 0.45)) * 0.42)
      : 0;
  return Math.min(1, Math.max(occ, speedDrop * 0.85, queueSignal));
}

function buildRoadsGeoJSON(
  edges: NetworkEdge[],
  stateById: Map<string, EdgeFrameState>
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features = edges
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
      const visualLoad = computeVisualLoad(edge, st);
      return {
        type: "Feature" as const,
        properties: {
          id: edge.id,
          name: edge.name,
          corridor: edge.corridor,
          occupancy: st?.occupancy ?? 0.2,
          visualLoad,
          speedKmh: st?.speedKmh ?? edge.freeFlowKmh,
          queueMeters: st?.queueMeters ?? 0,
          carsCount: st?.carsCount ?? 0,
          trucksCount: st?.trucksCount ?? 0,
          underConstruction: st?.underConstruction ? 1 : 0,
          isProposedRamp: edge.isProposedRamp ? 1 : 0,
          isDetour: edge.isDetour ? 1 : 0,
        },
        geometry: {
          type: "LineString" as const,
          coordinates: edge.coordinates,
        },
      };
    })
    // Draw congested queues cleanly on top of fluid corridors for crisp figure-ground contrast
    .sort((a, b) => a.properties.visualLoad - b.properties.visualLoad);

  return {
    type: "FeatureCollection",
    features,
  };
}

function buildVehiclesGeoJSON(
  edges: NetworkEdge[],
  stateById: Map<string, EdgeFrameState>,
  phaseOffset: number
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
          coordinates: interpolatePolyline(edge.coordinates, t),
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
          coordinates: interpolatePolyline(edge.coordinates, t),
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
  cameraBus = null,
  compact = false,
  projectorMode = false,
  showLegend = true,
  showControls = true,
}: TrafficMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const navControlRef = useRef<maplibregl.NavigationControl | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const mallMarkerRef = useRef<maplibregl.Marker | null>(null);
  const readyRef = useRef(false);
  const syncingRef = useRef(false);
  const isCameraMovingRef = useRef(false);
  const instanceIdRef = useRef<symbol>(Symbol("traffic-map"));
  const phaseRef = useRef(0);
  const lastEmittedCameraRef = useRef<CameraState | null>(null);
  const onCameraMoveRef = useRef(onCameraMove);
  const cameraBusRef = useRef(cameraBus);
  cameraBusRef.current = cameraBus;
  const edgeStatesRef = useRef(edgeStates);
  const playingRef = useRef(isPlaying);
  const speedRef = useRef(playbackSpeed);
  const networkRef = useRef(network);
  const projectorModeRef = useRef(projectorMode);
  const [hoveredRoad, setHoveredRoad] = useState<HoveredRoadState | null>(null);
  const [pinnedRoad, setPinnedRoad] = useState<PinnedRoadState | null>(null);
  const [sectorData, setSectorData] = useState<SectorData | null>(null);
  const [infoTarget, setInfoTarget] = useState<InfoTarget | null>(null);
  const [is3DView, setIs3DView] = useState<boolean>(true);
  const pinnedRoadRef = useRef<PinnedRoadState | null>(null);

  pinnedRoadRef.current = pinnedRoad;
  projectorModeRef.current = projectorMode;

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

  // Initialize MapLibre once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildDualBasemapStyle(projectorModeRef.current),
      center: network.center,
      zoom: compact ? network.zoom - 0.35 : network.zoom,
      pitch: DEFAULT_PITCH,
      bearing: DEFAULT_BEARING,
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    map.scrollZoom.setWheelZoomRate(1 / 260);
    map.scrollZoom.setZoomRate(1 / 90);

    const onStartMove = () => {
      isCameraMovingRef.current = true;
    };
    const onEndMove = () => {
      isCameraMovingRef.current = false;
    };
    map.on("movestart", onStartMove);
    map.on("zoomstart", onStartMove);
    map.on("moveend", onEndMove);
    map.on("zoomend", onEndMove);

    let resizeRaf = 0;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (resizeRaf) cancelAnimationFrame(resizeRaf);
            resizeRaf = requestAnimationFrame(() => {
              if (mapRef.current) mapRef.current.resize();
            });
          })
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);

    map.on("load", () => {
      readyRef.current = true;
      // Colapsar atribución compacta al botón (i) para que nunca cruce con la leyenda inferior izquierda
      const attribEl = containerRef.current?.querySelector(".maplibregl-ctrl-attrib");
      if (attribEl) {
        attribEl.classList.remove("maplibregl-compact-show");
        attribEl.removeAttribute("open");
      }
      const stateMap = new Map(edgeStatesRef.current.map((e) => [e.edgeId, e]));

      map.addSource("roads", {
        type: "geojson",
        promoteId: "id",
        data: buildRoadsGeoJSON(networkRef.current.edges, stateMap),
      });

      map.addSource("vehicles", {
        type: "geojson",
        data: buildVehiclesGeoJSON(networkRef.current.edges, stateMap, phaseRef.current),
      });

      map.addSource("landmarks", {
        type: "geojson",
        promoteId: "id",
        data: buildLandmarksGeoJSON(networkRef.current),
      });

      // Sector El Cortijo (polígono OSM) y sitio aproximado del mall: se agregan bajo las calles cuando llegan los datos
      void loadSectorData().then((d) => {
        if (!d || mapRef.current !== map) return;
        setSectorData(d);
        const poly = (c?: number[][]) => ({
          type: "Feature" as const,
          properties: {},
          geometry: { type: "Polygon" as const, coordinates: [c ?? []] },
        });
        if (d.sector?.polygon?.length) {
          map.addSource("cortijo-sector", { type: "geojson", data: poly(d.sector.polygon) });
          map.addLayer({ id: "cortijo-sector-fill", type: "fill", source: "cortijo-sector", paint: { "fill-color": "#38bdf8", "fill-opacity": 0.1 } }, "roads-glow");
          map.addLayer({ id: "cortijo-sector-line", type: "line", source: "cortijo-sector", paint: { "line-color": "#38bdf8", "line-width": 1.6, "line-opacity": 0.8, "line-dasharray": [3, 2] } }, "roads-glow");
        }
        if (d.internalRoads?.length) {
          map.addSource("cortijo-roads", {
            type: "geojson",
            data: { type: "FeatureCollection", features: d.internalRoads.map((r) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: r.coordinates } })) },
          });
          map.addLayer({ id: "cortijo-roads", type: "line", source: "cortijo-roads", paint: { "line-color": "#94a3b8", "line-width": 1.2, "line-opacity": 0.45 } }, "roads-glow");
        }
        if (d.mallSite?.polygon?.length) {
          map.addSource("cortijo-mall", { type: "geojson", data: poly(d.mallSite.polygon) });
          map.addLayer({ id: "cortijo-mall-fill", type: "fill", source: "cortijo-mall", paint: { "fill-color": "#f59e0b", "fill-opacity": 0.28 } }, "roads-glow");
          map.addLayer({ id: "cortijo-mall-line", type: "line", source: "cortijo-mall", paint: { "line-color": "#f59e0b", "line-width": 2, "line-dasharray": [2, 1.5] } }, "roads-glow");
          // Etiqueta fuera del borde este del rectángulo: así no tapa el polígono ni el acceso a El Cortijo
          const pts = d.mallSite.polygon.slice(0, -1);
          const maxLon = Math.max(...pts.map((p) => p[0]));
          const cy = (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2;
          const el = document.createElement("div");
          el.textContent = compact ? "Mall (aprox.)" : "Mall proyectado (aprox.)";
          el.style.cssText = "font:600 10px/1.2 system-ui;color:#fde68a;background:rgba(11,12,14,.85);border:1px solid rgba(245,158,11,.6);border-radius:4px;padding:2px 5px;white-space:nowrap;cursor:pointer";
          el.addEventListener("click", (ev) => {
            ev.stopPropagation();
            setInfoTarget({ kind: "mall" });
            setPinnedRoad(null);
            revealUnderCard(map, map.project([maxLon, cy]));
          });
          mallMarkerRef.current?.remove();
          mallMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "left", offset: [6, 0] }).setLngLat([maxLon, cy]).addTo(map);
        }
      });

      // Subtle congestion emphasis only on high-load queues (zero halo noise on fluid roads)
      map.addLayer({
        id: "roads-glow",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 6, 0.9, 13],
          "line-blur": 4,
          "line-opacity": ["interpolate", ["linear"], ["get", "visualLoad"], 0.45, 0, 0.8, 0.24],
          "line-color": [
            "interpolate",
            ["linear"],
            ["get", "visualLoad"],
            0.18,
            "#10b981",
            0.52,
            "#f59e0b",
            0.76,
            "#ef4444",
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
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["get", "occupancy"], 0.1, 4.6, 0.95, 7.6],
          "line-color": "#080b11",
          "line-opacity": 0.85,
        },
      });

      // Main crisp corridor line
      map.addLayer({
        id: "roads-core",
        type: "line",
        source: "roads",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["get", "occupancy"], 0.1, 2.8, 0.95, 5.8],
          "line-opacity": 0.96,
          "line-color": [
            "interpolate",
            ["linear"],
            ["get", "occupancy"],
            0.15,
            "#10b981",
            0.52,
            "#f59e0b",
            0.8,
            "#ef4444",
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
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 18,
          "line-opacity": 0,
        },
      });

      // Runtime directional flow chevrons for dark asphalt and light projector basemaps
      const darkChevron = createFlowChevronImageData("rgba(243, 244, 246, 0.92)", "rgba(11, 12, 14, 0.94)");
      const lightChevron = createFlowChevronImageData("#0f172a", "rgba(255, 255, 255, 0.96)");
      const activeDarkChevron = createFlowChevronImageData("#38bdf8", "rgba(11, 12, 14, 0.96)");
      const activeLightChevron = createFlowChevronImageData("#0284c7", "rgba(255, 255, 255, 0.98)");

      if (darkChevron && !map.hasImage("flow-chevron-dark")) {
        map.addImage("flow-chevron-dark", darkChevron, { pixelRatio: 2 });
      }
      if (lightChevron && !map.hasImage("flow-chevron-light")) {
        map.addImage("flow-chevron-light", lightChevron, { pixelRatio: 2 });
      }
      if (activeDarkChevron && !map.hasImage("flow-chevron-active-dark")) {
        map.addImage("flow-chevron-active-dark", activeDarkChevron, { pixelRatio: 2 });
      }
      if (activeLightChevron && !map.hasImage("flow-chevron-active-light")) {
        map.addImage("flow-chevron-active-light", activeLightChevron, { pixelRatio: 2 });
      }

      if (map.hasImage("flow-chevron-dark")) {
        map.addLayer({
          id: "roads-flow-arrows",
          type: "symbol",
          source: "roads",
          layout: {
            "symbol-placement": "line",
            "symbol-spacing": 96,
            "icon-image": projectorModeRef.current ? "flow-chevron-light" : "flow-chevron-dark",
            "icon-size": 0.72,
            "icon-rotation-alignment": "map",
            "icon-pitch-alignment": "map",
            "icon-keep-upright": false,
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
          paint: {
            "icon-opacity": 0.42,
          },
        });
      }

      if (map.hasImage("flow-chevron-active-dark")) {
        map.addLayer({
          id: "roads-flow-arrows-active",
          type: "symbol",
          source: "roads",
          filter: ["==", ["get", "id"], ""],
          layout: {
            "symbol-placement": "line",
            "symbol-spacing": 52,
            "icon-image": projectorModeRef.current ? "flow-chevron-active-light" : "flow-chevron-active-dark",
            "icon-size": 0.94,
            "icon-rotation-alignment": "map",
            "icon-pitch-alignment": "map",
            "icon-keep-upright": false,
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
          paint: {
            "icon-opacity": 0.95,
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
          "circle-radius": 2.7,
          "circle-color": "#e2e8f0",
          "circle-stroke-width": 1,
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
          "circle-radius": 4.4,
          "circle-color": "#fbbf24",
          "circle-stroke-width": 1.4,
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
          "circle-stroke-color": "#0b0c0e",
        },
      });

      applyMapTheme(map, projectorModeRef.current);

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
        // Ficha: accesos de El Cortijo → intervenciones; mall; sector
        const cardFor: Record<string, string[]> = {
          acc_direct_ramp: ["ramp_no_decel", "ramp_decel"],
          acc_yard: ["truck_bay"],
        };
        // La rampa propuesta es delgada y corre pegada a la troncal y la caletera: si el clic la toca, gana ella
        const feat =
          hits.find((f) => {
            const id = String(f.properties?.id ?? "");
            return Boolean(cardFor[id]) || id.startsWith("acc_");
          }) ?? hits[0];
        const edgeId = feat?.properties?.id ? String(feat.properties.id) : null;
        const layerHit = (id: string) => (map.getLayer(id) ? map.queryRenderedFeatures(e.point, { layers: [id] }).length > 0 : false);
        // Los tramos que abren ficha no se fijan: el tooltip taparía costo y plazo
        const opensCard = Boolean(edgeId && (cardFor[edgeId] || edgeId.startsWith("acc_")));
        let opened = true;
        if (edgeId && cardFor[edgeId]) setInfoTarget({ kind: "interventions", ids: cardFor[edgeId] });
        else if (edgeId && edgeId.startsWith("acc_")) setInfoTarget({ kind: "sector" });
        else if (!edgeId && layerHit("cortijo-mall-fill")) setInfoTarget({ kind: "mall" });
        else if (!edgeId && layerHit("cortijo-sector-fill")) setInfoTarget({ kind: "sector" });
        else {
          setInfoTarget(null); // otra calle o zona vacía: cierra la ficha
          opened = false;
        }
        if (opened) revealUnderCard(map, e.point);
        if (opensCard) setHoveredRoad(null);
        if (edgeId && !opensCard) {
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

      const bus = cameraBusRef.current;
      const cb = onCameraMoveRef.current;
      if (syncingRef.current || (!bus && !cb)) return;
      const c = map.getCenter();
      const nextCam: CameraState = {
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
      lastEmittedCameraRef.current = nextCam;
      if (bus) {
        bus.emit(nextCam, instanceIdRef.current);
      } else if (cb) {
        cb(nextCam);
      }
    });

    return () => {
      readyRef.current = false;
      isCameraMovingRef.current = false;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      navControlRef.current = null;
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      mallMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mount or remove MapLibre zoom controls alongside showControls
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (showControls && !navControlRef.current) {
      const ctrl = new maplibregl.NavigationControl({ showCompass: false });
      map.addControl(ctrl, "bottom-right");
      navControlRef.current = ctrl;
    } else if (!showControls && navControlRef.current) {
      map.removeControl(navControlRef.current);
      navControlRef.current = null;
    }
  }, [showControls]);

  // Switch Carto Dark / Carto Positron projector styling live without reloading sources
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    applyMapTheme(map, projectorMode);
  }, [projectorMode]);

  // Render engineering HUD HTML markers for network landmarks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = network.landmarks.map((lm) => {
      const accent = LANDMARK_ACCENTS[lm.kind] ?? LANDMARK_ACCENTS.junction;
      const el = createLandmarkMarkerElement(lm, compact, projectorMode);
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
  }, [network, compact, projectorMode]);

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

  // Escape suelta el tooltip fijado y cierra la ficha
  useEffect(() => {
    if (!pinnedRoad && !infoTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinnedRoad(null);
        setInfoTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pinnedRoad, infoTarget]);

  // Sync camera from peer split-screen map via imperative bus (zero React re-renders)
  useEffect(() => {
    if (!cameraBus) return;
    return cameraBus.subscribe((nextCam, sender) => {
      if (sender === instanceIdRef.current) return;
      const map = mapRef.current;
      if (!map) return;
      syncingRef.current = true;
      map.jumpTo({
        center: nextCam.center,
        zoom: nextCam.zoom,
        bearing: nextCam.bearing,
        pitch: nextCam.pitch,
      });
      if (pinnedRoadRef.current) {
        const pt = map.project(pinnedRoadRef.current.lngLat);
        setPinnedRoad((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));
      }
      syncingRef.current = false;
    });
  }, [cameraBus]);

  // Sync camera from explicit imperative command (e.g. JudgeMoment zoom)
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
      vehiclesSrc.setData(buildVehiclesGeoJSON(network.edges, stateMap, phaseRef.current));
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
    map.easeTo({
      center: network.center,
      zoom: compact ? network.zoom - 0.35 : network.zoom,
      bearing: DEFAULT_BEARING,
      pitch: DEFAULT_PITCH,
      duration: 600,
    });

    return () => {
      map.off("moveend", releaseSync);
      releaseSync();
    };
  }, [networkSignature, network.center, network.zoom, compact]);

  // Throttled ~20fps particle animation loop, paused during active pan/zoom for 60fps camera fluidity
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastPush = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (playingRef.current && !isCameraMovingRef.current && !document.hidden) {
        phaseRef.current = (phaseRef.current + dt * 0.14 * speedRef.current) % 1;
        if (now - lastPush >= 50) {
          lastPush = now;
          const map = mapRef.current;
          if (map && readyRef.current) {
            const vSrc = map.getSource("vehicles") as maplibregl.GeoJSONSource | undefined;
            if (vSrc) {
              const stateMap = new Map(edgeStatesRef.current.map((e) => [e.edgeId, e]));
              vSrc.setData(buildVehiclesGeoJSON(networkRef.current.edges, stateMap, phaseRef.current));
            }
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
    map.stop();
    map.easeTo({
      pitch: go3D ? PITCH_3D : PITCH_2D,
      bearing: go3D ? DEFAULT_BEARING : 0,
      duration: 460,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  }, []);

  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    setHoveredRoad(null);
    const keep2D = map.getPitch() < 15;
    map.stop();
    map.easeTo({
      center: network.center,
      zoom: compact ? network.zoom - 0.35 : network.zoom,
      bearing: keep2D ? 0 : DEFAULT_BEARING,
      pitch: keep2D ? PITCH_2D : DEFAULT_PITCH,
      duration: 480,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  }, [network.center, network.zoom, compact]);

  const activeRoad = pinnedRoad ?? hoveredRoad;
  const isRoadPinned = Boolean(pinnedRoad);

  const inspectedRoadDetail = useMemo(() => {
    if (!activeRoad || infoTarget) return null; // con la ficha abierta no se muestra el tooltip del tramo
    const edge = network.edges.find((e) => e.id === activeRoad.edgeId);
    if (!edge) return null;
    const st = edgeStates.find((s) => s.edgeId === activeRoad.edgeId);
    if ((edge.isProposedRamp || edge.isDetour) && (!st || (st.carsCount + st.trucksCount <= 0 && st.occupancy <= 0 && !st.underConstruction))) {
      return null;
    }
    return {
      edge,
      occupancyPct: Math.round((st?.occupancy ?? 0.2) * 100),
      speedKmh: Math.round(st?.speedKmh ?? edge.freeFlowKmh),
      queueMeters: Math.round(st?.queueMeters ?? 0),
      carsCount: Math.round(st?.carsCount ?? 0),
      trucksCount: Math.round(st?.trucksCount ?? 0),
      underConstruction: Boolean(st?.underConstruction),
      x: activeRoad.x,
      y: activeRoad.y,
    };
  }, [activeRoad, network.edges, edgeStates, infoTarget]);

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
  const badgeDotStyles: Record<TrafficMapCanvasProps["badgeTone"], string> = projectorMode
    ? {
        neutral: "bg-slate-500",
        red: "bg-red-600",
        amber: "bg-amber-600",
        emerald: "bg-emerald-600",
        cyan: "bg-sky-600",
      }
    : {
        neutral: "bg-slate-400",
        red: "bg-red-500",
        amber: "bg-amber-500",
        emerald: "bg-emerald-500",
        cyan: "bg-sky-400",
      };

  const badgeTextStyles: Record<TrafficMapCanvasProps["badgeTone"], string> = projectorMode
    ? {
        neutral: "text-slate-800",
        red: "text-red-800",
        amber: "text-amber-900",
        emerald: "text-emerald-800",
        cyan: "text-sky-900",
      }
    : {
        neutral: "text-slate-100",
        red: "text-red-200",
        amber: "text-amber-200",
        emerald: "text-emerald-200",
        cyan: "text-sky-200",
      };

  const hudSurface = projectorMode
    ? "border-slate-300 bg-white/95 text-slate-900 shadow-sm"
    : "border-[#22262C] bg-[#121417]/[0.92] text-slate-100";

  const hudButtonBase = projectorMode
    ? "border-slate-300 bg-white/95 text-slate-700 hover:border-slate-500 hover:bg-slate-50 hover:text-slate-950"
    : "border-[#22262C] bg-[#121417]/[0.92] text-slate-300 hover:border-[#3A414B] hover:bg-[#191C21] hover:text-slate-100";

  const motionClass =
    "transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]";

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-lg border ${
        projectorMode ? "border-slate-300 bg-[#F8F9FA]" : "border-[#22262C] bg-[#0B0C0E]"
      }`}
      onMouseLeave={() => setHoveredRoad(null)}
    >
      <div ref={containerRef} className="h-full w-full" />
      {sectorData && infoTarget && (
        <SectorInfoCard data={sectorData} target={infoTarget} onClose={() => setInfoTarget(null)} />
      )}

      {/* Minimalist Felt-style Top HUD: unified left pill + optional right micro-controls */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
        <div
          title={title}
          className={`inline-flex max-w-[78%] items-center gap-2 rounded-md border px-2.5 py-1.5 backdrop-blur-sm ${hudSurface}`}
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${badgeDotStyles[badgeTone]}`} />
          <span className={`truncate text-[11px] font-semibold ${badgeTextStyles[badgeTone]}`}>
            {badgeText}
          </span>
          {hasWorkzone && (
            <>
              <span
                className={`h-3.5 w-px shrink-0 ${projectorMode ? "bg-slate-300" : "bg-[#2B3038]"}`}
              />
              <span
                className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                  projectorMode ? "text-amber-800" : "text-amber-300"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Obra en curso
              </span>
            </>
          )}
        </div>

        {showControls && (
          <div className="flex shrink-0 items-center gap-1">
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
              className={`pointer-events-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10.5px] backdrop-blur-sm ${hudButtonBase} ${motionClass}`}
            >
              <span
                className={
                  !is3DView
                    ? projectorMode
                      ? "font-semibold text-sky-700"
                      : "font-semibold text-sky-300"
                    : projectorMode
                      ? "text-slate-400"
                      : "text-slate-500"
                }
              >
                2D
              </span>
              <span className={projectorMode ? "text-slate-300" : "text-slate-600"}>/</span>
              <span
                className={
                  is3DView
                    ? projectorMode
                      ? "font-semibold text-sky-700"
                      : "font-semibold text-sky-300"
                    : projectorMode
                      ? "text-slate-400"
                      : "text-slate-500"
                }
              >
                3D
              </span>
            </button>

            <button
              type="button"
              onClick={handleRecenter}
              title="Centrar vista en el nudo El Cortijo"
              aria-label="Centrar mapa"
              className={`pointer-events-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-medium backdrop-blur-sm ${hudButtonBase} ${motionClass}`}
            >
              <Crosshair className={`h-3 w-3 ${projectorMode ? "text-sky-700" : "text-sky-400"}`} />
              Centrar
            </button>
          </div>
        )}
      </div>

      {/* Interactive Road Segment Hover / Pinned Tooltip */}
      {inspectedRoadDetail && tooltipPosition && (
        <div
          className={`absolute z-20 w-[252px] rounded-md border p-2.5 shadow-lg backdrop-blur-sm ${
            projectorMode
              ? isRoadPinned
                ? "pointer-events-auto border-sky-500 bg-white/[0.98] text-slate-900"
                : "pointer-events-none border-slate-300 bg-white/[0.96] text-slate-900"
              : isRoadPinned
                ? "pointer-events-auto border-sky-400/70 bg-[#121417]/[0.96] text-slate-100"
                : "pointer-events-none border-[#2B3038] bg-[#121417]/95 text-slate-100"
          }`}
          style={{ left: tooltipPosition.left, top: tooltipPosition.top }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className={`flex items-center gap-1.5 text-[10px] font-medium ${
                  projectorMode ? "text-slate-500" : "text-slate-400"
                }`}
              >
                <span className="truncate">{CORRIDOR_LABELS[inspectedRoadDetail.edge.corridor]}</span>
                {isRoadPinned && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded border px-1 py-[1px] text-[9.5px] font-medium ${
                      projectorMode
                        ? "border-sky-300 bg-sky-50 text-sky-800"
                        : "border-sky-500/40 bg-sky-950/60 text-sky-300"
                    }`}
                  >
                    <Pin className="h-2.5 w-2.5" />
                    Fijado
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-xs font-semibold leading-snug">
                {inspectedRoadDetail.edge.name}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {inspectedRoadDetail.underConstruction && (
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                    projectorMode
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-amber-500/40 bg-amber-950/50 text-amber-200"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  En obra
                </span>
              )}
              {isRoadPinned && (
                <button
                  type="button"
                  onClick={() => setPinnedRoad(null)}
                  title="Soltar tramo fijado"
                  aria-label="Cerrar inspección de tramo"
                  className={`inline-flex h-5 w-5 items-center justify-center rounded border ${
                    projectorMode
                      ? "border-slate-300 bg-slate-50 text-slate-600 hover:border-slate-500 hover:text-slate-900"
                      : "border-[#2B3038] bg-[#181B20] text-slate-400 hover:border-slate-500 hover:text-slate-100"
                  } ${motionClass}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Occupancy bar */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className={projectorMode ? "text-slate-500" : "text-slate-400"}>Ocupación</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  inspectedRoadDetail.occupancyPct >= 80
                    ? projectorMode
                      ? "text-red-700"
                      : "text-red-400"
                    : inspectedRoadDetail.occupancyPct >= 52
                      ? projectorMode
                        ? "text-amber-700"
                        : "text-amber-400"
                      : projectorMode
                        ? "text-emerald-700"
                        : "text-emerald-400"
                }`}
              >
                {inspectedRoadDetail.occupancyPct}%
              </span>
            </div>
            <div
              className={`mt-1 h-1.5 w-full overflow-hidden rounded-full ${
                projectorMode ? "bg-slate-200" : "bg-[#22262C]"
              }`}
            >
              <div
                className={
                  inspectedRoadDetail.occupancyPct >= 80
                    ? projectorMode
                      ? "h-full rounded-full bg-red-600"
                      : "h-full rounded-full bg-red-500"
                    : inspectedRoadDetail.occupancyPct >= 52
                      ? projectorMode
                        ? "h-full rounded-full bg-amber-600"
                        : "h-full rounded-full bg-amber-500"
                      : projectorMode
                        ? "h-full rounded-full bg-emerald-600"
                        : "h-full rounded-full bg-emerald-500"
                }
                style={{ width: `${Math.min(100, Math.max(4, inspectedRoadDetail.occupancyPct))}%` }}
              />
            </div>
          </div>

          {/* Telemetry metrics grid */}
          <div
            className={`mt-2 grid grid-cols-2 gap-1.5 border-t pt-2 text-[11px] ${
              projectorMode ? "border-slate-200" : "border-[#22262C]"
            }`}
          >
            <div className={`rounded px-2 py-1 ${projectorMode ? "bg-slate-100" : "bg-[#0B0C0E]"}`}>
              <div className={`text-[10px] ${projectorMode ? "text-slate-500" : "text-slate-400"}`}>
                Velocidad
              </div>
              <div className="font-mono font-semibold tabular-nums">
                {inspectedRoadDetail.speedKmh} km/h
              </div>
            </div>
            <div className={`rounded px-2 py-1 ${projectorMode ? "bg-slate-100" : "bg-[#0B0C0E]"}`}>
              <div className={`text-[10px] ${projectorMode ? "text-slate-500" : "text-slate-400"}`}>
                Cola
              </div>
              <div className="font-mono font-semibold tabular-nums">
                {inspectedRoadDetail.queueMeters} m
              </div>
            </div>
            <div
              className={`flex items-center justify-between rounded px-2 py-1 ${
                projectorMode ? "bg-slate-100" : "bg-[#0B0C0E]"
              }`}
            >
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] ${
                  projectorMode ? "text-slate-600" : "text-slate-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    projectorMode ? "bg-slate-900" : "bg-slate-200"
                  }`}
                />
                Autos
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {inspectedRoadDetail.carsCount}
              </span>
            </div>
            <div
              className={`flex items-center justify-between rounded px-2 py-1 ${
                projectorMode ? "bg-slate-100" : "bg-[#0B0C0E]"
              }`}
            >
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] ${
                  projectorMode ? "text-slate-600" : "text-slate-400"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Camiones
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  projectorMode ? "text-amber-800" : "text-amber-300"
                }`}
              >
                {inspectedRoadDetail.trucksCount}
              </span>
            </div>
          </div>

          <div
            className={`mt-1.5 flex items-center justify-between border-t pt-1 text-[10px] ${
              projectorMode ? "border-slate-200 text-slate-500" : "border-[#22262C] text-slate-500"
            }`}
          >
            <span>{isRoadPinned ? "Clic fuera o Esc para soltar" : "Clic en tramo para fijar"}</span>
            <span className={projectorMode ? "text-sky-700" : "text-sky-400"}>Sentido flujo →</span>
          </div>
        </div>
      )}

      {/* Sober Minimalist Bottom Legend */}
      {showLegend && (
        <div
          className={`pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex max-w-[calc(100%-56px)] flex-wrap items-center gap-x-2.5 gap-y-1 rounded-md border px-2 py-1 text-[10px] backdrop-blur-sm ${hudSurface}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${projectorMode ? "bg-emerald-600" : "bg-emerald-500"}`} />
            Fluido
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${projectorMode ? "bg-amber-600" : "bg-amber-500"}`} />
            Denso
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${projectorMode ? "bg-red-600" : "bg-red-500"}`} />
            Cola
          </span>
          <span
            className={`inline-flex items-center gap-1.5 border-l pl-2 ${
              projectorMode ? "border-slate-300" : "border-[#22262C]"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${projectorMode ? "bg-slate-900" : "bg-slate-200"}`} />
            Autos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${projectorMode ? "bg-amber-700" : "bg-amber-500"}`} />
            Camiones
          </span>
        </div>
      )}
    </div>
  );
}
