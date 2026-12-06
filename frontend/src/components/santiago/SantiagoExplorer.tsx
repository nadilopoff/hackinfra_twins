"use client";

import maplibregl from "maplibre-gl";
import { ArrowLeft, ArrowRight, ExternalLink, FlaskConical, Layers, MapPin, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Nud0Logo } from "@/components/Nud0Logo";
import {
  CaseKind,
  CasePhaseId,
  CasePoint,
  CasesListing,
  DataSource,
  ExploratoryCase,
  PHASE_LABEL,
  PHASE_ORDER,
  loadCase,
  loadCases,
  sourceHost,
} from "@/lib/cases";

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const EXPLORATORY_BANNER = "Exploratorio: red OSM real, demanda supuesta (sin aforos). No es un estudio.";
const RM_BOUNDS: [[number, number], [number, number]] = [
  [-70.92, -33.62],
  [-70.5, -33.22],
];

const KIND_STYLE: Record<CaseKind, { color: string; ring: string; size: number; title: string }> = {
  piloto: { color: "#4c5cc8", ring: "#dfe0fb", size: 20, title: "Piloto modelado" },
  exploratorio: { color: "#f5a623", ring: "#0e0e12", size: 16, title: "Gemelo exploratorio" },
  candidato: { color: "rgba(14,14,18,0.55)", ring: "#f7f7f9", size: 12, title: "Candidato (sin gemelo)" },
};

// Color por fracción del arco ocupada por fila (los arcos tienen largos muy distintos; > 100% = la fila sale del área)
const QUEUE_LEGEND = [
  { label: "sin fila", color: "#35c98a" },
  { label: "10–40%", color: "#f5a623" },
  { label: "40–75%", color: "#ff7a2c" },
  { label: "> 75%", color: "#e8452c" },
];

const nf0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function signed(v: number, fmt: Intl.NumberFormat): string {
  const abs = fmt.format(Math.abs(v));
  if (Math.abs(v) < 0.05 || /^0([,.]0+)?$/.test(abs)) return "±0";
  return `${v > 0 ? "+" : "−"}${abs}`;
}

function buildStyle(): maplibregl.StyleSpecification {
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
        paint: { "raster-brightness-max": 0.78, "raster-saturation": -0.25, "raster-contrast": 0.05 },
      },
      { id: "labels", type: "raster", source: "labels", paint: { "raster-opacity": 0.55 } },
    ],
  };
}

function twinGeoJSON(twin: ExploratoryCase, phase: CasePhaseId): GeoJSON.FeatureCollection {
  const states = twin.phases[phase]?.edges ?? {};
  return {
    type: "FeatureCollection",
    features: twin.network.edges
      .filter((e) => states[e.id] && e.coordinates.length >= 2)
      .map((e) => {
        const s = states[e.id];
        return {
          type: "Feature" as const,
          properties: {
            id: e.id,
            corridorName: e.corridorName,
            lanes: e.lanes,
            queue: Math.round(s.maxQueueM),
            qf: s.maxQueueM < 15 ? 0 : s.maxQueueM / Math.max(e.realLengthM || 1, 1),
            vc: s.loadVc,
            works: s.underConstruction ? 1 : 0,
            proposed: e.proposedOnly ? 1 : 0,
          },
          geometry: { type: "LineString" as const, coordinates: e.coordinates },
        };
      }),
  };
}

