"use client";

import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { KnotNetworkGeoJson } from "@/types/knots";

interface HoveredEdge {
  id: string;
  corridorName: string;
  lanes: number;
  freeFlowKmh: number;
  realLengthM: number;
  role: string;
}

export function KnotNetworkPreviewMap({
  geojson,
  projectorMode = false,
}: {
  geojson: KnotNetworkGeoJson;
  projectorMode?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [hovered, setHovered] = useState<HoveredEdge | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const bbox = geojson.properties.bbox;
    const center: [number, number] =
      bbox && bbox.length === 4 ? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] : [-70.695, -33.368];
    const tileTheme = projectorMode ? "light_all" : "dark_all";
    const casingColor = projectorMode ? "#ffffff" : "#07070b";

    const map = new maplibregl.Map({
      container: el,
      center,
      zoom: 14.5,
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

    map.on("load", () => {
      map.addSource("knot-net", {
        type: "geojson",
        data: geojson as unknown as GeoJSON.FeatureCollection,
      });

      map.addLayer({
        id: "knot-edges-casing",
        type: "line",
        source: "knot-net",
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": casingColor,
          "line-width": ["+", ["*", ["coalesce", ["get", "lanes"], 1], 1.8], 3.2],
          "line-opacity": 0.78,
        },
      });

      map.addLayer({
        id: "knot-edges",
        type: "line",
        source: "knot-net",
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": [
            "case",
            ["==", ["get", "proposedOnly"], true],
            "#35c98a",
            ["in", ["get", "role"], ["literal", ["pole_in", "pole_out"]]],
            "#e6a23c",
            ["==", ["get", "role"], "road"],
            "#8c97ee",
            "#64748b",
          ],
          "line-width": ["+", ["*", ["coalesce", ["get", "lanes"], 1], 1.5], 1.6],
          "line-opacity": 0.92,
        },
      });

      map.addLayer({
        id: "knot-signals",
        type: "circle",
        source: "knot-net",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 5,
          "circle-color": "#e6a23c",
          "circle-stroke-width": 1.8,
          "circle-stroke-color": "#07070b",
        },
      });

      if (bbox && bbox.length === 4) {
        map.fitBounds(
          [
            [bbox[0], bbox[1]],
            [bbox[2], bbox[3]],
          ],
          { padding: 32, duration: 0 },
        );
      }

      map.on("mousemove", "knot-edges", (ev) => {
        map.getCanvas().style.cursor = "pointer";
        const f = ev.features?.[0];
        if (!f?.properties) return;
        setHovered({
          id: String(f.properties.id ?? ""),
          corridorName: String(f.properties.corridorName ?? f.properties.corridor ?? ""),
          lanes: Number(f.properties.lanes ?? 1),
          freeFlowKmh: Number(f.properties.freeFlowKmh ?? 50),
          realLengthM: Number(f.properties.realLengthM ?? 0),
          role: String(f.properties.role ?? "road"),
        });
      });

      map.on("mouseleave", "knot-edges", () => {
        map.getCanvas().style.cursor = "";
        setHovered(null);
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [geojson, projectorMode]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)]">
      <div ref={containerRef} className="h-[300px] w-full sm:h-[340px]" />

      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2 rounded-lg border border-[var(--hairline-mid)] bg-[var(--surface-glass)] px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--ink-body)] backdrop-blur-md">
        <span>{geojson.properties.edgeCount} arcos OSM</span>
        <span>· {geojson.properties.corridors.length} corredores</span>
        <span>· {geojson.properties.osmRestrictionsCount} restricciones giro</span>
      </div>

      {hovered && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-[var(--indigo-light)] bg-[var(--surface-glass)] px-3 py-2 font-mono text-[11px] text-[var(--ink)] backdrop-blur-md">
          <div className="font-semibold text-[var(--indigo-bright)]">
            {hovered.id} · {hovered.corridorName}
          </div>
          <div className="text-[var(--ink-body)]">
            {hovered.lanes} pista(s) · {Math.round(hovered.freeFlowKmh)} km/h · {Math.round(hovered.realLengthM)} m ({hovered.role})
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-3 rounded-lg border border-[var(--hairline-mid)] bg-[var(--surface-glass)] px-2.5 py-1 font-mono text-[10px] text-[var(--ink-muted)] backdrop-blur-md sm:flex">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#8c97ee]" /> Red vial
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#35c98a]" /> Propuesto
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#e6a23c]" /> Polo / Semáforo
        </span>
      </div>
    </div>
  );
}
