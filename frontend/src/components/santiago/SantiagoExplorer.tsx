"use client";

import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, CornerDownLeft, ExternalLink, Layers, MapPin } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Nud0Logo } from "@/components/Nud0Logo";
import { ExploratoryBanner, ExploratoryTwinView } from "@/components/santiago/ExploratoryTwinView";
import "@/components/santiago/santiago.css";
import {
  CaseKind,
  CasePhaseId,
  CasePoint,
  CasesListing,
  DataSource,
  ExploratoryCase,
  loadCase,
  loadCases,
  sourceHost,
} from "@/lib/cases";

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const RM_BOUNDS: [[number, number], [number, number]] = [
  [-70.92, -33.62],
  [-70.5, -33.22],
];
const FLY_ZOOM = 13.2;
const LABELS_ALL_ZOOM = 12.3;

// Paleta nud0 para la leyenda y la lista (los marcadores del mapa se dibujan en santiago.css)
const KIND_STYLE: Record<CaseKind, { fill: string; ring: string; size: number; title: string; short: string }> = {
  piloto: { fill: "#4c5cc8", ring: "#dfe0fb", size: 16, title: "Piloto modelado", short: "Piloto" },
  exploratorio: { fill: "#f5a623", ring: "#0e0e12", size: 14, title: "Gemelo exploratorio", short: "Exploratorio" },
  candidato: { fill: "#f7f7f9", ring: "#8893e8", size: 12, title: "Candidato (sin gemelo)", short: "Candidato" },
};
const KIND_RANK: Record<CaseKind, number> = { piloto: 0, exploratorio: 1, candidato: 2 };

// Nombre corto para la pastilla y el contador ("Cruce Chicureo", "Entorno Costanera Center")
export function shortName(c: Pick<CasePoint, "name" | "kind">): string {
  if (c.kind === "piloto") return "El Cortijo";
  return c.name.split(":")[0].replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
}

function KindSwatch({ kind }: { kind: CaseKind }) {
  const st = KIND_STYLE[kind];
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{
        width: st.size,
        height: st.size,
        background: st.fill,
        border: `3px solid ${st.ring}`,
        boxShadow: kind === "exploratorio" ? "0 0 0 1.5px #ffe3a8, 0 0 8px rgba(245,166,35,.7)" : kind === "piloto" ? "0 0 8px rgba(136,147,232,.8)" : "0 0 0 1.5px rgba(10,10,14,.85)",
      }}
    />
  );
}

// MapLibre posiciona el contenedor externo con `transform`: el estilo (escala, brillo) va en el botón interno.
function markerElement(c: CasePoint, onClick: () => void): { wrap: HTMLElement; el: HTMLElement } {
  const wrap = document.createElement("div");
  wrap.className = "stg-mk-wrap";
  const el = document.createElement("button");
  el.type = "button";
  el.className = "stg-mk";
  el.dataset.caseId = c.id;
  el.dataset.kind = c.kind;
  el.dataset.navKey = "1";
  el.dataset.selected = "false";
  const label = shortName(c);
  el.setAttribute("aria-label", `${label} (${KIND_STYLE[c.kind].title})`);
  const halo = document.createElement("span");
  halo.className = "stg-mk-halo";
  const sel = document.createElement("span");
  sel.className = "stg-mk-sel";
  const dot = document.createElement("span");
  dot.className = "stg-mk-dot";
  const pill = document.createElement("span");
  pill.className = "stg-mk-label";
  const tag = document.createElement("b");
  tag.textContent = KIND_STYLE[c.kind].short;
  const txt = document.createElement("span");
  txt.textContent = label;
  pill.append(tag, txt);
  el.append(halo, sel, dot, pill);
  wrap.appendChild(el);
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick();
  });
  return { wrap, el };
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