// MapLibre posiciona el elemento externo con `transform`: el estilo (escala, contorno) va en el botón interno.
function markerElement(c: CasePoint, onClick: () => void): { wrap: HTMLElement; el: HTMLElement } {
  const st = KIND_STYLE[c.kind];
  const wrap = document.createElement("div");
  wrap.style.cssText = `width:${st.size}px;height:${st.size}px`;
  const el = document.createElement("button");
  wrap.appendChild(el);
  el.type = "button";
  el.dataset.caseId = c.id;
  el.dataset.kind = c.kind;
  el.className = "stg-marker";
  el.title = `${c.name} · ${st.title}`;
  el.setAttribute("aria-label", `${c.name} (${st.title})`);
  el.style.cssText = `width:${st.size}px;height:${st.size}px;border-radius:999px;background:${st.color};border:2px solid ${st.ring};box-shadow:0 0 0 3px rgba(0,0,0,.35),0 6px 16px rgba(0,0,0,.45);cursor:pointer;padding:0;transition:transform 160ms cubic-bezier(.22,1,.36,1)`;
  if (c.kind === "piloto") {
    const tag = document.createElement("span");
    tag.textContent = "El Cortijo · piloto";
    tag.style.cssText =
      "position:absolute;left:24px;top:50%;transform:translateY(-50%);white-space:nowrap;font:700 10.5px/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:rgba(76,92,200,.92);border-radius:4px;padding:4px 6px;pointer-events:none";
    el.style.position = "relative";
    el.appendChild(tag);
  }
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick();
  });
  return { wrap, el };
}

function KindBadge({ kind, label }: { kind: CaseKind; label: string }) {
  const cls =
    kind === "piloto"
      ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white"
      : kind === "exploratorio"
        ? "border-dashed border-[var(--amber)] text-[var(--amber)]"
        : "border-[var(--hairline-strong)] text-[var(--ink-body)]";
  return (
    <span className={`inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${cls}`}>
      {label}
    </span>
  );
}

