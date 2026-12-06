"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Link2,
  Moon,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { DEMO_PRESETS, EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { GROUND_TRUTH_FALLBACK } from "@/data/groundTruthCache";
import {
  BackendMode,
  RemoteSessionState,
  checkBackendHealth,
  compareSimulation,
  createRemoteSession,
  generateFicha,
  getGroundTruth,
  getNetworkGraph,
  getRemoteSession,
  getSensitivity,
  getSequence,
  requestVoiceAudio,
  runOptimizer,
  runWhatIf,
  type SimSource,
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
import { JudgeMoment } from "@/components/JudgeMoment";
import { judgeUrl } from "@/lib/remote";
import { QrRemoteModal } from "@/components/QrRemoteModal";
import { RobustnessPanel } from "@/components/RobustnessPanel";
import { SequenceChart } from "@/components/SequenceChart";
import { TrafficMapCanvas } from "@/components/TrafficMapCanvas";

type StoryAct = "A" | "B" | "C";
type DetailTab = "kpis" | "sequence" | "terreno" | "optimizer";
type JudgeChoiceKey = "none" | "sin_pista" | "obra_sin_plan" | "mall25" | "custom";

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

function formatClock(tSec: number) {
  const baseMin = 7 * 60 + 30 + Math.floor(tSec / 60);
  const hh = Math.floor(baseMin / 60)
    .toString()
    .padStart(2, "0");
  const mm = (baseMin % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

function formatMinSec(sec: number) {
  const rounded = Math.max(0, Math.round(sec));
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  if (m === 0) return `${s} s`;
  return `${m} min ${s.toString().padStart(2, "0")} s`;
}

function formatKmOrM(meters: number) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(meters).toLocaleString("es-CL")} m`;
}

function formatPaybackLabel(months: number) {
  if (months >= 999) return ">60 meses";
  if (months < 1) return "menos de 1 mes";
  return `${months.toFixed(1).replace(".", ",")} meses`;
}

export function NudoCeroWorkspace() {
  const optimalRequest = DEMO_PRESETS[2].request; // Preset 3 · nud0 óptimo

  const [network, setNetwork] = useState<NetworkGraph>(EL_CORTIJO_NETWORK);
  const [backendMode, setBackendMode] = useState<BackendMode>("local_demo");

  // Core A · B · C story state (FRONT_ABC.md)
  const [act, setAct] = useState<StoryAct>("A");
  const [actBWithPlan, setActBWithPlan] = useState<boolean>(true);
  const [judgeChoice, setJudgeChoice] = useState<JudgeChoiceKey>("none");
  const [request, setRequest] = useState<SimulationRequest>(optimalRequest);

  // Collapsible deep-dive panel ("Ver detalle" — hidden by default for maximum clarity)
  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("sequence");
  const [projectorMode, setProjectorMode] = useState<boolean>(false);

  // Live simulation data (hydrated immediately with deterministic local engine, upgraded live by FastAPI)
  const [sim, setSim] = useState<CompareSimulationResponse>(() => runLocalComparison(optimalRequest));
  const simRef = useRef(sim);
  simRef.current = sim;
  // Hasta que llega la primera respuesta (gemelo, precalculado o aproximación) las cifras grandes muestran "—"
  const [hasFirstSim, setHasFirstSim] = useState(false);
  const [simSource, setSimSource] = useState<SimSource>("approx");
  const [isSimulating, setIsSimulating] = useState(true);
  const networkIsOsmRef = useRef(false);

  // Playback state
  const [frameIdx, setFrameIdx] = useState<number>(28);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [camera, setCamera] = useState<CameraState | null>(null);

  // Verified evidence, sequence, sensitivity, optimizer, what-if
  const [groundTruth, setGroundTruth] = useState<GroundTruthResponse>(GROUND_TRUTH_FALLBACK);
  const [sequenceData, setSequenceData] = useState<SequenceResponse | null>(null);
  const [sensitivityData, setSensitivityData] = useState<SensitivityResponse | null>(null);
  const [optResult, setOptResult] = useState<OptimizeResponse | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [whatIfInput, setWhatIfInput] = useState("");
  const [isParsingWhatIf, setIsParsingWhatIf] = useState(false);
  const [whatIfNote, setWhatIfNote] = useState<string | null>(null);

  // Modals & voice
  const [fichaOpen, setFichaOpen] = useState(false);
  const [fichaData, setFichaData] = useState<FichaResponse>(() =>
    buildLocalFicha(runLocalComparison(optimalRequest))
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // QR Remote Control state (Seba's /api/remote/*)
  const [qrOpen, setQrOpen] = useState(false);
  const [remoteSession, setRemoteSession] = useState<RemoteSessionState | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteBanner, setRemoteBanner] = useState<string | null>(null);
  const [remoteOffline, setRemoteOffline] = useState(false);
  const [remoteError, setRemoteError] = useState(false);
  const lastSeqRef = useRef<number>(0);

  // Reflect projector mode on <html>
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.projector = projectorMode ? "true" : "false";
  }, [projectorMode]);

  // Hydrate scenario from shared URL params if present
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const decoded = decodeScenarioFromSearchParams(
      window.location.search,
      optimalRequest,
      "post_construction"
    );
    if (decoded.hasScenarioParams) {
      setRequest(decoded.request);
      if (decoded.phase === "base") setAct("A");
      else if (decoded.phase === "construction_raw") {
        setAct("B");
        setActBWithPlan(false);
      } else if (decoded.phase === "construction_reinforced") {
        setAct("B");
        setActBWithPlan(true);
      } else {
        setAct("C");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initial backend health + OSM network + verified Croma ground-truth + sensitivity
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
      // Si el compare ya llegó como aproximación local, la red dibujada a mano es la que calza con sus ids
      if (netRes.osm || !networkIsOsmRef.current) {
        networkIsOsmRef.current = netRes.osm;
        setNetwork(netRes.data);
      }
      setGroundTruth(gtRes.data);
      setSensitivityData(sensRes.data);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Run compare first, then sequence (clean sequencing per Seba's QA fix 3be940b)
  useEffect(() => {
    let cancelled = false;
    setIsSimulating(true);
    const timer = setTimeout(async () => {
      const res = await compareSimulation(request);
      if (cancelled) return;
      setSim(res.data);
      setBackendMode(res.mode);
      setSimSource(res.source);
      setIsSimulating(false);
      setHasFirstSim(true);
      // La red del mapa debe venir de la misma fuente que los resultados (ids de arcos)
      if (res.source === "approx") {
        networkIsOsmRef.current = false;
        setNetwork(EL_CORTIJO_NETWORK);
      } else if (!networkIsOsmRef.current) {
        void getNetworkGraph().then((n) => {
          if (!cancelled && n.osm) {
            networkIsOsmRef.current = true;
            setNetwork(n.data);
          }
        });
      }

      const seqRes = await getSequence(request);
      if (!cancelled) {
        setSequenceData(seqRes.data);
      }
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [request]);

  // Poll del control remoto (QR) cada 0,6 s, encadenado: nunca hay más de un poll en vuelo
  useEffect(() => {
    const sid = remoteSession?.sessionId;
    if (!sid) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fails = 0;

    const tick = async () => {
      try {
        const next = await getRemoteSession(sid);
        if (cancelled || !next) return;
        fails = 0;
        setRemoteOffline(false);
        if (next.seq !== lastSeqRef.current) {
          lastSeqRef.current = next.seq;
          setRemoteSession(next);
          setRequest(next.request);
          if (next.choice === "optimizer" || next.stage === "social") {
            // Momento juez: congela el reloj en la fila máxima de "hoy" para que se vea el antes / después
            const fr = simRef.current.phases.base.frames;
            let peak = 28;
            let best = -1;
            fr.forEach((f, idx) => {
              const q = f.edges.reduce((acc, e) => acc + (e.queueMeters || 0), 0);
              if (q > best) {
                best = q;
                peak = idx;
              }
            });
            setIsPlaying(false);
            setFrameIdx(peak); // el presentador retoma con ▶ o espacio
          } else {
            setIsPlaying(true);
            setFrameIdx(28);
          }

          const focus = next.summary?.focus;
          if (next.choice === "hoy" || focus === "base") {
            setAct("A");
            setJudgeChoice("none");
          } else if (next.choice === "obra_sin_plan" || focus === "construction_raw") {
            setAct("B");
            setActBWithPlan(false);
            setJudgeChoice("obra_sin_plan");
          } else if (next.choice === "obra_con_plan" || focus === "construction_reinforced") {
            setAct("B");
            setActBWithPlan(true);
            setJudgeChoice("none");
          } else if (next.choice === "sin_pista") {
            setAct("C");
            setJudgeChoice("sin_pista");
          } else if (next.choice === "mall25") {
            setAct("C");
            setJudgeChoice("mall25");
          } else if (next.choice === "custom") {
            setAct("C");
            setJudgeChoice("custom");
          } else {
            setAct("C");
            setJudgeChoice("none");
          }

          if (next.choice === "optimizer") {
            setJudgeChoice("custom");
            // Momento juez: zoom a El Cortijo para que se vea el antes / después de la fila
            setCamera({ center: [-70.6962, -33.3672], zoom: 15.3, bearing: -8, pitch: 24 });
          }
          setRemoteBanner(
            next.optimizer && next.stage !== "social"
              ? `Optimizador · ${next.optimizer.objectiveLabel.toLowerCase()}: ${next.optimizer.winner?.label ?? "ninguna combinación cumple"}`
              : next.stage === "social"
              ? "Lo que gana la gente"
              : next.question
              ? `Pregunta del juez: “${next.question}”`
              : `Juez seleccionó: ${next.label}`
          );
        }
      } catch {
        if (cancelled) return;
        fails += 1;
        if (fails >= 3) setRemoteOffline(true);
      } finally {
        if (!cancelled) timer = setTimeout(tick, 600);
      }
    };
    timer = setTimeout(tick, 600);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      setRemoteOffline(false);
    };
  }, [remoteSession?.sessionId]);

  const totalFrames = Math.max(1, sim.phases.base.frames.length);

  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(120, Math.round(520 / playbackSpeed));
    const iv = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % totalFrames);
    }, ms);
    return () => clearInterval(iv);
  }, [isPlaying, playbackSpeed, totalFrames]);

  // Actions for Acts A / B / C and the 3 "El juez decide" buttons
  const goToAct = useCallback(
    (nextAct: StoryAct) => {
      setAct(nextAct);
      if (nextAct === "A") {
        setJudgeChoice("none");
        setRequest(optimalRequest);
      } else if (nextAct === "B") {
        if (judgeChoice === "sin_pista") {
          setJudgeChoice("none");
          setRequest(optimalRequest);
        }
      }
    },
    [judgeChoice, optimalRequest]
  );

  const applyJudgeChoice = useCallback(
    (choice: JudgeChoiceKey) => {
      setJudgeChoice(choice);
      setWhatIfNote(null);
      setFrameIdx(28);
      if (choice === "sin_pista") {
        setRequest(DEMO_PRESETS[0].request); // Preset 1: Acceso sin pista -> movedCongestion=true
        setAct("C");
      } else if (choice === "obra_sin_plan") {
        setRequest(DEMO_PRESETS[1].request); // Preset 2: Obra diurna 2 pistas sin refuerzo
        setAct("B");
        setActBWithPlan(false);
      } else if (choice === "mall25") {
        setRequest({
          ...optimalRequest,
          demandProfile: { ...optimalRequest.demandProfile, peakMultiplier: 1.25 },
        });
        setAct("C");
      } else {
        setRequest(optimalRequest);
        setAct("C");
        setActBWithPlan(true);
      }
    },
    [optimalRequest]
  );

  const handleLegacyPreset = useCallback(
    (presetId: string) => {
      if (presetId === "trap_spillback") applyJudgeChoice("sin_pista");
      else if (presetId === "construction_valley") applyJudgeChoice("obra_sin_plan");
      else applyJudgeChoice("none");
    },
    [applyJudgeChoice]
  );

  // Instant zero-lag keyboard shortcuts: A/B/C (or 1/2/3), Space, P
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "a" || k === "1") goToAct("A");
      else if (k === "b" || k === "2") goToAct("B");
      else if (k === "c" || k === "3") goToAct("C");
      else if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (k === "p") {
        setProjectorMode((m) => !m);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToAct]);

  const handleOpenQr = async () => {
    setQrOpen(true);
    if (!remoteSession) {
      setRemoteLoading(true);
      setRemoteError(false);
      try {
        const created = await createRemoteSession();
        lastSeqRef.current = created.seq;
        setRemoteSession(created);
      } catch {
        setRemoteSession(null);
        setRemoteError(true);
      } finally {
        setRemoteLoading(false);
      }
    }
  };

  const handleCreateNewQr = async () => {
    setRemoteLoading(true);
    setRemoteError(false);
    try {
      const created = await createRemoteSession();
      lastSeqRef.current = created.seq;
      setRemoteSession(created);
      setRemoteBanner(null);
    } catch {
      setRemoteError(true); // se mantiene la sesión anterior si existía
    } finally {
      setRemoteLoading(false);
    }
  };

  // El celular no alcanza el notebook de la mesa: en local el QR apunta a la web pública (judgeUrl)
  const remoteUrl = useMemo(() => (remoteSession?.sessionId ? judgeUrl(remoteSession.sessionId) : ""), [remoteSession?.sessionId]);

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

  const handleWhatIfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatIfInput.trim()) return;
    setIsParsingWhatIf(true);
    const res = await runWhatIf(whatIfInput, request);
    setRequest(res.data);
    setJudgeChoice("custom");
    setAct("C");
    setWhatIfNote(
      res.mode === "fastapi_live"
        ? `Simulado en vivo: “${whatIfInput.trim()}”`
        : `Simulado localmente: “${whatIfInput.trim()}”`
    );
    setIsParsingWhatIf(false);
  };

  const handleRunOptimizer = async () => {
    setIsOptimizing(true);
    const res = await runOptimizer(request);
    setOptResult(res.data);
    setIsOptimizing(false);
  };

  // Derive active map phases cleanly for Acts A / B / C
  const basePhase = sim.phases.base;
  const rawPhase = sim.phases.construction_raw;
  const reinfPhase = sim.phases.construction_reinforced;
  const postPhase = sim.phases.post_construction;

  const focusedPhase: SimulationPhase =
    act === "A"
      ? "base"
      : act === "B"
        ? actBWithPlan
          ? "construction_reinforced"
          : "construction_raw"
        : "post_construction";

  const activePhaseData = sim.phases[focusedPhase];
  const currentTSec = activePhaseData.frames[frameIdx % activePhaseData.frames.length]?.tSec ?? 0;

  // Live derived numbers from API (zero hardcoded story metrics!)
  const caleteraBase = basePhase.spillback.byCorridor.find((c) => c.id === "caletera");
  const troncalPost = postPhase.spillback.byCorridor.find((c) => c.id === "vespucio_troncal");
  const busesPerHour = groundTruth.transit?.busesPerHourCaleteraEb ?? 20;
  const busRoutesCount = groundTruth.transit?.routesAtFrontStops?.length ?? 11;
  const rawLost = Math.round(sim.payback.constructionLostHoursRaw);
  const reinfLost = Math.round(sim.payback.constructionLostHoursReinforced);
  const workSavedPct = rawLost > 0 ? Math.round(((rawLost - reinfLost) / rawLost) * 100) : 0;
  const movedPost = postPhase.spillback.movedCongestion;
  const noRoadWork = !request.intervention.directAccessRamp && !request.intervention.decelerationLane;
  const optWinner = judgeChoice === "custom" ? remoteSession?.optimizer?.winner ?? null : null;

  const demandCars = Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1));
  const demandTrucks = Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1));

  const borderCls = projectorMode ? "border-[#D4D8E0]" : "border-[#22262C]";
  const surfaceCls = projectorMode ? "bg-white" : "bg-[#121417]";
  const mutedCls = projectorMode ? "text-slate-600" : "text-[#9CA3AF]";

  return (
    <div
      className={`flex min-h-screen flex-col transition-colors duration-200 ${
        projectorMode ? "bg-[#F4F5F7] text-[#0F172A]" : "bg-[#0B0C0E] text-[#F3F4F6]"
      }`}
    >
      {/* ULTRA-CLEAN SINGLE-ROW 52px HEADER */}
      <header
        className={`no-print sticky top-0 z-30 border-b px-4 py-2 ${borderCls} ${
          projectorMode ? "bg-white/95" : "bg-[#0B0C0E]/95"
        } backdrop-blur-sm`}
      >
        <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-display text-base font-bold tracking-tight">nud0</h1>
            <span className={`hidden text-xs sm:inline ${mutedCls}`}>
              <span className="hidden lg:inline">Gemelo digital que prueba obras viales antes de construirlas · </span>
              Caso: Sector El Cortijo, Conchalí
            </span>
          </div>

          {/* 3-ACT STORY NAVIGATION (A · B · C) */}
          <div
            className={`inline-flex items-center rounded-lg border p-0.5 ${borderCls} ${
              projectorMode ? "bg-[#EEF0F4]" : "bg-[#121417]"
            }`}
            role="tablist"
            aria-label="Actos de la historia"
          >
            {(
              [
                { id: "A" as StoryAct, label: "A · Hoy" },
                { id: "B" as StoryAct, label: "B · La obra" },
                { id: "C" as StoryAct, label: "C · La decisión" },
              ] as const
            ).map((item) => {
              const active = act === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToAct(item.id)}
                  className={`pressable rounded-md px-3.5 py-1 text-xs font-semibold ${
                    active
                      ? projectorMode
                        ? "bg-[#0F172A] text-white"
                        : "bg-[#F3F4F6] text-[#0B0C0E]"
                      : projectorMode
                        ? "text-slate-600 hover:text-slate-950"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Quiet Utility Actions */}
          <div className="flex items-center gap-1.5">
            <PerksStatusBar
              compact
              backendMode={backendMode}
              onConnectionChange={({ mode }) => {
                setBackendMode(mode);
                if (mode === "fastapi_live") {
                  Promise.all([getNetworkGraph(), getGroundTruth(), getSensitivity()]).then(
                    ([netRes, gtRes, sensRes]) => {
                      if (netRes.osm) {
                        networkIsOsmRef.current = true;
                        setNetwork(netRes.data);
                      }
                      setGroundTruth(gtRes.data);
                      setSensitivityData(sensRes.data);
                    }
                  );
                }
              }}
            />

            <button
              type="button"
              onClick={handleOpenQr}
              className={`pressable inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium ${
                remoteSession
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
                  : `${borderCls} ${surfaceCls} hover:border-[#303640]`
              }`}
              title="Abrir código QR para que el juez controle el gemelo desde su celular"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{remoteSession ? `QR ${remoteSession.sessionId}` : "QR Juez"}</span>
            </button>

            <button
              type="button"
              onClick={() => setProjectorMode((m) => !m)}
              className={`pressable inline-flex h-8 w-8 items-center justify-center rounded-md border ${
                projectorMode
                  ? "border-slate-900 bg-slate-900 text-white"
                  : `${borderCls} ${surfaceCls} hover:border-[#303640]`
              }`}
              title="Modo proyector alto contraste (tecla P)"
              aria-label="Modo proyector"
            >
              {projectorMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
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

      {/* MAIN STAGE: 70% MAP + 30% PRECISION STORY COLUMN */}
      <main className="no-print mx-auto flex w-full max-w-[1720px] flex-1 flex-col gap-3 p-3 lg:p-4">
        <div className="grid flex-1 gap-4 lg:grid-cols-12">
          {/* LEFT 8 COLS: DOMINANT MAP STAGE */}
          <section className="flex flex-col gap-2.5 lg:col-span-8">
            <div
              className={`grid min-h-[460px] flex-1 gap-2.5 lg:min-h-[540px] ${
                act === "A" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
              }`}
            >
              {act === "A" && (
                <TrafficMapCanvas
                  title="Hoy · hora punta"
                  badgeText="Fila frente a El Cortijo"
                  badgeTone="red"
                  network={network}
                  edgeStates={basePhase.frames[frameIdx % basePhase.frames.length]?.edges ?? []}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  syncedCamera={camera}
                  onCameraMove={setCamera}
                  projectorMode={projectorMode}
                  showLegend
                  showControls
                />
              )}

              {act === "B" && (
                <>
                  <TrafficMapCanvas
                    title="Durante la obra"
                    badgeText="Sin plan de refuerzo"
                    badgeTone="red"
                    network={network}
                    edgeStates={rawPhase.frames[frameIdx % rawPhase.frames.length]?.edges ?? []}
                    isPlaying={isPlaying}
                    playbackSpeed={playbackSpeed}
                    syncedCamera={camera}
                    onCameraMove={setCamera}
                    projectorMode={projectorMode}
                    showLegend
                    showControls={false}
                    compact
                  />
                  <TrafficMapCanvas
                    title="Durante la obra"
                    badgeText="Con Plan de Refuerzo"
                    badgeTone="amber"
                    network={network}
                    edgeStates={reinfPhase.frames[frameIdx % reinfPhase.frames.length]?.edges ?? []}
                    isPlaying={isPlaying}
                    playbackSpeed={playbackSpeed}
                    syncedCamera={camera}
                    onCameraMove={setCamera}
                    projectorMode={projectorMode}
                    showLegend={false}
                    showControls
                    compact
                  />
                </>
              )}

              {act === "C" && (
                <>
                  <TrafficMapCanvas
                    title="Hoy · línea base"
                    badgeText="Misma demanda"
                    badgeTone="neutral"
                    network={network}
                    edgeStates={basePhase.frames[frameIdx % basePhase.frames.length]?.edges ?? []}
                    isPlaying={isPlaying}
                    playbackSpeed={playbackSpeed}
                    syncedCamera={camera}
                    onCameraMove={setCamera}
                    projectorMode={projectorMode}
                    showLegend
                    showControls={false}
                    compact
                  />
                  <TrafficMapCanvas
                    title="Post-obra · propuesta"
                    badgeText={movedPost ? "Mueve el taco a troncal" : "Obra terminada"}
                    badgeTone={movedPost ? "red" : "emerald"}
                    network={network}
                    edgeStates={postPhase.frames[frameIdx % postPhase.frames.length]?.edges ?? []}
                    isPlaying={isPlaying}
                    playbackSpeed={playbackSpeed}
                    syncedCamera={camera}
                    onCameraMove={setCamera}
                    projectorMode={projectorMode}
                    showLegend={false}
                    showControls
                    compact
                  />
                </>
              )}
            </div>

            {/* MINIMAL 38px REPRODUCIBLE PLAYBACK FOOTER */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-1.5 ${borderCls} ${surfaceCls}`}
            >
              <div className="flex flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`pressable inline-flex h-7 w-7 items-center justify-center rounded-md border ${borderCls}`}
                  aria-label={isPlaying ? "Pausar" : "Reproducir"}
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <span className="font-mono text-xs font-semibold tabular-nums">{formatClock(currentTSec)}</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, totalFrames - 1)}
                  value={Math.min(frameIdx, Math.max(0, totalFrames - 1))}
                  onChange={(e) => setFrameIdx(Number(e.target.value))}
                  aria-label="Minuto de la hora punta"
                  className="h-1 max-w-[220px] flex-1 cursor-pointer appearance-none rounded-full bg-[#2A2F38] accent-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                  className={`pressable h-6 rounded border px-1.5 font-mono text-[11px] tabular-nums ${borderCls}`}
                >
                  {playbackSpeed}x
                </button>
              </div>

              <div className={`flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums ${mutedCls}`}>
                <span>
                  Misma demanda: {demandCars.toLocaleString("es-CL")} autos/h · {demandTrucks} camiones/h
                </span>
                <span title={`Hash SHA-256 reproducible: ${sim.reproducibleHash}`} suppressHydrationWarning>
                  Reproducible · semilla {request.seed} · {sim.reproducibleHash.slice(0, 8)}
                  {isSimulating ? " · calculando" : ` · ${Math.round(sim.computeTimeMs)} ms`}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    if (typeof window === "undefined") return;
                    const url = buildShareableScenarioUrl(
                      `${window.location.origin}${window.location.pathname}`,
                      request,
                      focusedPhase
                    );
                    window.history.replaceState(null, "", url);
                    try {
                      await navigator.clipboard.writeText(url);
                    } catch {
                      // Ignore clipboard errors
                    }
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 hover:text-white"
                  title="Copiar enlace reproducible"
                >
                  {copiedLink ? <Check className="h-3 w-3 text-emerald-400" /> : <Link2 className="h-3 w-3" />}
                  <span>{copiedLink ? "Copiado" : "Enlace"}</span>
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT 4 COLS: ONE BIG NUMBER + TWO SUPPORTS + ONE SENTENCE + "EL JUEZ DECIDE" */}
          <aside className={`flex flex-col justify-between rounded-lg border p-5 lg:col-span-4 ${borderCls} ${surfaceCls}`}>
            <div className="space-y-5">
              {remoteSession && remoteOffline && (
                <div role="status" className="rounded-md border border-amber-500/40 bg-amber-500/[0.08] px-3 py-2 text-xs text-amber-300">
                  Control remoto sin conexión, reintentando · usa los botones de «Prueba rápida del presentador»
                </div>
              )}
              {/* Live Remote Judge Notification (only appears when judge triggers from phone) */}
              {remoteBanner && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/[0.08] px-3 py-2 text-xs text-emerald-300">
                  <span className="flex items-center gap-1.5 truncate">
                    <Smartphone className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{remoteBanner}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setRemoteBanner(null)}
                    className="text-[11px] opacity-75 hover:opacity-100"
                  >
                    Cerrar
                  </button>
                </div>
              )}

              {/* ACT A · HOY */}
              {act === "A" && (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-red-400">Acto A · Situación actual</div>
                    <h2 className="mt-1 font-display text-xl font-bold leading-snug tracking-tight">
                      El taco no está en la autopista, está en la puerta de El Cortijo.
                    </h2>
                  </div>

                  <div className={`border-y py-4 ${borderCls}`}>
                    <div className="font-display text-5xl font-bold tracking-tight tabular-nums text-red-400">
                      {hasFirstSim ? formatKmOrM(basePhase.kpis.maxQueueMeters) : <span className="animate-pulse text-zinc-500">—</span>}
                    </div>
                    <div className={`mt-1 text-sm ${mutedCls}`}>
                      de fila frente a El Cortijo en hora punta
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    <li className="flex items-baseline justify-between gap-3">
                      <span className={mutedCls}>Demora en la caletera</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {hasFirstSim ? `${formatMinSec(caleteraBase?.baseDelaySec ?? basePhase.kpis.avgDelaySec)} / veh` : "—"}
                      </span>
                    </li>
                    <li className="flex items-baseline justify-between gap-3">
                      <span className={mutedCls}>Buses Red Movilidad atrapados</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {busesPerHour} buses/h ({busRoutesCount} recorridos)
                      </span>
                    </li>
                  </ul>

                  <p className={`text-sm leading-relaxed ${mutedCls}`}>
                    Hoy la fila para entrar a El Cortijo bloquea la caletera y retrasa al transporte público.
                  </p>
                </div>
              )}

              {/* ACT B · LA OBRA */}
              {act === "B" && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-amber-400">Acto B · Meses de construcción</div>
                      <h2 className="mt-1 font-display text-xl font-bold leading-snug tracking-tight">
                        El costo que nadie mide: los meses de obra.
                      </h2>
                    </div>
                  </div>

                  {/* Single Clean Toggle: Sin plan vs Con Plan de Refuerzo */}
                  <div className={`inline-flex rounded-lg border p-0.5 ${borderCls}`}>
                    <button
                      type="button"
                      onClick={() => setActBWithPlan(false)}
                      className={`pressable rounded-md px-3 py-1 text-xs font-medium ${
                        !actBWithPlan
                          ? "bg-red-500/20 text-red-300"
                          : `${mutedCls} hover:text-white`
                      }`}
                    >
                      Sin plan
                    </button>
                    <button
                      type="button"
                      onClick={() => setActBWithPlan(true)}
                      className={`pressable rounded-md px-3 py-1 text-xs font-medium ${
                        actBWithPlan
                          ? "bg-emerald-500/20 text-emerald-300"
                          : `${mutedCls} hover:text-white`
                      }`}
                    >
                      Con Plan de Refuerzo
                    </button>
                  </div>

                  <div className={`border-y py-4 ${borderCls}`}>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display text-4xl font-bold tracking-tight tabular-nums">
                        {!hasFirstSim
                          ? "—"
                          : actBWithPlan
                          ? `${reinfLost.toLocaleString("es-CL")} h`
                          : `${rawLost.toLocaleString("es-CL")} h`}
                      </span>
                      {actBWithPlan && workSavedPct > 0 && (
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-400">
                          −{workSavedPct}%
                        </span>
                      )}
                    </div>
                    <div className={`mt-1 text-sm ${mutedCls}`}>
                      horas-persona perdidas en obra ({rawLost.toLocaleString("es-CL")} → {reinfLost.toLocaleString("es-CL")})
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    <li className="flex items-baseline justify-between gap-3">
                      <span className={mutedCls}>Recuperación vial</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPaybackLabel(sim.payback.paybackMonthsRaw)} →{" "}
                        <span className="text-emerald-400">
                          {formatPaybackLabel(sim.payback.paybackMonthsReinforced)}
                        </span>
                      </span>
                    </li>
                    <li className="flex items-center justify-between gap-3">
                      <span className={mutedCls}>¿Movió el taco al terminar?</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold ${
                          movedPost
                            ? "bg-red-500/15 text-red-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {movedPost ? "SÍ" : "NO"}
                      </span>
                    </li>
                  </ul>

                  <p className={`text-sm leading-relaxed ${mutedCls}`}>
                    No basta con elegir la obra: hay que elegir cómo se construye (faena nocturna, camiones fuera de punta, desvío y semáforos).
                  </p>
                </div>
              )}

              {/* ACT C · LA DECISIÓN */}
              {act === "C" && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={`text-xs font-medium ${movedPost ? "text-red-400" : "text-emerald-400"}`}>
                        {movedPost ? "Alerta · La trampa del acceso simple" : "Acto C · La decisión"}
                      </div>
                      <h2 className="mt-1 font-display text-xl font-bold leading-snug tracking-tight">
                        {movedPost
                          ? "Saca la fila de la caletera… y la tira a la troncal."
                          : "No elijas una obra, elige una secuencia."}
                      </h2>
                    </div>
                  </div>

                  <div className={`border-y py-4 ${borderCls}`}>
                    {movedPost ? (
                      <>
                        <div className="flex items-center gap-2.5">
                          <ShieldAlert className="h-7 w-7 text-red-500" />
                          <span className="font-display text-3xl font-bold tracking-tight text-red-400">
                            ¿Movió el taco? SÍ
                          </span>
                        </div>
                        <div className={`mt-1.5 text-sm ${mutedCls}`}>
                          Vespucio Troncal pasa de{" "}
                          <span className="font-mono font-semibold text-slate-200">
                            {Math.round(troncalPost?.baseDelaySec ?? 25)} s → {Math.round(troncalPost?.phaseDelaySec ?? 290)} s
                          </span>{" "}
                          por vehículo.
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-display text-5xl font-bold tracking-tight tabular-nums text-emerald-400">
                          {hasFirstSim ? Math.round(sim.payback.monthlySavedHoursPost).toLocaleString("es-CL") : <span className="animate-pulse text-zinc-500">—</span>}
                        </div>
                        <div className={`mt-1 text-sm ${mutedCls}`}>
                          horas-persona ahorradas al mes tras la obra
                        </div>
                      </>
                    )}
                  </div>

                  <ul className="space-y-2.5 text-sm">
                    <li className="flex items-baseline justify-between gap-3">
                      <span className={mutedCls}>Demora media de la red</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {hasFirstSim ? `${Math.round(basePhase.kpis.avgDelaySec)} s → ${Math.round(postPhase.kpis.avgDelaySec)} s / veh` : "—"}
                      </span>
                    </li>
                    <li className="flex items-center justify-between gap-3">
                      <span className={mutedCls}>¿Movió el taco a otra calle?</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold ${
                          movedPost
                            ? "bg-red-500/15 text-red-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {movedPost ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                        {movedPost ? "SÍ" : "NO"}
                      </span>
                    </li>
                    {!movedPost && !noRoadWork && (
                      <li className="flex items-baseline justify-between gap-3">
                        <span className={mutedCls}>Precedente cofinanciamiento</span>
                        <span className="font-mono text-xs font-semibold">
                          DS MOP 133 · Walmart (UF 98.483)
                        </span>
                      </li>
                    )}
                  </ul>

                  <p className={`text-sm leading-relaxed ${mutedCls}`}>
                    {movedPost
                      ? "Sin pista de desaceleración el frenazo rebalsa la autopista y la obra nunca se recupera."
                      : noRoadWork
                      ? hasFirstSim
                        ? `Sin cerrar pistas, ${optWinner ? `la combinación elegida (${optWinner.label})` : "esta opción"} baja la demora de ${Math.round(basePhase.kpis.avgDelaySec)} s a ${Math.round(postPhase.kpis.avgDelaySec)} s por vehículo, según el gemelo con la misma demanda.`
                        : "Sin cerrar pistas de Vespucio."
                      : "Construida con plan, la obra no mueve el taco. Podría cofinanciarse vía mitigación vial (IMIV) del proyecto de mall en El Cortijo (inversión anunciada US$ 25,2 M), por validar."}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleOpenQr}
                className={`pressable flex w-full items-center justify-center gap-2 rounded-md border px-3 py-3 text-sm font-semibold ${
                  remoteSession
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
                    : projectorMode
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-[#F3F4F6] bg-[#F3F4F6] text-[#0B0C0E]"
                }`}
              >
                <QrCode className="h-4 w-4" />
                {remoteSession ? `Juez conectado · ${remoteSession.sessionId}` : "Decide tú: escanea el QR"}
              </button>

              {/* INTERACTIVE MOMENT: prueba rápida del presentador (respaldo si falla el celular o el wifi) */}
              <div className={`space-y-2.5 border-t pt-4 ${borderCls}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Prueba rápida del presentador</span>
                  {judgeChoice !== "none" && (
                    <button
                      type="button"
                      onClick={() => applyJudgeChoice("none")}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${mutedCls} hover:text-white`}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restaurar óptimo
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => applyJudgeChoice("sin_pista")}
                    className={`pressable rounded-md border px-2.5 py-2 text-left text-xs font-medium leading-tight ${
                      judgeChoice === "sin_pista"
                        ? "border-red-500/60 bg-red-500/15 text-red-300"
                        : `${borderCls} hover:border-[#3F4754]`
                    }`}
                  >
                    Quitar pista desaceleración
                  </button>
                  <button
                    type="button"
                    onClick={() => applyJudgeChoice("obra_sin_plan")}
                    className={`pressable rounded-md border px-2.5 py-2 text-left text-xs font-medium leading-tight ${
                      judgeChoice === "obra_sin_plan"
                        ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                        : `${borderCls} hover:border-[#3F4754]`
                    }`}
                  >
                    Obra de día sin plan
                  </button>
                  <button
                    type="button"
                    onClick={() => applyJudgeChoice("mall25")}
                    className={`pressable rounded-md border px-2.5 py-2 text-left text-xs font-medium leading-tight ${
                      judgeChoice === "mall25"
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                        : `${borderCls} hover:border-[#3F4754]`
                    }`}
                  >
                    Mall abierto +25%
                  </button>
                </div>

                <form onSubmit={handleWhatIfSubmit} className="flex gap-1.5">
                  <input
                    type="text"
                    value={whatIfInput}
                    onChange={(e) => setWhatIfInput(e.target.value)}
                    placeholder="O escribe una pregunta…"
                    className={`flex-1 rounded-md border px-2.5 py-1.5 text-xs focus:outline-none ${
                      projectorMode
                        ? "border-[#CBD5E1] bg-white text-slate-900"
                        : "border-[#22262C] bg-[#0B0C0E] text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#9CA3AF]"
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={isParsingWhatIf}
                    className={`pressable inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                      projectorMode ? "bg-slate-900 text-white" : "bg-[#F3F4F6] text-[#0B0C0E]"
                    }`}
                  >
                    <Send className="h-3 w-3" />
                    <span>Probar</span>
                  </button>
                </form>

                {whatIfNote && <div className="text-[11px] text-emerald-400">{whatIfNote}</div>}
              </div>
            </div>

            {/* FOOTER: HONEST DISCLOSURE + VOICE + "VER DETALLE" */}
            <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${borderCls}`}>
              <span className={`text-[11px] ${mutedCls}`}>
                {simSource === "live"
                  ? "Según el gemelo, con la misma demanda."
                  : simSource === "snapshot"
                  ? "Resultados precalculados del gemelo (sin conexión), misma demanda."
                  : hasFirstSim
                  ? "Aproximación local sin conexión: cifras de referencia, no del gemelo."
                  : "Conectando con el gemelo…"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleVoiceBrief}
                  className={`pressable inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                    isSpeaking
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400"
                      : `${borderCls} ${mutedCls} hover:text-white`
                  }`}
                >
                  {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  <span>{isSpeaking ? "Detener" : "Voz 15s"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDetails((d) => !d)}
                  className={`pressable inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                    showDetails
                      ? projectorMode
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-[#F3F4F6] bg-[#F3F4F6] text-[#0B0C0E]"
                      : `${borderCls} ${mutedCls} hover:text-white`
                  }`}
                >
                  <span>{showDetails ? "Ocultar detalle" : "Ver detalle"}</span>
                  {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </aside>
        </div>

        {/* EXPANDABLE "VER DETALLE" TECHNICAL DEEP-DIVE (HIDDEN BY DEFAULT SO MAIN VIEW BREATHES!) */}
        {showDetails && (
          <section className={`animate-surface-enter rounded-lg border ${borderCls} ${surfaceCls}`}>
            <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 ${borderCls}`}>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: "sequence" as DetailTab, label: "Secuencia y recuperación" },
                  { id: "kpis" as DetailTab, label: "4 KPIs y corredores" },
                  { id: "terreno" as DetailTab, label: "Terreno, permisos y Croma" },
                  { id: "optimizer" as DetailTab, label: "Optimizador 192 comb. y robustez" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className={`pressable rounded-md px-3 py-1 text-xs font-medium ${
                      detailTab === t.id
                        ? projectorMode
                          ? "bg-slate-900 text-white"
                          : "bg-[#F3F4F6] text-[#0B0C0E]"
                        : mutedCls
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className={`font-mono text-[11px] ${mutedCls}`}>
                Profundidad técnica bajo demanda
              </span>
            </div>

            <div className="p-4">
              {detailTab === "sequence" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  {sequenceData && <SequenceChart data={sequenceData} loading={isSimulating} compact />}
                  <PaybackChart payback={sim.payback} durationMonths={request.construction.durationMonths} />
                </div>
              )}

              {detailTab === "kpis" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className={`grid grid-cols-2 divide-x divide-y rounded-lg border ${borderCls}`}>
                    {[
                      {
                        label: "Demora promedio",
                        val: `${Math.round(activePhaseData.kpis.avgDelaySec)} s`,
                        base: `Base ${Math.round(basePhase.kpis.avgDelaySec)} s`,
                      },
                      {
                        label: "Fila máxima",
                        val: `${Math.round(activePhaseData.kpis.maxQueueMeters).toLocaleString("es-CL")} m`,
                        base: `Base ${Math.round(basePhase.kpis.maxQueueMeters).toLocaleString("es-CL")} m`,
                      },
                      {
                        label: "Viajes completados",
                        val: Math.round(activePhaseData.kpis.completedTrips).toLocaleString("es-CL"),
                        base: `Base ${Math.round(basePhase.kpis.completedTrips).toLocaleString("es-CL")}`,
                      },
                      {
                        label: "Viajes pendientes",
                        val: Math.round(activePhaseData.kpis.pendingTrips).toLocaleString("es-CL"),
                        base: `Base ${Math.round(basePhase.kpis.pendingTrips).toLocaleString("es-CL")}`,
                      },
                    ].map((k) => (
                      <div key={k.label} className="p-3.5">
                        <div className={`text-xs ${mutedCls}`}>{k.label}</div>
                        <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{k.val}</div>
                        <div className={`mt-0.5 font-mono text-xs tabular-nums ${mutedCls}`}>{k.base}</div>
                      </div>
                    ))}
                  </div>

                  <div className={`divide-y rounded-lg border ${borderCls}`}>
                    {activePhaseData.spillback.byCorridor.map((c) => (
                      <div key={c.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="font-medium">{c.name}</div>
                          <div className={`font-mono tabular-nums ${mutedCls}`}>
                            {Math.round(c.baseDelaySec)} s → {Math.round(c.phaseDelaySec)} s · fila{" "}
                            {Math.round(c.maxQueueM).toLocaleString("es-CL")} m
                          </div>
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 font-mono font-semibold tabular-nums ${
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
              )}

              {detailTab === "terreno" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold">Permisos reales verificados (Croma · BCN)</h3>
                    <div className={`divide-y rounded-lg border ${borderCls}`}>
                      {groundTruth.permits.map((p) => (
                        <div key={p.name} className="p-3 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="font-medium">{p.name}</span>
                            <span className={`shrink-0 font-mono ${mutedCls}`}>{p.estimatedMonths}</span>
                          </div>
                          <div className={`mt-0.5 font-mono text-[11px] ${mutedCls}`}>{p.legalCitation}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold">Tarifas TAG 2026 (MOP) y precios sociales (MDSF)</h3>
                    <div className={`divide-y rounded-lg border ${borderCls}`}>
                      {groundTruth.tagTariffs.map((t) => (
                        <div key={t.gantry} className="flex justify-between px-3 py-2 text-xs">
                          <span>{t.gantry}</span>
                          <span className={`font-mono tabular-nums ${mutedCls}`}>
                            ${Math.round(t.offPeakClp)} / ${Math.round(t.peakClp)} / ${Math.round(t.saturationClp)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className={`text-xs ${mutedCls}`}>
                      CAPEX y costos de obra son estimaciones por validar con Patagónica; el ahorro anual
                      corresponde a valor social del tiempo (MDSF 2026: $3.338/h-pasajero), no flujo de caja.
                    </p>
                  </div>
                </div>
              )}

              {detailTab === "optimizer" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold">Optimizador de Pareto (192 combinaciones CTM · Velum)</h3>
                      <button
                        type="button"
                        onClick={handleRunOptimizer}
                        disabled={isOptimizing}
                        className={`pressable inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium ${borderCls}`}
                      >
                        <Zap className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{isOptimizing ? "Evaluando…" : "Ejecutar barrido"}</span>
                      </button>
                    </div>
                    {optResult ? (
                      <div className="space-y-2.5">
                        <p className={`text-xs leading-relaxed ${mutedCls}`}>{optResult.reasoning}</p>
                        <div className={`divide-y rounded-lg border ${borderCls}`}>
                          {optResult.paretoCandidates.map((cand) => (
                            <div key={cand.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                              <div>
                                <div className="font-medium">{cand.label}</div>
                                <div className={`font-mono text-[11px] ${mutedCls}`}>
                                  Post {cand.delayDeltaPct}% · Payback {formatPaybackLabel(cand.paybackMonths)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setRequest(cand.config);
                                  setAct("C");
                                }}
                                className={`pressable rounded border px-2 py-0.5 text-xs ${borderCls}`}
                              >
                                Aplicar
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className={`text-xs ${mutedCls}`}>
                        Haz clic en “Ejecutar barrido” para evaluar las 192 combinaciones contra el motor CTM y obtener el análisis de Velum Inkling 2 Mini.
                      </p>
                    )}
                  </div>

                  {sensitivityData && <RobustnessPanel data={sensitivityData} />}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <FichaModal
        open={fichaOpen}
        onClose={() => setFichaOpen(false)}
        sim={sim}
        ficha={fichaData}
        groundTruth={groundTruth}
      />

      {remoteSession && (remoteSession.optimizer || remoteSession.stage === "social") && remoteSession.stage !== "hoy" && (
        <JudgeMoment state={remoteSession} />
      )}

      <QrRemoteModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        sessionId={remoteSession?.sessionId ?? null}
        remoteUrl={remoteUrl}
        lastActionLabel={remoteSession?.label}
        seq={remoteSession?.seq}
        loading={remoteLoading}
        error={remoteError}
        onCreateNew={handleCreateNewQr}
      />

      <DemoGuideOverlay
        activePresetId={
          judgeChoice === "sin_pista"
            ? "trap_spillback"
            : judgeChoice === "obra_sin_plan"
              ? "construction_valley"
              : "nudocero_optimal"
        }
        onSelectPreset={handleLegacyPreset}
      />
    </div>
  );
}
