"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useScroll, useTransform } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  HardHat,
  Link2,
  Moon,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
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
import { judgeUrl } from "@/lib/remote";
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
import { JudgeMoment } from "@/components/JudgeMoment";
import {
  ActColumnVisual,
  EvidenceVisualGrid,
  HeroContrastGraphic,
  SocialVisualBand,
} from "@/components/LandingVisuals";
import { Nud0Logo } from "@/components/Nud0Logo";
import { PerksStatusBar } from "@/components/PerksStatusBar";
import { CameraSyncBus, TrafficMapCanvas, type CameraState } from "@/components/TrafficMapCanvas";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { ScrollProgress } from "@/components/presentacion/ui/ScrollProgress";
import { SpotlightCard } from "@/components/presentacion/ui/SpotlightCard";
import { useHydratedReducedMotion } from "@/components/presentacion/useHydratedReducedMotion";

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
const PaybackChart = dynamic(
  () => import("@/components/PaybackChart").then((m) => m.PaybackChart),
  { ssr: false },
);
const RobustnessPanel = dynamic(
  () => import("@/components/RobustnessPanel").then((m) => m.RobustnessPanel),
  { ssr: false },
);
const SequenceChart = dynamic(
  () => import("@/components/SequenceChart").then((m) => m.SequenceChart),
  { ssr: false },
);

type StoryAct = "A" | "B" | "C";
type DetailTab = "sequence" | "kpis" | "terreno" | "optimizer";
type JudgeChoiceKey = "none" | "sin_pista" | "obra_sin_plan" | "mall25" | "custom";
type PhonePriority = "Menos taco" | "Menos plata" | "Menos molestia en la obra";

const COST_BENCHMARKS = [
  { item: "Acceso directo", range: "738 – 1.850 MM", source: "MOP terceras pistas 2024 + est." },
  { item: "Pista desaceleración", range: "200 – 420 MM", source: "Mercado Público · Pirque 2026" },
  { item: "Semáforos (2 cruces)", range: "124 – 255 MM", source: "4 licitaciones MP 2024–2026" },
  { item: "Bahía de camiones", range: "~260 MM", source: "SERVIU 2025 / MOP (por validar)" },
];

function formatClock(tSec: number) {
  const baseMin = 17 * 60 + 30 + Math.floor(tSec / 60);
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
  if (months < 1) return "< 1 mes";
  const r = Math.round(months * 10) / 10;
  return `${r.toLocaleString("es-CL", { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 })} meses`;
}

const SPANISH_NUMBERS: Record<string, number> = {
  treinta: 30,
  cuarenta: 40,
  "cuarenta y cinco": 45,
  sesenta: 60,
  noventa: 90,
};

