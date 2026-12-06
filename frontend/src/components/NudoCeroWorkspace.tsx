"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Columns2,
  FileText,
  Link2,
  Moon,
  Pause,
  Play,
  Send,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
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
  getNetworkGraph,
  getSensitivity,
  getSequence,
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
  SensitivityResponse,
  SequenceResponse,
  SimulationPhase,
  SimulationRequest,
} from "@/types/contract";
import { DemoGuideOverlay } from "@/components/DemoGuideOverlay";
import { FichaModal } from "@/components/FichaModal";
import { PaybackChart } from "@/components/PaybackChart";
import { PerksStatusBar } from "@/components/PerksStatusBar";
import { RobustnessPanel } from "@/components/RobustnessPanel";
import { SequenceChart } from "@/components/SequenceChart";
import { TrafficMapCanvas } from "@/components/TrafficMapCanvas";

type RightTab = "spillback" | "construction" | "terreno" | "ai";

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

const PHASE_META: Record<
  SimulationPhase,
  { short: string; badge: string; tone: "neutral" | "red" | "amber" | "emerald" }
> = {
  base: { short: "Base actual", badge: "Escenario actual", tone: "neutral" },
  construction_raw: {
    short: "Obra sin refuerzo",
    badge: "En obra · sin mitigación",
    tone: "red",
  },
  construction_reinforced: {
    short: "Obra con refuerzo",
    badge: "En obra · con plan refuerzo",
    tone: "amber",
  },
  post_construction: {
    short: "Post-obra",
    badge: "Obra terminada",
    tone: "emerald",
  },
};

const PRESET_SHORT_LABELS: Record<string, string> = {
  trap_spillback: "1. Trampa spillback",
  construction_valley: "2. Obra sin refuerzo",
  nudocero_optimal: "3. Óptimo NudoCero",
};

