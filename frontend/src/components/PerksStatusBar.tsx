"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  /** Compact 32px header trigger + anchored popover (default true) */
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
    role: "Optimizador Pareto",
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
        dot: "bg-[#22C55E]",
        textClass: "text-[#86EFAC]",
        label: "En vivo",
      };
    case "standby":
      return {
        dot: "bg-[#38BDF8]",
        textClass: "text-[#7DD3FC]",
        label: "Listo",
      };
    case "cached":
      return {
        dot: "bg-[#F59E0B]",
        textClass: "text-[#9CA3AF]",
        label: "Caché",
      };
    default:
      return {
        dot: "bg-[#6B7280]",
        textClass: "text-[#9CA3AF]",
        label: fallbackLabel,
      };
  }
}

function formatKeyDetailsTooltip(details?: Record<string, string>): string {
  if (!details) return "";
  const pairs = Object.entries(details).map(([k, v]) => `${k}: ${v}`);
  return pairs.length > 0 ? ` · ${pairs.join(", ")}` : "";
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

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const onConnectionChangeRef = useRef(onConnectionChange);

  useEffect(() => {
    onConnectionChangeRef.current = onConnectionChange;
  }, [onConnectionChange]);

  useEffect(() => {
    if (backendMode) {
      setMode(backendMode);
    }
  }, [backendMode]);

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

  // Hydrate runtime URL from localStorage on mount & run initial probe
  useEffect(() => {
    const initial = getApiBaseUrl();
    setActiveUrl(initial);
    setUrlInput(initial);
    void runProbe(undefined, false);
  }, [runProbe]);

  // Keep synced if another component/tab updates localStorage URL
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

  // Close compact popover on click-outside or Escape
  useEffect(() => {
    if (!compact || !isOpen) return;

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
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
        ? "Mock Live"
        : "CTM Live"
      : "Demo local";

  const triggerStatusText = isChecking
    ? "Probando conexión…"
    : mode === "fastapi_live"
      ? `${engineShortName} · ${livePerksCount}/5 perks`
      : livePerksCount > 0
        ? `Demo local · ${livePerksCount}/5 perks`
        : "Demo local";

  const statusDotClass = isChecking
    ? "bg-[#38BDF8]"
    : mode === "fastapi_live"
      ? "bg-[#22C55E]"
      : "bg-[#F59E0B]";

  // COMPACT MODE (DEFAULT): single discrete 32px header trigger + anchored popover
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
          title={`Estado de conexión (${activeUrl}) y 5 perks`}
          className={`pressable inline-flex h-8 items-center gap-2 rounded-[7px] border px-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors ${
            isOpen
              ? "border-[var(--indigo-light)] bg-[var(--side-lane)] text-[var(--ink)]"
              : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
          }`}
        >
          {isChecking ? (
            <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#38BDF8]" />
          ) : (
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass}`} />
          )}
          <span className="tabular-nums whitespace-nowrap">{triggerStatusText}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#6B7280] transition-transform duration-150 ${
              isOpen ? "rotate-180 text-[#9CA3AF]" : ""
            }`}
          />
        </button>

        {isOpen && (
          <div
            id="nudocero-perks-popover"
            role="dialog"
            aria-label="Conexión FastAPI y estado de integraciones"
            className="animate-surface-enter absolute right-0 top-[calc(100%+8px)] z-50 w-[348px] max-w-[calc(100vw-24px)] origin-top-right rounded-[10px] border border-[#2a2a34] bg-[#0e0e12] text-[#f7f7f9] shadow-[0_20px_54px_rgba(0,0,0,0.62)]"
          >
            {/* Section 1: Engine & connection telemetry */}
            <div className="flex items-center justify-between gap-2 border-b border-[#22262C] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`} />
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[#F3F4F6]">
                    {mode === "fastapi_live" ? "FastAPI conectado" : "Motor local de respaldo"}
                  </div>
                  <div className="tabular-nums truncate font-mono text-[11px] text-[#9CA3AF]">
                    {mode === "fastapi_live"
                      ? `${engineInfo?.compare?.toUpperCase() ?? "CTM"}${ctmCount > 0 ? ` ${ctmCount}/4` : ""}${
                          latencyMs !== null ? ` · ${latencyMs} ms` : ""
                        }${engineInfo?.version ? ` · v${engineInfo.version}` : ""}`
                      : "Simulación determinista local activa"}
                  </div>
                </div>
              </div>
              <span className="tabular-nums shrink-0 font-mono text-[11px] text-[#6B7280]">
                {livePerksCount}/5 en vivo
              </span>
            </div>

            {/* Section 2: Seba LAN URL input + 1-click Probar */}
            <div className="border-b border-[#22262C] px-3.5 py-3">
              <label
                htmlFor="nudocero-api-url-input"
                className="mb-1.5 block text-[11px] font-medium text-[#9CA3AF]"
              >
                Servidor FastAPI (LAN de Seba o local)
              </label>
              <form onSubmit={handleTestSubmit} className="flex items-center gap-1.5">
                <div className="flex h-8 min-w-0 flex-1 items-center rounded-lg border border-[#22262C] bg-[#0B0C0E] pl-2.5 pr-1 transition-colors focus-within:border-[#38BDF8]/60">
                  <Plug className="mr-1.5 h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                  <input
                    id="nudocero-api-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="http://192.168.x.x:8000"
                    spellCheck={false}
                    autoComplete="off"
                    className="w-full min-w-0 bg-transparent font-mono text-[11px] text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none"
                  />
                  {isCustomUrl && (
                    <button
                      type="button"
                      onClick={handleResetDefault}
                      disabled={isChecking}
                      title={`Restaurar por defecto (${defaultUrl})`}
                      aria-label="Restaurar URL por defecto"
                      className="rounded p-1 text-[#6B7280] transition-colors hover:bg-[#171A1F] hover:text-[#E5E7EB] disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isChecking}
                  className={`pressable inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                    isDirty
                      ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#E0F2FE] hover:bg-[#38BDF8]/25"
                      : "border-[#303640] bg-[#171A1F] text-[#F3F4F6] hover:border-[#4B5563]"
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
                    feedback.tone === "ok" ? "text-[#86EFAC]" : "text-[#FCD34D]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>

            {/* Section 3: 5 Perks instrument rows */}
            <div className="px-2 py-2" role="list" aria-label="Estado de las 5 integraciones">
              <div className="px-1.5 pb-1 text-[11px] font-medium text-[#6B7280]">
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
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#171A1F]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-[#F3F4F6]">
                            {perk.label}
                          </div>
                          <div className="truncate text-[11px] text-[#6B7280]">{perk.role}</div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
                        <span className={`h-1.5 w-1.5 rounded-full ${indicator.dot}`} />
                        <span className={indicator.textClass}>{indicator.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // INLINE MODE (compact={false}): clean Linear hairline strip without neon pills
  return (
    <section
      aria-label="Estado de FastAPI e integraciones"
      className={`no-print projector-surface rounded-xl border border-[#22262C] bg-[#121417] px-3 py-2 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-live="polite"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#22262C] bg-[#0B0C0E] px-2.5 text-xs font-medium text-[#F3F4F6]"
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
            <div className="flex h-8 items-center rounded-lg border border-[#22262C] bg-[#0B0C0E] pl-2.5 pr-1 focus-within:border-[#38BDF8]/60">
              <Plug className="mr-1.5 h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
              <input
                id="nudocero-api-url-input-inline"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://192.168.x.x:8000"
                spellCheck={false}
                autoComplete="off"
                className="w-44 bg-transparent font-mono text-[11px] text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none sm:w-52"
              />
              {isCustomUrl && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  disabled={isChecking}
                  title={`Restaurar por defecto (${defaultUrl})`}
                  aria-label="Restaurar URL por defecto"
                  className="rounded p-1 text-[#6B7280] transition-colors hover:bg-[#171A1F] hover:text-[#E5E7EB] disabled:opacity-50"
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
                  ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#E0F2FE] hover:bg-[#38BDF8]/25"
                  : "border-[#303640] bg-[#171A1F] text-[#F3F4F6] hover:border-[#4B5563]"
              }`}
            >
              {isChecking && <Loader2 className="h-3 w-3 animate-spin" />}
              Probar
            </button>
          </form>

          {feedback && (
            <span
              className={`tabular-nums hidden text-[11px] xl:inline ${
                feedback.tone === "ok" ? "text-[#86EFAC]" : "text-[#FCD34D]"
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
                className="inline-flex items-center gap-1.5 text-[11px] text-[#9CA3AF]"
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${indicator.dot}`} />
                <span className="font-medium text-[#E5E7EB]">{perk.label}</span>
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
