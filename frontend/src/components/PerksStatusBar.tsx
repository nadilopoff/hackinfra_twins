"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Flame,
  Layers,
  Loader2,
  Plug,
  RotateCcw,
  Scale,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import {
  API_URL_CHANGE_EVENT,
  BackendEngineInfo,
  BackendHealthDetails,
  BackendMode,
  PerkId,
  PerkStatus,
  checkBackendHealthDetails,
  checkFrontendPerksHealth,
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  setApiBaseUrl,
} from "@/lib/api";

export interface PerksStatusBarProps {
  /** Compact 32px header trigger + viewport-safe portal popover (default true) */
  compact?: boolean;
  /** Optional externally tracked backend mode from parent workspace */
  backendMode?: BackendMode;
  /** Fired whenever a connection test or URL update completes */
  onConnectionChange?: (result: {
    mode: BackendMode;
    apiBaseUrl: string;
    latencyMs: number | null;
  }) => void;
  /** Optional className for layout placement */
  className?: string;
}

interface PerkMeta {
  id: PerkId;
  label: string;
  role: string;
  endpoint: string;
  fallbackLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PERK_DEFINITIONS: PerkMeta[] = [
  {
    id: "velum",
    label: "Velum Labs",
    role: "Optimizador (192 combinaciones)",
    endpoint: "/api/optimize",
    fallbackLabel: "Local",
    icon: Layers,
  },
  {
    id: "croma",
    label: "Croma",
    role: "Normativa y permisos",
    endpoint: "/api/ground-truth",
    fallbackLabel: "Caché",
    icon: Scale,
  },
  {
    id: "firecrawl",
    label: "Firecrawl",
    role: "Obras y tarifas TAG",
    endpoint: "/api/ground-truth",
    fallbackLabel: "Caché",
    icon: Flame,
  },
  {
    id: "mistral",
    label: "Mistral AI",
    role: "What-If y ficha breve",
    endpoint: "/api/what-if · /api/ficha",
    fallbackLabel: "Local",
    icon: Sparkles,
  },
  {
    id: "elevenlabs",
    label: "ElevenLabs",
    role: "Voz ejecutiva 15 s",
    endpoint: "/api/voice-brief",
    fallbackLabel: "Voz web",
    icon: Volume2,
  },
];

const INITIAL_PERK_STATES: Record<PerkId, PerkStatus> = {
  velum: "fallback",
  croma: "cached",
  firecrawl: "cached",
  mistral: "fallback",
  elevenlabs: "fallback",
};

function getPerkIndicator(
  status: PerkStatus,
  fallbackLabel: string
): { dot: string; textClass: string; label: string } {
  switch (status) {
    case "live":
      return {
        dot: "bg-[var(--green)]",
        textClass: "text-[var(--green)]",
        label: "En vivo",
      };
    case "standby":
      return {
        dot: "bg-[#38BDF8]",
        textClass: "text-[#38BDF8]",
        label: "Listo",
      };
    case "cached":
      return {
        dot: "bg-[var(--amber)]",
        textClass: "text-[var(--ink-body)]",
        label: "Caché",
      };
    default:
      return {
        dot: "bg-[var(--ink-muted)]",
        textClass: "text-[var(--ink-muted)]",
        label: fallbackLabel,
      };
  }
}

function formatKeyDetailsTooltip(details?: Record<string, string>): string {
  if (!details) return "";
  const pairs = Object.entries(details).map(([k, v]) => `${k}: ${v}`);
  return pairs.length > 0 ? ` · ${pairs.join(", ")}` : "";
}

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  arrowLeft: number;
}

