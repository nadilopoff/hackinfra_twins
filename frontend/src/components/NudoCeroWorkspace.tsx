"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JudgeRemote } from "@/components/JudgeRemote";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Columns2,
  Construction,
  FileText,
  HardHat,
  Layers,
  Link2,
  Loader2,
  Minus,
  Pause,
  Play,
  Radio,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { DEMO_PRESETS, EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { GROUND_TRUTH_FALLBACK } from "@/data/groundTruthCache";
import {
  BackendMode,
  checkBackendHealth,
  compareSimulation,
  generateFicha,
  getGroundTruth,
  getCachedNetworkGraph,
  getNetworkGraph,
  requestVoiceAudio,
  runOptimizer,
  runWhatIf,
} from "@/lib/api";
import { buildLocalFicha, runLocalComparison } from "@/lib/localSim";
import { buildShareableScenarioUrl, decodeScenarioFromSearchParams } from "@/lib/reproUrl";
import {
  CompareSimulationResponse,
  FichaResponse,
  GroundTruthResponse,
  NetworkGraph,
  OptimizeResponse,
  SimulationPhase,
  SimulationRequest,
} from "@/types/contract";
import { DemoGuideOverlay } from "@/components/DemoGuideOverlay";
import { FichaModal } from "@/components/FichaModal";
import { PaybackChart } from "@/components/PaybackChart";
import { SequencePanel } from "@/components/SequencePanel";
import { formatClp, formatLostHours, formatPaybackMonths, formatPaybackShort, sanitizeUserText } from "@/lib/format";
import { PerksStatusBar } from "@/components/PerksStatusBar";
import { TrafficMapCanvas } from "@/components/TrafficMapCanvas";

type RightTab = "spillback" | "construction" | "terreno" | "ai";

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

const PHASE_LABELS: Record<SimulationPhase, { short: string; badge: string; tone: "neutral" | "red" | "amber" | "emerald" }> = {
  base: { short: "Base (Hoy)", badge: "ESCENARIO BASE · HOY", tone: "neutral" },
  construction_raw: {
    short: "En Obra (Sin Refuerzo)",
    badge: "FASE 1A · OBRA SIN REFUERZO",
    tone: "red",
  },
  construction_reinforced: {
    short: "En Obra (Con Refuerzo)",
    badge: "FASE 1B · OBRA + PLAN REFUERZO",
    tone: "amber",
  },
  post_construction: {
    short: "Post-Obra",
    badge: "FASE 2 · OBRA TERMINADA",
    tone: "emerald",
  },
};

// Formato es-CL (coma decimal, punto de miles); "—" si el valor no es un número finito.
function fmtNum(n: number | null | undefined, maxDec = 0) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  const r = Number(n.toFixed(maxDec));
  return (r === 0 ? 0 : r).toLocaleString("es-CL", { maximumFractionDigits: maxDec }); // sin "-0"
}

// % por corredor: entero, salvo que redondear muestre ±100 % sin serlo (p. ej. -99,9 %).
function fmtPct(n: number) {
  const a = Math.abs(n);
  return `${n > 0 && Number(n.toFixed(0)) !== 0 ? "+" : ""}${fmtNum(n, a >= 99.5 && a < 100 ? 1 : 0)} %`;
}

function formatDeltaPct(current: number, base: number, inverseGood = true) {
  if (!base || !Number.isFinite(current) || !Number.isFinite(base)) return { label: "0 %", good: true, pct: 0 };
  const pct = Math.round(((current - base) / base) * 100);
  const good = inverseGood ? pct <= 0 : pct >= 0;
  return {
    label: `${pct > 0 ? "+" : ""}${fmtNum(pct)} %`,
    good,
    pct,
  };
}

function formatSnapshotDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "fecha no disponible";
  return d.toLocaleDateString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatClock(tSec: number) {
  const baseMin = 7 * 60 + 30 + Math.floor(tSec / 60);
  const hh = Math.floor(baseMin / 60)
    .toString()
    .padStart(2, "0");
  const mm = (baseMin % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

export function NudoCeroWorkspace() {
  const initialPreset = DEMO_PRESETS[2]; // Start on Optimal NudoCero so first impression shines!

  // Red OSM de la API (null hasta que llegue). La red dibujada siempre sale del mismo origen que los frames.
  const [apiNetwork, setApiNetwork] = useState<NetworkGraph | null>(null);
  const apiNetworkRef = useRef<NetworkGraph | null>(null);
  const [simMode, setSimMode] = useState<BackendMode>("local_demo");
  // Origen de la simulación en pantalla (para que una sonda tardía no rebaje el rótulo sobre datos en vivo)
  const simModeRef = useRef<BackendMode>("local_demo");
  const [backendMode, setBackendMode] = useState<BackendMode>("local_demo");
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [request, setRequest] = useState<SimulationRequest>(initialPreset.request);
  const [selectedPhase, setSelectedPhase] = useState<SimulationPhase>("post_construction");
  const [splitView, setSplitView] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<RightTab>("spillback");

  // Simulation result (immediately hydrated synchronously with deterministic local engine so zero blank states)
  const [sim, setSim] = useState<CompareSimulationResponse>(() => runLocalComparison(initialPreset.request));
  const [isSimulating, setIsSimulating] = useState(false);
  // Request al que corresponde `sim` (para no lanzar /api/sequence en paralelo al compare)
  const [simRequest, setSimRequest] = useState<SimulationRequest | null>(null);
  // false hasta que resuelve el primer compare (API o fallback local): evita mostrar cifras provisorias
  // del motor local que luego saltan, y evita el mismatch de hidratación de computeTimeMs.
  const [hasFirstResult, setHasFirstResult] = useState(false);

  // Playback state
  const [frameIdx, setFrameIdx] = useState<number>(28);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [camera, setCamera] = useState<CameraState | null>(null);

  // Perks data states
  const [groundTruth, setGroundTruth] = useState<GroundTruthResponse>(GROUND_TRUTH_FALLBACK);
  const [optResult, setOptResult] = useState<OptimizeResponse | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [whatIfInput, setWhatIfInput] = useState("");
  const [isParsingWhatIf, setIsParsingWhatIf] = useState(false);
  const [whatIfFeedback, setWhatIfFeedback] = useState<string | null>(null);

  // Ficha modal & Voice state
  const [fichaOpen, setFichaOpen] = useState(false);
  const [fichaLoading, setFichaLoading] = useState(false);
  const [fichaData, setFichaData] = useState<FichaResponse>(() =>
    buildLocalFicha(runLocalComparison(initialPreset.request))
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Hydrate reproducible scenario from URL query params if shared
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const decoded = decodeScenarioFromSearchParams(
      window.location.search,
      initialPreset.request,
      "post_construction"
    );
    if (decoded.hasScenarioParams) {
      setRequest(decoded.request);
      setActivePresetId("custom");
      if (decoded.phase) setSelectedPhase(decoded.phase);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initial backend probe & network/ground-truth fetch
  useEffect(() => {
    let mounted = true;
    (async () => {
      const mode = await checkBackendHealth();
      if (!mounted) return;
      // Si la simulación mostrada ya vino de la API, una sonda lenta no la rotula como local
      if (!(mode !== "fastapi_live" && simModeRef.current === "fastapi_live")) {
        setBackendMode(mode);
      }

      const [netRes, gtRes] = await Promise.all([getNetworkGraph(), getGroundTruth()]);
      if (!mounted) return;
      if (netRes.mode === "fastapi_live") {
        apiNetworkRef.current = netRes.data;
        setApiNetwork(netRes.data);
      }
      setGroundTruth(gtRes.data);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const hasApiNetwork = apiNetwork !== null;

  // Con la API en vivo, "obras cercanas" no altera resultados (el backend aún no lo usa): no enviarlo.
  useEffect(() => {
    if (backendMode === "fastapi_live" && request.includeNearbyRoadworks) {
      setRequest((r) => ({ ...r, includeNearbyRoadworks: false }));
    }
  }, [backendMode, request.includeNearbyRoadworks]);

  // Re-run comparison whenever request changes
  useEffect(() => {
    let cancelled = false;
    setIsSimulating(true);
    const timer = setTimeout(async () => {
      const res = await compareSimulation(request);
      if (cancelled) return;
      let data = res.data;
      let mode = res.mode;
      // Frames de la API (en vivo o precalculados) sin la red de la API: los ids no calzan y el mapa
      // quedaría muerto. Reintentar la red con más plazo (o su snapshot en /mock); si no llega,
      // usar el motor local completo (red + frames).
      if (mode !== "local_demo" && !apiNetworkRef.current) {
        let net: NetworkGraph | null = null;
        if (mode === "fastapi_live") {
          const netRes = await getNetworkGraph(8000);
          if (cancelled) return;
          if (netRes.mode === "fastapi_live") net = netRes.data;
        }
        if (!net) {
          net = await getCachedNetworkGraph();
          if (cancelled) return;
        }
        if (net) {
          apiNetworkRef.current = net;
          setApiNetwork(net);
        } else {
          data = runLocalComparison(request);
          mode = "local_demo";
        }
      }
      setSim(data);
      setSimRequest(request);
      setSimMode(mode);
      simModeRef.current = mode;
      setBackendMode(mode);
      setHasFirstResult(true);
      setIsSimulating(false);
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // hasApiNetwork: si la red de la API llega tarde, se recalcula para pasar a frames de la API
  }, [request, hasApiNetwork]);

  const totalFrames = Math.max(1, sim.phases.base.frames.length);

  // Advance timeline frame smoothly when playing
  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(120, Math.round(520 / playbackSpeed));
    const iv = setInterval(() => {
      // El frame 0 (07:30) viene vacío: el loop vuelve al 1
      setFrameIdx((prev) => (prev + 1 >= totalFrames ? Math.min(1, totalFrames - 1) : prev + 1));
    }, ms);
    return () => clearInterval(iv);
  }, [isPlaying, playbackSpeed, totalFrames]);

  const network = useMemo<NetworkGraph>(
    () => (simMode !== "local_demo" && apiNetwork ? apiNetwork : EL_CORTIJO_NETWORK),
    [simMode, apiNetwork]
  );

  const basePhase = sim.phases.base;
  const activePhaseData = sim.phases[selectedPhase];

  const baseEdges = useMemo(
    () => basePhase.frames[frameIdx % basePhase.frames.length]?.edges ?? [],
    [basePhase, frameIdx]
  );
  const activeEdges = useMemo(
    () => activePhaseData.frames[frameIdx % activePhaseData.frames.length]?.edges ?? [],
    [activePhaseData, frameIdx]
  );
  const currentTSec = activePhaseData.frames[frameIdx % activePhaseData.frames.length]?.tSec ?? 0;

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = DEMO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setRequest(preset.request);
    setSelectedPhase(preset.recommendedPhase);
    setFrameIdx(28);
    if (preset.id === "construction_valley") {
      setActiveTab("construction");
    } else if (preset.id === "trap_spillback") {
      setActiveTab("spillback");
    }
  }, []);

  const handleOpenFicha = async () => {
    if (fichaLoading) return;
    setFichaLoading(true);
    try {
      const res = await generateFicha(sim);
      setFichaData(res.data);
      setFichaOpen(true);
    } finally {
      setFichaLoading(false);
    }
  };

  const handleVoiceBrief = async () => {
    if (isSpeaking) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    const fichaRes = await generateFicha(sim);
    setFichaData(fichaRes.data);
    const script = fichaRes.data.voiceScript15s;

    const voice = await requestVoiceAudio(script);
    if (!voice.fallback && voice.audioUrl) {
      const audio = new Audio(voice.audioUrl);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play().catch(() => setIsSpeaking(false));
      return;
    }

    // Browser Web Speech fallback (zero-fail demo in table judging)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(script);
      utt.lang = "es-CL";
      utt.rate = 1.04;
      utt.onend = () => setIsSpeaking(false);
      utt.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utt);
    } else {
      setIsSpeaking(false);
    }
  };

  const handleRunOptimizer = async () => {
    setIsOptimizing(true);
    const res = await runOptimizer(request);
    setOptResult(res.data);
    setIsOptimizing(false);
  };

  const handleWhatIfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatIfInput.trim()) return;
    setIsParsingWhatIf(true);
    const res = await runWhatIf(whatIfInput, request);
    setRequest(res.data);
    setActivePresetId("custom");
    // Solo se atribuye a Mistral cuando la API declara source "live"; si no, se dice qué lo interpretó.
    const whatIfLabel =
      res.mode !== "fastapi_live"
        ? "intérprete local, sin conexión"
        : res.source === "live"
          ? "Mistral AI"
          : res.source === "cached_snapshot"
            ? "respuesta precalculada"
            : "parser por reglas, sin IA";
    const whatIfExtra = res.source === "live" && res.explanation?.trim() ? ` ${res.explanation.trim()}` : "";
    setWhatIfFeedback(`Escenario actualizado desde lenguaje natural (${whatIfLabel}).${whatIfExtra}`);
    setIsParsingWhatIf(false);
  };

  const delayDelta = formatDeltaPct(activePhaseData.kpis.avgDelaySec, basePhase.kpis.avgDelaySec, true);
  const queueDelta = formatDeltaPct(activePhaseData.kpis.maxQueueMeters, basePhase.kpis.maxQueueMeters, true);
  const completedDelta = formatDeltaPct(activePhaseData.kpis.completedTrips, basePhase.kpis.completedTrips, false);
  const pendingDelta = formatDeltaPct(activePhaseData.kpis.pendingTrips, basePhase.kpis.pendingTrips, true);

  return (
    <div className="flex min-h-screen flex-col bg-[#080B11] text-slate-100">
      {/* TOP TELEMETRY BAR */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-800/90 bg-[#080B11]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 font-mono text-sm font-bold text-cyan-300">
              N0
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold tracking-tight text-white">
                  NudoCero
                </h1>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-300">
                  EL CORTIJO × VESPUCIO NORTE
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Digital Twin Anti-Spillback · 3 Fases (Hoy / Obra / Post-Obra) · Track 02 Patagónica
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Origen de la simulación en pantalla: API en vivo / precalculado / motor local */}
            <div
              title={
                !hasFirstResult
                  ? undefined
                  : simMode === "fastapi_live"
                    ? "Resultados del motor de tráfico en vivo (API)"
                    : simMode === "cached_mock"
                      ? "Sin conexión a la API: resultado precalculado por el mismo motor de tráfico"
                      : "Sin conexión a la API: aproximación local del navegador, cifras no comparables con la versión en vivo"
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold ${
                !hasFirstResult
                  ? "border-slate-700 bg-slate-900/80 text-slate-400"
                  : simMode === "fastapi_live"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  !hasFirstResult
                    ? "bg-slate-500 animate-pulse"
                    : simMode === "fastapi_live"
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-amber-400"
                }`}
              />
              {!hasFirstResult
                ? "CONECTANDO AL MOTOR…"
                : simMode === "fastapi_live"
                  ? "FASTAPI LIVE"
                  : simMode === "cached_mock"
                    ? "RESULTADO PRECALCULADO"
                    : "MOTOR LOCAL APROXIMADO"}
            </div>

            {/* Reproducible hash & seed */}
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 font-mono text-[10px] text-slate-300 sm:inline-flex"
              title={hasFirstResult ? `Hash SHA-256 completo: ${sim.reproducibleHash}` : undefined}
            >
              <span>SEED #{request.seed}</span>
              <span className="text-slate-600">|</span>
              <span className="text-cyan-300">{hasFirstResult ? sim.reproducibleHash.slice(0, 12) : "—"}</span>
              <span className="text-slate-600">|</span>
              <span suppressHydrationWarning>{!hasFirstResult ? "— ms" : simMode === "cached_mock" ? "precalculado" : `${fmtNum(sim.computeTimeMs)} ms`}</span>
            </div>

            {/* Acceso a la Guía Mesa en pantallas angostas (el botón flotante solo aparece desde 1600 px) */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "g" }))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] font-semibold text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-200 min-[1600px]:hidden"
              title="Abrir guía rápida de pitch (atajo: tecla G)"
            >
              Guía (G)
            </button>

            {/* Copy Reproducible URL Button */}
            <button
              onClick={async () => {
                if (typeof window === "undefined") return;
                const url = buildShareableScenarioUrl(
                  `${window.location.origin}${window.location.pathname}`,
                  request,
                  selectedPhase
                );
                window.history.replaceState(null, "", url);
                try {
                  await navigator.clipboard.writeText(url);
                } catch {
                  // Clipboard unavailable in insecure context
                }
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200"
              title="Copiar URL reproducible con esta semilla, demanda e intervención"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? "Copiado" : "Link"}
            </button>

            {/* ElevenLabs Voice Brief Button */}
            <button
              onClick={handleVoiceBrief}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                isSpeaking
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
              }`}
            >
              {isSpeaking ? <VolumeX className="h-3.5 w-3.5 animate-pulse" /> : <Volume2 className="h-3.5 w-3.5" />}
              {isSpeaking ? "Detener Voz" : "Veredicto Voz (15s)"}
            </button>

            {/* Ficha Breve PDF Button */}
            <button
              onClick={handleOpenFicha}
              disabled={fichaLoading}
              aria-busy={fichaLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-wait disabled:opacity-60"
            >
              {fichaLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              {fichaLoading ? "Generando…" : "Ficha Breve"}
            </button>
          </div>
        </div>
      </header>

      {/* Franja visible cuando no hay motor en vivo: las cifras no deben confundirse con la versión en vivo */}
      {hasFirstResult && simMode !== "fastapi_live" && (
        <div
          role="status"
          className="no-print border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-[11px] font-medium text-amber-200"
        >
          {simMode === "cached_mock"
            ? "Sin conexión al motor de tráfico: resultados precalculados del mismo modelo (presets de la demo)."
            : "Sin conexión al motor de tráfico: aproximación local del navegador, cifras no comparables con la versión en vivo."}
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="no-print mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-3 p-3 lg:p-4">
        {/* LIVE FASTAPI + PERKS STATUS BAR */}
        <PerksStatusBar
          backendMode={backendMode}
          onConnectionChange={({ mode }) => {
            if (mode !== "fastapi_live") {
              // Sonda fallida: no rebajar el rótulo si lo que se muestra vino de la API
              if (simModeRef.current === "fastapi_live") return;
              setBackendMode(simModeRef.current === "cached_mock" ? "cached_mock" : mode);
              return;
            }
            setBackendMode(mode);
            Promise.all([getNetworkGraph(), getGroundTruth(), compareSimulation(request)]).then(
              ([netRes, gtRes, simRes]) => {
                if (netRes.mode === "fastapi_live") {
                  apiNetworkRef.current = netRes.data;
                  setApiNetwork(netRes.data);
                }
                setGroundTruth(gtRes.data);
                // Solo mostrar frames de la API (en vivo o precalculados) si también tenemos su red (mismos ids)
                let nextMode: BackendMode = simRes.mode;
                if (simRes.mode !== "local_demo" && apiNetworkRef.current) {
                  setSim(simRes.data);
                } else {
                  setSim(simRes.mode === "local_demo" ? simRes.data : runLocalComparison(request));
                  nextMode = "local_demo";
                }
                setSimMode(nextMode);
                simModeRef.current = nextMode;
                setBackendMode(nextMode);
                setHasFirstResult(true);
              }
            );
          }}
        />

        {/* 3 ONE-CLICK DEMO PRESETS (BUILT FOR TORNEO POR MESAS) */}
        <section className="grid gap-2 md:grid-cols-3">
          {DEMO_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            const ringStyle =
              preset.accent === "red"
                ? active
                  ? "border-red-500/70 bg-red-950/25"
                  : "border-slate-800 bg-[#0d121c] hover:border-red-500/40"
                : preset.accent === "amber"
                  ? active
                    ? "border-amber-500/70 bg-amber-950/25"
                    : "border-slate-800 bg-[#0d121c] hover:border-amber-500/40"
                  : active
                    ? "border-emerald-500/70 bg-emerald-950/25"
                    : "border-slate-800 bg-[#0d121c] hover:border-emerald-500/40";

            const badgeColor =
              preset.accent === "red"
                ? "text-red-400"
                : preset.accent === "amber"
                  ? "text-amber-400"
                  : "text-emerald-400";

            return (
              <button
                key={preset.id}
                onClick={() => handleApplyPreset(preset.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${ringStyle}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono text-[10px] font-bold tracking-wider ${badgeColor}`}>
                    {preset.badge}
                  </span>
                  {active && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white">
                      ACTIVO
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-display text-sm font-semibold text-slate-100">
                  {preset.title}
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{preset.subtitle}</p>
              </button>
            );
          })}
        </section>

        {/* CORE WORKSPACE: LEFT MAPS + KPIs (7 COLS) / RIGHT TACTICAL DECK (5 COLS) */}
        <div className="grid flex-1 gap-3 lg:grid-cols-12">
          {/* LEFT 7 COLS: LIVE SPLIT-SCREEN DIGITAL TWIN */}
          <section className="flex flex-col gap-3 lg:col-span-7">
            {/* Phase Selector + Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0d121c] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1">
                {(["construction_raw", "construction_reinforced", "post_construction"] as SimulationPhase[]).map(
                  (ph) => {
                    const isSel = selectedPhase === ph;
                    return (
                      <button
                        key={ph}
                        onClick={() => setSelectedPhase(ph)}
                        className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                          isSel
                            ? ph === "construction_raw"
                              ? "bg-red-500/20 text-red-200 ring-1 ring-red-500/60"
                              : ph === "construction_reinforced"
                                ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/60"
                                : "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/60"
                            : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200"
                        }`}
                      >
                        {PHASE_LABELS[ph].short}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSplitView((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-slate-500"
                  title="Alternar vista dividida Base vs Propuesta"
                >
                  {splitView ? <Columns2 className="h-3.5 w-3.5 text-cyan-400" /> : <Square className="h-3.5 w-3.5" />}
                  {splitView ? "Split A/B" : "Única"}
                </button>

                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50"
                  aria-label={isPlaying ? "Pausar simulación" : "Reproducir simulación"}
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>

                <button
                  onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-cyan-300 hover:border-cyan-500/50"
                >
                  {playbackSpeed}x
                </button>
              </div>
            </div>

            {/* Map Arena */}
            <div
              className={`grid h-[380px] gap-2.5 sm:h-[430px] ${
                splitView ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {splitView && (
                <TrafficMapCanvas
                  title="Referencia · Misma Demanda"
                  badgeText="ESCENARIO BASE · HOY"
                  badgeTone="neutral"
                  network={network}
                  edgeStates={baseEdges}
                  phaseAvgSpeedKmh={basePhase.kpis?.avgSpeedKmh}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  syncedCamera={camera}
                  onCameraMove={setCamera}
                  compact
                />
              )}

              <TrafficMapCanvas
                title={splitView ? "Propuesta Comparada" : "Gemelo Digital Activo"}
                badgeText={PHASE_LABELS[selectedPhase].badge}
                badgeTone={
                  selectedPhase === "post_construction" && activePhaseData.spillback.movedCongestion
                    ? "red"
                    : PHASE_LABELS[selectedPhase].tone
                }
                network={network}
                edgeStates={activeEdges}
                phaseAvgSpeedKmh={activePhaseData.kpis?.avgSpeedKmh}
                isPlaying={isPlaying}
                playbackSpeed={playbackSpeed}
                syncedCamera={camera}
                onCameraMove={setCamera}
                compact={splitView}
              />
            </div>

            {/* Timeline Scrubber + Identical Demand Guarantee */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0d121c] px-3.5 py-2">
              <div className="flex flex-1 items-center gap-3">
                <span className="font-mono text-xs font-bold text-cyan-300">
                  {formatClock(currentTSec)} AM
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, totalFrames - 1)}
                  value={Math.min(frameIdx, Math.max(0, totalFrames - 1))}
                  onChange={(e) => setFrameIdx(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                />
                <span className="font-mono text-[10px] text-slate-400">08:30 AM</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                <span className="rounded border border-slate-700/80 bg-slate-900 px-2 py-0.5 text-slate-300">
                  MISMA DEMANDA: {Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1))} autos/h ·{" "}
                  {Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1))} camiones/h
                </span>
                {isSimulating && <span className="text-cyan-400">Calculando…</span>}
              </div>
            </div>

            {/* 4 MANDATORY BRIEF KPIs (A/B DIRECT COMPARISON) */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <KpiCard
                label="DEMORA PROMEDIO"
                value={`${fmtNum(activePhaseData.kpis.avgDelaySec, 1)} s`}
                baseLabel={`Base: ${fmtNum(basePhase.kpis.avgDelaySec, 1)} s`}
                delta={delayDelta}
                pending={!hasFirstResult}
              />
              <KpiCard
                label="FILA MÁXIMA"
                value={`${fmtNum(activePhaseData.kpis.maxQueueMeters)} m`}
                baseLabel={`Base: ${fmtNum(basePhase.kpis.maxQueueMeters)} m`}
                delta={queueDelta}
                pending={!hasFirstResult}
              />
              <KpiCard
                label="VIAJES COMPLETADOS"
                value={fmtNum(activePhaseData.kpis.completedTrips)}
                baseLabel={`Base: ${fmtNum(basePhase.kpis.completedTrips)}`}
                delta={completedDelta}
                pending={!hasFirstResult}
              />
              <KpiCard
                label="VIAJES PENDIENTES"
                value={fmtNum(activePhaseData.kpis.pendingTrips)}
                baseLabel={`Base: ${fmtNum(basePhase.kpis.pendingTrips)}`}
                delta={pendingDelta}
                pending={!hasFirstResult}
              />
            </div>
          </section>

          {/* RIGHT 5 COLS: TACTICAL ANALYTICS, CONSTRUCTION, TERRENO & AI */}
          <section className="flex flex-col rounded-xl border border-slate-800 bg-[#0b1019] lg:col-span-5">
            {/* Tabs */}
            <div className="grid grid-cols-4 border-b border-slate-800 p-1.5">
              {[
                { id: "spillback" as RightTab, label: "Anti-Spillback", icon: Activity },
                { id: "construction" as RightTab, label: "Obra & Payback", icon: HardHat },
                { id: "terreno" as RightTab, label: "En Terreno", icon: Scale },
                { id: "ai" as RightTab, label: "IA Copilot", icon: Sparkles },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-slate-800 text-cyan-300 shadow-sm"
                        : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* TAB 1: ANTI-SPILLBACK & DESIGN CONTROLS */}
              {activeTab === "spillback" && (
                <>
                  {/* Anti-Spillback Traffic Light: en obra mide derrame (score), en post-obra traslado (movedCongestion) */}
                  {(() => {
                    const sp = activePhaseData.spillback;
                    const isObra = selectedPhase === "construction_raw" || selectedPhase === "construction_reinforced";
                    const isBase = selectedPhase === "base";
                    const alert = isObra ? sp.spillbackScore > 0 : sp.movedCongestion;
                    const severe = alert && (!isObra || sp.spillbackScore >= 0.3);
                    const tone = isBase ? "slate" : !alert ? "emerald" : severe ? "red" : "amber";
                    const boxCls = {
                      slate: "border-slate-700 bg-slate-900/40",
                      emerald: "border-emerald-500/45 bg-emerald-950/25",
                      amber: "border-amber-500/50 bg-amber-950/25",
                      red: "border-red-500/50 bg-red-950/30",
                    }[tone];
                    const txtCls = {
                      slate: "text-slate-300",
                      emerald: "text-emerald-300",
                      amber: "text-amber-300",
                      red: "text-red-300",
                    }[tone];
                    const title = isBase
                      ? "Situación actual (referencia)"
                      : isObra
                        ? "¿La obra derrama fila?"
                        : "¿Movió el taco a otra calle?";
                    const label = isBase
                      ? null
                      : isObra
                        ? alert
                          ? "SÍ · DERRAME EN OBRA"
                          : "NO · SIN DERRAME"
                        : alert
                          ? "SÍ · TRASLADA EL TACO"
                          : "NO · NO TRASLADA EL TACO";
                    return (
                      <div className={`rounded-xl border p-3.5 ${boxCls}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isBase ? (
                              <Activity className="h-5 w-5 text-slate-400" />
                            ) : alert ? (
                              <ShieldAlert className={`h-5 w-5 ${severe ? "text-red-400" : "text-amber-400"}`} />
                            ) : (
                              <ShieldCheck className="h-5 w-5 text-emerald-400" />
                            )}
                            <span className="font-mono text-xs font-bold uppercase tracking-wider">
                              {title} {label && <span className={txtCls}>{label}</span>}
                            </span>
                          </div>
                          {!isBase && (
                            <span
                              className="rounded bg-black/40 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                              title="Fracción de la fila máxima total que es fila nueva en corredores en riesgo (0 = nada, 1 = severo)"
                            >
                              {isObra ? "Índice de derrame" : "Índice de traslado"} {fmtNum(sp.spillbackScore, 2)}
                              {isObra && <span className="text-slate-500"> (0 = nada, 1 = severo)</span>}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-200/90">{sp.verdict}</p>
                      </div>
                    );
                  })()}

                  {/* 4 Corridors Audit */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                        Auditoría por Corredor (Misma Demanda)
                      </h3>
                      <span className="font-mono text-[10px] text-slate-500">BASE → {PHASE_LABELS[selectedPhase].short.toUpperCase()}</span>
                    </div>
                    <div className="space-y-2">
                      {activePhaseData.spillback.byCorridor.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#080c14] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-200">{c.name}</div>
                            <div className="font-mono text-[10px] text-slate-400">
                              Demora: {fmtNum(c.baseDelaySec, 1)} → {fmtNum(c.phaseDelaySec, 1)} s/veh · Fila máx: {fmtNum(c.maxQueueM)} m
                            </div>
                          </div>
                          <div
                            className="flex shrink-0 flex-col items-end gap-0.5"
                            title="Riesgo de derrame si la demora sube más de 12 % y más de 10 s/veh, o si la fila supera el umbral del corredor y crece más de 10 % frente a hoy. Mejora si la demora baja 5 % o más."
                          >
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                                c.status === "spillback_risk"
                                  ? "bg-red-500/20 text-red-300"
                                  : c.status === "improved"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-slate-800 text-slate-300"
                              }`}
                            >
                              {fmtPct(c.deltaDelayPct)}
                            </span>
                            <span
                              className={`font-mono text-[9px] uppercase tracking-wide ${
                                c.status === "spillback_risk"
                                  ? "text-red-300/80"
                                  : c.status === "improved"
                                    ? "text-emerald-300/80"
                                    : "text-slate-500"
                              }`}
                            >
                              {c.status === "spillback_risk"
                                ? "Riesgo de derrame"
                                : c.status === "improved"
                                  ? "Mejora"
                                  : "Sin cambio relevante"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Design Toggles */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="mb-2.5 flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-cyan-400" />
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                        Configuración de la Intervención (En Vivo)
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <ToggleSwitch
                        label="Acceso Directo Vespucio"
                        sub="Ramal hacia El Cortijo"
                        checked={request.intervention.directAccessRamp}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({ ...r, intervention: { ...r.intervention, directAccessRamp: v } }));
                        }}
                      />
                      <ToggleSwitch
                        label="Pista Desaceleración"
                        sub="Evita frenazo en troncal"
                        checked={request.intervention.decelerationLane}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({ ...r, intervention: { ...r.intervention, decelerationLane: v } }));
                        }}
                      />
                      <ToggleSwitch
                        label="Semáforos Adaptativos"
                        sub="Control dinámico UOCT"
                        checked={request.intervention.adaptiveSignals}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({ ...r, intervention: { ...r.intervention, adaptiveSignals: v } }));
                        }}
                      />
                      <ToggleSwitch
                        label="Bahía de Camiones"
                        sub="Pre-acumulación interna"
                        checked={request.intervention.dedicatedTruckBay}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({ ...r, intervention: { ...r.intervention, dedicatedTruckBay: v } }));
                        }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={(request.demandProfile.peakMultiplier ?? 1) > 1.05}
                          onChange={(e) => {
                            setActivePresetId("custom");
                            setRequest((r) => ({
                              ...r,
                              demandProfile: {
                                ...r.demandProfile,
                                peakMultiplier: e.target.checked ? 1.25 : 1.0,
                              },
                            }));
                          }}
                          className="h-3.5 w-3.5 accent-cyan-400"
                        />
                        Simular demanda futura (+25% Mall Abierto Patagónica)
                      </label>

                      <label
                        className={`flex items-center gap-2 text-xs text-slate-300 ${
                          backendMode === "fastapi_live" ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={backendMode === "fastapi_live"}
                          checked={backendMode !== "fastapi_live" && Boolean(request.includeNearbyRoadworks)}
                          onChange={(e) => {
                            setActivePresetId("custom");
                            setRequest((r) => ({ ...r, includeNearbyRoadworks: e.target.checked }));
                          }}
                          className="h-3.5 w-3.5 accent-amber-400"
                        />
                        {backendMode === "fastapi_live"
                          ? "Obras Nudo Quilicura (informativo: el motor de tráfico aún no las considera; ver tab En Terreno)"
                          : "Fricción estimada por obras cercanas (supuesto del motor local, no medido)"}
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: CONSTRUCTION IMPACT + REINFORCEMENT PLAN + PAYBACK */}
              {activeTab === "construction" && (
                <>
                  <PaybackChart payback={sim.payback} durationMonths={request.construction.durationMonths} />

                  <div className="grid grid-cols-3 gap-2 font-mono">
                    <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-2.5">
                      <div className="text-[10px] text-red-300/80">PAYBACK SIN PLAN (TRAS OBRA)</div>
                      <div className="mt-1 text-lg font-bold text-red-300">
                        {formatPaybackMonths(sim.payback.paybackMonthsRaw)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatLostHours(sim.payback.constructionLostHoursRaw)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-2.5">
                      <div className="text-[10px] text-emerald-300/80">PAYBACK C/ REFUERZO (TRAS OBRA)</div>
                      <div className="mt-1 text-lg font-bold text-emerald-300">
                        {formatPaybackMonths(sim.payback.paybackMonthsReinforced)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatLostHours(sim.payback.constructionLostHoursReinforced)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-2.5">
                      <div className="text-[10px] text-slate-400">INVERSIÓN TOTAL</div>
                      <div className="mt-1 text-lg font-bold text-slate-100">
                        ${(sim.payback.capexMClp + sim.payback.reinforcementCostMClp).toLocaleString("es-CL")}M
                      </div>
                      <div className="text-[10px] text-cyan-300">
                        Refuerzo: ${sim.payback.reinforcementCostMClp}M CLP
                      </div>
                    </div>
                  </div>

                  {/* Secuencia de obra + robustez (extras API, ocultos sin backend) */}
                  <SequencePanel
                    request={request}
                    enabled={backendMode === "fastapi_live"}
                    paused={isSimulating || simRequest !== request}
                  />

                  {/* Construction & Reinforcement Sliders */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                        <Construction className="h-4 w-4" />
                        Plan de Refuerzo Durante la Construcción
                      </h3>
                      <button
                        onClick={() => setSelectedPhase("construction_reinforced")}
                        className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20"
                      >
                        Ver en mapa
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between font-mono text-[11px]">
                          <span className="text-slate-400">Duración Faena</span>
                          <span className="text-slate-100">{request.construction.durationMonths} meses</span>
                        </div>
                        <input
                          type="range"
                          min={3}
                          max={15}
                          value={request.construction.durationMonths}
                          onChange={(e) => {
                            setActivePresetId("custom");
                            setRequest((r) => ({
                              ...r,
                              construction: { ...r.construction, durationMonths: Number(e.target.value) },
                            }));
                          }}
                          className="mt-1 w-full accent-amber-400"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between font-mono text-[11px]">
                          <span className="text-slate-400">Camiones Fuera Punta</span>
                          <span className="text-emerald-300">{request.construction.truckOffPeakShiftPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={50}
                          step={5}
                          value={request.construction.truckOffPeakShiftPct}
                          onChange={(e) => {
                            setActivePresetId("custom");
                            setRequest((r) => ({
                              ...r,
                              construction: { ...r.construction, truckOffPeakShiftPct: Number(e.target.value) },
                            }));
                          }}
                          className="mt-1 w-full accent-emerald-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <ToggleSwitch
                        label="Faena Nocturna"
                        sub="Evita cierres en punta AM"
                        checked={request.construction.nightWorkOnly}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({
                            ...r,
                            construction: { ...r.construction, nightWorkOnly: v },
                          }));
                        }}
                      />
                      <ToggleSwitch
                        label="Desvío Temporal"
                        sub="Av. El Cortijo Sur habilitada"
                        checked={request.construction.tempDetourActive}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({
                            ...r,
                            construction: { ...r.construction, tempDetourActive: v },
                          }));
                        }}
                      />
                      <ToggleSwitch
                        label="Semáforos Contingencia"
                        sub="Onda verde temporal UOCT"
                        checked={request.construction.tempSignalsActive}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({
                            ...r,
                            construction: { ...r.construction, tempSignalsActive: v },
                          }));
                        }}
                      />
                      <ToggleSwitch
                        label="Cierre Reducido (1 Pista)"
                        sub={request.construction.closedLanes === 1 ? "1 pista cerrada" : "2 pistas cerradas"}
                        checked={request.construction.closedLanes === 1}
                        onChange={(v) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({
                            ...r,
                            construction: { ...r.construction, closedLanes: v ? 1 : 2 },
                          }));
                        }}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* TAB 3: EN TERRENO (COSTS, CONCESSION INCENTIVES, CROMA PERMITS, FIRECRAWL WORKS) */}
              {activeTab === "terreno" && (
                <>
                  {/* Concession Incentives & Co-Funding */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                        Incentivos Concesión Vespucio Norte & Cofinanciamiento
                      </h3>
                      {(() => {
                        const v = sim.payback.concessionImpact.tagRevenueDeltaAnnualMClp;
                        const ok = Number.isFinite(v);
                        return (
                          <span
                            className={`whitespace-nowrap font-mono text-[11px] font-bold ${
                              !ok ? "text-slate-400" : v >= 0 ? "text-emerald-300" : "text-red-300"
                            }`}
                          >
                            {ok
                              ? `${v >= 0 ? "+" : "−"}$${Math.abs(v).toLocaleString("es-CL", { maximumFractionDigits: 0 })} MM CLP/año flujo TAG`
                              : "—"}
                          </span>
                        );
                      })()}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {sim.payback.concessionImpact.incentiveSummary}
                    </p>

                    {/* Stacked Co-Funding Bar */}
                    <div className="mt-3">
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="bg-cyan-400"
                          style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.patagonicaPct}%` }}
                        />
                        <div
                          className="bg-emerald-400"
                          style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.concessionairePct}%` }}
                        />
                        <div
                          className="bg-amber-400"
                          style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.publicImivPct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[10px]">
                        <span className="text-cyan-300">
                          ■ Patagónica {sim.payback.concessionImpact.recommendedCoFunding.patagonicaPct}%
                        </span>
                        <span className="text-emerald-300">
                          ■ Vespucio Norte {sim.payback.concessionImpact.recommendedCoFunding.concessionairePct}%
                        </span>
                        <span className="text-amber-300">
                          ■ Mitigación IMIV {sim.payback.concessionImpact.recommendedCoFunding.publicImivPct}%
                        </span>
                      </div>
                    </div>

                    {/* Real TAG Tariffs (MOP 2026) */}
                    <div className="mt-3 grid gap-1.5 border-t border-slate-800 pt-2.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-slate-400">
                        <span>
                          Tarifas TAG 2026 · Vespucio Norte (fuente: MOP)
                          {groundTruth.source === "live" ? " · en vivo" : " · snapshot en caché"}
                        </span>
                        {groundTruth.tagTariffs[0]?.url && (
                          <a
                            href={groundTruth.tagTariffs[0].url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 normal-case text-cyan-300 underline hover:text-cyan-200"
                          >
                            PDF MOP
                          </a>
                        )}
                      </div>
                      <div className="flex items-center justify-between px-2.5 font-mono text-[9px] text-slate-500">
                        <span>Pórtico</span>
                        <span>Fuera punta · Punta · Saturación (CLP/pasada)</span>
                      </div>
                      {groundTruth.tagTariffs.map((t) => (
                        <div
                          key={t.gantry}
                          className="flex items-center justify-between rounded-md bg-[#080c14] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="truncate text-slate-200" title={t.gantry}>{t.gantry}</span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-amber-300">
                            {formatClp(t.offPeakClp)} · {formatClp(t.peakClp)} · {formatClp(t.saturationClp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Permits Checklist (Croma API) */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
                        Permisos y normativa Chile
                      </h3>
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                        {groundTruth.source === "live" ? "EN VIVO" : `SNAPSHOT EN CACHÉ · ${formatSnapshotDate(groundTruth.fetchedAt)}`}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {groundTruth.permits.map((p) => (
                        <div
                          key={p.name}
                          className="rounded-lg border border-slate-800/80 bg-[#080c14] p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span
                                className={`mr-1.5 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                  p.stage === "construction"
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-cyan-500/20 text-cyan-300"
                                }`}
                              >
                                {p.stage === "construction" ? "FAENA" : "OPERACIÓN"}
                              </span>
                              <span className="text-xs font-semibold text-slate-100">{p.name}</span>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-slate-400">
                              {p.estimatedMonths}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">{p.authority}</div>
                          <div className="mt-1 font-mono text-[10px] text-cyan-300/90">
                            {p.legalCitation}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Active Nearby Roadworks (Firecrawl) */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                        Obras Viales Zona Norte (Firecrawl{groundTruth.source === "live" ? "" : " · snapshot en caché"})
                      </h3>
                      <Radio className="h-3.5 w-3.5 text-amber-400" />
                    </div>
                    <div className="space-y-2">
                      {groundTruth.activeRoadworks.map((w) => (
                        <div key={w.title} className="rounded-lg border border-slate-800/80 bg-[#080c14] p-2.5">
                          <div className="text-xs font-semibold text-slate-100">{w.title}</div>
                          <div className="text-[10px] font-mono text-amber-300/90">{w.location}</div>
                          <p className="mt-1 text-[11px] text-slate-400">{w.impact}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 4: AI COPILOT (VELUM LABS OPTIMIZER + MISTRAL WHAT-IF) */}
              {activeTab === "ai" && (
                <>
                  {/* Mistral Natural Language What-If */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                        What-If en Lenguaje Natural (Mistral AI)
                      </h3>
                      <span className="font-mono text-[10px] text-slate-500">JSON ESTRICTO</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Pide un escenario de obra o diseño y el gemelo recalcula al instante con la misma demanda.
                    </p>

                    <form onSubmit={handleWhatIfSubmit} className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={whatIfInput}
                        onChange={(e) => setWhatIfInput(e.target.value)}
                        placeholder="Ej: Obra 6 meses solo de noche con 45% camiones fuera de punta..."
                        className="flex-1 rounded-lg border border-slate-700 bg-[#080c14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isParsingWhatIf}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Simular
                      </button>
                    </form>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[
                        "Quita la pista de desaceleración",
                        "Obra 6 meses de noche con 45% camiones fuera de punta",
                        "Simula demanda +25% con Mall Abierto",
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setWhatIfInput(chip)}
                          className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    {whatIfFeedback && (
                      <div className="mt-2.5 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-2.5 py-1.5 text-[11px] text-cyan-200">
                        {whatIfFeedback}
                      </div>
                    )}
                  </div>

                  {/* Velum Labs Autonomous Pareto Optimizer */}
                  <div className="rounded-xl border border-slate-800 bg-[#0f1522] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-emerald-300">
                          <Zap className="h-4 w-4" />
                          Auto-Optimizador Pareto (Velum Labs ∞)
                        </h3>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Explora combinaciones de diseño + Plan de Refuerzo hasta minimizar demora, spillback y payback.
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleRunOptimizer}
                      disabled={isOptimizing}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      <Layers className="h-4 w-4" />
                      {isOptimizing ? "Evaluando combinaciones contra simulador…" : "Buscar Óptimo Anti-Spillback & Obra"}
                    </button>

                    {optResult && (
                      <div className="mt-3 space-y-2.5">
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5 text-[11px] leading-relaxed text-emerald-100">
                          {sanitizeUserText(optResult.reasoning)}
                        </div>

                        <div className="space-y-1.5">
                          {optResult.paretoCandidates.map((cand) => (
                            <div
                              key={cand.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080c14] p-2.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-slate-100">
                                  {cand.label}
                                </div>
                                <div className="mt-0.5 flex flex-wrap gap-2 font-mono text-[10px]">
                                  <span className="text-emerald-300">Post: {cand.delayDeltaPct > 0 ? "+" : ""}{cand.delayDeltaPct.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%</span>
                                  {typeof cand.constructionPeakDeltaPct === "number" && (
                                    <span className="text-amber-300">
                                      Obra: {cand.constructionPeakDeltaPct >= 0 ? "+" : ""}
                                      {cand.constructionPeakDeltaPct}%{optResult.source === "local_pareto" ? " (estimado)" : ""}
                                    </span>
                                  )}
                                  <span className={cand.movedCongestion ? "text-red-400" : "text-cyan-300"}>
                                    {cand.movedCongestion ? "Spillback SÍ" : "Spillback NO"}
                                  </span>
                                  <span className="text-slate-400">Payback: {formatPaybackShort(cand.paybackMonths)}</span>
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setRequest(cand.config);
                                  setActivePresetId("custom");
                                  setSelectedPhase("post_construction");
                                }}
                                className="shrink-0 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                              >
                                Aplicar
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* PRINTABLE / EXPORTABLE FICHA BREVE MODAL */}
      <FichaModal
        open={fichaOpen}
        onClose={() => setFichaOpen(false)}
        sim={sim}
        ficha={fichaData}
        groundTruth={groundTruth}
        simMode={hasFirstResult ? simMode : undefined}
      />

      {/* DISCRETE PRESENTER GUIDE OVERLAY (TOGGLE WITH KEY 'G') */}
      <DemoGuideOverlay activePresetId={activePresetId} onSelectPreset={handleApplyPreset} />
      <JudgeRemote
        onApply={(req, phase) => {
          setActivePresetId("custom");
          setRequest({ ...req, phase: undefined });
          setSelectedPhase(phase);
        }}
      />
    </div>
  );
}

function KpiCard({
  label,
  value,
  baseLabel,
  delta,
  pending = false,
}: {
  label: string;
  value: string;
  baseLabel: string;
  delta: { label: string; good: boolean; pct: number };
  pending?: boolean;
}) {
  if (pending) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0d121c] p-3" aria-busy="true">
        <div className="font-mono text-[10px] font-semibold tracking-wider text-slate-400">{label}</div>
        <div className="mt-1.5 h-6 w-20 animate-pulse rounded bg-slate-800/80" />
        <div className="mt-1.5 font-mono text-[10px] text-slate-500">Calculando con el motor de tráfico…</div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d121c] p-3">
      <div className="font-mono text-[10px] font-semibold tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="font-mono text-xl font-bold text-white">{value}</span>
        <span
          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
            delta.good ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"
          }`}
        >
          {delta.pct > 0 ? (
            <TrendingUp className="h-3 w-3" />
          ) : delta.pct < 0 ? (
            <TrendingDown className="h-3 w-3" />
          ) : (
            <Minus className="h-3 w-3" />
          )}
          {delta.label}
        </span>
      </div>
      <div className="mt-1 font-mono text-[10px] text-slate-500">{baseLabel}</div>
    </div>
  );
}

function ToggleSwitch({
  label,
  sub,
  checked,
  onChange,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
        checked
          ? "border-cyan-500/45 bg-cyan-950/25"
          : "border-slate-800 bg-[#080c14] hover:border-slate-700"
      }`}
    >
      <div className="min-w-0">
        <div className="truncate text-xs font-medium text-slate-100">{label}</div>
        <div className="truncate text-[10px] text-slate-400">{sub}</div>
      </div>
      <span
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
          checked ? "bg-cyan-500 justify-end" : "bg-slate-700 justify-start"
        }`}
      >
        <span className="h-4 w-4 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}
