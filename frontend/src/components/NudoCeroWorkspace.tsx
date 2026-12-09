"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Check, Link2, Pause, Play } from "lucide-react";
import { DEMO_PRESETS, EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { GROUND_TRUTH_FALLBACK } from "@/data/groundTruthCache";
import {
  BackendMode,
  RemoteSessionState,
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
  type SimSource,
} from "@/lib/api";
import { CameraSyncBus, type CameraState } from "@/lib/cameraSyncBus";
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
import {
  EvidenceVisualGrid,
  HeroContrastGraphic,
  SocialVisualBand,
} from "@/components/LandingVisuals";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { ScrollProgress } from "@/components/presentacion/ui/ScrollProgress";
import { useHydratedReducedMotion } from "@/components/presentacion/useHydratedReducedMotion";
import { JudgeLiveSection } from "@/components/workspace/JudgeLiveSection";
import { SequenceSection } from "@/components/workspace/SequenceSection";
import { TechnicalDetailsDrawer } from "@/components/workspace/TechnicalDetailsDrawer";
import { TwinTelemetryLane } from "@/components/workspace/TwinTelemetryLane";
import { TwinTopBar } from "@/components/workspace/TwinTopBar";
import { useRemoteJudgeSession } from "@/components/workspace/useRemoteJudgeSession";
import { WorkspaceFooter } from "@/components/workspace/WorkspaceFooter";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import {
  computeHeroKpi,
  formatClock,
  formatKmOrM,
  formatPaybackLabel,
  parseImivDeadline,
  type DetailTab,
  type JudgeChoiceKey,
  type PhonePriority,
  type StoryAct,
} from "@/components/workspace/workspaceUtils";

const TrafficMapCanvas = dynamic(
  () => import("@/components/TrafficMapCanvas").then((m) => m.TrafficMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[420px] w-full items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Cargando mapa…
      </div>
    ),
  },
);
const JudgeMoment = dynamic(
  () => import("@/components/JudgeMoment").then((m) => m.JudgeMoment),
  { ssr: false },
);
const DemoGuideOverlay = dynamic(
  () => import("@/components/DemoGuideOverlay").then((m) => m.DemoGuideOverlay),
  { ssr: false },
);
const FichaModal = dynamic(
  () => import("@/components/FichaModal").then((m) => m.FichaModal),
  { ssr: false },
);
const QrRemoteModal = dynamic(
  () => import("@/components/QrRemoteModal").then((m) => m.QrRemoteModal),
  { ssr: false },
);