export function SantiagoExplorer() {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLElement; wrap: HTMLElement }>>(new Map());
  const mainRef = useRef<HTMLElement | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [listing, setListing] = useState<CasesListing | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [twin, setTwin] = useState<ExploratoryCase | null>(null);
  const [twinLoading, setTwinLoading] = useState(false);
  const [twinError, setTwinError] = useState<string | null>(null);
  const [phase, setPhase] = useState<CasePhaseId>("construction_raw");

  const cases = useMemo(() => listing?.cases ?? [], [listing]);
  // Orden de recorrido: piloto → exploratorios → candidatos, cada grupo de norte a sur
  const navOrder = useMemo(
    () => [...cases].sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || b.lat - a.lat || a.lon - b.lon),
    [cases],
  );
  const selected = useMemo(() => cases.find((c) => c.id === selectedId) ?? null, [cases, selectedId]);
  const selIndex = selected ? navOrder.findIndex((c) => c.id === selected.id) : -1;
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

  // Mapa MapLibre (una vez). Las flechas del teclado las maneja la navegación entre nudos, no el paneo.
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: buildStyle(),
      bounds: RM_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      attributionControl: { compact: true },
      maxZoom: 18.5,
      keyboard: false,
      dragRotate: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    const syncLabels = () => mapContainer.current?.classList.toggle("stg-labels-all", map.getZoom() >= LABELS_ALL_ZOOM);
    map.on("zoom", syncLabels);
    map.on("load", () => {
      syncLabels();
      setMapReady(true);
    });
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  const overviewBounds = useCallback((): [[number, number], [number, number]] | null => {
    if (!cases.length) return null;
    const lons = cases.map((c) => c.lon);
    const lats = cases.map((c) => c.lat);
    return [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ];
  }, [cases]);

  const overviewPadding = useCallback(() => {
    const w = mapContainer.current?.clientWidth ?? 800;
    return w < 640 ? { top: 80, bottom: 110, left: 30, right: 70 } : { top: 100, bottom: 120, left: 80, right: 240 };
  }, []);

  const selectCase = useCallback((id: string | null) => {
    setSelectedId(id);
    setTwinError(null);
  }, []);

  // Marcadores
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cases.length) return;
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();
    // candidatos abajo, piloto arriba
    [...navOrder].reverse().forEach((c) => {
      const { wrap, el } = markerElement(c, () => selectCase(c.id));
      const marker = new maplibregl.Marker({ element: wrap }).setLngLat([c.lon, c.lat]).addTo(map);
      markersRef.current.set(c.id, { marker, el, wrap });
    });
    const bounds = overviewBounds();
    if (bounds) map.fitBounds(bounds, { padding: overviewPadding(), duration: 0, maxZoom: 11.2 });
  }, [cases, navOrder, mapReady, selectCase, overviewBounds, overviewPadding]);

  // Resaltar el seleccionado (más grande, brillo, etiqueta) y dejarlo encima de los demás
  useEffect(() => {
    markersRef.current.forEach(({ el, wrap }, id) => {
      const isSel = id === selectedId;
      el.dataset.selected = isSel ? "true" : "false";
      el.setAttribute("aria-pressed", isSel ? "true" : "false");
      wrap.style.zIndex = isSel ? "5" : el.dataset.kind === "piloto" ? "3" : el.dataset.kind === "exploratorio" ? "2" : "1";
    });
    mapContainer.current?.classList.toggle("stg-has-selection", !!selectedId);
  }, [selectedId, cases, mapReady]);

  // Volar al nudo seleccionado
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selected || twinOpen) return;
    const w = mapContainer.current?.clientWidth ?? 800;
    map.flyTo({
      center: [selected.lon, selected.lat],
      zoom: FLY_ZOOM,
      speed: 1.1,
      curve: 1.5,
      essential: true,
      // deja espacio para la etiqueta a la derecha del marcador
      offset: w < 640 ? [-40, -10] : [-80, 0],
    });
  }, [selected, twinOpen, mapReady]);

  const flyOverview = useCallback(() => {
    const map = mapRef.current;
    const bounds = overviewBounds();
    if (map && bounds) map.fitBounds(bounds, { padding: overviewPadding(), duration: 1300, maxZoom: 11.2, essential: true });
  }, [overviewBounds, overviewPadding]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!navOrder.length) return;
      const next = selIndex < 0 ? (dir === 1 ? 0 : navOrder.length - 1) : (selIndex + dir + navOrder.length) % navOrder.length;
      selectCase(navOrder[next].id);
    },
    [navOrder, selIndex, selectCase],
  );

  const openTwin = useCallback(async (id: string) => {
    setTwinLoading(true);
    setTwinError(null);
    try {
      const { data } = await loadCase(id);
      setTwin(data);
      setPhase("construction_raw");
      requestAnimationFrame(() => mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setTwinError("No se pudo cargar el gemelo exploratorio.");
    } finally {
      setTwinLoading(false);
    }
  }, []);

  // Volver del gemelo a Santiago con el mismo nudo seleccionado
  const closeTwin = useCallback(() => {
    setTwin(null);
    requestAnimationFrame(() => {
      mapRef.current?.resize();
      const sel = cases.find((c) => c.id === selectedId);
      const w = mapContainer.current?.clientWidth ?? 800;
      if (sel) mapRef.current?.jumpTo({ center: [sel.lon, sel.lat], zoom: FLY_ZOOM });
      if (sel) mapRef.current?.panBy(w < 640 ? [40, 10] : [80, 0], { duration: 0 });
    });
  }, [cases, selectedId]);

  const backToList = useCallback(() => {
    setTwin(null);
    selectCase(null);
    flyOverview();
  }, [selectCase, flyOverview]);

  const activate = useCallback(() => {
    if (!selected) return;
    if (selected.kind === "exploratorio") void openTwin(selected.id);
    else if (selected.kind === "piloto") window.location.href = selected.href ?? "/";
  }, [selected, openTwin]);

  // Teclado tipo mapa de juego: ← → recorren, Enter abre el gemelo, Esc vuelve a la vista general
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (twinOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeTwin();
        }
        return; // ← → cambian de fase dentro del gemelo
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        step(-1);
      } else if (e.key === "Enter") {
        // En botones comunes Enter conserva su acción; en marcadores y botones de navegación abre el gemelo
        const isOtherControl = t && (t.tagName === "A" || (t.tagName === "BUTTON" && !t.closest("[data-nav-key]")));
        if (isOtherControl || !selected) return;
        e.preventDefault();
        activate();
      } else if (e.key === "Escape") {
        if (!selected) return;
        e.preventDefault();
        backToList();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [twinOpen, step, activate, closeTwin, backToList, selected]);

  const groups: { kind: CaseKind; title: string; hint: string }[] = [
    { kind: "piloto", title: "Piloto modelado", hint: "Gemelo completo en la portada." },
    { kind: "exploratorio", title: "Gemelos exploratorios", hint: "Red OSM real, demanda supuesta (sin aforos)." },
    { kind: "candidato", title: "Candidatos con fuentes", hint: "Taco y decisión documentados; sin gemelo todavía." },
  ];

  const navBtn =
    "pressable pointer-events-auto inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-white/15 bg-[rgba(10,10,14,0.88)] px-3 text-[13px] font-semibold text-[var(--ink)] shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur transition-colors hover:border-[var(--indigo-light)] hover:bg-[rgba(76,92,200,0.35)]";

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--canvas)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[rgb(var(--canvas-rgb)/0.9)] backdrop-blur-md">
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

      <main ref={mainRef} className="nud0-container scroll-mt-[64px] pb-16 pt-8 lg:pt-10">
        {!twinOpen && (
          <div className="mb-6 max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
              <MapPin className="h-3 w-3" />
              <span>Región Metropolitana · {cases.length || "…"} nudos</span>
            </div>
            <h1 className="text-[32px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[44px] lg:text-[52px]">Santiago: dónde más sirve nud0</h1>
            <p className="mt-3 max-w-[680px] text-[15px] leading-[1.65] text-[var(--ink-body)]">
              El Cortijo es el caso piloto modelado. Estos son otros nudos con taco diario y decisiones pendientes. Recórrelos con las flechas.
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
        )}

        {loadError && <div className="mb-4 rounded-[6px] border border-[var(--vermilion)] px-3 py-2 text-[13px] text-[var(--vermilion)]">{loadError}</div>}

        {twinOpen && twin && (
          <ExploratoryTwinView
            twin={twin}
            point={selected}
            phase={phase}
            onPhase={setPhase}
            onBack={closeTwin}
            shortName={selected ? shortName(selected) : twin.case.name}
          />
        )}

        {/* El mapa de Santiago queda montado (oculto) mientras se ve el gemelo, para volver sin recargarlo */}
        <div
          className={`grid grid-cols-1 overflow-hidden rounded-[10px] border border-[var(--hairline-mid)] bg-[var(--map-well)] shadow-[0_28px_80px_rgba(0,0,0,0.45)] lg:grid-cols-[minmax(0,1fr)_400px] ${
            twinOpen ? "hidden" : ""
          }`}
        >
          {/* MAPA */}
          <div className="relative h-[62vh] min-h-[420px] lg:h-[760px]">
            <div ref={mapContainer} className="absolute inset-0" data-testid="santiago-map" />

            {/* Mini HUD: leyenda y teclas */}
            <div
              className="pointer-events-none absolute left-3 top-3 z-10 max-w-[calc(100%-70px)] rounded-[8px] border border-white/10 bg-[rgba(10,10,14,0.82)] px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur"
              data-testid="map-legend"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {(Object.keys(KIND_STYLE) as CaseKind[]).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ink)]">
                    <KindSwatch kind={k} />
                    {KIND_STYLE[k].title}
                  </span>
                ))}
              </div>
              <div className="mt-2 hidden items-center gap-2 border-t border-white/10 pt-2 text-[11px] text-[var(--ink-body)] sm:flex">
                <span className="stg-key">←</span>
                <span className="stg-key">→</span>
                <span>recorrer</span>
                <span className="stg-key">Enter</span>
                <span>abrir gemelo</span>
                <span className="stg-key">Esc</span>
                <span>vista general</span>
              </div>
            </div>

            {/* Navegación: anterior / contador / siguiente */}
            <div className="pointer-events-none absolute inset-x-3 bottom-8 z-10 flex justify-center">
              <div className="pointer-events-none flex w-full max-w-[580px] items-center gap-2">
                <button type="button" data-nav-key="1" data-testid="nav-prev" onClick={() => step(-1)} className={navBtn} aria-label="Nudo anterior">
                  <ChevronLeft className="h-5 w-5" />
                  <span className="hidden sm:inline">Anterior</span>
                </button>
                <div
                  data-testid="nav-counter"
                  aria-live="polite"
                  className="pointer-events-auto flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[8px] border border-white/15 bg-[rgba(10,10,14,0.88)] px-3 shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur"
                >
                  {selected ? (
                    <>
                      <KindSwatch kind={selected.kind} />
                      <span className="shrink-0 font-mono text-[12px] font-semibold tabular-nums text-[var(--ink-body)]">
                        {selIndex + 1} / {navOrder.length}
                      </span>
                      <span className="min-w-0 truncate text-[13px] font-semibold text-[var(--ink)]">· {shortName(selected)}</span>
                      {selected.kind !== "candidato" && (
                        <button
                          type="button"
                          data-nav-key="1"
                          onClick={activate}
                          className="pressable ml-1 hidden shrink-0 items-center gap-1 rounded-[5px] border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--amber)] hover:border-[var(--amber)] sm:inline-flex"
                          title={selected.kind === "piloto" ? "Abrir el gemelo de El Cortijo" : "Ver gemelo exploratorio"}
                        >
                          <CornerDownLeft className="h-3 w-3" />
                          Gemelo
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="truncate font-mono text-[11.5px] font-semibold text-[var(--ink-body)]">
                      {navOrder.length ? `${navOrder.length} nudos · usa las flechas` : "Cargando nudos…"}
                    </span>
                  )}
                </div>
                <button type="button" data-nav-key="1" data-testid="nav-next" onClick={() => step(1)} className={navBtn} aria-label="Nudo siguiente">
                  <span className="hidden sm:inline">Siguiente</span>
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* LISTA / FICHA */}
          <aside className="border-t border-[var(--hairline)] bg-[var(--side-lane)] lg:h-[760px] lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label="Nudos de Santiago">
            {!selected ? (
              <div className="p-5" data-testid="case-list">
                {groups.map((g) => {
                  const items = navOrder.filter((c) => c.kind === g.kind);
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
                              <span className="mt-1 inline-flex">
                                <KindSwatch kind={c.kind} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[13.5px] font-semibold leading-snug text-[var(--ink)]">{c.name}</span>
                                <span className="mt-0.5 block text-[12px] text-[var(--ink-muted)]">
                                  {c.comuna}
                                  {c.fitScore
                                    ? ` · encaje ${
                                        c.fitScore.toLowerCase() === "alta"
                                          ? "alto"
                                          : c.fitScore.toLowerCase() === "media"
                                            ? "medio"
                                            : c.fitScore.toLowerCase() === "baja"
                                              ? "bajo"
                                              : c.fitScore
                                      }`
                                    : ""}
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
                  <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    {selIndex + 1} / {navOrder.length}
                  </div>
                  <h2 className="mt-1 text-[21px] font-bold leading-tight tracking-[-0.02em]">{selected.name}</h2>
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

                {selected.kind === "exploratorio" && (
                  <button
                    type="button"
                    data-testid="open-twin"
                    data-nav-key="1"
                    onClick={() => openTwin(selected.id)}
                    disabled={twinLoading}
                    className="pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[7px] border border-dashed border-[var(--amber)] bg-[rgba(245,166,35,0.12)] px-4 py-2.5 text-[14px] font-semibold text-[var(--amber)] hover:bg-[rgba(245,166,35,0.2)] disabled:opacity-60"
                  >
                    <Layers className="h-4 w-4" />
                    {twinLoading ? "Cargando gemelo…" : "Ver gemelo exploratorio"}
                    <span className="stg-key ml-1 hidden sm:inline-flex">Enter</span>
                  </button>
                )}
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