function formatDeltaPct(current: number, base: number, inverseGood = true) {
  if (base === 0) return { label: "0%", good: true, neutral: true };
  const pct = Math.round(((current - base) / base) * 100);
  const good = inverseGood ? pct <= 0 : pct >= 0;
  return {
    label: `${pct > 0 ? "+" : ""}${pct}%`,
    good,
    neutral: pct === 0,
  };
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
  const initialPreset = DEMO_PRESETS[2];

  const [network, setNetwork] = useState<NetworkGraph>(EL_CORTIJO_NETWORK);
  const [backendMode, setBackendMode] = useState<BackendMode>("local_demo");
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [request, setRequest] = useState<SimulationRequest>(initialPreset.request);
  const [selectedPhase, setSelectedPhase] = useState<SimulationPhase>("post_construction");
  const [splitView, setSplitView] = useState<boolean>(true);
  const [projectorMode, setProjectorMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<RightTab>("spillback");

  const [sim, setSim] = useState<CompareSimulationResponse>(() => runLocalComparison(initialPreset.request));
  const [isSimulating, setIsSimulating] = useState(false);

  const [frameIdx, setFrameIdx] = useState<number>(28);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [camera, setCamera] = useState<CameraState | null>(null);

  const [groundTruth, setGroundTruth] = useState<GroundTruthResponse>(GROUND_TRUTH_FALLBACK);
  const [sequenceData, setSequenceData] = useState<SequenceResponse | null>(null);
  const [sensitivityData, setSensitivityData] = useState<SensitivityResponse | null>(null);
  const [optResult, setOptResult] = useState<OptimizeResponse | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [whatIfInput, setWhatIfInput] = useState("");
  const [isParsingWhatIf, setIsParsingWhatIf] = useState(false);
  const [whatIfFeedback, setWhatIfFeedback] = useState<string | null>(null);

  const [fichaOpen, setFichaOpen] = useState(false);
  const [fichaData, setFichaData] = useState<FichaResponse>(() =>
    buildLocalFicha(runLocalComparison(initialPreset.request))
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Sync projector mode attribute on <html>
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.projector = projectorMode ? "true" : "false";
  }, [projectorMode]);

  // Hydrate reproducible scenario from URL query params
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

  // Initial backend probe + static data
  useEffect(() => {
    let mounted = true;
    (async () => {
      const mode = await checkBackendHealth();
      if (!mounted) return;
      setBackendMode(mode);

      const [netRes, gtRes, sensRes] = await Promise.all([
        getNetworkGraph(),
        getGroundTruth(),
        getSensitivity(),
      ]);
      if (!mounted) return;
      setNetwork(netRes.data);
      setGroundTruth(gtRes.data);
      setSensitivityData(sensRes.data);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Re-run simulation & sequence comparison when request changes
  useEffect(() => {
    let cancelled = false;
    setIsSimulating(true);
    const timer = setTimeout(async () => {
      const [res, seqRes] = await Promise.all([compareSimulation(request), getSequence(request)]);
      if (cancelled) return;
      setSim(res.data);
      setSequenceData(seqRes.data);
      setBackendMode(res.mode);
      setIsSimulating(false);
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [request]);

  const totalFrames = Math.max(1, sim.phases.base.frames.length);

  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(120, Math.round(520 / playbackSpeed));
    const iv = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % totalFrames);
    }, ms);
    return () => clearInterval(iv);
  }, [isPlaying, playbackSpeed, totalFrames]);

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

  // Fast keyboard shortcuts for live table judging (1/2/3 presets, Space play/pause, P projector)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "1") handleApplyPreset(DEMO_PRESETS[0].id);
      else if (e.key === "2") handleApplyPreset(DEMO_PRESETS[1].id);
      else if (e.key === "3") handleApplyPreset(DEMO_PRESETS[2].id);
      else if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "p") {
        setProjectorMode((m) => !m);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleApplyPreset]);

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

  const handleOpenFicha = async () => {
    const res = await generateFicha(sim);
    setFichaData(res.data);
    setFichaOpen(true);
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
    setWhatIfFeedback(
      res.mode === "fastapi_live"
        ? "Escenario actualizado con el backend de simulación."
        : "Escenario interpretado con reglas locales."
    );
    setIsParsingWhatIf(false);
  };

  const delayDelta = formatDeltaPct(activePhaseData.kpis.avgDelaySec, basePhase.kpis.avgDelaySec, true);
  const queueDelta = formatDeltaPct(activePhaseData.kpis.maxQueueMeters, basePhase.kpis.maxQueueMeters, true);
  const completedDelta = formatDeltaPct(activePhaseData.kpis.completedTrips, basePhase.kpis.completedTrips, false);
  const pendingDelta = formatDeltaPct(activePhaseData.kpis.pendingTrips, basePhase.kpis.pendingTrips, true);

  const demandCars = Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1));
  const demandTrucks = Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1));

  return (
    <div
      className={`flex min-h-screen flex-col transition-colors duration-200 ${
        projectorMode ? "bg-[#F4F5F7] text-[#0F172A]" : "bg-[#0B0C0E] text-[#F3F4F6]"
      }`}
    >
      {/* COMPACT 52px INSTRUMENT HEADER */}
      <header
        className={`no-print sticky top-0 z-30 border-b px-4 py-2 ${
          projectorMode
            ? "border-[#D4D8E0] bg-white/95"
            : "border-[#22262C] bg-[#0B0C0E]/95"
        } backdrop-blur-sm`}
      >
        <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-3">
          {/* Brand + Location */}
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-base font-bold tracking-tight">NudoCero</h1>
            <span
              className={`hidden text-xs sm:inline ${
                projectorMode ? "text-slate-600" : "text-[#9CA3AF]"
              }`}
            >
              El Cortijo / Vespucio Norte
            </span>
          </div>

          {/* 3-Scenario Segmented Switcher (inline in header to maximize map viewport) */}
          <div
            className={`inline-flex items-center rounded-lg border p-0.5 ${
              projectorMode
                ? "border-[#CBD5E1] bg-[#EEF0F4]"
                : "border-[#22262C] bg-[#121417]"
            }`}
            role="tablist"
            aria-label="Escenarios de comparación"
          >
            {DEMO_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              const dotClass =
                preset.accent === "red"
                  ? "bg-red-500"
                  : preset.accent === "amber"
                    ? "bg-amber-500"
                    : "bg-emerald-500";
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  title={preset.subtitle}
                  className={`pressable inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                    active
                      ? projectorMode
                        ? "bg-[#0F172A] text-white shadow-sm"
                        : "bg-[#F3F4F6] text-[#0B0C0E] shadow-sm"
                      : projectorMode
                        ? "text-slate-700 hover:text-slate-950"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  <span>{PRESET_SHORT_LABELS[preset.id] ?? preset.title}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Utility Cluster */}
          <div className="flex flex-wrap items-center gap-1.5">
            <PerksStatusBar
              compact
              backendMode={backendMode}
              onConnectionChange={({ mode }) => {
                setBackendMode(mode);
                if (mode === "fastapi_live") {
                  Promise.all([
                    getNetworkGraph(),
                    getGroundTruth(),
                    getSensitivity(),
                    compareSimulation(request),
                    getSequence(request),
                  ]).then(([netRes, gtRes, sensRes, simRes, seqRes]) => {
                    setNetwork(netRes.data);
                    setGroundTruth(gtRes.data);
                    setSensitivityData(sensRes.data);
                    setSim(simRes.data);
                    setSequenceData(seqRes.data);
                  });
                }
              }}
            />

            <button
              type="button"
              onClick={() => setProjectorMode((m) => !m)}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium ${
                projectorMode
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-[#22262C] bg-[#121417] text-[#D1D5DB] hover:border-[#303640] hover:text-white"
              }`}
              title="Alternar modo alto contraste para proyector (tecla P)"
            >
              {projectorMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{projectorMode ? "Oscuro" : "Proyector"}</span>
            </button>

            <button
              type="button"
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
                  // Ignore clipboard restrictions
                }
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 1800);
              }}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium ${
                projectorMode
                  ? "border-[#CBD5E1] bg-white text-slate-800 hover:border-slate-400"
                  : "border-[#22262C] bg-[#121417] text-[#D1D5DB] hover:border-[#303640] hover:text-white"
              }`}
              title={`Copiar enlace reproducible · Seed ${request.seed} · ${sim.reproducibleHash.slice(0, 10)}`}
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copiedLink ? "Copiado" : "Enlace"}</span>
            </button>

            <button
              type="button"
              onClick={handleVoiceBrief}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium ${
                isSpeaking
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400"
                  : projectorMode
                    ? "border-[#CBD5E1] bg-white text-slate-800 hover:border-slate-400"
                    : "border-[#22262C] bg-[#121417] text-[#D1D5DB] hover:border-[#303640] hover:text-white"
              }`}
              title="Escuchar veredicto ejecutivo en 15 segundos"
            >
              {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{isSpeaking ? "Detener" : "Voz 15s"}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenFicha}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                projectorMode
                  ? "bg-[#0F172A] text-white hover:bg-slate-800"
                  : "bg-[#F3F4F6] text-[#0B0C0E] hover:bg-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Ficha</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="no-print mx-auto grid w-full max-w-[1720px] flex-1 gap-4 p-3 lg:grid-cols-12 lg:p-4">
        {/* LEFT HERO ARENA (7/12 → 8/12 on wide screens) */}
        <section className="flex flex-col gap-2.5 lg:col-span-7 xl:col-span-8">
          {/* Phase + Playback Instrument Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
              projectorMode
                ? "border-[#D4D8E0] bg-white"
                : "border-[#22262C] bg-[#121417]"
            }`}
          >
            <div className="flex flex-wrap items-center gap-1">
              {(["construction_raw", "construction_reinforced", "post_construction"] as SimulationPhase[]).map(
                (ph) => {
                  const isSel = selectedPhase === ph;
                  const activeCls =
                    ph === "construction_raw"
                      ? "bg-red-500/15 text-red-400 ring-1 ring-inset ring-red-500/40"
                      : ph === "construction_reinforced"
                        ? "bg-amber-500/15 text-amber-400 ring-1 ring-inset ring-amber-500/40"
                        : "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/40";
                  return (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setSelectedPhase(ph)}
                      className={`pressable rounded-md px-2.5 py-1 text-xs font-medium ${
                        isSel
                          ? activeCls
                          : projectorMode
                            ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            : "text-[#9CA3AF] hover:bg-[#1B1F26] hover:text-[#F3F4F6]"
                      }`}
                    >
                      {PHASE_META[ph].short}
                    </button>
                  );
                }
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hidden font-mono text-[11px] tabular-nums xl:inline ${
                  projectorMode ? "text-slate-500" : "text-[#6B7280]"
                }`}
                title={`Hash reproducible: ${sim.reproducibleHash}`}
              >
                Semilla {request.seed} · {sim.reproducibleHash.slice(0, 8)} · {Math.round(sim.computeTimeMs)} ms
              </span>

              <button
                type="button"
                onClick={() => setSplitView((v) => !v)}
                className={`pressable inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium ${
                  projectorMode
                    ? "border-[#CBD5E1] bg-slate-50 text-slate-800"
                    : "border-[#22262C] bg-[#0B0C0E] text-[#D1D5DB] hover:border-[#303640]"
                }`}
              >
                {splitView ? <Columns2 className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                <span>{splitView ? "Lado a lado" : "Mapa único"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className={`pressable inline-flex h-7 w-7 items-center justify-center rounded-md border ${
                  projectorMode
                    ? "border-[#CBD5E1] bg-slate-50 text-slate-800"
                    : "border-[#22262C] bg-[#0B0C0E] text-[#F3F4F6] hover:border-[#303640]"
                }`}
                aria-label={isPlaying ? "Pausar simulación" : "Reproducir simulación"}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                className={`pressable h-7 rounded-md border px-2 font-mono text-[11px] font-medium tabular-nums ${
                  projectorMode
                    ? "border-[#CBD5E1] bg-slate-50 text-slate-800"
                    : "border-[#22262C] bg-[#0B0C0E] text-[#D1D5DB] hover:border-[#303640]"
                }`}
              >
                {playbackSpeed}x
              </button>
            </div>
          </div>

          {/* HERO SPLIT-SCREEN MAPLIBRE ARENA */}
          <div
            className={`grid min-h-[420px] flex-1 gap-2.5 lg:min-h-[470px] ${
              splitView ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {splitView && (
              <TrafficMapCanvas
                title="Línea base · misma demanda"
                badgeText="Escenario actual"
                badgeTone="neutral"
                network={network}
                edgeStates={baseEdges}
                isPlaying={isPlaying}
                playbackSpeed={playbackSpeed}
                syncedCamera={camera}
                onCameraMove={setCamera}
                projectorMode={projectorMode}
                compact
              />
            )}

            <TrafficMapCanvas
              title={splitView ? "Propuesta evaluada" : "Gemelo digital"}
              badgeText={PHASE_META[selectedPhase].badge}
              badgeTone={
                selectedPhase === "post_construction" && activePhaseData.spillback.movedCongestion
                  ? "red"
                  : PHASE_META[selectedPhase].tone
              }
              network={network}
              edgeStates={activeEdges}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              syncedCamera={camera}
              onCameraMove={setCamera}
              projectorMode={projectorMode}
              compact={splitView}
            />
          </div>

          {/* DOCKED TIMELINE + 4 MANDATORY BRIEF KPIs (SINGLE INSTRUMENT STRIP) */}
          <div
            className={`overflow-hidden rounded-lg border ${
              projectorMode
                ? "border-[#D4D8E0] bg-white"
                : "border-[#22262C] bg-[#121417]"
            }`}
          >
            {/* Timeline Scrubber */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 border-b px-3.5 py-2 ${
                projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
              }`}
            >
              <div className="flex flex-1 items-center gap-3">
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {formatClock(currentTSec)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, totalFrames - 1)}
                  value={Math.min(frameIdx, Math.max(0, totalFrames - 1))}
                  onChange={(e) => setFrameIdx(Number(e.target.value))}
                  aria-label="Minuto de la hora punta"
                  className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-[#2A2F38] accent-[#F3F4F6]"
                />
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    projectorMode ? "text-slate-500" : "text-[#6B7280]"
                  }`}
                >
                  08:30
                </span>
              </div>
              <div
                className={`font-mono text-[11px] tabular-nums ${
                  projectorMode ? "text-slate-600" : "text-[#9CA3AF]"
                }`}
              >
                Misma demanda: {demandCars.toLocaleString("es-CL")} autos/h y {demandTrucks} camiones/h
                {isSimulating ? " · actualizando" : ""}
              </div>
            </div>

            {/* 4 Brief KPIs in one unified hairline instrument strip */}
            <div
              className={`grid grid-cols-2 divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0 ${
                projectorMode ? "divide-[#E2E8F0]" : "divide-[#22262C]"
              }`}
            >
              <KpiStripCell
                label="Demora promedio"
                value={`${Math.round(activePhaseData.kpis.avgDelaySec)} s`}
                baseLabel={`Base ${Math.round(basePhase.kpis.avgDelaySec)} s`}
                delta={delayDelta}
                projectorMode={projectorMode}
              />
              <KpiStripCell
                label="Fila máxima"
                value={`${Math.round(activePhaseData.kpis.maxQueueMeters).toLocaleString("es-CL")} m`}
                baseLabel={`Base ${Math.round(basePhase.kpis.maxQueueMeters).toLocaleString("es-CL")} m`}
                delta={queueDelta}
                projectorMode={projectorMode}
              />
              <KpiStripCell
                label="Viajes completados"
                value={Math.round(activePhaseData.kpis.completedTrips).toLocaleString("es-CL")}
                baseLabel={`Base ${Math.round(basePhase.kpis.completedTrips).toLocaleString("es-CL")}`}
                delta={completedDelta}
                projectorMode={projectorMode}
              />
              <KpiStripCell
                label="Viajes pendientes"
                value={Math.round(activePhaseData.kpis.pendingTrips).toLocaleString("es-CL")}
                baseLabel={`Base ${Math.round(basePhase.kpis.pendingTrips).toLocaleString("es-CL")}`}
                delta={pendingDelta}
                projectorMode={projectorMode}
              />
            </div>
          </div>
        </section>

        {/* RIGHT ANALYSIS INSTRUMENT PANEL (5/12 → 4/12 on wide screens) */}
        <aside
          className={`flex flex-col overflow-hidden rounded-lg border lg:col-span-5 xl:col-span-4 ${
            projectorMode
              ? "border-[#D4D8E0] bg-white"
              : "border-[#22262C] bg-[#121417]"
          }`}
        >
          {/* Flush Editorial Underline Tabs */}
          <nav
            className={`grid grid-cols-4 border-b ${
              projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
            }`}
            aria-label="Paneles de análisis"
          >
            {[
              { id: "spillback" as RightTab, label: "Anti-spillback" },
              { id: "construction" as RightTab, label: "Secuencia y obra" },
              { id: "terreno" as RightTab, label: "En terreno" },
              { id: "ai" as RightTab, label: "Copiloto" },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`relative px-2 py-2.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? projectorMode
                        ? "text-slate-950"
                        : "text-white"
                      : projectorMode
                        ? "text-slate-500 hover:text-slate-800"
                        : "text-[#9CA3AF] hover:text-[#E5E7EB]"
                  }`}
                >
                  <span className="truncate">{t.label}</span>
                  {active && (
                    <span
                      className={`absolute right-2 bottom-0 left-2 h-[2px] ${
                        projectorMode ? "bg-slate-900" : "bg-[#F3F4F6]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Panel Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-4 lg:max-h-[calc(100vh-120px)]">
            {/* TAB 1: ANTI-SPILLBACK & ROBUSTNESS */}
            {activeTab === "spillback" && (
              <>
                {/* Crisp Single Verdict */}
                <div
                  className={`rounded-lg border p-3.5 ${
                    activePhaseData.spillback.movedCongestion
                      ? "border-red-500/40 bg-red-500/[0.08]"
                      : "border-emerald-500/35 bg-emerald-500/[0.08]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {activePhaseData.spillback.movedCongestion ? (
                        <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
                      ) : (
                        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                      )}
                      <h2 className="font-display text-sm font-semibold">
                        {activePhaseData.spillback.movedCongestion
                          ? "Traslada el taco a otra calle"
                          : "Sin traslado de congestión"}
                      </h2>
                    </div>
                    <span className="font-mono text-xs tabular-nums opacity-80">
                      Índice {activePhaseData.spillback.spillbackScore.toFixed(2)}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 text-xs leading-relaxed ${
                      projectorMode ? "text-slate-700" : "text-[#D1D5DB]"
                    }`}
                  >
                    {activePhaseData.spillback.verdict}
                  </p>
                </div>

                {/* 4-Corridor Table (Hairline rows, zero nested card noise) */}
                <div>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="text-xs font-semibold">Impacto por corredor</h3>
                    <span className="text-[11px] text-[#6B7280]">
                      Base frente a {PHASE_META[selectedPhase].short.toLowerCase()}
                    </span>
                  </div>
                  <div
                    className={`divide-y rounded-lg border ${
                      projectorMode
                        ? "divide-[#E2E8F0] border-[#E2E8F0]"
                        : "divide-[#22262C] border-[#22262C]"
                    }`}
                  >
                    {activePhaseData.spillback.byCorridor.map((c) => (
                      <div key={c.id} className="flex items-center justify-between px-3 py-2">
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-xs font-medium">{c.name}</div>
                          <div className="font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                            {Math.round(c.baseDelaySec)} s → {Math.round(c.phaseDelaySec)} s · fila{" "}
                            {Math.round(c.maxQueueM).toLocaleString("es-CL")} m
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                            c.status === "spillback_risk"
                              ? "bg-red-500/15 text-red-400"
                              : c.status === "improved"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-[#22262C] text-[#D1D5DB]"
                          }`}
                        >
                          {c.deltaDelayPct > 0 ? `+${Math.round(c.deltaDelayPct)}%` : `${Math.round(c.deltaDelayPct)}%`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Design Controls */}
                <div>
                  <h3 className="mb-2 text-xs font-semibold">Diseño de la intervención</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <ToggleSwitch
                      label="Acceso directo"
                      sub="Ramal desde Vespucio"
                      checked={request.intervention.directAccessRamp}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, intervention: { ...r.intervention, directAccessRamp: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Pista desaceleración"
                      sub="Evita frenazo troncal"
                      checked={request.intervention.decelerationLane}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, intervention: { ...r.intervention, decelerationLane: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Semáforos adaptativos"
                      sub="Control dinámico UOCT"
                      checked={request.intervention.adaptiveSignals}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, intervention: { ...r.intervention, adaptiveSignals: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Bahía de camiones"
                      sub="Acumulación interna"
                      checked={request.intervention.dedicatedTruckBay}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, intervention: { ...r.intervention, dedicatedTruckBay: v } }));
                      }}
                    />
                  </div>

                  <div
                    className={`mt-3 flex flex-col gap-1.5 border-t pt-2.5 text-xs ${
                      projectorMode ? "border-[#E2E8F0] text-slate-700" : "border-[#22262C] text-[#9CA3AF]"
                    }`}
                  >
                    <label className="flex cursor-pointer items-center gap-2">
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
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                      Demanda futura +25% (Mall Abierto US$ 25,2 M)
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(request.includeNearbyRoadworks)}
                        onChange={(e) => {
                          setActivePresetId("custom");
                          setRequest((r) => ({ ...r, includeNearbyRoadworks: e.target.checked }));
                        }}
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      Incluir fricción de obras cercanas en Zona Norte
                    </label>
                  </div>
                </div>

                {sensitivityData && (
                  <RobustnessPanel
                    data={sensitivityData}
                    activePresetKey={
                      activePresetId === "trap_spillback"
                        ? "preset1_acceso_sin_desaceleracion"
                        : activePresetId === "construction_valley"
                          ? "preset2_obra_diurna_sin_refuerzo"
                          : activePresetId === "nudocero_optimal"
                            ? "preset3_nudocero_refuerzo"
                            : undefined
                    }
                  />
                )}
              </>
            )}

            {/* TAB 2: SEQUENCE, CONSTRUCTION VALLEY & PAYBACK */}
            {activeTab === "construction" && (
              <>
                {sequenceData && <SequenceChart data={sequenceData} loading={isSimulating} compact />}

                <PaybackChart payback={sim.payback} durationMonths={request.construction.durationMonths} />

                {/* 3 Compact Summary Figures */}
                <div
                  className={`grid grid-cols-3 divide-x rounded-lg border font-mono ${
                    projectorMode
                      ? "divide-[#E2E8F0] border-[#E2E8F0] bg-slate-50"
                      : "divide-[#22262C] border-[#22262C] bg-[#0B0C0E]"
                  }`}
                >
                  <div className="p-2.5">
                    <div className="font-sans text-[11px] text-[#9CA3AF]">Payback sin plan</div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums text-red-400">
                      {sim.payback.paybackMonthsRaw >= 999 ? ">60 m" : `${sim.payback.paybackMonthsRaw} m`}
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="font-sans text-[11px] text-[#9CA3AF]">Con refuerzo</div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums text-emerald-400">
                      {sim.payback.paybackMonthsReinforced >= 999
                        ? ">60 m"
                        : `${sim.payback.paybackMonthsReinforced} m`}
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="font-sans text-[11px] text-[#9CA3AF]">Inversión total</div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums">
                      ${Math.round(sim.payback.capexMClp + sim.payback.reinforcementCostMClp).toLocaleString("es-CL")}M
                    </div>
                  </div>
                </div>

                {/* Reinforcement Controls */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold">Plan de refuerzo durante la obra</h3>
                    <button
                      type="button"
                      onClick={() => setSelectedPhase("construction_reinforced")}
                      className="text-xs font-medium text-amber-400 hover:underline"
                    >
                      Ver obra en mapa
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#9CA3AF]">Duración faena</span>
                        <span className="font-mono font-medium tabular-nums">
                          {request.construction.durationMonths} meses
                        </span>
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
                        className="mt-1.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-[#2A2F38] accent-amber-400"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#9CA3AF]">Camiones fuera punta</span>
                        <span className="font-mono font-medium tabular-nums text-emerald-400">
                          {request.construction.truckOffPeakShiftPct}%
                        </span>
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
                        className="mt-1.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-[#2A2F38] accent-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <ToggleSwitch
                      label="Faena nocturna"
                      sub="Sin cierres en punta AM"
                      checked={request.construction.nightWorkOnly}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, construction: { ...r.construction, nightWorkOnly: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Desvío temporal"
                      sub="Pista auxiliar caletera"
                      checked={request.construction.tempDetourActive}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, construction: { ...r.construction, tempDetourActive: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Semáforos obra"
                      sub="Onda verde contingencia"
                      checked={request.construction.tempSignalsActive}
                      projectorMode={projectorMode}
                      onChange={(v) => {
                        setActivePresetId("custom");
                        setRequest((r) => ({ ...r, construction: { ...r.construction, tempSignalsActive: v } }));
                      }}
                    />
                    <ToggleSwitch
                      label="Cierre 1 pista"
                      sub={request.construction.closedLanes === 1 ? "1 pista cerrada" : "2 pistas cerradas"}
                      checked={request.construction.closedLanes === 1}
                      projectorMode={projectorMode}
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

            {/* TAB 3: EN TERRENO (CONCESSION, VERIFIED CROMA EVIDENCE, PERMITS & ROADWORKS) */}
            {activeTab === "terreno" && (
              <>
                {/* Concession Incentives & Co-Funding */}
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold">Incentivos concesión Vespucio Norte</h3>
                    <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                      {sim.payback.concessionImpact.tagRevenueDeltaAnnualMClp >= 0 ? "+" : ""}$
                      {Math.round(sim.payback.concessionImpact.tagRevenueDeltaAnnualMClp).toLocaleString("es-CL")}M TAG/año
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${projectorMode ? "text-slate-700" : "text-[#9CA3AF]"}`}>
                    {sim.payback.concessionImpact.incentiveSummary}
                  </p>

                  <div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#22262C]">
                      <div
                        className="bg-[#F3F4F6]"
                        style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.patagonicaPct}%` }}
                      />
                      <div
                        className="bg-emerald-500"
                        style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.concessionairePct}%` }}
                      />
                      <div
                        className="bg-amber-500"
                        style={{ width: `${sim.payback.concessionImpact.recommendedCoFunding.publicImivPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-2 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                      <span>Patagónica {sim.payback.concessionImpact.recommendedCoFunding.patagonicaPct}%</span>
                      <span className="text-emerald-400">
                        Vespucio Norte {sim.payback.concessionImpact.recommendedCoFunding.concessionairePct}%
                      </span>
                      <span className="text-amber-400">
                        IMIV {sim.payback.concessionImpact.recommendedCoFunding.publicImivPct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Verified Croma Evidence */}
                {(groundTruth.legal?.privateMitigationPrecedent || groundTruth.transit || groundTruth.socialPrices) && (
                  <div
                    className={`space-y-2.5 border-t pt-4 ${
                      projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-xs font-semibold">Evidencia oficial verificada (Croma)</h3>
                      <span className="font-mono text-[11px] text-emerald-400">BCN · MOP · MDSF</span>
                    </div>

                    {groundTruth.legal?.privateMitigationPrecedent && (
                      <div
                        className={`rounded-lg border p-3 ${
                          projectorMode
                            ? "border-emerald-200 bg-emerald-50"
                            : "border-emerald-500/25 bg-emerald-500/[0.06]"
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          Precedente {groundTruth.legal.privateMitigationPrecedent.name}: pago privado UF{" "}
                          <span className="font-mono tabular-nums">
                            {groundTruth.legal.privateMitigationPrecedent.privatePaymentToConcessionaireUf.toLocaleString("es-CL")}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9CA3AF]">
                          {groundTruth.legal.privateMitigationPrecedent.what} ({groundTruth.legal.privateMitigationPrecedent.timeline})
                        </p>
                      </div>
                    )}

                    <div
                      className={`grid grid-cols-2 divide-x rounded-lg border font-mono text-[11px] ${
                        projectorMode
                          ? "divide-[#E2E8F0] border-[#E2E8F0]"
                          : "divide-[#22262C] border-[#22262C]"
                      }`}
                    >
                      {groundTruth.transit && (
                        <div className="p-2.5">
                          <div className="font-sans text-[11px] text-[#9CA3AF]">Red Movilidad / Metro</div>
                          <div className="mt-0.5 font-semibold tabular-nums">
                            {groundTruth.transit.busesPerHourCaleteraEb} buses/h · {groundTruth.transit.metro.distanceM} m L3
                          </div>
                        </div>
                      )}
                      {groundTruth.socialPrices && (
                        <div className="p-2.5">
                          <div className="font-sans text-[11px] text-[#9CA3AF]">MDSF 2026</div>
                          <div className="mt-0.5 font-semibold tabular-nums">
                            ${groundTruth.socialPrices.vstUrbanInVehicleClpPerPaxHour.toLocaleString("es-CL")}/pax · $
                            {groundTruth.socialPrices.vstFreightClpPerTruckHour.toLocaleString("es-CL")}/cam
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Permits Table */}
                <div
                  className={`border-t pt-4 ${
                    projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
                  }`}
                >
                  <h3 className="mb-2 text-xs font-semibold">Ruta de permisos y plazos</h3>
                  <div
                    className={`divide-y rounded-lg border ${
                      projectorMode
                        ? "divide-[#E2E8F0] border-[#E2E8F0]"
                        : "divide-[#22262C] border-[#22262C]"
                    }`}
                  >
                    {groundTruth.permits.map((p) => (
                      <div key={p.name} className="p-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-medium">{p.name}</span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                            {p.estimatedMonths}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#9CA3AF]">{p.authority}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-[#6B7280]">{p.legalCitation}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* TAG Tariffs & Active Works */}
                <div
                  className={`space-y-2 border-t pt-4 ${
                    projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
                  }`}
                >
                  <h3 className="text-xs font-semibold">Tarifas TAG Vespucio Norte 2026</h3>
                  <div
                    className={`divide-y rounded-lg border ${
                      projectorMode
                        ? "divide-[#E2E8F0] border-[#E2E8F0]"
                        : "divide-[#22262C] border-[#22262C]"
                    }`}
                  >
                    {groundTruth.tagTariffs.map((t) => (
                      <div key={t.gantry} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="truncate pr-2">{t.gantry}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                          ${Math.round(t.offPeakClp)} / ${Math.round(t.peakClp)} / ${Math.round(t.saturationClp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TAB 4: AI COPILOT (WHAT-IF + PARETO OPTIMIZER) */}
            {activeTab === "ai" && (
              <>
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-xs font-semibold">Pregunta “¿qué pasa si…?”</h3>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">
                      Describe un cambio de obra o diseño y el motor CTM recalcula con la misma demanda.
                    </p>
                  </div>

                  <form onSubmit={handleWhatIfSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={whatIfInput}
                      onChange={(e) => setWhatIfInput(e.target.value)}
                      placeholder="Ej. obra 6 meses solo de noche con 40% camiones fuera de punta"
                      className={`flex-1 rounded-md border px-3 py-2 text-xs focus:outline-none ${
                        projectorMode
                          ? "border-[#CBD5E1] bg-white text-slate-900 focus:border-slate-900"
                          : "border-[#22262C] bg-[#0B0C0E] text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#9CA3AF]"
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={isParsingWhatIf}
                      className={`pressable inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                        projectorMode
                          ? "bg-[#0F172A] text-white"
                          : "bg-[#F3F4F6] text-[#0B0C0E] hover:bg-white"
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Simular</span>
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Quita la pista de desaceleración",
                      "Obra 6 meses de noche con 45% camiones",
                      "Demanda +25% con Mall Abierto",
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setWhatIfInput(chip)}
                        className={`pressable rounded-md border px-2 py-1 text-[11px] ${
                          projectorMode
                            ? "border-[#CBD5E1] bg-slate-50 text-slate-700 hover:border-slate-400"
                            : "border-[#22262C] bg-[#0B0C0E] text-[#9CA3AF] hover:border-[#303640] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {whatIfFeedback && (
                    <div className="rounded-md border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2 text-xs text-emerald-400">
                      {whatIfFeedback}
                    </div>
                  )}
                </div>

                {/* Pareto Optimizer */}
                <div
                  className={`space-y-3 border-t pt-4 ${
                    projectorMode ? "border-[#E2E8F0]" : "border-[#22262C]"
                  }`}
                >
                  <div>
                    <h3 className="text-xs font-semibold">Optimizador de Pareto (192 combinaciones CTM)</h3>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">
                      Evalúa combinaciones de diseño y plan de obra contra el motor físico sin inventar cifras.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunOptimizer}
                    disabled={isOptimizing}
                    className={`pressable flex w-full items-center justify-center gap-2 rounded-md border py-2 text-xs font-semibold disabled:opacity-50 ${
                      projectorMode
                        ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
                        : "border-[#303640] bg-[#171A1F] text-[#F3F4F6] hover:border-[#4B5563] hover:bg-[#1F242C]"
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{isOptimizing ? "Evaluando combinaciones…" : "Buscar solución óptima"}</span>
                  </button>

                  {optResult && (
                    <div className="space-y-2.5">
                      <p
                        className={`rounded-md border p-3 text-xs leading-relaxed ${
                          projectorMode
                            ? "border-[#E2E8F0] bg-slate-50 text-slate-700"
                            : "border-[#22262C] bg-[#0B0C0E] text-[#D1D5DB]"
                        }`}
                      >
                        {optResult.reasoning}
                      </p>

                      <div
                        className={`divide-y rounded-lg border ${
                          projectorMode
                            ? "divide-[#E2E8F0] border-[#E2E8F0]"
                            : "divide-[#22262C] border-[#22262C]"
                        }`}
                      >
                        {optResult.paretoCandidates.map((cand) => (
                          <div key={cand.id} className="flex items-center justify-between gap-2 p-2.5">
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium">{cand.label}</div>
                              <div className="mt-0.5 flex flex-wrap gap-2.5 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                                <span className="text-emerald-400">Post {cand.delayDeltaPct}%</span>
                                <span className={cand.movedCongestion ? "text-red-400" : "text-[#D1D5DB]"}>
                                  {cand.movedCongestion ? "Traslada fila" : "Sin spillback"}
                                </span>
                                <span>
                                  Payback {cand.paybackMonths >= 999 ? ">60m" : `${cand.paybackMonths}m`}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRequest(cand.config);
                                setActivePresetId("custom");
                                setSelectedPhase("post_construction");
                              }}
                              className={`pressable shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium ${
                                projectorMode
                                  ? "border-[#CBD5E1] bg-white text-slate-900 hover:border-slate-900"
                                  : "border-[#303640] bg-[#171A1F] text-[#F3F4F6] hover:border-[#6B7280]"
                              }`}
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
        </aside>
      </main>

      <FichaModal
        open={fichaOpen}
        onClose={() => setFichaOpen(false)}
        sim={sim}
        ficha={fichaData}
        groundTruth={groundTruth}
      />

      <DemoGuideOverlay activePresetId={activePresetId} onSelectPreset={handleApplyPreset} />
    </div>
  );
}

function KpiStripCell({
  label,
  value,
  baseLabel,
  delta,
  projectorMode,
}: {
  label: string;
  value: string;
  baseLabel: string;
  delta: { label: string; good: boolean; neutral: boolean };
  projectorMode: boolean;
}) {
  return (
    <div className="px-3.5 py-2.5">
      <div className={`text-[11px] font-medium ${projectorMode ? "text-slate-600" : "text-[#9CA3AF]"}`}>
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2">
        <span className="font-mono text-lg font-semibold tracking-tight tabular-nums">{value}</span>
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
            delta.neutral
              ? "bg-[#22262C] text-[#9CA3AF]"
              : delta.good
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-red-500/15 text-red-400"
          }`}
        >
          {delta.label}
        </span>
      </div>
      <div className={`mt-0.5 font-mono text-[11px] tabular-nums ${projectorMode ? "text-slate-500" : "text-[#6B7280]"}`}>
        {baseLabel}
      </div>
    </div>
  );
}

function ToggleSwitch({
  label,
  sub,
  checked,
  projectorMode,
  onChange,
}: {
  label: string;
  sub: string;
  checked: boolean;
  projectorMode: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`pressable flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left ${
        checked
          ? projectorMode
            ? "border-slate-900 bg-slate-900/[0.04]"
            : "border-[#3F4754] bg-[#171A1F]"
          : projectorMode
            ? "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
            : "border-[#22262C] bg-[#0B0C0E] hover:border-[#303640]"
      }`}
    >
      <div className="min-w-0">
        <div className="truncate text-xs font-medium">{label}</div>
        <div className="truncate text-[11px] text-[#6B7280]">{sub}</div>
      </div>
      <span
        className={`flex h-4 w-8 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
          checked
            ? projectorMode
              ? "bg-slate-900 justify-end"
              : "bg-[#F3F4F6] justify-end"
            : "bg-[#2A2F38] justify-start"
        }`}
      >
        <span
          className={`h-3 w-3 rounded-full ${
            checked && !projectorMode ? "bg-[#0B0C0E]" : "bg-white"
          }`}
        />
      </span>
    </button>
  );
}
