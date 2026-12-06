"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Cpu,
  Flame,
  Layers,
  Loader2,
  Plug,
  RotateCcw,
  Scale,
  Sparkles,
  Volume2,
  Wifi,
  WifiOff,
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
  fallbackLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PERK_DEFINITIONS: PerkMeta[] = [
  {
    id: "velum",
    label: "Velum Labs",
    role: "Auto-Optimizador Pareto (/api/optimize)",
    fallbackLabel: "LOCAL",
    icon: Layers,
  },
  {
    id: "croma",
    label: "Croma",
    role: "Normativa y Permisos Chile (/api/ground-truth)",
    fallbackLabel: "CACHÉ",
    icon: Scale,
  },
  {
    id: "firecrawl",
    label: "Firecrawl",
    role: "Obras y Tarifas TAG live (/api/ground-truth)",
    fallbackLabel: "CACHÉ",
    icon: Flame,
  },
  {
    id: "mistral",
    label: "Mistral AI",
    role: "What-If NL y Ficha Breve (/api/what-if, /api/ficha)",
    fallbackLabel: "LOCAL",
    icon: Sparkles,
  },
  {
    id: "elevenlabs",
    label: "ElevenLabs",
    role: "Voz Ejecutiva 15s (/api/voice-brief)",
    fallbackLabel: "WEB TTS",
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

function getPerkBadgeStyle(status: PerkStatus): {
  pill: string;
  dot: string;
  text: string;
} {
  switch (status) {
    case "live":
      return {
        pill: "border-emerald-500/35 bg-emerald-500/10 text-emerald-200",
        dot: "bg-emerald-400",
        text: "LIVE",
      };
    case "standby":
      return {
        pill: "border-cyan-500/35 bg-cyan-500/10 text-cyan-200",
        dot: "bg-cyan-400",
        text: "API OK",
      };
    case "cached":
      return {
        pill: "border-amber-500/30 bg-amber-500/10 text-amber-200",
        dot: "bg-amber-400",
        text: "CACHÉ",
      };
    default:
      return {
        pill: "border-slate-800 bg-[#080c14] text-slate-300",
        dot: "bg-amber-400/80",
        text: "LOCAL",
      };
  }
}

function formatKeyDetailsTooltip(details?: Record<string, string>): string {
  if (!details) return "";
  const pairs = Object.entries(details).map(([k, v]) => `${k}: ${v}`);
  return pairs.length > 0 ? ` · Keys: ${pairs.join(", ")}` : "";
}

// "CTM" no se muestra en la interfaz (en Chile es una grosería): se nombra como motor de tráfico
const ENGINE_PHASE_LABELS: Record<string, string> = {
  base: "Hoy",
  construction_raw: "Obra sin plan",
  construction_reinforced: "Obra con refuerzo",
  post_construction: "Post-obra",
};

function engineDisplayName(compare: string): string {
  return compare.toLowerCase() === "ctm" ? "Motor de tráfico" : compare.toUpperCase();
}

export function PerksStatusBar({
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
  const [feedback, setFeedback] = useState<{ tone: "emerald" | "amber"; text: string } | null>(null);
  const [perkStates, setPerkStates] = useState<Record<PerkId, PerkStatus>>(INITIAL_PERK_STATES);
  const onConnectionChangeRef = useRef(onConnectionChange);
  const probingRef = useRef(false);
  const backendModeRef = useRef<BackendMode | undefined>(backendMode);
  const modeRef = useRef<BackendMode>(mode);
  modeRef.current = mode;
  backendModeRef.current = backendMode;

  useEffect(() => {
    onConnectionChangeRef.current = onConnectionChange;
  }, [onConnectionChange]);

  useEffect(() => {
    if (backendMode) {
      setMode(backendMode);
    }
  }, [backendMode]);

  const runProbe = useCallback(async (targetUrl?: string, announce = false, auto = false) => {
    // Evita que el sondeo automático se pise con un "Probar" manual
    if (probingRef.current) return;
    probingRef.current = true;
    const wasLive = modeRef.current === "fastapi_live";
    if (!auto) setIsChecking(true);
    try {
      const effectiveUrl = targetUrl !== undefined ? setApiBaseUrl(targetUrl) : getApiBaseUrl();
      setActiveUrl(effectiveUrl);
      // El sondeo automático no pisa lo que el usuario esté escribiendo en el campo URL
      if (!auto) setUrlInput(effectiveUrl);

      const [backendHealth, frontendPerks]: [
        BackendHealthDetails,
        Awaited<ReturnType<typeof checkFrontendPerksHealth>>,
      ] = await Promise.all([checkBackendHealthDetails(effectiveUrl), checkFrontendPerksHealth()]);

      const elevenLabsStatus: PerkStatus = frontendPerks.elevenlabsConfigured
        ? "live"
        : backendHealth.backendElevenLabs === "live"
          ? "live"
          : "fallback";

      // Sonda lenta/abortada pero la simulación en pantalla sí vino de la API: no rotular OFFLINE
      const keepLive =
        backendHealth.mode !== "fastapi_live" && backendModeRef.current === "fastapi_live" && targetUrl === undefined;
      setMode(
        keepLive || backendHealth.mode === "fastapi_live"
          ? "fastapi_live"
          : backendModeRef.current === "cached_mock"
            ? "cached_mock"
            : backendHealth.mode
      );
      if (!keepLive) setLatencyMs(backendHealth.latencyMs);
      setEngineInfo(backendHealth.mode === "fastapi_live" ? (backendHealth.engine ?? null) : null);
      setPerkKeyDetails(backendHealth.perkKeyDetails ?? {});
      setPerkStates({
        velum: backendHealth.perks.velum,
        croma: backendHealth.perks.croma,
        firecrawl: backendHealth.perks.firecrawl,
        mistral: backendHealth.perks.mistral,
        elevenlabs: elevenLabsStatus,
      });

      if (keepLive) {
        if (announce) {
          setFeedback({ tone: "amber", text: "Sonda /api/health lenta · datos de la API vigentes" });
        }
      } else if (auto && !wasLive && backendHealth.mode === "fastapi_live") {
        setFeedback({ tone: "emerald", text: "Motor en vivo reconectado" });
      } else if (announce) {
        if (backendHealth.mode === "fastapi_live") {
          const engineTag = backendHealth.engine?.compare
            ? ` · ${engineDisplayName(backendHealth.engine.compare)}`
            : "";
          setFeedback({
            tone: "emerald",
            text: `FastAPI OK${engineTag} (${backendHealth.latencyMs ?? 1}ms)`,
          });
        } else {
          setFeedback({
            tone: "amber",
            text: "Sin respuesta · Motor local activo",
          });
        }
      }

      onConnectionChangeRef.current?.({
        mode: backendHealth.mode,
        apiBaseUrl: effectiveUrl,
        latencyMs: backendHealth.latencyMs,
      });
    } finally {
      probingRef.current = false;
      setIsChecking(false);
    }
  }, []);

  // Recuperación automática: mientras no haya motor en vivo, volver a sondear cada 15 s
  // (onConnectionChange recarga red, datos en terreno y simulación al reconectar).
  useEffect(() => {
    if (mode === "fastapi_live") return;
    const iv = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void runProbe(undefined, false, true);
    }, 15000);
    return () => clearInterval(iv);
  }, [mode, runProbe]);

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

  const handleTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runProbe(urlInput, true);
  };

  const handleResetDefault = async () => {
    await runProbe("", true);
  };

  const isCustomUrl = activeUrl !== defaultUrl;
  const isDirty = urlInput.trim().replace(/\/+$/, "") !== activeUrl;
  const ctmCount = engineInfo?.simulatePhasesCtm?.length ?? 0;
  const engineLabel =
    mode === "fastapi_live" && engineInfo?.compare
      ? `${engineDisplayName(engineInfo.compare)}${ctmCount > 0 ? ` ${ctmCount}/4` : ""}`
      : null;
  const engineTooltip = engineInfo
    ? `${engineInfo.compare && engineInfo.compare.toLowerCase() !== "ctm" ? `Motor ${engineInfo.compare.toUpperCase()}` : "Motor de tráfico (modelo de celdas)"}${
        engineInfo.version ? ` v${engineInfo.version}` : ""
      }${ctmCount > 0 ? ` · Fases con modelo de celdas: ${engineInfo.simulatePhasesCtm.map((p) => ENGINE_PHASE_LABELS[p] ?? p).join(", ")}` : ""}`
    : undefined;

  return (
    <section
      aria-label="Estado de FastAPI e integraciones Perks"
      className={`no-print rounded-xl border border-slate-800/90 bg-[#0d121c] px-3 py-2 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* LEFT: FASTAPI LIVE STATUS + ENGINE BADGE + 1-CLICK SEBA LAN URL SWITCHER */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold ${
              isChecking
                ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                : mode === "fastapi_live"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-300"
            }`}
          >
            {isChecking ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : mode === "fastapi_live" ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            <span>
              {isChecking
                ? "PROBANDO…"
                : mode === "fastapi_live"
                  ? `FASTAPI LIVE${latencyMs !== null ? ` · ${latencyMs}ms` : ""}`
                  : mode === "cached_mock"
                    ? "FASTAPI OFFLINE · PRECALCULADO"
                    : "FASTAPI OFFLINE · LOCAL"}
            </span>
          </div>

          {engineLabel && (
            <div
              title={engineTooltip}
              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-200"
            >
              <Cpu className="h-3 w-3 shrink-0" />
              <span>{engineLabel}</span>
            </div>
          )}

          <form onSubmit={handleTestSubmit} className="flex items-center gap-1.5">
            <label htmlFor="nudocero-api-url-input" className="sr-only">
              URL del backend FastAPI (LAN o localhost)
            </label>
            <div className="flex items-center rounded-lg border border-slate-700/90 bg-[#080c14] pl-2 pr-1 focus-within:border-cyan-500/70">
              <Plug className="mr-1.5 h-3 w-3 shrink-0 text-slate-500" />
              <input
                id="nudocero-api-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://192.168.x.x:8000"
                spellCheck={false}
                autoComplete="off"
                className="w-44 bg-transparent py-1 font-mono text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none sm:w-52"
              />
              {isCustomUrl && (
                <button
                  type="button"
                  onClick={handleResetDefault}
                  disabled={isChecking}
                  title={`Restaurar por defecto (${defaultUrl})`}
                  aria-label="Restaurar URL por defecto"
                  className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isChecking}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition disabled:opacity-50 ${
                isDirty
                  ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
              }`}
            >
              {isChecking ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              Probar
            </button>
          </form>

          {feedback && (
            <span
              className={`hidden font-mono text-[10px] xl:inline ${
                feedback.tone === "emerald" ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        {/* RIGHT: 5 PERKS TELEMETRY PILLS */}
        <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label="Estado de las 5 perks">
          <span className="mr-0.5 hidden font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-500 sm:inline">
            PERKS
          </span>
          {PERK_DEFINITIONS.map((perk) => {
            const Icon = perk.icon;
            const status = perkStates[perk.id];
            const style = getPerkBadgeStyle(status);
            const shortState = status === "fallback" ? perk.fallbackLabel : style.text;
            const keyDetailStr = formatKeyDetailsTooltip(perkKeyDetails[perk.id]);
            const tooltip = `${perk.label} — ${perk.role} · Estado: ${shortState}${keyDetailStr}`;

            return (
              <div
                key={perk.id}
                role="listitem"
                title={tooltip}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] transition ${style.pill}`}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                <Icon className="h-3 w-3 shrink-0 opacity-80" />
                <span className="font-medium">{perk.label}</span>
                <span className="text-[9px] opacity-75">{shortState}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default PerksStatusBar;