function SourceLinks({ urls }: { urls?: string[] }) {
  if (!urls?.length) return null;
  return (
    <ul className="mt-2 flex flex-col gap-1">
      {urls.map((u) => (
        <li key={u}>
          <a
            href={u}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-[var(--indigo-light)] underline-offset-2 hover:underline"
            title={u}
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="truncate">{sourceHost(u)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function FichaSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[var(--hairline)] pt-4">
      <h3 className="mb-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">{title}</h3>
      <div className="text-[13.5px] leading-[1.6] text-[var(--ink-body)]">{children}</div>
    </section>
  );
}

function ExploratoryBanner({ className = "" }: { className?: string }) {
  return (
    <div
      role="note"
      data-testid="exploratory-label"
      className={`flex items-start gap-2 rounded-[6px] border border-dashed border-[var(--amber)] bg-[rgba(245,166,35,0.12)] px-3 py-2 text-[12px] font-semibold leading-snug text-[var(--amber)] ${className}`}
    >
      <FlaskConical className="mt-[1px] h-3.5 w-3.5 shrink-0" />
      <span>{EXPLORATORY_BANNER}</span>
    </div>
  );
}

function TwinPanel({ twin, phase }: { twin: ExploratoryCase; phase: CasePhaseId }) {
  const ph = twin.phases[phase];
  const base = twin.phases.base;
  const k = ph.kpis;
  const b = base.kpis;
  const isBase = phase === "base";
  const kpis = [
    { label: "Demora media", value: `≈ ${nf1.format(k.avgDelaySec)} s/veh`, delta: isBase ? null : `${signed(k.avgDelaySec - b.avgDelaySec, nf1)} s vs hoy` },
    { label: "Fila máxima", value: `≈ ${nf0.format(k.maxQueueMeters)} m`, delta: isBase ? null : `${signed(k.maxQueueMeters - b.maxQueueMeters, nf0)} m vs hoy` },
    {
      label: "Viajes completados / pendientes",
      value: `≈ ${nf0.format(k.completedTrips)} / ${nf0.format(k.pendingTrips)}`,
      delta: "en la hora punta modelada",
    },
    {
      label: "Horas-vehículo perdidas",
      value: `≈ ${nf0.format(k.totalHoursLostPeak)} h`,
      delta: isBase ? "en la hora punta" : `${signed(k.totalHoursLostPeak - b.totalHoursLostPeak, nf1)} h vs hoy`,
    },
  ];
  const review = twin.review;
  const reviewText = review?.summary ?? review?.findings?.[0];
  const reviewLimits = (review?.limits ?? review?.caveats ?? []).slice(0, 3);
  const rein = twin.construction?.reinforcement;
  const phaseNote =
    phase === "construction_reinforced" && rein
      ? rein.nightWorkOnly
        ? `Obra con plan (supuesto): faenas solo de noche, sin cierre de pistas en la punta${
            rein.truckOffPeakShiftPct ? ` y ${nf0.format(rein.truckOffPeakShiftPct)}% de los camiones del polo fuera de la punta` : ""
          }. Por eso la punta queda casi igual que hoy.`
        : "Obra con plan (supuesto): pistas cerradas con desvío reforzado."
      : null;
  return (
    <div data-testid="twin-panel" className="space-y-4">
      <div className="rounded-[8px] border border-dashed border-[var(--amber)]/70 bg-[var(--map-well)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--amber)]">
            Cifras exploratorias · {PHASE_LABEL[phase]}
          </span>
          {review?.confidence && (
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">Confianza: {review.confidence}</span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2" data-testid="twin-kpis">
          {kpis.map((x) => (
            <div key={x.label} className="rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2.5 py-2">
              <div className="text-[11px] leading-tight text-[var(--ink-muted)]">{x.label}</div>
              <div className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-[var(--ink)]">{x.value}</div>
              {x.delta && <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[var(--ink-body)]">{x.delta}</div>}
            </div>
          ))}
        </div>
        {phaseNote && <p className="mt-3 text-[12px] leading-snug text-[var(--ink-body)]">{phaseNote}</p>}
        <p className="mt-3 text-[12.5px] leading-[1.55] text-[var(--ink-body)]">
          <span className="font-semibold text-[var(--ink)]">¿Movió el taco? </span>
          {ph.spillback.verdict}
        </p>
        <p className="mt-2 text-[11px] leading-snug text-[var(--ink-muted)]">
          1 hora punta, semilla {twin.seed}, misma demanda en las 4 fases. {twin.assumptions.length} supuestos, ninguno verificado con aforos.
        </p>
      </div>

      {(twin.intervention?.name || twin.construction?.durationMonths) && (
        <FichaSection title="Qué se modeló">
          {twin.intervention?.name && <p className="font-semibold text-[var(--ink)]">{twin.intervention.name}</p>}
          {twin.intervention?.note && <p className="mt-1">{twin.intervention.note}</p>}
          {twin.construction?.durationMonths ? (
            <p className="mt-1">Obra supuesta: {nf0.format(twin.construction.durationMonths)} meses.</p>
          ) : null}
        </FichaSection>
      )}

      {twin.variants && twin.variants.length > 0 && (
        <FichaSection title="Alternativas que probó el motor (supuestas)">
          <ul className="space-y-2">
            {twin.variants.map((v) => (
              <li key={v.id} className="rounded-[6px] border border-[var(--hairline-mid)] px-2.5 py-2">
                <div className="text-[13px] font-semibold text-[var(--ink)]">{v.name}</div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-body)]">
                  demora {signed(v.vsBase.avgDelaySec, nf1)} s/veh vs hoy · fila {signed(v.vsBase.maxQueueMeters, nf0)} m
                </div>
                <div className="mt-1 text-[12px] leading-snug">{v.post.spillback.verdict}</div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
            No son proyectos anunciados. La obra propia de cada alternativa no se modeló. El motor representa cada semáforo
            como capacidad reducida, sin la espera propia del rojo: una mejora cercana al 100% es optimista.
          </p>
        </FichaSection>
      )}

      {reviewText && (
        <FichaSection title="Revisión de plausibilidad del equipo">
          <p>{reviewText}</p>
          {reviewLimits.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] leading-snug">
              {reviewLimits.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
          {twin.plausibility && twin.plausibility.allPass === false && (
            <p className="mt-2 text-[11.5px] text-[var(--amber)]">
              No pasa todos los chequeos automáticos de plausibilidad
              {twin.plausibility.checks?.queuesWithinBbox === false ? " (la fila máxima supera el área modelada)" : ""}.
            </p>
          )}
        </FichaSection>
      )}
    </div>
  );
}

export function SantiagoExplorer() {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLElement }>>(new Map());
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [listing, setListing] = useState<CasesListing | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [twin, setTwin] = useState<ExploratoryCase | null>(null);
  const [twinLoading, setTwinLoading] = useState(false);
  const [twinError, setTwinError] = useState<string | null>(null);
  const [phase, setPhase] = useState<CasePhaseId>("base");

  const cases = useMemo(() => listing?.cases ?? [], [listing]);
  const selected = useMemo(() => cases.find((c) => c.id === selectedId) ?? null, [cases, selectedId]);
  const twinOpen = !!twin && twin.case.id === selectedId;

  useEffect(() => {
    let alive = true;
    loadCases()
      .then(({ data, source: s }) => {
        if (!alive) return;
        setListing(data);
        setSource(s);
      })
      .catch(() => alive && setLoadError("No se pudo cargar la lista de nudos (ni la API ni el respaldo)."));
    return () => {
      alive = false;
    };
  }, []);

  // Mapa MapLibre (una vez)
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: buildStyle(),
      bounds: RM_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      attributionControl: { compact: true },
      maxZoom: 18.5,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    map.on("load", () => {
      map.addSource("twin", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "twin-casing",
        type: "line",
        source: "twin",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#0b0c10",
          "line-opacity": 0.85,
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, ["+", 3, ["get", "lanes"]], 17, ["+", 8, ["*", 2.5, ["get", "lanes"]]]],
        },
      });
      map.addLayer({
        id: "twin-edges",
        type: "line",
        source: "twin",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["step", ["get", "qf"], "#35c98a", 0.1, "#f5a623", 0.4, "#ff7a2c", 0.75, "#e8452c"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, ["+", 1.5, ["*", 0.6, ["get", "lanes"]]], 17, ["+", 4, ["*", 1.8, ["get", "lanes"]]]],
        },
      });
      map.addLayer({
        id: "twin-works",
        type: "line",
        source: "twin",
        filter: ["==", ["get", "works"], 1],
        paint: {
          "line-color": "#ffffff",
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 17, 3],
          "line-dasharray": [1.2, 1.2],
        },
      });
      map.on("mouseenter", "twin-edges", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "twin-edges", () => (map.getCanvas().style.cursor = ""));
      map.on("click", "twin-edges", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as { corridorName: string; queue: number; vc: number; works: number };
        const div = document.createElement("div");
        div.style.cssText = "font:12px/1.45 Inter,system-ui;color:#0e0e12;min-width:160px";
        const title = document.createElement("strong");
        title.textContent = p.corridorName || "Arco";
        const body = document.createElement("div");
        body.textContent = `Fila máx. ≈ ${nf0.format(p.queue)} m · v/c ${nf1.format(Number(p.vc))}${Number(p.works) ? " · en obra" : ""}`;
        const note = document.createElement("div");
        note.textContent = "Exploratorio: demanda supuesta";
        note.style.cssText = "color:#8a5a00;font-size:11px;margin-top:2px";
        div.append(title, body, note);
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({ closeButton: true, maxWidth: "260px" }).setLngLat(e.lngLat).setDOMContent(div).addTo(map);
      });
      setMapReady(true);
    });
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  const selectCase = useCallback((id: string | null) => {
    setSelectedId(id);
    setTwinError(null);
    popupRef.current?.remove();
  }, []);

  // Marcadores
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cases.length) return;
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();
    // candidatos abajo, piloto arriba
    [...cases].reverse().forEach((c) => {
      const { wrap, el } = markerElement(c, () => selectCase(c.id));
      const marker = new maplibregl.Marker({ element: wrap }).setLngLat([c.lon, c.lat]).addTo(map);
      markersRef.current.set(c.id, { marker, el });
    });
    const lons = cases.map((c) => c.lon);
    const lats = cases.map((c) => c.lat);
    map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: 56, duration: 0, maxZoom: 12 },
    );
  }, [cases, mapReady, selectCase]);

  // Resaltar seleccionado; ocultar su marcador mientras se ve el gemelo
  useEffect(() => {
    markersRef.current.forEach(({ el }, id) => {
      const isSel = id === selectedId;
      el.style.transform = isSel ? "scale(1.35)" : "";
      el.style.outline = isSel ? "2px solid #fff" : "";
      el.style.outlineOffset = isSel ? "3px" : "";
      el.style.visibility = isSel && twinOpen ? "hidden" : "visible";
    });
  }, [selectedId, twinOpen]);

  // Volar al punto seleccionado (si no hay gemelo abierto)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (selected && !twinOpen) {
      map.flyTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.getZoom(), 12.5), duration: 900, essential: true });
    }
  }, [selected, twinOpen, mapReady]);

  // Pintar el gemelo según la fase
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("twin") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData(twinOpen && twin ? twinGeoJSON(twin, phase) : { type: "FeatureCollection", features: [] });
  }, [twin, twinOpen, phase, mapReady]);

  const openTwin = useCallback(async (id: string) => {
    setTwinLoading(true);
    setTwinError(null);
    try {
      const { data } = await loadCase(id);
      setTwin(data);
      setPhase("base");
      const [w, s, e, n] = data.case.bbox;
      mapRef.current?.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 40, duration: 1100, essential: true },
      );
    } catch {
      setTwinError("No se pudo cargar el gemelo exploratorio.");
    } finally {
      setTwinLoading(false);
    }
  }, []);

  const closeTwin = useCallback(() => {
    setTwin(null);
    popupRef.current?.remove();
    const sel = cases.find((c) => c.id === selectedId);
    if (sel) mapRef.current?.flyTo({ center: [sel.lon, sel.lat], zoom: 12.5, duration: 900, essential: true });
  }, [cases, selectedId]);

  const backToList = useCallback(() => {
    setTwin(null);
    selectCase(null);
    const map = mapRef.current;
    if (map && cases.length) {
      const lons = cases.map((c) => c.lon);
      const lats = cases.map((c) => c.lat);
      map.fitBounds(
        [
          [Math.min(...lons), Math.min(...lats)],
          [Math.max(...lons), Math.max(...lats)],
        ],
        { padding: 56, duration: 900, maxZoom: 12 },
      );
    }
  }, [cases, selectCase]);

  const groups: { kind: CaseKind; title: string; hint: string }[] = [
    { kind: "piloto", title: "Piloto modelado", hint: "Gemelo completo en la portada." },
    { kind: "exploratorio", title: "Gemelos exploratorios", hint: "Red OSM real, demanda supuesta (sin aforos)." },
    { kind: "candidato", title: "Candidatos con fuentes", hint: "Taco y decisión documentados; sin gemelo todavía." },
  ];

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="nud0-container">
          <nav className="flex min-h-[60px] items-center justify-between gap-4 py-2" aria-label="Navegación">
            <a href="/" className="inline-flex items-center gap-3">
              <Nud0Logo tone="dark" size="md" />
              <span className="hidden border-l border-[var(--hairline-mid)] pl-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)] sm:inline">
                Santiago
              </span>
            </a>
            <div className="flex items-center gap-3">
              {source && (
                <span
                  className="hidden font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)] sm:inline"
                  title={source === "api" ? "Datos desde la API de nud0" : "Datos desde el respaldo versionado (sin red)"}
                >
                  Datos: {source === "api" ? "API" : "respaldo sin red"}
                </span>
              )}
              <a
                href="/"
                className="pressable inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--hairline-mid)] px-3 text-[13px] font-semibold text-[var(--ink-body)] transition-colors hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Caso piloto</span>
              </a>
            </div>
          </nav>
        </div>
      </header>

      <main className="nud0-container pb-16 pt-8 lg:pt-10">
        <div className="mb-6 max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
            <MapPin className="h-3 w-3" />
            <span>Región Metropolitana · {cases.length || "…"} nudos</span>
          </div>
          <h1 className="text-[32px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[44px] lg:text-[52px]">
            Santiago: dónde más sirve nud0
          </h1>
          <p className="mt-3 max-w-[680px] text-[15px] leading-[1.65] text-[var(--ink-body)]">
            El Cortijo es el caso piloto modelado. Estos son otros nudos con taco diario y decisiones pendientes.
          </p>
          {listing?.context && (
            <p className="mt-2 text-[12.5px] text-[var(--ink-muted)]">
              {listing.context.text}{" "}
              <a href={listing.context.source} target="_blank" rel="noopener noreferrer" className="text-[var(--indigo-light)] hover:underline">
                Fuente
              </a>
            </p>
          )}
        </div>

        {loadError && (
          <div className="mb-4 rounded-[6px] border border-[var(--vermilion)] px-3 py-2 text-[13px] text-[var(--vermilion)]">{loadError}</div>
        )}

        <div className="grid grid-cols-1 overflow-hidden rounded-[10px] border border-[var(--hairline-mid)] bg-[var(--map-well)] shadow-[0_28px_80px_rgba(0,0,0,0.45)] lg:grid-cols-[minmax(0,1fr)_400px]">
          {/* MAPA */}
          <div className="relative h-[58vh] min-h-[380px] lg:h-[760px]">
            <div ref={mapContainer} className="absolute inset-0" data-testid="santiago-map" />

            {twinOpen && twin && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col items-start gap-2 pr-10">
                <ExploratoryBanner className="pointer-events-auto max-w-full shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur" />
                <div
                  role="tablist"
                  aria-label="Fase del gemelo exploratorio"
                  data-testid="phase-switch"
                  className="pointer-events-auto flex max-w-full flex-wrap gap-1 rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--canvas)]/90 p-1 backdrop-blur"
                >
                  {PHASE_ORDER.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={phase === p}
                      onClick={() => setPhase(p)}
                      className={`pressable rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                        phase === p ? "bg-[var(--indigo)] text-white" : "text-[var(--ink-body)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {PHASE_LABEL[p]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--canvas)]/90 px-3 py-2 backdrop-blur">
              {twinOpen ? (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">Fila máxima (% del largo del arco)</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {QUEUE_LEGEND.map((l) => (
                      <span key={l.label} className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-body)]">
                        <span className="h-1.5 w-4 rounded-full" style={{ background: l.color }} />
                        {l.label}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-body)]">
                      <span className="h-0 w-4 border-t-2 border-dashed border-white" />
                      en obra
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="map-legend">
                  {(Object.keys(KIND_STYLE) as CaseKind[]).map((k) => (
                    <span key={k} className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-body)]">
                      <span
                        className="inline-block rounded-full"
                        style={{
                          width: KIND_STYLE[k].size - 4,
                          height: KIND_STYLE[k].size - 4,
                          background: KIND_STYLE[k].color,
                          border: `2px solid ${KIND_STYLE[k].ring}`,
                        }}
                      />
                      {KIND_STYLE[k].title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* LISTA / FICHA */}
          <aside className="border-t border-[var(--hairline)] bg-[var(--side-lane)] lg:h-[760px] lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label="Nudos de Santiago">
            {!selected ? (
              <div className="p-5" data-testid="case-list">
                {groups.map((g) => {
                  const items = cases.filter((c) => c.kind === g.kind);
                  if (!items.length) return null;
                  return (
                    <div key={g.kind} className="mb-6 last:mb-0">
                      <div className="mb-2">
                        <h2 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                          {g.title} · {items.length}
                        </h2>
                        <p className="text-[12px] text-[var(--ink-muted)]">{g.hint}</p>
                      </div>
                      <ul className="flex flex-col gap-1.5">
                        {items.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              data-case-item={c.id}
                              onClick={() => selectCase(c.id)}
                              className="pressable group flex w-full items-start gap-3 rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)] px-3 py-2.5 text-left transition-colors hover:border-[var(--hairline-strong)]"
                            >
                              <span
                                className="mt-1 inline-block shrink-0 rounded-full"
                                style={{ width: 10, height: 10, background: KIND_STYLE[c.kind].color, border: `2px solid ${KIND_STYLE[c.kind].ring}` }}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-[13.5px] font-semibold leading-snug text-[var(--ink)]">{c.name}</span>
                                <span className="mt-0.5 block text-[12px] text-[var(--ink-muted)]">
                                  {c.comuna}
                                  {c.fitScore ? ` · encaje ${c.fitScore}` : ""}
                                </span>
                              </span>
                              <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {!cases.length && !loadError && <p className="text-[13px] text-[var(--ink-muted)]">Cargando nudos…</p>}
              </div>
            ) : (
              <article className="space-y-4 p-5" data-testid="case-ficha">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={backToList}
                    className="pressable inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink-body)] hover:text-[var(--ink)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Todos los nudos
                  </button>
                  <KindBadge kind={selected.kind} label={selected.kindLabel} />
                </div>
                <div>
                  <h2 className="text-[21px] font-bold leading-tight tracking-[-0.02em]">{selected.name}</h2>
                  <p className="mt-0.5 text-[13px] text-[var(--ink-muted)]">{selected.comuna}</p>
                </div>

                {selected.kind === "exploratorio" && <ExploratoryBanner />}

                {selected.kind === "piloto" && (
                  <a
                    href={selected.href ?? "/"}
                    data-testid="open-pilot"
                    className="pressable flex items-center justify-center gap-2 rounded-[7px] bg-[var(--indigo)] px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-[var(--indigo-hover)]"
                  >
                    Abrir el gemelo de El Cortijo <ArrowRight className="h-4 w-4" />
                  </a>
                )}

                {selected.kind === "exploratorio" &&
                  (twinOpen && twin ? (
                    <>
                      <button
                        type="button"
                        onClick={closeTwin}
                        className="pressable inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--hairline-mid)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--ink-body)] hover:text-[var(--ink)]"
                      >
                        <X className="h-3.5 w-3.5" /> Cerrar gemelo
                      </button>
                      <TwinPanel twin={twin} phase={phase} />
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="open-twin"
                      onClick={() => openTwin(selected.id)}
                      disabled={twinLoading}
                      className="pressable flex w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-[var(--amber)] bg-[rgba(245,166,35,0.12)] px-4 py-2.5 text-[14px] font-semibold text-[var(--amber)] hover:bg-[rgba(245,166,35,0.2)] disabled:opacity-60"
                    >
                      <Layers className="h-4 w-4" />
                      {twinLoading ? "Cargando gemelo…" : "Ver gemelo exploratorio"}
                    </button>
                  ))}
                {twinError && <p className="text-[12.5px] text-[var(--vermilion)]">{twinError}</p>}

                {selected.problem && (
                  <FichaSection title="Problema">
                    <p>{selected.problem}</p>
                    <SourceLinks urls={selected.problemSources} />
                  </FichaSection>
                )}
                {selected.pendingDecision && (
                  <FichaSection title="Decisión pendiente">
                    <p>{selected.pendingDecision}</p>
                    <SourceLinks urls={selected.decisionSources} />
                  </FichaSection>
                )}
                {selected.nud0Question && (
                  <FichaSection title="Pregunta de nud0">
                    <p className="font-medium text-[var(--ink)]">{selected.nud0Question}</p>
                  </FichaSection>
                )}
                {selected.dataNeeded && (
                  <FichaSection title="Datos que faltan">
                    <p>{selected.dataNeeded}</p>
                  </FichaSection>
                )}
                {selected.kind === "candidato" && selected.exploratoryFit && (
                  <FichaSection title="¿Sirve para un gemelo rápido?">
                    <p>{selected.exploratoryFit}</p>
                  </FichaSection>
                )}
              </article>
            )}
          </aside>
        </div>

        <p className="mt-4 text-[12px] leading-relaxed text-[var(--ink-muted)]">
          Los puntos y sus fuentes se buscaron con Croma{listing?.researchedAt ? ` (${listing.researchedAt})` : ""}; las coordenadas y las redes vienen de
          OpenStreetMap (© colaboradores de OSM, ODbL). Los gemelos exploratorios usan el mismo motor que El Cortijo, pero con demanda supuesta: sirven
          para ver el mecanismo, no para dimensionar obras.
        </p>
      </main>
    </div>
  );
}
