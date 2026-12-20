"use client";

import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, MapPin, X } from "lucide-react";

export interface CustomBboxSelection {
  name: string;
  bbox: [number, number, number, number];
}

interface KnotBboxPickerModalProps {
  initialBbox?: [number, number, number, number] | number[] | null;
  projectorMode?: boolean;
  onConfirm: (selection: CustomBboxSelection) => void;
  onClose: () => void;
}

const CHILE_HOTSPOTS: Array<{ label: string; center: [number, number]; zoom: number }> = [
  { label: "El Cortijo (VNE)", center: [-70.6958, -33.3686], zoom: 14.8 },
  { label: "Cruce Chicureo", center: [-70.7017, -33.2855], zoom: 14.8 },
  { label: "Rotonda Grecia", center: [-70.5786, -33.4614], zoom: 15.0 },
  { label: "Kennedy × Manquehue", center: [-70.5698, -33.4004], zoom: 15.0 },
  { label: "Viña del Mar (1 Norte)", center: [-71.5518, -33.0245], zoom: 15.0 },
  { label: "Concepción (Paicaví)", center: [-73.0444, -36.8189], zoom: 15.0 },
];

function computeCenterFrameBbox(map: maplibregl.Map): {
  bbox: [number, number, number, number];
  widthM: number;
  heightM: number;
  tooLarge: boolean;
} {
  const b = map.getBounds();
  const w0 = b.getWest();
  const e0 = b.getEast();
  const s0 = b.getSouth();
  const n0 = b.getNorth();
  // Capture the central 64% box matching the visible crosshair frame
  const dx = (e0 - w0) * 0.18;
  const dy = (n0 - s0) * 0.18;
  const w = Number((w0 + dx).toFixed(5));
  const e = Number((e0 - dx).toFixed(5));
  const s = Number((s0 + dy).toFixed(5));
  const n = Number((n0 - dy).toFixed(5));
  const midLatRad = (((s + n) / 2) * Math.PI) / 180;
  const widthM = Math.round(Math.abs(e - w) * 111320 * Math.cos(midLatRad));
  const heightM = Math.round(Math.abs(n - s) * 110540);
  const tooLarge = e - w > 0.038 || n - s > 0.038;
  return { bbox: [w, s, e, n], widthM, heightM, tooLarge };
}

export function KnotBboxPickerModal({
  initialBbox,
  projectorMode = false,
  onConfirm,
  onClose,
}: KnotBboxPickerModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [knotName, setKnotName] = useState("Nuevo nudo IMIV");
  const [frame, setFrame] = useState<{
    bbox: [number, number, number, number];
    widthM: number;
    heightM: number;
    tooLarge: boolean;
  }>({
    bbox: [-70.583, -33.465, -70.574, -33.458],
    widthM: 840,
    heightM: 770,
    tooLarge: false,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const startCenter: [number, number] =
      initialBbox && initialBbox.length === 4
        ? [(initialBbox[0] + initialBbox[2]) / 2, (initialBbox[1] + initialBbox[3]) / 2]
        : [-70.5786, -33.4614];
    const tileTheme = projectorMode ? "light_all" : "dark_all";

    const map = new maplibregl.Map({
      container: el,
      center: startCenter,
      zoom: 14.8,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: "raster",
            tiles: [`https://basemaps.cartocdn.com/${tileTheme}/{z}/{x}/{y}@2x.png`],
            tileSize: 256,
          },
        },
        layers: [{ id: "basemap", type: "raster", source: "basemap" }],
      },
    });
    mapRef.current = map;

    const syncBounds = () => setFrame(computeCenterFrameBbox(map));
    map.on("load", syncBounds);
    map.on("move", syncBounds);
    map.on("zoom", syncBounds);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [initialBbox, projectorMode]);

  function flyToHotspot(center: [number, number], zoom: number, label: string) {
    mapRef.current?.flyTo({ center, zoom, duration: 500 });
    setKnotName(`Nudo ${label}`);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Selector visual de área OSM"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--hairline-strong)] bg-[var(--side-lane)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-[var(--indigo-light)]" />
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">
              Encuadra cualquier nudo vial de Chile (extracción en vivo desde OpenStreetMap)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)]"
            aria-label="Cerrar selector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Quick hotspots */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">Ir rápido:</span>
            {CHILE_HOTSPOTS.map((h) => (
              <button
                key={h.label}
                type="button"
                onClick={() => flyToHotspot(h.center, h.zoom, h.label)}
                className="rounded-full border border-[var(--hairline-mid)] bg-[var(--canvas)] px-2.5 py-1 text-[11.5px] text-[var(--ink-body)] transition-colors hover:border-[var(--indigo-light)] hover:text-[var(--ink)]"
              >
                {h.label}
              </button>
            ))}
          </div>

          {/* Interactive map with central target rectangle */}
          <div className="relative overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)]">
            <div ref={containerRef} className="h-[340px] w-full" />

            {/* Fixed 64% central frame showing exact extracted bbox */}
            <div
              className={`pointer-events-none absolute inset-[18%] rounded-lg border-2 transition-colors ${
                frame.tooLarge
                  ? "border-[var(--vermilion)] bg-[rgb(var(--vermilion-rgb)/0.12)]"
                  : "border-[var(--green)] bg-[rgb(var(--green-rgb)/0.08)]"
              }`}
            >
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--surface-glass)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--ink)]">
                {frame.widthM.toLocaleString("es-CL")} m × {frame.heightM.toLocaleString("es-CL")} m{" "}
                {frame.tooLarge ? "· Acerca el zoom (máx 4 km)" : "· Área óptima"}
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block">
              <span className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">Nombre del nudo / estudio IMIV</span>
              <input
                type="text"
                value={knotName}
                onChange={(e) => setKnotName(e.target.value)}
                placeholder="Ej. Av. Kennedy × Manquehue"
                className="mt-1 w-full rounded-lg border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 text-[13px] text-[var(--ink)]"
              />
            </label>

            <button
              type="button"
              disabled={frame.tooLarge}
              onClick={() =>
                onConfirm({
                  name: knotName.trim() || "Nuevo nudo IMIV",
                  bbox: frame.bbox,
                })
              }
              className="inline-flex h-[38px] items-center justify-center gap-2 rounded-full bg-[var(--indigo)] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--indigo-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <MapPin className="h-4 w-4" />
              <span>Cargar red OSM de esta zona</span>
            </button>
          </div>

          <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">
            bbox seleccionado [W, S, E, N]: [{frame.bbox.join(", ")}]
          </p>
        </div>
      </div>
    </div>
  );
}