export function NudoCeroWorkspace() {
  const optimalRequest = DEMO_PRESETS[2].request; // Preset 3 · nud0 óptimo
  const reduceMotion = useHydratedReducedMotion();
  const cameraBus = useMemo(() => new CameraSyncBus(), []);

  const [network, setNetwork] = useState<NetworkGraph>(EL_CORTIJO_NETWORK);
  const [backendMode, setBackendMode] = useState<BackendMode>("local_demo");

  // Core A · B · C story state (FRONT_ABC.md)
  const [act, setAct] = useState<StoryAct>("A");
  const [actBWithPlan, setActBWithPlan] = useState<boolean>(true);
  const [judgeChoice, setJudgeChoice] = useState<JudgeChoiceKey>("none");
  const [request, setRequest] = useState<SimulationRequest>(optimalRequest);

  // Collapsible technical deep-dive drawer directly under the twin stage
  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("sequence");
  const [projectorMode, setProjectorMode] = useState<boolean>(false);

  // Live simulation data (hydrated immediately with deterministic local engine, upgraded live by FastAPI)
  const [sim, setSim] = useState<CompareSimulationResponse>(() => runLocalComparison(optimalRequest));
  const simRef = useRef(sim);
  simRef.current = sim;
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

  // Modals, voice & interactive landing preview state
  const [fichaOpen, setFichaOpen] = useState(false);
  const [fichaData, setFichaData] = useState<FichaResponse>(() =>
    buildLocalFicha(runLocalComparison(optimalRequest))
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [phonePriority, setPhonePriority] = useState<PhonePriority>("Menos taco");
  const [judgeFeedback, setJudgeFeedback] = useState<string>("");

  const handleRemoteUpdate = useCallback((next: RemoteSessionState) => {
    setRequest(next.request);
    if (next.choice === "optimizer" || next.stage === "social") {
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
      setFrameIdx(peak);
      document.getElementById("gemelo")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      setCamera({ center: [-70.6976, -33.3672], zoom: 14.85, bearing: -8, pitch: 24 });
    }
  }, []);

  // QR Remote Control state & polling (/api/remote/*)
  const {
    qrOpen,
    setQrOpen,
    remoteSession,
    setJudgeClosedSeq,
    judgeTakeover,
    remoteLoading,
    remoteBanner,
    setRemoteBanner,
    remoteOffline,
    remoteError,
    remoteUrl,
    handleOpenQr,
    handleCreateNewQr,
  } = useRemoteJudgeSession({ onRemoteUpdate: handleRemoteUpdate });

  const gemeloRef = useRef<HTMLDivElement | null>(null);
  const [gemeloHeight, setGemeloHeight] = useState(0);

  useLayoutEffect(() => {
    if (judgeTakeover) return;
    const el = gemeloRef.current;
    if (!el) return;
    const save = () => setGemeloHeight(el.offsetHeight);
    save();
    const ro = new ResizeObserver(save);
    ro.observe(el);
    return () => ro.disconnect();
  }, [judgeTakeover]);

  // Reflect projector/light mode on <html>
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

  // Run compare first, then sequence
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

  // Auto-run Pareto optimizer sweep when opening optimizer tab for the first time
  useEffect(() => {
    if (showDetails && detailTab === "optimizer" && !optResult && !isOptimizing) {
      let active = true;
      setIsOptimizing(true);
      void runOptimizer(request).then((res) => {
        if (!active) return;
        setOptResult(res.data);
        setIsOptimizing(false);
      });
      return () => {
        active = false;
      };
    }
  }, [showDetails, detailTab, optResult, isOptimizing, request]);

  const totalFrames = Math.max(1, sim.phases.base.frames.length);

  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(120, Math.round(520 / playbackSpeed));
    const iv = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % totalFrames);
    }, ms);
    return () => clearInterval(iv);
  }, [isPlaying, playbackSpeed, totalFrames]);

  const goToAct = useCallback(
    (nextAct: StoryAct, scrollToTwin = false) => {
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
      if (scrollToTwin && typeof document !== "undefined") {
        document.getElementById("gemelo")?.scrollIntoView({ behavior: "smooth", block: "center" });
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
        setRequest(DEMO_PRESETS[0].request);
        setAct("C");
      } else if (choice === "obra_sin_plan") {
        setRequest(DEMO_PRESETS[1].request);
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

  // Instant keyboard shortcuts: A/B/C (or 1/2/3), Space, P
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

  const handleBackendConnectionChange = useCallback((mode: BackendMode) => {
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
  }, []);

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

  // Live derived numbers from API
  const caleteraBase = basePhase.spillback.byCorridor.find((c) => c.id === "caletera");
  const troncalPost = postPhase.spillback.byCorridor.find((c) => c.id === "vespucio_troncal");
  const busesPerHour = groundTruth.transit?.busesPerHourCaleteraEb ?? 20;
  const busRoutesCount = groundTruth.transit?.routesAtFrontStops?.length ?? 11;
  const metroDistanceM = groundTruth.transit?.metro?.distanceM ?? 333;
  const rawLost = Math.round(sim.payback.constructionLostHoursRaw);
  const reinfLost = Math.round(sim.payback.constructionLostHoursReinforced);
  const workSavedPct = rawLost > 0 ? Math.round(((rawLost - reinfLost) / rawLost) * 100) : 0;
  const movedPost = postPhase.spillback.movedCongestion;
  const worksSpill =
    (actBWithPlan ? reinfPhase : rawPhase).spillback.byCorridor
      .filter((c) => c.status === "spillback_risk")
      .sort((a, b) => b.phaseDelaySec - b.baseDelaySec - (a.phaseDelaySec - a.baseDelaySec))[0] ?? null;
  const monthlySaved = Math.round(sim.payback.monthlySavedHoursPost);
  const vstClp = groundTruth.socialPrices?.vstUrbanInVehicleClpPerPaxHour ?? 3338;
  const tagP8 = groundTruth.tagTariffs[0];
  const mallInvestment = groundTruth.sponsor?.mallProject?.investmentMUsd ?? 25.2;
  const walmartUf = groundTruth.legal?.privateMitigationPrecedent?.privatePaymentToConcessionaireUf ?? 98483;
  const concessionStartYear = groundTruth.concession ? Number(groundTruth.concession.startDate.slice(0, 4)) : 2003;
  const concessionEndYear = groundTruth.concession
    ? concessionStartYear + groundTruth.concession.termYears
    : 2033;
  const imivDeadline = parseImivDeadline(groundTruth.legal?.imivDeadlineArticle?.text) ?? "60 días corridos";
  const noRoadWork = !request.intervention.directAccessRamp && !request.intervention.decelerationLane;
  const optWinner = judgeChoice === "custom" ? remoteSession?.optimizer?.winner ?? null : null;
  const recoveryLabel = noRoadWork ? "Sin obra vial" : formatPaybackLabel(sim.payback.paybackMonthsReinforced);

  const demandCars = Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1));
  const demandTrucks = Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1));

  const kpiKey = `${act}-${actBWithPlan ? "plan" : "raw"}-${judgeChoice}-${movedPost ? "moved" : "ok"}`;

  const heroKpi = useMemo(
    () =>
      computeHeroKpi({
        act,
        actBWithPlan,
        hasFirstSim,
        baseMaxQueueMeters: basePhase.kpis.maxQueueMeters,
        baseAvgDelaySec: basePhase.kpis.avgDelaySec,
        caleteraBaseDelaySec: caleteraBase?.baseDelaySec,
        busesPerHour,
        busRoutesCount,
        rawLost,
        reinfLost,
        workSavedPct,
        noRoadWork,
        paybackMonthsRaw: sim.payback.paybackMonthsRaw,
        paybackMonthsReinforced: sim.payback.paybackMonthsReinforced,
        rawAvgDelaySec: rawPhase.kpis.avgDelaySec,
        reinfAvgDelaySec: reinfPhase.kpis.avgDelaySec,
        worksSpill,
        movedPost,
        troncalPostBaseDelaySec: troncalPost?.baseDelaySec,
        troncalPostPhaseDelaySec: troncalPost?.phaseDelaySec,
        postAvgDelaySec: postPhase.kpis.avgDelaySec,
        monthlySaved,
        optWinnerLabel: optWinner?.label ?? null,
        recoveryLabel,
      }),
    [
      act,
      actBWithPlan,
      basePhase.kpis.avgDelaySec,
      basePhase.kpis.maxQueueMeters,
      busRoutesCount,
      busesPerHour,
      caleteraBase?.baseDelaySec,
      hasFirstSim,
      monthlySaved,
      movedPost,
      noRoadWork,
      optWinner?.label,
      postPhase.kpis.avgDelaySec,
      rawLost,
      rawPhase.kpis.avgDelaySec,
      recoveryLabel,
      reinfLost,
      reinfPhase.kpis.avgDelaySec,
      sim.payback.paybackMonthsRaw,
      sim.payback.paybackMonthsReinforced,
      troncalPost?.baseDelaySec,
      troncalPost?.phaseDelaySec,
      workSavedPct,
      worksSpill,
    ]
  );

  const handleCopySummary = async () => {
    const summaryText = `nud0 · Caso piloto El Cortijo / Vespucio Norte (semilla ${request.seed}, hash ${sim.reproducibleHash.slice(0, 8)}). Según el gemelo, con la misma demanda: hoy ${formatKmOrM(basePhase.kpis.maxQueueMeters)} de fila y ${Math.round(basePhase.kpis.avgDelaySec)} s/veh. Con plan de refuerzo: obra ${rawLost.toLocaleString("es-CL")} → ${reinfLost.toLocaleString("es-CL")} h-persona (−${workSavedPct}%), después de la obra ${Math.round(postPhase.kpis.avgDelaySec)} s/veh, ${Math.round(sim.payback.monthlySavedHoursPost).toLocaleString("es-CL")} h-persona/mes ahorradas; recupera las horas perdidas en la obra en ${formatPaybackLabel(sim.payback.paybackMonthsReinforced)}. ¿Movió el taco? ${movedPost ? "SÍ" : "NO"}. Costos por validar.`;
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // Ignore clipboard restriction
    }
    setCopiedSummary(true);
    setJudgeFeedback("Resumen copiado al portapapeles.");
    setTimeout(() => setCopiedSummary(false), 2200);
  };

  const handlePhonePreviewSelect = (prio: PhonePriority) => {
    setPhonePriority(prio);
    setWhatIfNote(null);
    setFrameIdx(28);
    setRequest({
      ...optimalRequest,
      intervention: { directAccessRamp: false, decelerationLane: false, adaptiveSignals: false, dedicatedTruckBay: true },
    });
    setJudgeChoice("custom");
    setAct("C");
    setJudgeFeedback(
      `Prioridad «${prio}»: el optimizador elige bahía de camiones sola (sin obra vial).`
    );
  };

  const handleOpenPareto = () => {
    setShowDetails(true);
    setDetailTab("optimizer");
    void handleRunOptimizer();
    document.getElementById("gemelo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleApplyCandidateConfig = (config: SimulationRequest) => {
    setRequest(config);
    setAct("C");
  };

  return (
    <div id="top" className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Scroll progress hairline */}
      <ScrollProgress className="no-print" />

      {/* 1. APPLE-INSPIRED TRANSLUCENT NAVIGATION BAR */}
      <WorkspaceHeader
        projectorMode={projectorMode}
        onToggleProjector={() => setProjectorMode((m) => !m)}
        backendMode={backendMode}
        onConnectionChange={handleBackendConnectionChange}
        remoteSessionId={remoteSession?.sessionId ?? null}
        onOpenQr={handleOpenQr}
      />

      <main className="no-print">
        {/* ===================================================================
            2. DIRECT HERO + VISUAL CONTRAST + FULL-WIDTH 3-COLUMN DIGITAL TWIN
           =================================================================== */}
        <section className="dotted-guide-wrap border-b border-[var(--hairline)] pb-12 pt-8 lg:pb-16 lg:pt-10">
          <div className="nud0-container">
            {/* Concise, visual-first Hero Header */}
            <div className="mx-auto mb-7 max-w-4xl text-center lg:mb-8">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
                <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                <span>Caso piloto · El Cortijo · Vespucio Norte · Conchalí</span>
              </div>

              <h1 className="font-sans text-[40px] font-extrabold leading-[1.08] tracking-[-0.045em] sm:text-[60px] lg:text-[82px]">
                <span className="hero-line-mask">
                  <span className="hero-line hero-line-l1 anim-line">No elijas una obra,</span>
                </span>
                <span className="hero-line-mask">
                  <span className="hero-line hero-line-l2 anim-line anim-line-d2">elige una secuencia.</span>
                </span>
              </h1>

              <p className="mx-auto mt-3.5 max-w-[560px] text-[15.5px] font-medium leading-[1.45] text-[var(--ink-body)] sm:text-[17px]">
                Prueba obras viales antes de construirlas, en cualquier nudo con congestión.{" "}
                <span className="text-[var(--ink)]">Misma demanda. Sin trasladar el taco a otra calle.</span>
              </p>

              {/* Visual comparison strip (replaces long paragraphs) */}
              <HeroContrastGraphic imivDeadline={imivDeadline} />
            </div>

            {/* LIVE INTERACTIVE DIGITAL TWIN MODULE (#gemelo) */}
            {judgeTakeover && <div aria-hidden style={{ height: gemeloHeight || undefined }} className="min-h-[560px]" />}
            <div
              id="gemelo"
              ref={gemeloRef}
              className={`overflow-hidden rounded-2xl border border-[var(--hairline-mid)] bg-[var(--map-well)] shadow-[0_24px_72px_rgba(0,0,0,0.42)] ${
                judgeTakeover ? "animate-surface-enter fixed bottom-4 left-4 top-[136px] z-[60] flex flex-col" : "anim-map scroll-mt-20"
              }`}
              style={judgeTakeover ? { width: "min(calc(67vw - 2rem), calc(100vw - 380px - 3rem))" } : undefined}
              aria-label="Módulo interactivo del gemelo digital nud0"
            >
              {/* TOP BAR INSIDE TWIN: 3 FULL-WIDTH COLUMNS FOR ACTS A · B · C */}
              {!judgeTakeover && (
                <TwinTopBar
                  act={act}
                  actBWithPlan={actBWithPlan}
                  judgeChoice={judgeChoice}
                  movedPost={movedPost}
                  noRoadWork={noRoadWork}
                  baseMaxQueueMeters={basePhase.kpis.maxQueueMeters}
                  busesPerHour={busesPerHour}
                  rawLost={rawLost}
                  reinfLost={reinfLost}
                  workSavedPct={workSavedPct}
                  monthlySaved={monthlySaved}
                  hasFirstSim={hasFirstSim}
                  metroDistanceM={metroDistanceM}
                  seed={request.seed}
                  reproducibleHash={sim.reproducibleHash}
                  whatIfInput={whatIfInput}
                  isParsingWhatIf={isParsingWhatIf}
                  whatIfNote={whatIfNote}
                  onSelectAct={(nextAct) => goToAct(nextAct)}
                  onSetActBWithPlan={setActBWithPlan}
                  onSelectJudgeChoice={applyJudgeChoice}
                  onWhatIfInputChange={setWhatIfInput}
                  onWhatIfSubmit={handleWhatIfSubmit}
                />
              )}

              {/* MAIN STAGE: WIDE MAP WELL + RIGHT TELEMETRY LANE */}
              <div className={judgeTakeover ? "grid min-h-0 flex-1 grid-cols-1" : "grid grid-cols-1 xl:grid-cols-[1fr_296px]"}>
                {/* MAP WELL */}
                <div className={`relative flex flex-col bg-[var(--map-well)] ${judgeTakeover ? "min-h-0" : ""}`}>
                  <div className={`flex flex-1 flex-col p-3 ${judgeTakeover ? "min-h-0" : ""}`}>
                    <div
                      className={`grid flex-1 gap-2.5 ${judgeTakeover ? "min-h-0" : "min-h-[460px] lg:min-h-[540px]"} ${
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
                          cameraBus={cameraBus}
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
                            cameraBus={cameraBus}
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
                            cameraBus={cameraBus}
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
                            cameraBus={cameraBus}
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
                            cameraBus={cameraBus}
                            projectorMode={projectorMode}
                            showLegend={false}
                            showControls
                            compact
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* REPRODUCIBLE PLAYBACK STRIP */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] bg-[var(--diagram-bg)] px-4 py-2.5">
                    <div className="flex flex-1 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="pressable inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink)] hover:border-[var(--indigo-light)]"
                        aria-label={isPlaying ? "Pausar simulación" : "Reproducir simulación"}
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <span className="font-mono text-[12px] font-semibold tabular-nums text-[var(--ink)]">
                        {formatClock(currentTSec)}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, totalFrames - 1)}
                        value={Math.min(frameIdx, Math.max(0, totalFrames - 1))}
                        onChange={(e) => setFrameIdx(Number(e.target.value))}
                        aria-label="Minuto de la hora punta"
                        className="h-1 max-w-[220px] flex-1 cursor-pointer appearance-none rounded-full bg-[var(--hairline-mid)] accent-[#4c5cc8]"
                      />
                      <button
                        type="button"
                        onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                        className="pressable h-6 rounded-md border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2 font-mono text-[10.5px] font-semibold tabular-nums text-[var(--ink-body)] hover:text-[var(--ink)]"
                      >
                        {playbackSpeed}x
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px] tabular-nums text-[var(--ink-muted)]">
                      <span>
                        {demandCars.toLocaleString("es-CL")} autos/h · {demandTrucks} cam/h
                      </span>
                      <span title={`Hash SHA-256 reproducible: ${sim.reproducibleHash}`} suppressHydrationWarning>
                        {isSimulating ? "calculando…" : `${Math.round(sim.computeTimeMs)} ms`}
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
                            // Ignore clipboard error
                          }
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 text-[var(--ink-body)] transition-colors hover:text-[var(--ink)]"
                        title="Copiar enlace reproducible"
                      >
                        {copiedLink ? <Check className="h-3 w-3 text-[var(--green)]" /> : <Link2 className="h-3 w-3" />}
                        <span>{copiedLink ? "Copiado" : "Enlace"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT LANE: LIVE KPI READOUT + TELEMETRY + ACTIONS */}
                <TwinTelemetryLane
                  judgeTakeover={judgeTakeover}
                  remoteSessionId={remoteSession?.sessionId ?? null}
                  remoteOffline={remoteOffline}
                  remoteBanner={remoteBanner}
                  onDismissRemoteBanner={() => setRemoteBanner(null)}
                  act={act}
                  kpiKey={kpiKey}
                  heroKpi={heroKpi}
                  simSource={simSource}
                  hasFirstSim={hasFirstSim}
                  showDetails={showDetails}
                  isSpeaking={isSpeaking}
                  onOpenQr={handleOpenQr}
                  onToggleDetails={() => setShowDetails((d) => !d)}
                  onVoiceBrief={handleVoiceBrief}
                  onOpenFicha={handleOpenFicha}
                />
              </div>

              {/* EXPANDABLE TECHNICAL DEEP-DIVE ATTACHED TO THE TWIN FRAME */}
              {showDetails && (
                <TechnicalDetailsDrawer
                  detailTab={detailTab}
                  onSelectDetailTab={setDetailTab}
                  sequenceData={sequenceData}
                  isSimulating={isSimulating}
                  sim={sim}
                  durationMonths={request.construction.durationMonths}
                  activePhaseData={activePhaseData}
                  basePhase={basePhase}
                  groundTruth={groundTruth}
                  concessionStartYear={concessionStartYear}
                  concessionEndYear={concessionEndYear}
                  busesPerHour={busesPerHour}
                  busRoutesCount={busRoutesCount}
                  metroDistanceM={metroDistanceM}
                  vstClp={vstClp}
                  walmartUf={walmartUf}
                  optResult={optResult}
                  isOptimizing={isOptimizing}
                  onRunOptimizer={handleRunOptimizer}
                  onApplyCandidateConfig={handleApplyCandidateConfig}
                  sensitivityData={sensitivityData}
                />
              )}
            </div>
          </div>
        </section>

        {/* 3. SECUENCIA Y OPTIMIZADOR DE 192 COMBINACIONES */}
        <SequenceSection
          reduceMotion={reduceMotion}
          sequenceData={sequenceData}
          isSimulating={isSimulating}
          paybackMonthsReinforced={sim.payback.paybackMonthsReinforced}
          onOpenPareto={handleOpenPareto}
        />

        {/* ===================================================================
            4. EVIDENCIA CON FUENTE PÚBLICA (VISUAL BENTO CHARTS)
           =================================================================== */}
        <section className="dotted-guide-wrap border-b border-[var(--hairline)] py-14 lg:py-16" id="evidencia">
          <div className="nud0-container">
            <BlurFade className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
                  Evidencia verificada · Croma & BCN
                </span>
                <h2 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[46px]">
                  Cada cifra, con su fuente.
                </h2>
              </div>
              <p className="max-w-sm text-[14px] text-[var(--ink-body)]">
                Tarifas, precios sociales y plazos legales reales integrados directamente en el motor.
              </p>
            </BlurFade>

            <EvidenceVisualGrid
              vstClp={vstClp}
              tagOffPeak={tagP8?.offPeakClp ?? 653}
              tagPeak={tagP8?.peakClp ?? 1306}
              tagSat={tagP8?.saturationClp ?? 1960}
              concessionStartYear={concessionStartYear}
              concessionEndYear={concessionEndYear}
              walmartUf={walmartUf}
              mallInvestmentMUsd={mallInvestment}
              imivDeadline={imivDeadline}
            />
          </div>
        </section>

        {/* 5. CONTROL EN VIVO PARA JUECES (/juez VÍA QR + SCROLL-LINKED PHONE) */}
        <JudgeLiveSection
          reduceMotion={reduceMotion}
          remoteSessionId={remoteSession?.sessionId ?? null}
          phonePriority={phonePriority}
          onPhonePrioritySelect={handlePhonePreviewSelect}
          onOpenQr={handleOpenQr}
          onCopySummary={handleCopySummary}
          copiedSummary={copiedSummary}
          judgeFeedback={judgeFeedback}
        />

        {/* 6. SOCIAL BAND ("¿Y PARA LA GENTE?") */}
        <SocialVisualBand
          monthlySaved={monthlySaved}
          baseDelaySec={basePhase.kpis.avgDelaySec}
          postDelaySec={postPhase.kpis.avgDelaySec}
          busesPerHour={busesPerHour}
          busRoutesCount={busRoutesCount}
          noRoadWork={noRoadWork}
          recoveryLabel={recoveryLabel}
          vstClp={vstClp}
          movedPost={movedPost}
          onOpenQr={handleOpenQr}
        />
      </main>

      {/* 7 & 8. EDITORIAL CLOSE + CLEAN 4-COLUMN FOOTER */}
      <WorkspaceFooter projectorMode={projectorMode} onOpenFicha={handleOpenFicha} />

      {/* MODALS & LIVE OVERLAYS */}
      <FichaModal
        open={fichaOpen}
        onClose={() => setFichaOpen(false)}
        sim={sim}
        ficha={fichaData}
        groundTruth={groundTruth}
      />

      {judgeTakeover && remoteSession && <JudgeMoment state={remoteSession} onClose={setJudgeClosedSeq} />}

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