export function PerksStatusBar({
  compact = true,
  backendMode,
  onConnectionChange,
  className = "",
}: PerksStatusBarProps) {
  const defaultUrl = getDefaultApiBaseUrl();
  const [activeUrl, setActiveUrl] = useState<string>(defaultUrl);
  const [urlInput, setUrlInput] = useState<string>(defaultUrl);
  const [mode, setMode] = useState<BackendMode>(backendMode ?? "local_demo");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [engineInfo, setEngineInfo] = useState<BackendEngineInfo | null>(null);
  const [perkKeyDetails, setPerkKeyDetails] = useState<Partial<Record<PerkId, Record<string, string>>>>({});
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const [perkStates, setPerkStates] = useState<Record<PerkId, PerkStatus>>(INITIAL_PERK_STATES);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [portalReady, setPortalReady] = useState<boolean>(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const onConnectionChangeRef = useRef(onConnectionChange);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    onConnectionChangeRef.current = onConnectionChange;
  }, [onConnectionChange]);

  useEffect(() => {
    if (backendMode) {
      setMode(backendMode);
    }
  }, [backendMode]);

  const computeCoords = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn || typeof window === "undefined") return;
    const rect = btn.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(360, vw - margin * 2);
    const idealLeft = rect.right - width;
    const left = Math.max(margin, Math.min(idealLeft, vw - width - margin));
    const top = Math.max(margin, rect.bottom + 10);
    const maxHeight = Math.max(240, vh - top - margin);
    const triggerCenter = rect.left + rect.width / 2;
    const arrowLeft = Math.max(20, Math.min(triggerCenter - left, width - 20));
    setCoords({ top, left, width, maxHeight, arrowLeft });
  }, []);

  useLayoutEffect(() => {
    if (!compact || !isOpen) return;
    computeCoords();
    const onReflow = () => computeCoords();
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, { passive: true });
    return () => {
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow);
    };
  }, [compact, isOpen, computeCoords]);

  const runProbe = useCallback(async (targetUrl?: string, announce = false) => {
    setIsChecking(true);
    try {
      const effectiveUrl = targetUrl !== undefined ? setApiBaseUrl(targetUrl) : getApiBaseUrl();
      setActiveUrl(effectiveUrl);
      setUrlInput(effectiveUrl);

      const [backendHealth, frontendPerks]: [
        BackendHealthDetails,
        Awaited<ReturnType<typeof checkFrontendPerksHealth>>,
      ] = await Promise.all([checkBackendHealthDetails(effectiveUrl), checkFrontendPerksHealth()]);

      const elevenLabsStatus: PerkStatus = frontendPerks.elevenlabsConfigured
        ? "live"
        : backendHealth.backendElevenLabs === "live"
          ? "live"
          : "fallback";

      setMode(backendHealth.mode);
      setLatencyMs(backendHealth.latencyMs);
      setEngineInfo(backendHealth.mode === "fastapi_live" ? (backendHealth.engine ?? null) : null);
      setPerkKeyDetails(backendHealth.perkKeyDetails ?? {});
      setPerkStates({
        velum: backendHealth.perks.velum,
        croma: backendHealth.perks.croma,
        firecrawl: backendHealth.perks.firecrawl,
        mistral: backendHealth.perks.mistral,
        elevenlabs: elevenLabsStatus,
      });

      if (announce) {
        if (backendHealth.mode === "fastapi_live") {
          const engineTag =
            backendHealth.engine?.compare === "mock"
              ? "Mock"
              : backendHealth.engine?.compare
                ? backendHealth.engine.compare.toUpperCase()
                : "FastAPI";
          setFeedback({
            tone: "ok",
            text: `Conectado · ${engineTag} · ${backendHealth.latencyMs ?? 1} ms`,
          });
        } else {
          setFeedback({
            tone: "warn",
            text: "Sin respuesta · respaldo local activo",
          });
        }
      }

      onConnectionChangeRef.current?.({
        mode: backendHealth.mode,
        apiBaseUrl: effectiveUrl,
        latencyMs: backendHealth.latencyMs,
      });
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    const initial = getApiBaseUrl();
    setActiveUrl(initial);
    setUrlInput(initial);
    void runProbe(undefined, false);
  }, [runProbe]);

  useEffect(() => {
    const handleSync = () => {
      const updated = getApiBaseUrl();
      setActiveUrl(updated);
      setUrlInput(updated);
    };
    window.addEventListener(API_URL_CHANGE_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(API_URL_CHANGE_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  // Close compact popover on click-outside (checking both trigger & portaled panel) or Escape
  useEffect(() => {
    if (!compact || !isOpen) return;

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [compact, isOpen]);

  const handleTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runProbe(urlInput, true);
  };

  const handleResetDefault = async () => {
    await runProbe("", true);
  };

  const isCustomUrl = activeUrl !== defaultUrl;
  const isDirty = urlInput.trim().replace(/\/+$/, "") !== activeUrl;
  const livePerksCount = PERK_DEFINITIONS.filter((p) => perkStates[p.id] === "live").length;
  const ctmCount = engineInfo?.simulatePhasesCtm?.length ?? 0;

  const engineShortName =
    mode === "fastapi_live"
      ? engineInfo?.compare === "mock"
        ? "Datos de prueba"
        : "Gemelo en vivo"
      : "Demo local";

  const triggerStatusText = isChecking
    ? "Probando…"
    : mode === "fastapi_live"
      ? engineShortName
      : "Demo local";

  const statusDotClass = isChecking
    ? "bg-[#38BDF8]"
    : mode === "fastapi_live"
      ? "bg-[var(--green)]"
      : "bg-[var(--amber)]";

  // COMPACT MODE (DEFAULT): Apple-HIG viewport-safe portaled popover
  if (compact) {
    return (
      <div ref={containerRef} className={`no-print relative inline-flex ${className}`.trim()}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-controls="nudocero-perks-popover"
          title={`Estado de conexión (${activeUrl}) y 5 integraciones`}
          className={`pressable inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] font-semibold tracking-[0.02em] transition-colors sm:h-8 sm:gap-2 sm:px-3 ${
            isOpen
              ? "border-[var(--indigo-light)] bg-[var(--side-lane)] text-[var(--ink)] shadow-[0_0_0_2px_rgba(76,92,200,0.18)]"
              : "border-[var(--hairline-mid)] bg-[rgb(var(--side-lane-rgb)/0.85)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
          }`}
        >
          {isChecking ? (
            <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#38BDF8]" />
          ) : (
            <span className={`live-dot-pulse h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass}`} />
          )}
          <span className="hidden tabular-nums whitespace-nowrap sm:inline">{triggerStatusText}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)] transition-transform duration-150 ${
              isOpen ? "rotate-180 text-[var(--ink)]" : ""
            }`}
          />
        </button>

        {isOpen &&
          portalReady &&
          coords &&
          createPortal(
            <div
              ref={popoverRef}
              id="nudocero-perks-popover"
              role="dialog"
              aria-label="Conexión del gemelo e integraciones"
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                width: coords.width,
                maxHeight: coords.maxHeight,
              }}
              className="animate-surface-enter glass-chrome z-[95] flex flex-col overflow-hidden rounded-2xl border border-[var(--hairline-mid)] text-[var(--ink)] shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
            >
              {/* Caret arrow pointing straight to the trigger button */}
              <span
                aria-hidden="true"
                style={{ left: coords.arrowLeft - 6 }}
                className="pointer-events-none absolute -top-[6px] h-3 w-3 rotate-45 border-l border-t border-[var(--hairline-mid)] bg-[var(--side-lane)]"
              />

              <div className="overflow-y-auto">
                {/* Section 1: Engine & connection telemetry */}
                <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusDotClass}`} />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[var(--ink)]">
                        {mode === "fastapi_live" ? "FastAPI conectado" : "Motor local de respaldo"}
                      </div>
                      <div className="tabular-nums truncate font-mono text-[11px] text-[var(--ink-body)]">
                        {mode === "fastapi_live"
                          ? `${engineInfo?.compare?.toUpperCase() ?? "CTM"}${ctmCount > 0 ? ` ${ctmCount}/4` : ""}${
                              latencyMs !== null ? ` · ${latencyMs} ms` : ""
                            }${engineInfo?.version ? ` · v${engineInfo.version}` : ""}`
                          : "Simulación determinista local activa"}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums rounded-full border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-body)]">
                      {livePerksCount}/5
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      aria-label="Cerrar panel de conexión"
                      className="rounded-full p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--hairline)] hover:text-[var(--ink)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Section 2: Server URL input + 1-click Probar */}
                <div className="border-b border-[var(--hairline)] px-4 py-3">
                  <label
                    htmlFor="nudocero-api-url-input"
                    className="mb-1.5 block text-[11px] font-medium text-[var(--ink-body)]"
                  >
                    Servidor del gemelo (red local o nube)
                  </label>
                  <form onSubmit={handleTestSubmit} className="flex items-center gap-1.5">
                    <div className="flex h-8 min-w-0 flex-1 items-center rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] pl-2.5 pr-1 transition-colors focus-within:border-[var(--indigo-light)]">
                      <Plug className="mr-1.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                      <input
                        id="nudocero-api-url-input"
                        type="text"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="http://192.168.x.x:8000"
                        spellCheck={false}
                        autoComplete="off"
                        className="w-full min-w-0 bg-transparent font-mono text-[11px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      />
                      {isCustomUrl && (
                        <button
                          type="button"
                          onClick={handleResetDefault}
                          disabled={isChecking}
                          title={`Restaurar por defecto (${defaultUrl})`}
                          aria-label="Restaurar URL por defecto"
                          className="rounded p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--side-lane)] hover:text-[var(--ink)] disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isChecking}
                      className={`pressable inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isDirty
                          ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
                          : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
                      }`}
                    >
                      {isChecking && <Loader2 className="h-3 w-3 animate-spin" />}
                      Probar
                    </button>
                  </form>

                  {feedback && (
                    <p
                      aria-live="polite"
                      className={`tabular-nums mt-1.5 text-[11px] ${
                        feedback.tone === "ok" ? "text-[var(--green)]" : "text-[var(--amber)]"
                      }`}
                    >
                      {feedback.text}
                    </p>
                  )}
                </div>

                {/* Section 3: 5 Perks instrument rows */}
                <div className="px-3 py-2.5" role="list" aria-label="Estado de las 5 integraciones">
                  <div className="px-1.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Integraciones
                  </div>
                  <div className="space-y-0.5">
                    {PERK_DEFINITIONS.map((perk) => {
                      const Icon = perk.icon;
                      const status = perkStates[perk.id];
                      const indicator = getPerkIndicator(status, perk.fallbackLabel);
                      const keyDetailStr = formatKeyDetailsTooltip(perkKeyDetails[perk.id]);
                      const tooltip = `${perk.label} (${perk.endpoint}) · ${indicator.label}${keyDetailStr}`;

                      return (
                        <div
                          key={perk.id}
                          role="listitem"
                          title={tooltip}
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[rgb(var(--hairline-rgb)/0.6)]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--indigo-light)]" />
                            <div className="min-w-0">
                              <div className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                                {perk.label}
                              </div>
                              <div className="truncate text-[11px] text-[var(--ink-muted)]">{perk.role}</div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                            <span className={`h-1.5 w-1.5 rounded-full ${indicator.dot}`} />
                            <span className={indicator.textClass}>{indicator.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    );
  }

  // INLINE MODE (compact={false})
  return (
    <section
      aria-label="Estado de FastAPI e integraciones"
      className={`no-print projector-surface rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-2 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-live="polite"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2.5 text-xs font-medium text-[var(--ink)]"
          >
            {isChecking ? (
              <Loader2 className="h-3 w-3 animate-spin text-[#38BDF8]" />
            ) : (
              <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
            )}
            <span className="tabular-nums">
              {isChecking
                ? "Probando conexión…"
                : mode === "fastapi_live"
                  ? `${engineShortName}${latencyMs !== null ? ` · ${latencyMs} ms` : ""}`
                  : "Demo local"}
            </span>
          </div>

          <form onSubmit={handleTestSubmit} className="flex items-center gap-1.5">
            <label htmlFor="nudocero-api-url-input-inline" className="sr-only">
              URL del backend FastAPI (LAN o local)
            </label>
            <div className="flex h-8 items-center rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] pl-2.5 pr-1 focus-within:border-[var(--indigo-light)]">
              <Plug className="mr-1.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              <input
                id="nudocero-api-url-input-inline"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://192.168.x.x:8000"
                spellCheck={false}
                autoComplete="off"
                className="w-44 bg-transparent font-mono text-[11px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none sm:w-52"
              />
              {isCustomUrl && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  disabled={isChecking}
                  title={`Restaurar por defecto (${defaultUrl})`}
                  aria-label="Restaurar URL por defecto"
                  className="rounded p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--side-lane)] hover:text-[var(--ink)] disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isChecking}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                isDirty
                  ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white"
                  : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink)]"
              }`}
            >
              {isChecking && <Loader2 className="h-3 w-3 animate-spin" />}
              Probar
            </button>
          </form>

          {feedback && (
            <span
              className={`tabular-nums hidden text-[11px] xl:inline ${
                feedback.tone === "ok" ? "text-[var(--green)]" : "text-[var(--amber)]"
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3" role="list" aria-label="Estado de las 5 integraciones">
          {PERK_DEFINITIONS.map((perk) => {
            const status = perkStates[perk.id];
            const indicator = getPerkIndicator(status, perk.fallbackLabel);
            const keyDetailStr = formatKeyDetailsTooltip(perkKeyDetails[perk.id]);
            const tooltip = `${perk.label} — ${perk.role} (${perk.endpoint}) · ${indicator.label}${keyDetailStr}`;

            return (
              <div
                key={perk.id}
                role="listitem"
                title={tooltip}
                className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-body)]"
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${indicator.dot}`} />
                <span className="font-medium text-[var(--ink)]">{perk.label}</span>
                <span className={indicator.textClass}>{indicator.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default PerksStatusBar;