function parseImivDeadline(text: string | undefined): string | null {
  if (!text) return null;
  const m = text.match(/plazo máximo de ([a-záéíóú ]+?) días (corridos|hábiles)/i);
  if (!m) return null;
  const n = SPANISH_NUMBERS[m[1].trim().toLowerCase()];
  return n ? `${n} días ${m[2].toLowerCase()}` : null;
}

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
  const [phoneSyncOn, setPhoneSyncOn] = useState(true);
  const [phonePriority, setPhonePriority] = useState<PhonePriority>("Menos taco");
  const [judgeFeedback, setJudgeFeedback] = useState<string>("");

  // Scroll-linked parallax ref for the Judge iPhone stage
  const judgeSectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: judgeProgress } = useScroll({
    target: judgeSectionRef,
    offset: ["start end", "end start"],
  });
  const phoneParallaxY = useTransform(judgeProgress, [0, 1], reduceMotion ? [0, 0] : [28, -24]);

  // QR Remote Control state (/api/remote/*)
  const [qrOpen, setQrOpen] = useState(false);
  const [remoteSession, setRemoteSession] = useState<RemoteSessionState | null>(null);
  const [judgeClosedSeq, setJudgeClosedSeq] = useState<number | null>(null);
  const judgeTakeover = Boolean(
    remoteSession &&
      (remoteSession.optimizer || remoteSession.stage === "social") &&
      remoteSession.stage !== "hoy" &&
      judgeClosedSeq !== remoteSession.seq
  );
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

  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteBanner, setRemoteBanner] = useState<string | null>(null);
  const [remoteOffline, setRemoteOffline] = useState(false);
  const [remoteError, setRemoteError] = useState(false);
  const lastSeqRef = useRef<number>(0);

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

  // Poll del control remoto (QR) cada 0,6 s, encadenado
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
          setQrOpen(false); // la primera elección del juez cierra el modal del QR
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
      setRemoteError(true);
    } finally {
      setRemoteLoading(false);
    }
  };

  const remoteUrl = useMemo(
    () => (remoteSession?.sessionId ? judgeUrl(remoteSession.sessionId) : ""),
    [remoteSession?.sessionId]
  );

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
  const dash = (v: string) => (hasFirstSim ? v : "—");

  const demandCars = Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1));
  const demandTrucks = Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1));

  const kpiKey = `${act}-${actBWithPlan ? "plan" : "raw"}-${judgeChoice}-${movedPost ? "moved" : "ok"}`;

  // Clarified human-friendly KPI labels (no cryptic jargon)
  const heroKpi = useMemo(() => {
    if (act === "A") {
      return {
        eyebrow: "FILA HORA PUNTA · EL CORTIJO",
        value: dash(formatKmOrM(basePhase.kpis.maxQueueMeters)),
        tone: "text-[var(--vermilion)]",
        sub: hasFirstSim
          ? `${formatMinSec(caleteraBase?.baseDelaySec ?? basePhase.kpis.avgDelaySec)} de espera en caletera · ${busesPerHour} buses/h atrapados.`
          : "Conectando con el gemelo…",
        minis: [
          {
            label: "ATRASO PROM. / VEHÍCULO",
            hint: "tiempo extra medio en la zona",
            val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} seg`),
            tone: "text-[var(--ink)]",
          },
          {
            label: "BUSES ATRAPADOS",
            hint: `${busRoutesCount} recorridos Red Movilidad`,
            val: `${busesPerHour} buses/h`,
            tone: "text-[var(--ink)]",
          },
          {
            label: "¿MOVIÓ EL TACO?",
            hint: "situación actual sin obra",
            val: "LÍNEA BASE",
            tone: "text-[var(--vermilion)]",
          },
        ],
      };
    }
    if (act === "B") {
      return {
        eyebrow: actBWithPlan ? "OBRA · CON PLAN DE REFUERZO" : "OBRA · SIN PLAN (DIURNA)",
        value: dash(`${(actBWithPlan ? reinfLost : rawLost).toLocaleString("es-CL")} h`),
        tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
        sub: actBWithPlan
          ? `Horas-persona perdidas en obra: −${workSavedPct}% frente a construir sin plan.`
          : `Faena diurna sin plan: tarda ${formatPaybackLabel(sim.payback.paybackMonthsRaw)} en recuperar las horas perdidas.`,
        minis: [
          {
            label: "RECUPERA HORAS DE OBRA",
            hint: "tiempo hasta quedar en positivo",
            val: dash(
              noRoadWork
                ? "sin obra vial"
                : formatPaybackLabel(sim.payback.paybackMonthsRaw) ===
                    formatPaybackLabel(sim.payback.paybackMonthsReinforced)
                  ? formatPaybackLabel(sim.payback.paybackMonthsRaw)
                  : `${formatPaybackLabel(sim.payback.paybackMonthsRaw)} → ${formatPaybackLabel(sim.payback.paybackMonthsReinforced)}`
            ),
            tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
          },
          {
            label: "ATRASO EN OBRA",
            hint: "segundos extra por vehículo",
            val: dash(`${Math.round((actBWithPlan ? reinfPhase : rawPhase).kpis.avgDelaySec)} seg`),
            tone: actBWithPlan ? "text-[var(--amber)]" : "text-[var(--vermilion)]",
          },
          worksSpill
            ? {
                label: "FILA SE TRASLADA A",
                hint: "calle saturada durante faena",
                val: dash(
                  `${worksSpill.id === "vespucio_troncal" ? "TRONCAL" : worksSpill.name.toUpperCase()} ${Math.round(worksSpill.baseDelaySec)}→${Math.round(worksSpill.phaseDelaySec)}s`
                ),
                tone: "text-[var(--vermilion)]",
              }
            : {
                label: "¿MUEVE EL TACO EN OBRA?",
                hint: "auditoría calle por calle",
                val: "NO",
                tone: "text-[var(--green)]",
              },
        ],
      };
    }
    if (movedPost) {
      return {
        eyebrow: "ALERTA · TRAMPA DEL ACCESO SIMPLE",
        value: dash(`${Math.round(troncalPost?.phaseDelaySec ?? 0)} seg`),
        tone: "text-[var(--vermilion)]",
        sub: `Sin pista de desaceleración el frenazo rebalsa la troncal (${Math.round(troncalPost?.baseDelaySec ?? 0)} → ${Math.round(troncalPost?.phaseDelaySec ?? 0)} seg/veh).`,
        minis: [
          {
            label: "ATRASO PROM. / VEHÍCULO",
            hint: "promedio en toda la zona",
            val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} → ${Math.round(postPhase.kpis.avgDelaySec)} seg`),
            tone: "text-[var(--vermilion)]",
          },
          {
            label: "RECUPERA HORAS DE OBRA",
            hint: "meses para compensar faena",
            val: dash(formatPaybackLabel(sim.payback.paybackMonthsReinforced)),
            tone: "text-[var(--vermilion)]",
          },
          {
            label: "¿MOVIÓ EL TACO?",
            hint: "impacto en autopista",
            val: "SÍ · A LA TRONCAL",
            tone: "text-[var(--vermilion)]",
          },
        ],
      };
    }
    return {
      eyebrow: "HORAS DE PERSONAS AHORRADAS / MES",
      value: dash(`${monthlySaved.toLocaleString("es-CL")} h`),
      tone: "text-[var(--green)]",
      sub: noRoadWork
        ? hasFirstSim
          ? `${optWinner ? optWinner.label : "Sin cerrar pistas"}: baja el atraso promedio de ${Math.round(basePhase.kpis.avgDelaySec)} s a ${Math.round(postPhase.kpis.avgDelaySec)} s por vehículo.`
          : "Sin cerrar pistas de Vespucio Norte."
        : "Tiempo total ahorrado por pasajeros al mes, sin mover la fila a la autopista.",
      minis: [
        {
          label: "ATRASO PROM. / VEHÍCULO",
          hint: "antes → después en la zona",
          val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} → ${Math.round(postPhase.kpis.avgDelaySec)} seg`),
          tone: "text-[var(--ink)]",
        },
        {
          label: noRoadWork ? "OBRA VIAL" : "RECUPERA HORAS DE OBRA",
          hint: noRoadWork ? "sin cortes de pista" : "retorno de horas de faena",
          val: dash(recoveryLabel),
          tone: "text-[var(--green)]",
        },
        {
          label: "¿MOVIÓ EL TACO?",
          hint: "veredicto anti-traslado",
          val: "NO",
          tone: "text-[var(--green)]",
        },
      ],
    };
  }, [
    act,
    actBWithPlan,
    basePhase.kpis.avgDelaySec,
    basePhase.kpis.maxQueueMeters,
    busRoutesCount,
    busesPerHour,
    caleteraBase?.baseDelaySec,
    dash,
    hasFirstSim,
    monthlySaved,
    movedPost,
    noRoadWork,
    optWinner,
    recoveryLabel,
    postPhase.kpis.avgDelaySec,
    rawLost,
    rawPhase,
    reinfLost,
    reinfPhase,
    sim.payback.paybackMonthsRaw,
    sim.payback.paybackMonthsReinforced,
    troncalPost?.baseDelaySec,
    troncalPost?.phaseDelaySec,
    workSavedPct,
    worksSpill,
  ]);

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

  return (
    <div id="top" className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Scroll progress hairline */}
      <ScrollProgress className="no-print" />

      {/* =====================================================================
          1. APPLE-INSPIRED TRANSLUCENT NAVIGATION BAR
         ===================================================================== */}
      <header className="no-print glass-chrome sticky top-0 z-40 border-b border-[var(--hairline)]">
        <div className="nud0-container">
          <nav className="flex min-h-[56px] flex-nowrap items-center justify-between gap-2 py-2 sm:min-h-[60px] sm:gap-3" aria-label="Navegación principal">
            <a href="#top" className="inline-flex shrink-0 items-center gap-2.5">
              <span className="sm:hidden">
                <Nud0Logo tone={projectorMode ? "light" : "dark"} size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
              </span>
              <span className="hidden border-l border-[var(--hairline-mid)] pl-2.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)] xl:inline">
                El Cortijo
              </span>
            </a>

            <div className="hidden items-center gap-6 lg:flex">
              {[
                { href: "#gemelo", label: "Gemelo" },
                { href: "#secuencia", label: "Secuencia" },
                { href: "#evidencia", label: "Evidencia" },
                { href: "#juez", label: "Modo Juez" },
                { href: "#social", label: "Social" },
                { href: "/santiago", label: "Santiago" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[13.5px] font-medium text-[var(--ink-body)] transition-colors duration-150 hover:text-[var(--ink)]"
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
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

              {/* Icon-only Sun / Moon theme toggle */}
              <button
                type="button"
                onClick={() => setProjectorMode((m) => !m)}
                className={`pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                  projectorMode
                    ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white"
                    : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                }`}
                title="Modo proyector / tema claro (tecla P)"
                aria-label={projectorMode ? "Cambiar a tema oscuro" : "Modo proyector / tema claro"}
              >
                {projectorMode ? (
                  <Moon className="h-4 w-4 transition-transform duration-300" />
                ) : (
                  <Sun className="h-4 w-4 transition-transform duration-300" />
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenQr}
                className={`pressable inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-mono text-[11px] font-semibold tracking-[0.03em] sm:h-8 sm:px-3.5 ${
                  remoteSession
                    ? "border border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                    : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
                }`}
                title="Abrir código QR para que el juez controle el gemelo desde su celular"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{remoteSession ? `QR ${remoteSession.sessionId}` : "QR Juez"}</span>
              </button>

              <a
                href="/agente"
                className="pressable hidden h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] bg-[rgb(var(--side-lane-rgb)/0.8)] px-3 font-mono text-[11px] font-semibold tracking-[0.03em] text-[var(--ink-body)] hover:border-[var(--indigo-light)] hover:text-[var(--ink)] sm:inline-flex"
                title="Velum propone planes de obra y el gemelo los evalúa"
              >
                <Bot className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
                <span>Velum</span>
              </a>
            </div>
          </nav>
        </div>
      </header>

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
                <div className="border-b border-[var(--hairline)] bg-[var(--side-lane)] p-3.5 sm:p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                      <span>Gemelo en vivo · elige un acto</span>
                    </div>
                    <span
                      className="font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]"
                      title={`Hash SHA-256 reproducible: ${sim.reproducibleHash}`}
                      suppressHydrationWarning
                    >
                      Metro Los Libertadores {metroDistanceM} m · Semilla {request.seed} · {sim.reproducibleHash.slice(0, 8)}
                    </span>
                  </div>

                  {/* 3 FULL-WIDTH HORIZONTAL COLUMNS */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3" role="tablist" aria-label="Actos del gemelo digital">
                    {(
                      [
                        {
                          id: "A" as StoryAct,
                          code: "A · HOY",
                          name: "El taco actual",
                          meta: dash(`${formatKmOrM(basePhase.kpis.maxQueueMeters)} fila · ${busesPerHour} buses/h`),
                        },
                        {
                          id: "B" as StoryAct,
                          code: "B · LA OBRA",
                          name: "Costo oculto",
                          meta: dash(
                            noRoadWork || (rawLost === 0 && reinfLost === 0)
                              ? "Sin obra vial · 0 pistas cerradas"
                              : `${rawLost.toLocaleString("es-CL")} → ${reinfLost.toLocaleString("es-CL")} h (−${workSavedPct}%)`
                          ),
                        },
                        {
                          id: "C" as StoryAct,
                          code: "C · LA DECISIÓN",
                          name: movedPost
                            ? "Trampa: mueve el taco"
                            : noRoadWork
                              ? "Sin cerrar pistas"
                              : judgeChoice === "none"
                                ? "Secuencia recomendada"
                                : "Opción evaluada",
                          meta: dash(`${monthlySaved.toLocaleString("es-CL")} h/mes · ${movedPost ? "mueve el taco" : "no mueve el taco"}`),
                        },
                      ] as const
                    ).map((tab) => {
                      const active = act === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => goToAct(tab.id)}
                          className={`pressable flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                            active
                              ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white shadow-[0_12px_28px_rgba(76,92,200,0.3)]"
                              : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <span
                              className={`block font-mono text-[10px] font-semibold uppercase tracking-[0.07em] ${
                                active ? "text-white/90" : "text-[var(--indigo-light)]"
                              }`}
                            >
                              {tab.code}
                            </span>
                            <span className="mt-0.5 block truncate text-[15px] font-bold leading-snug">
                              {tab.name}
                            </span>
                            <span
                              className={`mt-1 block truncate font-mono text-[10.5px] tabular-nums ${
                                active ? "text-[var(--indigo-bright)]" : "text-[var(--ink-muted)]"
                              }`}
                            >
                              {tab.meta}
                            </span>
                          </div>

                          {/* Custom vector mini-graphic per Act column */}
                          <ActColumnVisual act={tab.id} active={active} movedPost={movedPost} />
                        </button>
                      );
                    })}
                  </div>

                  {/* SCENARIO OPTIONS STRIP DIRECTLY BELOW THE 3 ACTS — EACH WITH A DEDICATED VECTOR ICON */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--hairline)] pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        Probar medida:
                      </span>
                      {(
                        [
                          {
                            id: "none" as JudgeChoiceKey,
                            label: "Plan de refuerzo",
                            tone: "indigo",
                            icon: ShieldCheck,
                          },
                          {
                            id: "sin_pista" as JudgeChoiceKey,
                            label: "Acceso sin pista",
                            tone: "red",
                            icon: AlertTriangle,
                          },
                          {
                            id: "obra_sin_plan" as JudgeChoiceKey,
                            label: "Obra de día sin plan",
                            tone: "amber",
                            icon: HardHat,
                          },
                          {
                            id: "mall25" as JudgeChoiceKey,
                            label: "Mall abierto (+25%)",
                            tone: "green",
                            icon: ShoppingBag,
                          },
                        ] as const
                      ).map((sc) => {
                        const Icon = sc.icon;
                        const active = judgeChoice === sc.id;
                        const iconTone =
                          sc.tone === "red"
                            ? "text-[var(--vermilion)]"
                            : sc.tone === "amber"
                              ? "text-[var(--amber)]"
                              : sc.tone === "green"
                                ? "text-[var(--green)]"
                                : "text-[var(--indigo-light)]";
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => applyJudgeChoice(sc.id)}
                            className={`pressable inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition-all ${
                              active
                                ? sc.tone === "red"
                                  ? "border-[var(--vermilion)] bg-[rgb(var(--vermilion-rgb)/0.15)] text-[var(--ink)]"
                                  : sc.tone === "amber"
                                    ? "border-[var(--amber)] bg-[rgb(var(--amber-rgb)/0.15)] text-[var(--ink)]"
                                    : sc.tone === "green"
                                      ? "border-[var(--green)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--ink)]"
                                      : "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.2)] text-[var(--ink)]"
                                : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                            }`}
                          >
                            <Icon className={`h-3.5 w-3.5 shrink-0 ${iconTone}`} />
                            <span>{sc.label}</span>
                          </button>
                        );
                      })}

                      {act === "B" && (
                        <div className="ml-1 inline-flex items-center rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] p-0.5">
                          <button
                            type="button"
                            onClick={() => setActBWithPlan(false)}
                            className={`pressable inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] font-semibold uppercase ${
                              !actBWithPlan
                                ? "bg-[rgb(var(--vermilion-rgb)/0.2)] text-[var(--vermilion)]"
                                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            <Sun className="h-3 w-3" />
                            Sin plan
                          </button>
                          <button
                            type="button"
                            onClick={() => setActBWithPlan(true)}
                            className={`pressable inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] font-semibold uppercase ${
                              actBWithPlan
                                ? "bg-[rgb(var(--green-rgb)/0.2)] text-[var(--green)]"
                                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            <Moon className="h-3 w-3" />
                            Refuerzo
                          </button>
                        </div>
                      )}

                      {judgeChoice !== "none" && (
                        <button
                          type="button"
                          onClick={() => applyJudgeChoice("none")}
                          className="inline-flex h-8 items-center gap-1 px-2 font-mono text-[10px] uppercase text-[var(--indigo-light)] hover:text-[var(--ink)]"
                          title="Volver a la opción recomendada"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Óptimo
                        </button>
                      )}
                    </div>

                    {/* Compact Mistral What-If Prompt */}
                    <form onSubmit={handleWhatIfSubmit} className="flex w-full items-center gap-1.5 sm:w-auto sm:min-w-[260px]">
                      <div className="flex h-8 flex-1 items-center gap-1.5 rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2.5 focus-within:border-[var(--indigo-light)]">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--indigo-light)]" />
                        <input
                          type="text"
                          value={whatIfInput}
                          onChange={(e) => setWhatIfInput(e.target.value)}
                          placeholder="Pregunta al gemelo…"
                          className="w-full min-w-0 bg-transparent text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isParsingWhatIf}
                        aria-label="Simular pregunta"
                        className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                  {whatIfNote && (
                    <p className="mt-2 font-mono text-[10.5px] text-[var(--green)]">{whatIfNote}</p>
                  )}
                </div>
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
                <div className={`flex flex-col justify-between gap-4 border-t border-[var(--hairline)] bg-[var(--side-lane)] p-4 sm:p-5 xl:border-l xl:border-t-0 ${judgeTakeover ? "hidden" : ""}`}>
                  <div className="space-y-4">
                    {remoteSession && remoteOffline && (
                      <div
                        role="status"
                        className="rounded-lg border border-[rgb(var(--amber-rgb)/0.4)] bg-[rgb(var(--amber-rgb)/0.1)] px-3 py-2 text-[11px] text-[var(--amber)]"
                      >
                        Control remoto sin conexión, reintentando…
                      </div>
                    )}
                    {remoteBanner && (
                      <div className="animate-surface-enter flex items-center justify-between gap-2 rounded-lg border border-[rgb(var(--green-rgb)/0.4)] bg-[rgb(var(--green-rgb)/0.1)] px-3 py-2 text-[11px] text-[var(--green)]">
                        <span className="flex items-center gap-1.5 truncate">
                          <Smartphone className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{remoteBanner}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setRemoteBanner(null)}
                          className="font-mono text-[10px] uppercase opacity-80 hover:opacity-100"
                        >
                          OK
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      <span>Resultado clave</span>
                      <span className="rounded bg-[rgb(var(--indigo-rgb)/0.15)] px-1.5 py-0.5 text-[var(--indigo-light)]">
                        ACTO {act}
                      </span>
                    </div>

                    {/* Primary Architectural KPI Well */}
                    <div
                      key={kpiKey}
                      className="animate-kpi-swap rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] p-4"
                    >
                      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        {heroKpi.eyebrow}
                      </div>
                      <div
                        className={`mt-1.5 font-sans text-[36px] font-extrabold leading-[1.04] tracking-[-0.045em] tabular-nums ${heroKpi.tone}`}
                      >
                        {heroKpi.value}
                      </div>
                      <p className="mt-2 text-[12.5px] leading-[1.45] text-[var(--ink-body)]">
                        {heroKpi.sub}
                      </p>
                    </div>

                    {/* 3 Clarified Telemetry Rows */}
                    <div className="space-y-2.5 pt-0.5">
                      {heroKpi.minis.map((m) => (
                        <div
                          key={m.label}
                          className="flex items-start justify-between gap-2 border-t border-[var(--hairline)] pt-2.5"
                        >
                          <div className="min-w-0">
                            <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-body)]">
                              {m.label}
                            </span>
                            <span className="block text-[10.5px] text-[var(--ink-muted)]">{m.hint}</span>
                          </div>
                          <span className={`shrink-0 font-sans text-[13.5px] font-bold tabular-nums ${m.tone}`}>
                            {m.val}
                          </span>
                        </div>
                      ))}
                    </div>

                    <p className="font-mono text-[10px] leading-snug text-[var(--ink-muted)]">
                      {simSource === "live"
                        ? "Gemelo en vivo · misma demanda."
                        : simSource === "snapshot"
                          ? "Precalculado del gemelo · misma demanda."
                          : hasFirstSim
                            ? "Respaldo local sin conexión."
                            : "Conectando con el gemelo…"}
                    </p>
                  </div>

                  {/* Operator Action Stack */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleOpenQr}
                      className={`pressable flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${
                        remoteSession
                          ? "border border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                          : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
                      }`}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>{remoteSession ? `Juez conectado · ${remoteSession.sessionId}` : "Decide tú · QR Juez"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDetails((d) => !d)}
                      className="pressable group flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
                    >
                      <span>{showDetails ? "Ocultar detalle técnico" : "Detalle técnico y 192 comb."}</span>
                      {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleVoiceBrief}
                        className={`pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
                          isSpeaking
                            ? "border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                            : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        <span>{isSpeaking ? "Detener" : "Voz 15s"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenFicha}
                        className="pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Ficha PDF</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* EXPANDABLE TECHNICAL DEEP-DIVE ATTACHED TO THE TWIN FRAME */}
              {showDetails && (
                <section className="animate-surface-enter border-t border-[var(--hairline-mid)] bg-[var(--diagram-bg)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] px-5 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: "sequence" as DetailTab, label: "Secuencia y retorno" },
                        { id: "kpis" as DetailTab, label: "KPIs y corredores" },
                        { id: "terreno" as DetailTab, label: "Terreno, permisos y Croma" },
                        { id: "optimizer" as DetailTab, label: "Optimizador 192 comb." },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTab(t.id)}
                          className={`pressable rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] ${
                            detailTab === t.id
                              ? "bg-[var(--indigo)] text-white"
                              : "text-[var(--ink-body)] hover:bg-[var(--side-lane)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      Profundidad técnica bajo demanda
                    </span>
                  </div>

                  <div className="p-5">
                    {detailTab === "sequence" && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        {sequenceData && <SequenceChart data={sequenceData} loading={isSimulating} compact />}
                        <PaybackChart payback={sim.payback} durationMonths={request.construction.durationMonths} />
                      </div>
                    )}

                    {detailTab === "kpis" && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--hairline-mid)] rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                          {[
                            {
                              label: "Atraso promedio / veh",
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
                            <div key={k.label} className="p-4">
                              <div className="font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                                {k.label}
                              </div>
                              <div className="mt-1.5 font-sans text-2xl font-extrabold tabular-nums text-[var(--ink)]">
                                {k.val}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-body)]">
                                {k.base}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="divide-y divide-[var(--hairline-mid)] rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                          {activePhaseData.spillback.byCorridor.map((c) => (
                            <div key={c.id} className="flex items-center justify-between px-4 py-3 text-xs">
                              <div>
                                <div className="font-semibold text-[var(--ink)]">{c.name}</div>
                                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-body)]">
                                  {Math.round(c.baseDelaySec)} s → {Math.round(c.phaseDelaySec)} s · fila{" "}
                                  {Math.round(c.maxQueueM).toLocaleString("es-CL")} m
                                </div>
                              </div>
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                  c.status === "spillback_risk"
                                    ? "bg-[rgb(var(--vermilion-rgb)/0.15)] text-[var(--vermilion)]"
                                    : c.status === "improved"
                                      ? "bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                                      : "bg-[var(--hairline-mid)] text-[var(--ink-body)]"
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
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {[
                            { k: "Concesión VNE", v: `${concessionStartYear}–${concessionEndYear}`, sub: "26,8M tx/mes · 12,4% pesados" },
                            { k: "Red Movilidad", v: `${busesPerHour} buses/h`, sub: `${busRoutesCount} rec. · Metro ${metroDistanceM} m` },
                            { k: "Precio social MDSF", v: `$${Math.round(vstClp).toLocaleString("es-CL")}/h`, sub: "$12.954/h camión (no es caja)" },
                            { k: "Precedente DS 133", v: `UF ${Math.round(walmartUf).toLocaleString("es-CL")}`, sub: "Mitigación privada · BCN" },
                          ].map((tile) => (
                            <div
                              key={tile.k}
                              className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 py-3"
                            >
                              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                                {tile.k}
                              </div>
                              <div className="mt-1 font-sans text-[20px] font-extrabold tabular-nums text-[var(--ink)]">
                                {tile.v}
                              </div>
                              <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-body)]">{tile.sub}</div>
                            </div>
                          ))}
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                          {/* Permisos verificados */}
                          <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-2.5">
                              <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                                Permisos y normativa (Croma · BCN)
                              </h3>
                              <span className="font-mono text-[10px] text-[var(--ink-muted)]">Plazo</span>
                            </div>
                            <div className="divide-y divide-[var(--hairline)]">
                              {groundTruth.permits.map((p) => (
                                <div key={p.name} className="grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-3 text-xs">
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[var(--ink)]">{p.name}</div>
                                    <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-muted)]">
                                      {p.legalCitation}
                                    </div>
                                  </div>
                                  <span className="shrink-0 rounded-md bg-[var(--map-well)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--indigo-light)]">
                                    {p.estimatedMonths}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Tarifas TAG + Costos de referencia */}
                          <div className="space-y-4">
                            <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                              <div className="grid grid-cols-[1fr_repeat(3,minmax(56px,auto))] items-center gap-2 border-b border-[var(--hairline)] px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                                <span>TAG 2026 (MOP)</span>
                                <span className="text-right text-[var(--ink-muted)]">Base</span>
                                <span className="text-right text-[var(--amber)]">Punta</span>
                                <span className="text-right text-[var(--vermilion)]">Sat.</span>
                              </div>
                              <div className="divide-y divide-[var(--hairline)]">
                                {groundTruth.tagTariffs.map((t) => (
                                  <div
                                    key={t.gantry}
                                    className="grid grid-cols-[1fr_repeat(3,minmax(56px,auto))] items-center gap-2 px-4 py-2.5 text-xs"
                                  >
                                    <span className="truncate font-medium text-[var(--ink)]">{t.gantry}</span>
                                    <span className="text-right font-mono tabular-nums text-[var(--ink-body)]">
                                      ${Math.round(t.offPeakClp)}
                                    </span>
                                    <span className="text-right font-mono tabular-nums text-[var(--ink)]">
                                      ${Math.round(t.peakClp).toLocaleString("es-CL")}
                                    </span>
                                    <span className="text-right font-mono font-semibold tabular-nums text-[var(--vermilion)]">
                                      ${Math.round(t.saturationClp).toLocaleString("es-CL")}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                              <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                                <span>Costos de referencia (por validar)</span>
                                <span className="text-[var(--ink-muted)]">MM CLP</span>
                              </div>
                              <div className="divide-y divide-[var(--hairline)]">
                                {COST_BENCHMARKS.map((c) => (
                                  <div key={c.item} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                                    <div>
                                      <div className="font-medium text-[var(--ink)]">{c.item}</div>
                                      <div className="font-mono text-[10px] text-[var(--ink-muted)]">{c.source}</div>
                                    </div>
                                    <span className="shrink-0 font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ink)]">
                                      {c.range}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {detailTab === "optimizer" && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="space-y-4 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-[15px] font-bold text-[var(--ink)]">
                                Optimizador Pareto · 192 combinaciones
                              </h3>
                              <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                                Motor físico + síntesis Velum · misma demanda
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleRunOptimizer}
                              disabled={isOptimizing}
                              className="pressable inline-flex items-center gap-1.5 rounded-lg bg-[var(--indigo)] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                            >
                              <Zap className="h-3.5 w-3.5" />
                              <span>{isOptimizing ? "Evaluando…" : "Re-ejecutar barrido"}</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="rounded-lg border border-[var(--hairline)] bg-[var(--map-well)] px-3 py-2">
                              <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Evaluadas</div>
                              <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--ink)]">192</div>
                            </div>
                            <div className="rounded-lg border border-[rgb(var(--vermilion-rgb)/0.3)] bg-[rgb(var(--vermilion-rgb)/0.1)] px-3 py-2">
                              <div className="font-mono text-[10px] uppercase text-[var(--vermilion)]">Descartadas</div>
                              <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--vermilion)]">96</div>
                            </div>
                            <div className="rounded-lg border border-[rgb(var(--green-rgb)/0.3)] bg-[rgb(var(--green-rgb)/0.1)] px-3 py-2">
                              <div className="font-mono text-[10px] uppercase text-[var(--green)]">Factibles</div>
                              <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--green)]">96</div>
                            </div>
                          </div>

                          {optResult ? (
                            <div className="space-y-3">
                              <p className="rounded-lg border border-[rgb(var(--indigo-rgb)/0.3)] bg-[rgb(var(--indigo-rgb)/0.1)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                                {optResult.reasoning}
                              </p>
                              <div className="space-y-2">
                                {optResult.paretoCandidates.map((cand) => {
                                  const barPct = Math.min(100, Math.max(15, Math.abs(Math.round(cand.delayDeltaPct))));
                                  return (
                                    <div
                                      key={cand.id}
                                      className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] p-3"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="truncate text-[13px] font-bold text-[var(--ink)]">{cand.label}</div>
                                          <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-body)]">
                                            Atraso {cand.delayDeltaPct}% · recupera horas en {formatPaybackLabel(cand.paybackMonths)}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRequest(cand.config);
                                            setAct("C");
                                          }}
                                          className="pressable shrink-0 rounded-lg border border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase text-[var(--ink)] hover:bg-[var(--indigo)] hover:text-white"
                                        >
                                          Aplicar
                                        </button>
                                      </div>
                                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                                        <div
                                          className="h-full rounded-full bg-[var(--green)]"
                                          style={{ width: `${barPct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-[var(--ink-body)]">Calculando frente de Pareto…</p>
                          )}
                        </div>

                        {sensitivityData && <RobustnessPanel data={sensitivityData} />}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================
            3. SECUENCIA Y OPTIMIZADOR DE 192 COMBINACIONES (TIGHT, VISUAL)
           =================================================================== */}
        <section className="border-b border-[var(--hairline)] py-14 lg:py-16" id="secuencia">
          <div className="nud0-container">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
              <BlurFade>
                <span className="inline-block rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
                  Secuencia y optimizador
                </span>
                <h2 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[46px]">
                  192 combinaciones.
                  <br />
                  <span className="text-[var(--indigo-light)]">Una secuencia recomendada.</span>
                </h2>
                <p className="mt-3 max-w-[480px] text-[15px] leading-[1.55] text-[var(--ink-body)]">
                  Primero la bahía de camiones sin cerrar pistas; el acceso sin pista de desaceleración se descarta por mover el taco.
                </p>

                {/* Animated 3-Route Proportion Bar */}
                <div className="mt-7">
                  <div
                    className="flex h-9 w-full overflow-hidden rounded-xl bg-[var(--hairline)]"
                    aria-label="Las tres rutas que compara el gemelo"
                  >
                    <motion.div
                      className="h-full bg-[var(--indigo)]"
                      initial={{ width: reduceMotion ? "34%" : "0%" }}
                      whileInView={{ width: "34%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <motion.div
                      className="h-full bg-[var(--amber)]"
                      initial={{ width: reduceMotion ? "33%" : "0%" }}
                      whileInView={{ width: "33%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <motion.div
                      className="h-full bg-[var(--vermilion)]"
                      initial={{ width: reduceMotion ? "33%" : "0%" }}
                      whileInView={{ width: "33%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-[10.5px] text-[var(--ink-body)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--indigo)]" />
                      Solo bahía (mes 3)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--amber)]" />
                      Bahía + acceso en secuencia
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--vermilion)]" />
                      Todo junto (mes 11)
                    </span>
                  </div>
                </div>

                {sequenceData && (
                  <div className="mt-6">
                    <SequenceChart data={sequenceData} loading={isSimulating} compact />
                  </div>
                )}
              </BlurFade>

              {/* Right Column: Visual Decision Matrix Card */}
              <BlurFade delay={0.12}>
                <SpotlightCard className="p-6">
                  <div className="flex items-baseline justify-between gap-4 border-b border-[var(--hairline)] pb-4">
                    <div>
                      <div className="font-sans text-[56px] font-extrabold leading-none tracking-[-0.045em] tabular-nums text-[var(--ink)] sm:text-[68px]">
                        192
                      </div>
                      <div className="mt-1 text-[13px] text-[var(--ink-body)]">
                        combinaciones · <span className="text-[var(--vermilion)]">96 descartadas</span> por mover el taco
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-3.5">
                    <div className="rounded-xl bg-[var(--indigo)] px-4 py-3 text-white">
                      <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em]">
                        <span>1 · Bahía de camiones primero</span>
                        <span className="rounded bg-white/15 px-2 py-0.5 text-[var(--green)]">−69% atraso</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[var(--indigo-bright)]">
                        0 obra vial · ~260 MM · rinde desde el mes 3
                      </div>
                    </div>

                    <div className="rounded-xl border border-[rgb(var(--indigo-light-rgb)/0.35)] bg-[rgb(var(--indigo-rgb)/0.15)] px-4 py-3">
                      <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--ink)]">
                        <span>2 · Acceso + pista con refuerzo</span>
                        <span className="rounded bg-[rgb(var(--amber-rgb)/0.2)] px-2 py-0.5 text-[var(--amber)]">+18% en obra</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[var(--ink-body)]">
                        −60% atraso final · recupera en {formatPaybackLabel(sim.payback.paybackMonthsReinforced)}
                      </div>
                    </div>

                    <div className="rounded-xl border border-dashed border-[rgb(var(--vermilion-rgb)/0.6)] bg-[rgb(var(--vermilion-rgb)/0.1)] px-4 py-3">
                      <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--vermilion)]">
                        <span>Descartado · Acceso sin pista</span>
                        <span>Mueve el taco</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[var(--ink-body)]">
                        Troncal Vespucio salta de 25 s a 290 s por vehículo
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetails(true);
                          setDetailTab("optimizer");
                          void handleRunOptimizer();
                          document.getElementById("gemelo")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--hairline-strong)] bg-[var(--map-well)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
                      >
                        <Zap className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
                        <span>Ver frente Pareto</span>
                      </button>

                      <a
                        href="/agente"
                        className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--indigo)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)]"
                      >
                        <Bot className="h-3.5 w-3.5" />
                        <span>Abrir Agente Velum</span>
                      </a>
                    </div>
                  </div>
                </SpotlightCard>
              </BlurFade>
            </div>
          </div>
        </section>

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

        {/* ===================================================================
            5. CONTROL EN VIVO PARA JUECES (/juez VÍA QR + SCROLL-LINKED PHONE)
           =================================================================== */}
        <section
          ref={judgeSectionRef}
          className="dotted-guide-wrap overflow-hidden border-b border-[var(--hairline)] py-14 lg:py-16"
          id="juez"
        >
          <div className="nud0-container">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[300px_1fr] lg:gap-14">
              {/* Left: Scroll-parallax sculpted iPhone hardware mockup */}
              <div className="flex justify-center">
                <motion.div
                  style={{ y: phoneParallaxY }}
                  className="w-[280px] shrink-0 rounded-[36px] border-2 border-[var(--hairline-strong)] bg-[var(--map-well)] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                  aria-label="Vista móvil /juez de controles en vivo"
                >
                  <div className="flex flex-col overflow-hidden rounded-[28px] border-t-2 border-[var(--indigo-light)] bg-[var(--side-lane)] px-4 pb-5 pt-3.5">
                    <div className="mb-4 flex items-center justify-between font-mono text-[10px] text-[var(--ink)]">
                      <span>9:41</span>
                      <span className="rounded-full bg-[var(--map-well)] px-2 py-0.5 text-[9px] text-[var(--green)]">
                        ● {remoteSession?.sessionId ?? "EN VIVO"}
                      </span>
                    </div>

                    <div className="text-center text-[15px] font-bold text-[var(--ink)]">Tú decides</div>
                    <div className="mb-3.5 mt-0.5 text-center text-[11px] text-[var(--ink-body)]">
                      Elige qué priorizar
                    </div>

                    <div className="mb-3.5 flex items-center justify-between rounded-lg bg-[rgb(var(--map-well-rgb)/0.8)] px-3 py-2">
                      <span className="font-mono text-[10px] uppercase text-[var(--ink-body)]">
                        Sincronizar pantalla
                      </span>
                      <button
                        type="button"
                        onClick={() => setPhoneSyncOn((s) => !s)}
                        aria-pressed={phoneSyncOn}
                        aria-label="Sincronizar pantalla grande"
                        className={`relative h-5 w-10 rounded-full border transition-colors duration-200 ${
                          phoneSyncOn
                            ? "border-[var(--indigo-light)] bg-[var(--indigo)]"
                            : "border-[var(--hairline-strong)] bg-[var(--hairline)]"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200 ${
                            phoneSyncOn ? "left-[21px]" : "left-0.5"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-col">
                      {(
                        [
                          { id: "Menos taco" as PhonePriority, tag: "P1" },
                          { id: "Menos plata" as PhonePriority, tag: "P2" },
                          { id: "Menos molestia en la obra" as PhonePriority, tag: "P3" },
                        ] as const
                      ).map((row) => {
                        const selected = phonePriority === row.id;
                        return (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => handlePhonePreviewSelect(row.id)}
                            className="flex w-full items-center justify-between border-t border-[var(--hairline)] px-1 py-3 text-left text-[12px] text-[var(--ink)] transition-colors hover:bg-white/[0.03]"
                          >
                            <span className="font-medium">{row.id}</span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                selected
                                  ? "bg-[var(--indigo)] text-white"
                                  : "bg-[rgb(var(--indigo-rgb)/0.2)] text-[var(--indigo-light)]"
                              }`}
                            >
                              {row.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Right: Crisp direct copy + Operator Actions */}
              <BlurFade delay={0.1}>
                <span className="inline-block rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
                  Control en vivo · /juez
                </span>
                <h2 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[46px]">
                  El juez decide.
                  <br />
                  <span className="text-[var(--indigo-light)]">El gemelo responde.</span>
                </h2>
                <p className="mt-3 max-w-[500px] text-[15px] leading-[1.55] text-[var(--ink-body)]">
                  Escanea el QR, elige tu prioridad y ve en pantalla grande la mejor de las 192 combinaciones sin mover el taco.
                </p>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleOpenQr}
                    className="pressable inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--indigo)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)]"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Activar Modo Juez</span>
                  </button>

                  <a
                    href={remoteSession?.sessionId ? `/juez?s=${encodeURIComponent(remoteSession.sessionId)}` : "/juez"}
                    className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>Abrir /juez</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
                  >
                    {copiedSummary ? <Check className="h-4 w-4 text-[var(--green)]" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedSummary ? "Copiado" : "Copiar resumen"}</span>
                  </button>
                </div>

                {judgeFeedback && (
                  <div className="mt-3 font-mono text-[11px] text-[var(--indigo-light)]" aria-live="polite">
                    {judgeFeedback}
                  </div>
                )}
              </BlurFade>
            </div>
          </div>
        </section>

        {/* ===================================================================
            6. SOCIAL BAND ("¿Y PARA LA GENTE?") — DEEP EMERALD-TEAL, CLARIFIED UNITS
           =================================================================== */}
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

        {/* ===================================================================
            7. CONCISE EDITORIAL CLOSE (NO WALL OF TEXT)
           =================================================================== */}
        <section className="px-6 py-12 text-center lg:py-14">
          <BlurFade className="mx-auto max-w-[680px]">
            <p className="font-sans text-[20px] font-bold leading-[1.35] tracking-[-0.025em] text-[var(--ink)] sm:text-[24px]">
              Un mismo gemelo para cualquier cruce o corredor de Chile.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {["Red OpenStreetMap", "Motor físico determinista", "Auditoría anti-traslado", "Piloto: El Cortijo"].map(
                (chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[10.5px] text-[var(--ink-body)]"
                  >
                    {chip}
                  </span>
                )
              )}
            </div>
            <div className="mt-6 font-mono text-[11px] text-[var(--ink-muted)]">
              nud0 · Hack Infra Futuro 2026 · Track 02 Digital Twins (Patagónica)
            </div>
          </BlurFade>
        </section>
      </main>

      {/* =====================================================================
          8. CLEAN 4-COLUMN FOOTER
         ===================================================================== */}
      <footer className="no-print border-t border-[var(--hairline)] py-10">
        <div className="nud0-container">
          <div className="grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-[2.2fr_1fr_1fr_auto]">
            <div>
              <a href="#top" className="inline-flex">
                <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
              </a>
              <p className="mt-2.5 max-w-xs text-[13px] leading-relaxed text-[var(--ink-muted)]">
                Secuencia obras viales con datos reproducibles. Piloto: El Cortijo / Vespucio Norte.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#gemelo" className="transition-colors hover:text-[var(--ink)]">
                Gemelo A · B · C
              </a>
              <a href="#secuencia" className="transition-colors hover:text-[var(--ink)]">
                Secuencia
              </a>
              <a href="/agente" className="transition-colors hover:text-[var(--ink)]">
                Agente Velum
              </a>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#evidencia" className="transition-colors hover:text-[var(--ink)]">
                Evidencia
              </a>
              <a href="#juez" className="transition-colors hover:text-[var(--ink)]">
                Modo Juez
              </a>
              <a href="/nud0/presentacion" className="transition-colors hover:text-[var(--ink)]">
                Presentación
              </a>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#social" className="transition-colors hover:text-[var(--ink)]">
                Social
              </a>
              <a href="/santiago" className="transition-colors hover:text-[var(--ink)]">
                Santiago
              </a>
              <button
                type="button"
                onClick={handleOpenFicha}
                className="text-left transition-colors hover:text-[var(--ink)]"
              >
                Ficha ejecutiva PDF
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[var(--hairline)] pt-5 text-center text-[12px] text-[var(--ink-muted)] lg:flex-row lg:text-left">
            <span>El Cortijo / Vespucio Norte, Santiago</span>
            <span>Cifras según el gemelo, misma demanda y semilla reproducible. Costos por validar.</span>
            <span>© 2026 nud0</span>
          </div>
        </div>
      </footer>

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
