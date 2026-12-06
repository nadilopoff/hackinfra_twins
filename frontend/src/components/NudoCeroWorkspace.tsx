"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Link2,
  Monitor,
  Moon,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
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
import { DemoGuideOverlay } from "@/components/DemoGuideOverlay";
import { FichaModal } from "@/components/FichaModal";
import { JudgeMoment } from "@/components/JudgeMoment";
import { Nud0Logo } from "@/components/Nud0Logo";
import { PaybackChart } from "@/components/PaybackChart";
import { PerksStatusBar } from "@/components/PerksStatusBar";
import { QrRemoteModal } from "@/components/QrRemoteModal";
import { RobustnessPanel } from "@/components/RobustnessPanel";
import { SequenceChart } from "@/components/SequenceChart";
import { TrafficMapCanvas } from "@/components/TrafficMapCanvas";

type StoryAct = "A" | "B" | "C";
type DetailTab = "sequence" | "kpis" | "terreno" | "optimizer";
type JudgeChoiceKey = "none" | "sin_pista" | "obra_sin_plan" | "mall25" | "custom";
type PhonePriority = "Menos taco" | "Menos plata" | "Menos molestia en la obra";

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
  if (months < 1) return "< 1 mes";
  const r = Math.round(months * 10) / 10;
  return `${r.toLocaleString("es-CL", { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 })} meses`;
}

/** "…plazo máximo de sesenta días corridos…" (DS 30 MTT, art. 4.3.1, vía ground-truth) → "60 días corridos". */
const SPANISH_NUMBERS: Record<string, number> = { treinta: 30, cuarenta: 40, "cuarenta y cinco": 45, sesenta: 60, noventa: 90 };
function parseImivDeadline(text: string | undefined): string | null {
  if (!text) return null;
  const m = text.match(/plazo máximo de ([a-záéíóú ]+?) días (corridos|hábiles)/i);
  if (!m) return null;
  const n = SPANISH_NUMBERS[m[1].trim().toLowerCase()];
  return n ? `${n} días ${m[2].toLowerCase()}` : null;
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

  // Collapsible technical deep-dive drawer directly under the twin stage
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
  // Trampa del preset 1 (acceso sin pista): demora de la troncal base → post-obra, desde el compare (API o snapshot en /mock)
  const [trapTroncal, setTrapTroncal] = useState<{ base: number; post: number } | null>(null);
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
  // Guarda la altura del gemelo en la página para reservar su lugar mientras pasa a pantalla del juez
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

  // Progressive scroll reveal observer
  useEffect(() => {
    if (typeof window === "undefined") return;
    const targets = Array.from(document.querySelectorAll(".reveal-on-scroll, .reveal-phone"));
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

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

  // Preset 1 (trampa): la cifra "troncal X → Y s" sale del compare real, no de un texto fijo
  useEffect(() => {
    let cancelled = false;
    void compareSimulation(DEMO_PRESETS[0].request).then((res) => {
      if (cancelled) return;
      const base = res.data.phases.base.spillback.byCorridor.find((c) => c.id === "vespucio_troncal");
      const post = res.data.phases.post_construction.spillback.byCorridor.find((c) => c.id === "vespucio_troncal");
      if (base && post) setTrapTroncal({ base: base.phaseDelaySec, post: post.phaseDelaySec });
    });
    return () => {
      cancelled = true;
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
          setQrOpen(false); // la primera elección del juez cierra el modal del QR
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
            // El gemelo (mapas antes / después) queda a la vista bajo el panel del juez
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

  // Actions for Acts A / B / C and live scenario controls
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
      setRemoteError(true); // se mantiene la sesión anterior si existía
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

  // Live derived numbers from API (zero hardcoded story metrics!)
  const caleteraBase = basePhase.spillback.byCorridor.find((c) => c.id === "caletera");
  const troncalPost = postPhase.spillback.byCorridor.find((c) => c.id === "vespucio_troncal");
  const busesPerHour = groundTruth.transit?.busesPerHourCaleteraEb ?? 20;
  const busRoutesCount = groundTruth.transit?.routesAtFrontStops?.length ?? 11;
  const metroDistanceM = groundTruth.transit?.metro?.distanceM ?? 333;
  const rawLost = Math.round(sim.payback.constructionLostHoursRaw);
  const reinfLost = Math.round(sim.payback.constructionLostHoursReinforced);
  const workSavedPct = rawLost > 0 ? Math.round(((rawLost - reinfLost) / rawLost) * 100) : 0;
  const movedPost = postPhase.spillback.movedCongestion;
  // Acto B: el traslado de fila se mide en la fase de obra que se muestra, no en la post-obra.
  const worksSpill =
    (actBWithPlan ? reinfPhase : rawPhase).spillback.byCorridor
      .filter((c) => c.status === "spillback_risk")
      .sort((a, b) => b.phaseDelaySec - b.baseDelaySec - (a.phaseDelaySec - a.baseDelaySec))[0] ?? null;
  const monthlySaved = Math.round(sim.payback.monthlySavedHoursPost);
  const vstClp = groundTruth.socialPrices?.vstUrbanInVehicleClpPerPaxHour ?? 3338;
  const tagP8 = groundTruth.tagTariffs[0];
  const mallInvestment = groundTruth.sponsor?.mallProject?.investmentMUsd ?? 25.2;
  const walmartUf = groundTruth.legal?.privateMitigationPrecedent?.privatePaymentToConcessionaireUf ?? 98483;
  const concessionEndYear = groundTruth.concession
    ? Number(groundTruth.concession.startDate.slice(0, 4)) + groundTruth.concession.termYears
    : null;
  const imivDeadline = parseImivDeadline(groundTruth.legal?.imivDeadlineArticle?.text);
  const imivArticle = groundTruth.legal?.imivDeadlineArticle?.article?.replace(/\.$/, "") ?? "4.3.1";
  const trapLabel = trapTroncal ? `${Math.round(trapTroncal.base)} → ${Math.round(trapTroncal.post)} s` : "—";
  const noRoadWork = !request.intervention.directAccessRamp && !request.intervention.decelerationLane;
  const optWinner = judgeChoice === "custom" ? remoteSession?.optimizer?.winner ?? null : null;
  const recoveryLabel = noRoadWork ? "Sin obra vial" : formatPaybackLabel(sim.payback.paybackMonthsReinforced);
  const dash = (v: string) => (hasFirstSim ? v : "—");

  const demandCars = Math.round(request.demandProfile.carsPerHour * (request.demandProfile.peakMultiplier ?? 1));
  const demandTrucks = Math.round(request.demandProfile.trucksPerHour * (request.demandProfile.peakMultiplier ?? 1));

  // Hero KPI content per act (animated cleanly on change)
  const kpiKey = `${act}-${actBWithPlan ? "plan" : "raw"}-${judgeChoice}-${movedPost ? "moved" : "ok"}`;

  const heroKpi = useMemo(() => {
    if (act === "A") {
      return {
        eyebrow: "FILA HORA PUNTA · EL CORTIJO",
        value: dash(formatKmOrM(basePhase.kpis.maxQueueMeters)),
        tone: "text-[var(--vermilion)]",
        sub: hasFirstSim
          ? `${formatMinSec(caleteraBase?.baseDelaySec ?? basePhase.kpis.avgDelaySec)} de demora en la caletera; ${busesPerHour} buses/h de Red Movilidad quedan atrapados.`
          : "Conectando con el gemelo…",
        minis: [
          { label: "DEMORA RED", val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} s/veh`), tone: "text-[var(--ink)]" },
          { label: "BUSES ATRAPADOS", val: `${busesPerHour} buses/h (${busRoutesCount} rec.)`, tone: "text-[var(--ink)]" },
          { label: "¿MOVIÓ EL TACO?", val: "LÍNEA BASE", tone: "text-[var(--vermilion)]" },
        ],
      };
    }
    if (act === "B") {
      return {
        eyebrow: actBWithPlan ? "OBRA · CON PLAN DE REFUERZO" : "OBRA · SIN PLAN (DIURNA)",
        value: dash(`${(actBWithPlan ? reinfLost : rawLost).toLocaleString("es-CL")} h`),
        tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
        sub: actBWithPlan
          ? `Horas-persona perdidas en la obra: −${workSavedPct}% frente a construir sin plan (${rawLost.toLocaleString("es-CL")} h).`
          : `La faena de día sin plan satura el nudo: las horas perdidas en la obra tardan ${formatPaybackLabel(sim.payback.paybackMonthsRaw)} en recuperarse.`,
        minis: [
          {
            label: "RECUPERA HORAS DE OBRA",
            val: dash(
              noRoadWork
                ? "sin obra vial"
                : formatPaybackLabel(sim.payback.paybackMonthsRaw) === formatPaybackLabel(sim.payback.paybackMonthsReinforced)
                  ? formatPaybackLabel(sim.payback.paybackMonthsRaw)
                  : `${formatPaybackLabel(sim.payback.paybackMonthsRaw)} → ${formatPaybackLabel(sim.payback.paybackMonthsReinforced)}`
            ),
            tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
          },
          {
            label: "DEMORA EN OBRA",
            val: dash(`${Math.round((actBWithPlan ? reinfPhase : rawPhase).kpis.avgDelaySec)} s/veh`),
            tone: actBWithPlan ? "text-[var(--amber)]" : "text-[var(--vermilion)]",
          },
          worksSpill
            ? {
                label: "EN OBRA, LA FILA SE PASA A",
                val: dash(`${worksSpill.id === "vespucio_troncal" ? "TRONCAL" : worksSpill.name.toUpperCase()} ${Math.round(worksSpill.baseDelaySec)}→${Math.round(worksSpill.phaseDelaySec)} s`),
                tone: "text-[var(--vermilion)]",
              }
            : {
                label: "¿MUEVE EL TACO EN OBRA?",
                val: "NO",
                tone: "text-[var(--green)]",
              },
        ],
      };
    }
    if (movedPost) {
      return {
        eyebrow: "ALERTA · LA TRAMPA DEL ACCESO SIMPLE",
        value: dash(`${Math.round(troncalPost?.phaseDelaySec ?? 0)} s/veh`),
        tone: "text-[var(--vermilion)]",
        sub: `Sin pista de desaceleración el frenazo rebalsa la troncal de Vespucio (${Math.round(troncalPost?.baseDelaySec ?? 0)} s → ${Math.round(troncalPost?.phaseDelaySec ?? 0)} s/veh) y la obra nunca se recupera.`,
        minis: [
          {
            label: "DEMORA MEDIA RED",
            val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} → ${Math.round(postPhase.kpis.avgDelaySec)} s`),
            tone: "text-[var(--vermilion)]",
          },
          { label: "RECUPERA HORAS DE OBRA", val: dash(formatPaybackLabel(sim.payback.paybackMonthsReinforced)), tone: "text-[var(--vermilion)]" },
          { label: "¿MOVIÓ EL TACO?", val: "SÍ · A LA TRONCAL", tone: "text-[var(--vermilion)]" },
        ],
      };
    }
    return {
      eyebrow: "AHORRO TRAS LA OBRA · SECUENCIA",
      value: dash(monthlySaved.toLocaleString("es-CL")),
      tone: "text-[var(--green)]",
      sub: noRoadWork
        ? hasFirstSim
          ? `horas-persona ahorradas al mes. Sin cerrar pistas, ${optWinner ? `la combinación elegida (${optWinner.label})` : "esta opción"} baja la demora de ${Math.round(basePhase.kpis.avgDelaySec)} s a ${Math.round(postPhase.kpis.avgDelaySec)} s por vehículo, según el gemelo con la misma demanda.`
          : "horas-persona ahorradas al mes, sin cerrar pistas de Vespucio."
        : "horas-persona ahorradas al mes tras la obra, sin trasladar la fila a la autopista. Podría cofinanciarse vía mitigación vial (IMIV) del proyecto de mall, por validar.",
      minis: [
        {
          label: "DEMORA MEDIA RED",
          val: dash(`${Math.round(basePhase.kpis.avgDelaySec)} → ${Math.round(postPhase.kpis.avgDelaySec)} s/veh`),
          tone: "text-[var(--ink)]",
        },
        {
          label: noRoadWork ? "OBRA VIAL" : "RECUPERA HORAS DE OBRA",
          val: dash(recoveryLabel),
          tone: "text-[var(--green)]",
        },
        { label: "¿MOVIÓ EL TACO?", val: "NO", tone: "text-[var(--green)]" },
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

  const evidenceItems = useMemo(
    () => [
      {
        title: "Valor social del tiempo",
        label: "VALOR SOCIAL DEL TIEMPO",
        value: `$${Math.round(vstClp).toLocaleString("es-CL")} CLP/h-persona`,
        auth: "FUENTE: MOP · MDSF 2026",
        chip: "Oficial · MDSF",
      },
      {
        title: "Tarifas TAG P8 vigentes",
        label: "BASE / PUNTA / SATURACIÓN",
        value: tagP8
          ? `$${Math.round(tagP8.offPeakClp)} / $${Math.round(tagP8.peakClp).toLocaleString("es-CL")} / $${Math.round(tagP8.saturationClp).toLocaleString("es-CL")}`
          : "$653 / $1.306 / $1.960",
        auth: "FUENTE: CONCESIÓN VESPUCIO NORTE",
        chip: "Oficial · MOP TAG",
      },
      {
        title: "Concesión Vespucio Norte",
        label: "VIGENCIA CONTRATO",
        value: concessionEndYear ? `Hasta ${concessionEndYear}` : "—",
        auth: groundTruth.concession
          ? `FUENTE: DÍPTICO VNE · MOP (DESDE ${groundTruth.concession.startDate.slice(0, 4)}, ${groundTruth.concession.termYears} AÑOS)`
          : "FUENTE: MOP · CONCESIONES",
        chip: "Oficial · Concesión",
      },
      {
        title: "Precedente privado DS MOP 133",
        label: "INVERSIÓN PRIVADA MITIGACIÓN",
        value: `UF ${Math.round(walmartUf).toLocaleString("es-CL")}`,
        auth: "FUENTE: DS MOP 133 · WALMART (BCN.CL)",
        chip: "Precedente · DS 133",
      },
      {
        title: `IMIV ${imivDeadline ?? "60 días corridos"}`,
        label: "PLAZO REVISIÓN SEREMITT (IMIV INTERMEDIO O MAYOR)",
        value: imivDeadline ?? "60 días corridos",
        auth: `FUENTE: DS 30 MTT, ART. ${imivArticle} · BCN.CL`,
        chip: "Regulación · DS 30",
      },
      {
        title: "Proyecto Mall El Cortijo",
        label: "INVERSIÓN PROYECTADA",
        value: `US$ ${mallInvestment.toFixed(1).replace(".", ",")} M`,
        auth: "FUENTE: PRENSA (POR VALIDAR) · VÍA CROMA",
        chip: "Oportunidad · Cofinanciamiento",
      },
    ],
    [mallInvestment, tagP8, vstClp, walmartUf, concessionEndYear, groundTruth.concession, imivDeadline, imivArticle]
  );

  // Vista previa del celular: misma respuesta que el optimizador real de /juez (sin exigir acceso directo).
  // Con la demanda base, las tres prioridades eligen «Sin acceso directo + bahía de camiones» (sin obra vial).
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
      `Prioridad «${prio}»: el optimizador del gemelo (sin exigir acceso directo) elige la bahía de camiones sola, sin obra vial. Igual que en el celular del juez.`
    );
  };

  return (
    <div id="top" className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* =====================================================================
          1. ARCHITECTURAL STICKY NAVIGATION BAR (72px)
         ===================================================================== */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="nud0-container">
          <nav className="flex min-h-[68px] flex-wrap items-center justify-between gap-4 py-2.5" aria-label="Navegación principal">
            <a href="#top" className="inline-flex items-center gap-3">
              <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
              <span className="hidden border-l border-[var(--hairline-mid)] pl-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)] xl:inline">
                Caso piloto · El Cortijo
              </span>
            </a>

            <div className="hidden items-center gap-8 lg:flex">
              {[
                { href: "#gemelo", label: "Gemelo A · B · C" },
                { href: "#secuencia", label: "Secuencia" },
                { href: "#evidencia", label: "Evidencia" },
                { href: "#juez", label: "Modo Juez" },
                { href: "#social", label: "Social" },
                { href: "/santiago", label: "Santiago" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[14px] font-semibold text-[var(--ink-body)] transition-colors duration-150 hover:text-[var(--ink)]"
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                onClick={handleOpenFicha}
                className="pressable inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--hairline-strong)] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink)] hover:bg-[var(--indigo)] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Ficha PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setProjectorMode((m) => !m)}
                className={`pressable inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${
                  projectorMode
                    ? "bg-[var(--indigo)] text-white"
                    : "bg-[var(--hairline-strong)] text-[var(--ink)] hover:bg-[#48485a]"
                }`}
                title="Alternar modo proyector alto contraste (tecla P)"
                aria-label="Modo proyector"
              >
                {projectorMode ? <Moon className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">Proyector</span>
              </button>

              <button
                type="button"
                onClick={handleOpenQr}
                className={`pressable inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${
                  remoteSession
                    ? "border border-[var(--green)]/60 bg-[var(--green)]/15 text-[var(--green)]"
                    : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
                }`}
                title="Abrir código QR para que el juez controle el gemelo desde su celular"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{remoteSession ? `QR ${remoteSession.sessionId}` : "QR Juez"}</span>
              </button>
              <a
                href="/agente"
                className="pressable inline-flex h-8 items-center rounded-[7px] border border-[var(--hairline-mid)] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                title="Velum propone planes de obra y el gemelo los evalúa"
              >
                Agente Velum
              </a>
            </div>
          </nav>
        </div>
      </header>

      <main className="no-print">
        {/* ===================================================================
            2. ARCHITECTURAL HERO + LIVE INTERACTIVE DIGITAL TWIN FRAME
           =================================================================== */}
        <section className="dotted-guide-wrap border-b border-[var(--hairline)] pb-16 pt-12 lg:pb-24 lg:pt-16">
          <div className="nud0-container">
            {/* Editorial Hero Header */}
            <div className="mx-auto mb-10 max-w-4xl text-center lg:mb-12">
              <div className="mb-5 inline-flex items-center gap-2 rounded border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
                <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                <span>Caso piloto: Sector El Cortijo / Vespucio Norte (Conchalí)</span>
              </div>

              <h1 className="font-sans text-[42px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[64px] lg:text-[92px]">
                <span className="hero-line-mask">
                  <span className="hero-line hero-line-l1 anim-line">No elijas una obra,</span>
                </span>
                <span className="hero-line-mask">
                  <span className="hero-line hero-line-l2 anim-line anim-line-d2">elige una secuencia.</span>
                </span>
              </h1>

              <p className="mx-auto mt-5 max-w-[700px] text-[15px] leading-[1.65] text-[var(--ink-body)] sm:text-[16px]">
                <strong className="font-semibold text-[var(--ink)]">nud0 prueba obras viales antes de construirlas, en cualquier nudo con congestión.</strong>{" "}
                Compara alternativas con la misma demanda, mide si la obra traslada la fila a otra calle y cuenta lo que cuesta mientras se construye.
              </p>

              {/* Franja: cómo se decide hoy vs con nud0 (cifras con fuente; detalle en la presentación) */}
              <div className="mx-auto mt-6 grid max-w-[760px] grid-cols-1 overflow-hidden rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] text-left sm:grid-cols-2">
                <div className="border-b border-[var(--hairline-mid)] px-4 py-3 sm:border-b-0 sm:border-r">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vermilion)]">
                    Hoy: meses de estudios y trámites
                  </span>
                  <p className="mt-1 text-[13px] leading-[1.5] text-[var(--ink-body)]">
                    La SEREMITT tiene hasta {imivDeadline ?? "60 días corridos"} para revisar un IMIV (DS 30, art. {imivArticle}). Walmart / Autopista
                    Central: unos 5 años y 2 meses del oficio a la publicación del decreto (DS 133).
                  </p>
                </div>
                <div className="px-4 py-3">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--green)]">
                    Con nud0: antes del estudio, una primera respuesta en minutos
                  </span>
                  <p className="mt-1 text-[13px] leading-[1.5] text-[var(--ink-body)]">
                    192 combinaciones con la misma demanda, un veredicto anti-traslado y el costo de la obra. No reemplaza el IMIV: lo enfoca.{" "}
                    <a
                      href="/nud0/presentacion#hoy"
                      className="font-medium text-[var(--indigo-light)] underline decoration-[var(--hairline-strong)] underline-offset-2 hover:text-[var(--ink)]"
                    >
                      Ver cómo se decide hoy
                    </a>
                  </p>
                </div>
              </div>
            </div>

            {/* LIVE 3-COLUMN INTERACTIVE DIGITAL TWIN FRAME (#gemelo) */}
            {/* Momento del juez: el gemelo pasa a ocupar el 2/3 izquierdo de la pantalla (el panel del resultado usa el 1/3 derecho) */}
            {judgeTakeover && <div aria-hidden style={{ height: gemeloHeight || undefined }} className="min-h-[560px]" />}
            <div
              id="gemelo"
              ref={gemeloRef}
              className={`overflow-hidden rounded-[10px] border border-[var(--hairline-mid)] bg-[var(--map-well)] shadow-[0_28px_80px_rgba(0,0,0,0.45)] ${
                judgeTakeover ? "animate-surface-enter fixed bottom-4 left-4 top-[136px] z-[60] flex flex-col" : "anim-map scroll-mt-24"
              }`}
              style={judgeTakeover ? { width: "min(calc(67vw - 2rem), calc(100vw - 380px - 3rem))" } : undefined}
              aria-label="Módulo interactivo del gemelo digital nud0"
            >
              <div className={judgeTakeover ? "grid min-h-0 flex-1 grid-cols-1" : "grid grid-cols-1 xl:grid-cols-[252px_1fr_276px]"}>
                {/* LEFT LANE: A·B·C ACT SELECTOR + LIVE SCENARIO CONTROLS */}
                <div className={`flex flex-col justify-between gap-5 border-b border-[var(--hairline)] bg-[var(--side-lane)] p-5 xl:border-b-0 xl:border-r ${judgeTakeover ? "hidden" : ""}`}>
                  <div className="space-y-5">
                    <div>
                      <div className="mb-3 flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                        <span>GEMELO EN VIVO · 3 ACTOS</span>
                      </div>

                      <div className="flex flex-col gap-2" role="tablist" aria-label="Actos del gemelo digital">
                        {(
                          [
                            {
                              id: "A" as StoryAct,
                              code: "A · HOY",
                              name: "Demanda real",
                              meta: dash(`${formatKmOrM(basePhase.kpis.maxQueueMeters)} fila · ${busesPerHour} buses/h`),
                            },
                            {
                              id: "B" as StoryAct,
                              code: "B · LA OBRA",
                              name: "Costo oculto",
                              meta: dash(
                                noRoadWork || (rawLost === 0 && reinfLost === 0)
                                  ? "sin obra vial: no cierra pistas"
                                  : `${rawLost.toLocaleString("es-CL")} → ${reinfLost.toLocaleString("es-CL")} h-persona`
                              ),
                            },
                            {
                              id: "C" as StoryAct,
                              code: "C · LA DECISIÓN",
                              name: movedPost
                                ? "Trampa: mueve el taco"
                                : noRoadWork
                                  ? "Opción sin obra vial"
                                  : judgeChoice === "none"
                                    ? "Recomendada si se exige acceso"
                                    : "Opción evaluada",
                              meta: dash(`${monthlySaved.toLocaleString("es-CL")} h-p/mes · ${movedPost ? "mueve el taco" : "no mueve el taco"}`),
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
                              className={`pressable w-full rounded-[6px] border px-3.5 py-3 text-left transition-all duration-150 ${
                                active
                                  ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white shadow-[0_10px_24px_rgba(76,92,200,0.28)]"
                                  : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
                              }`}
                            >
                              <span
                                className={`block font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                                  active ? "text-white" : "text-[var(--indigo-light)]"
                                }`}
                              >
                                {tab.code}
                              </span>
                              <span className="mt-0.5 block text-[14px] font-bold leading-snug">
                                {tab.name}
                              </span>
                              <span
                                className={`mt-1 block font-mono text-[10px] tabular-nums ${
                                  active ? "text-[var(--indigo-bright)]" : "text-[var(--ink-muted)]"
                                }`}
                              >
                                {tab.meta}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Act B Plan Toggle */}
                    {act === "B" && (
                      <div className="animate-surface-enter border-t border-[var(--hairline-mid)] pt-4">
                        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                          MÉTODO CONSTRUCTIVO
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)] p-1">
                          <button
                            type="button"
                            onClick={() => setActBWithPlan(false)}
                            className={`pressable rounded px-2 py-1.5 font-mono text-[10px] font-semibold uppercase ${
                              !actBWithPlan
                                ? "bg-[var(--vermilion)]/20 text-[#ff8c7a]"
                                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            Sin plan
                          </button>
                          <button
                            type="button"
                            onClick={() => setActBWithPlan(true)}
                            className={`pressable rounded px-2 py-1.5 font-mono text-[10px] font-semibold uppercase ${
                              actBWithPlan
                                ? "bg-[var(--green)]/20 text-[var(--green)]"
                                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            }`}
                          >
                            Refuerzo
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quick Scenario / Judge Controls */}
                    <div className="border-t border-[var(--hairline-mid)] pt-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                          PRUEBA RÁPIDA DEL PRESENTADOR
                        </span>
                        {judgeChoice !== "none" && (
                          <button
                            type="button"
                            onClick={() => applyJudgeChoice("none")}
                            className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[var(--indigo-light)] hover:text-[var(--ink)]"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            Recomendada
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        {[
                          { id: "none" as JudgeChoiceKey, label: "Plan de refuerzo", tone: "indigo" },
                          { id: "sin_pista" as JudgeChoiceKey, label: "Acceso sin pista (trampa)", tone: "red" },
                          { id: "obra_sin_plan" as JudgeChoiceKey, label: "Obra de día sin plan", tone: "amber" },
                          { id: "mall25" as JudgeChoiceKey, label: "Mall abierto (+25%)", tone: "green" },
                        ].map((sc) => {
                          const active = judgeChoice === sc.id;
                          return (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => applyJudgeChoice(sc.id)}
                              className={`pressable flex w-full items-center justify-between rounded-[6px] border px-3 py-2 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.03em] transition-all ${
                                active
                                  ? sc.tone === "red"
                                    ? "border-[var(--vermilion)] bg-[var(--vermilion)]/15 text-[var(--ink)]"
                                    : sc.tone === "amber"
                                      ? "border-[var(--amber)] bg-[var(--amber)]/15 text-[var(--ink)]"
                                      : sc.tone === "green"
                                        ? "border-[var(--green)] bg-[var(--green)]/15 text-[var(--ink)]"
                                        : "border-[var(--indigo-light)] bg-[var(--indigo)]/20 text-[var(--ink)]"
                                  : "border-[var(--hairline-mid)] bg-transparent text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                              }`}
                            >
                              <span className="truncate">{sc.label}</span>
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  active
                                    ? sc.tone === "red"
                                      ? "bg-[var(--vermilion)]"
                                      : sc.tone === "amber"
                                        ? "bg-[var(--amber)]"
                                        : sc.tone === "green"
                                          ? "bg-[var(--green)]"
                                          : "bg-[var(--indigo-light)]"
                                    : "bg-[var(--ink-muted)]"
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>

                      {/* Mistral What-If compact input */}
                      <form onSubmit={handleWhatIfSubmit} className="mt-3 flex gap-1.5">
                        <input
                          type="text"
                          value={whatIfInput}
                          onChange={(e) => setWhatIfInput(e.target.value)}
                          placeholder="O escribe una pregunta…"
                          className="min-w-0 flex-1 rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2.5 py-1.5 text-[11.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--indigo-light)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isParsingWhatIf}
                          aria-label="Simular la pregunta"
                          className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </form>
                      {whatIfNote && (
                        <p className="mt-1.5 font-mono text-[10px] text-[var(--green)]">{whatIfNote}</p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-[var(--hairline-mid)] pt-3.5 font-mono text-[10px] leading-[1.55] text-[var(--ink-muted)]">
                    CASO PILOTO: EL CORTIJO / VESPUCIO NORTE
                    <br />
                    METRO LOS LIBERTADORES: {metroDistanceM} M
                    <br />
                    <span title={`Hash SHA-256 reproducible: ${sim.reproducibleHash}`} suppressHydrationWarning>
                      REPRODUCIBLE · SEMILLA {request.seed} · {sim.reproducibleHash.slice(0, 8)}
                    </span>
                  </div>
                </div>

                {/* CENTER MAP WELL: LIVE MAPLIBRE SPLIT-SCREEN STAGE */}
                <div className={`relative flex flex-col bg-[var(--map-well)] ${judgeTakeover ? "min-h-0" : ""}`}>
                  <div className={`flex flex-1 flex-col p-3 ${judgeTakeover ? "min-h-0" : ""}`}>
                    <div
                      className={`grid flex-1 gap-2.5 ${judgeTakeover ? "min-h-0" : "min-h-[470px] lg:min-h-[560px]"} ${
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
                  </div>

                  {/* REPRODUCIBLE PLAYBACK STRIP */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] bg-[var(--diagram-bg)] px-4 py-2.5">
                    <div className="flex flex-1 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="pressable inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink)] hover:border-[var(--indigo-light)]"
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
                        className="h-1 max-w-[200px] flex-1 cursor-pointer appearance-none rounded-full bg-[var(--hairline-mid)] accent-[#4c5cc8]"
                      />
                      <button
                        type="button"
                        onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                        className="pressable h-6 rounded border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2 font-mono text-[10.5px] font-semibold tabular-nums text-[var(--ink-body)] hover:text-[var(--ink)]"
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
                        {copiedLink ? (
                          <Check className="h-3 w-3 text-[var(--green)]" />
                        ) : (
                          <Link2 className="h-3 w-3" />
                        )}
                        <span>{copiedLink ? "Copiado" : "Enlace"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT LANE: LIVE KPI READOUT + TELEMETRY + ACTIONS */}
                <div className={`flex flex-col justify-between gap-5 border-t border-[var(--hairline)] bg-[var(--side-lane)] p-5 xl:border-l xl:border-t-0 ${judgeTakeover ? "hidden" : ""}`}>
                  <div className="space-y-4">
                    {remoteSession && remoteOffline && (
                      <div
                        role="status"
                        className="rounded-[6px] border border-[var(--amber)]/40 bg-[var(--amber)]/10 px-3 py-2 text-[11px] text-[var(--amber)]"
                      >
                        Control remoto sin conexión, reintentando · usa la «Prueba rápida del presentador»
                      </div>
                    )}
                    {remoteBanner && (
                      <div className="animate-surface-enter flex items-center justify-between gap-2 rounded-[6px] border border-[var(--green)]/40 bg-[var(--green)]/10 px-3 py-2 text-[11px] text-[var(--green)]">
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
                      <span>INDICADOR PRINCIPAL</span>
                      <span className="text-[var(--indigo-light)]">ACTO {act}</span>
                    </div>

                    {/* Primary Architectural KPI Well */}
                    <div
                      key={kpiKey}
                      className="animate-kpi-swap rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)] p-4"
                    >
                      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        {heroKpi.eyebrow}
                      </div>
                      <div
                        className={`mt-2 font-sans text-[38px] font-extrabold leading-[1.04] tracking-[-0.045em] tabular-nums ${heroKpi.tone}`}
                      >
                        {heroKpi.value}
                      </div>
                      <p className="mt-2.5 text-[12.5px] leading-[1.5] text-[var(--ink-body)]">
                        {heroKpi.sub}
                      </p>
                    </div>

                    {/* 3 Crisp Mini Telemetry Rows */}
                    <div className="space-y-3 pt-1">
                      {heroKpi.minis.map((m) => (
                        <div
                          key={m.label}
                          className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3"
                        >
                          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                            {m.label}
                          </span>
                          <span className={`font-sans text-[13.5px] font-bold tabular-nums ${m.tone}`}>
                            {m.val}
                          </span>
                        </div>
                      ))}

                      {act === "C" && !movedPost && !noRoadWork && (
                        <div className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3">
                          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                            PRECEDENTE COFINANCIAMIENTO
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--ink-body)]">
                            DS MOP 133 · UF {Math.round(walmartUf).toLocaleString("es-CL")}
                          </span>
                        </div>
                      )}
                    </div>

                    <p className="font-mono text-[10px] leading-snug text-[var(--ink-muted)]">
                      {simSource === "live"
                        ? "Según el gemelo, con la misma demanda."
                        : simSource === "snapshot"
                        ? "Resultados precalculados del gemelo (sin conexión), misma demanda."
                        : hasFirstSim
                        ? "Aproximación local sin conexión: cifras de referencia, no del gemelo."
                        : "Conectando con el gemelo…"}
                    </p>
                  </div>

                  {/* Operator Action Stack */}
                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      onClick={handleOpenQr}
                      className={`pressable flex h-11 w-full items-center justify-center gap-2 rounded-[8px] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] ${
                        remoteSession
                          ? "border border-[var(--green)]/60 bg-[var(--green)]/15 text-[var(--green)]"
                          : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
                      }`}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>{remoteSession ? `Juez conectado · ${remoteSession.sessionId}` : "Decide tú: escanea el QR"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDetails((d) => !d)}
                      className="pressable group flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-[var(--indigo-hover)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-white hover:bg-[var(--indigo)]"
                    >
                      <span>{showDetails ? "Ocultar detalle técnico" : "Ver detalle técnico"}</span>
                      {showDetails ? (
                        <ChevronUp className="h-4 w-4 transition-transform duration-150" />
                      ) : (
                        <ChevronDown className="h-4 w-4 transition-transform duration-150 group-hover:translate-y-0.5" />
                      )}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleVoiceBrief}
                        className={`pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] border font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
                          isSpeaking
                            ? "border-[var(--green)]/60 bg-[var(--green)]/15 text-[var(--green)]"
                            : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        <span>{isSpeaking ? "Detener" : "Voz 15s"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenFicha}
                        className="pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] border border-[var(--hairline-mid)] bg-[var(--map-well)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Ficha</span>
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
                        { id: "sequence" as DetailTab, label: "Secuencia y recuperación" },
                        { id: "kpis" as DetailTab, label: "4 KPIs y corredores" },
                        { id: "terreno" as DetailTab, label: "Terreno, permisos y Croma" },
                        { id: "optimizer" as DetailTab, label: "Optimizador 192 comb. y robustez" },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTab(t.id)}
                          className={`pressable rounded-[6px] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] ${
                            detailTab === t.id
                              ? "bg-[var(--indigo)] text-white"
                              : "text-[var(--ink-body)] hover:bg-[var(--side-lane)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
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
                        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--hairline-mid)] rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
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
                            <div key={k.label} className="p-4">
                              <div className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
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

                        <div className="divide-y divide-[var(--hairline-mid)] rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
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
                                    ? "bg-[var(--vermilion)]/15 text-[#ff8c7a]"
                                    : c.status === "improved"
                                      ? "bg-[var(--green)]/15 text-[var(--green)]"
                                      : "bg-[var(--hairline-mid)] text-[var(--ink-body)]"
                                }`}
                              >
                                {c.deltaDelayPct > 0
                                  ? `+${Math.round(c.deltaDelayPct)}%`
                                  : `${Math.round(c.deltaDelayPct)}%`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {detailTab === "terreno" && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="space-y-3">
                          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                            Permisos reales verificados (Croma · BCN)
                          </h3>
                          <div className="divide-y divide-[var(--hairline-mid)] rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                            {groundTruth.permits.map((p) => (
                              <div key={p.name} className="p-3.5 text-xs">
                                <div className="flex justify-between gap-2">
                                  <span className="font-semibold text-[var(--ink)]">{p.name}</span>
                                  <span className="shrink-0 font-mono text-[var(--indigo-light)]">
                                    {p.estimatedMonths}
                                  </span>
                                </div>
                                <div className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
                                  {p.legalCitation}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                            Tarifas TAG 2026 (MOP) y precios sociales (MDSF)
                          </h3>
                          <div className="divide-y divide-[var(--hairline-mid)] rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                            {groundTruth.tagTariffs.map((t) => (
                              <div key={t.gantry} className="flex justify-between px-3.5 py-2.5 text-xs">
                                <span className="text-[var(--ink)]">{t.gantry}</span>
                                <span className="font-mono tabular-nums text-[var(--ink-body)]">
                                  ${Math.round(t.offPeakClp)} / ${Math.round(t.peakClp)} / ${Math.round(t.saturationClp)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--ink-body)]">
                            CAPEX y costos de obra son estimaciones por validar con Patagónica; el ahorro anual
                            corresponde a valor social del tiempo (MDSF 2026: ${Math.round(vstClp).toLocaleString("es-CL")}/h-persona), no flujo de caja.
                          </p>
                        </div>
                      </div>
                    )}

                    {detailTab === "optimizer" && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="space-y-3 rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[var(--ink)]">
                              Optimizador de Pareto (192 combinaciones · Velum)
                            </h3>
                            <button
                              type="button"
                              onClick={handleRunOptimizer}
                              disabled={isOptimizing}
                              className="pressable inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--indigo)] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                            >
                              <Zap className="h-3.5 w-3.5" />
                              <span>{isOptimizing ? "Evaluando…" : "Ejecutar barrido"}</span>
                            </button>
                          </div>
                          {optResult ? (
                            <div className="space-y-2.5">
                              <p className="text-xs leading-relaxed text-[var(--ink-body)]">{optResult.reasoning}</p>
                              <div className="divide-y divide-[var(--hairline-mid)] rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)]">
                                {optResult.paretoCandidates.map((cand) => (
                                  <div
                                    key={cand.id}
                                    className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                                  >
                                    <div>
                                      <div className="font-semibold text-[var(--ink)]">{cand.label}</div>
                                      <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                                        Después de la obra {cand.delayDeltaPct}% · recupera horas en {formatPaybackLabel(cand.paybackMonths)}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRequest(cand.config);
                                        setAct("C");
                                      }}
                                      className="pressable rounded border border-[var(--hairline-strong)] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase text-[var(--ink)] hover:border-[var(--indigo-light)] hover:bg-[var(--indigo)]/20"
                                    >
                                      Aplicar
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs leading-relaxed text-[var(--ink-body)]">
                              Ejecuta el barrido para evaluar las 192 combinaciones en el gemelo, con la misma demanda, y obtener la síntesis de Velum.
                            </p>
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
            3. LOS TRES ACTOS DEL NUDO (STAGGERED ARCHITECTURAL STAIRCASE)
           =================================================================== */}
        <section className="border-b border-[var(--hairline)] py-20 lg:py-24" id="actos">
          <div className="nud0-container">
            <span className="mb-7 inline-block rounded bg-[var(--indigo)]/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
              GEMELO A · B · C
            </span>
            <h2 className="mb-12 font-sans text-[36px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[48px] lg:text-[56px]">
              Los tres actos del nudo
            </h2>

            <div className="relative grid grid-cols-1 items-start gap-6 pb-8 lg:grid-cols-3">
              {/* ACT A */}
              <div className="flex justify-start">
                <article
                  onClick={() => goToAct("A", true)}
                  className="reveal-on-scroll pressable group w-full max-w-[356px] cursor-pointer rounded-[6px] bg-[var(--indigo)] p-7 text-white transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(76,92,200,0.3)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[28px] font-medium leading-none">A</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--indigo-bright)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <div className="mt-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-bright)]">
                    HOY · DEMANDA REAL
                  </div>
                  <p className="mt-4 text-[14px] leading-[1.55] text-[var(--indigo-bright)]">
                    {formatKmOrM(basePhase.kpis.maxQueueMeters)} de fila frente a El Cortijo en hora punta. La demanda no cambia: el cuello bloquea la caletera y atrasa al transporte público.
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                    <div>
                      <span className="block font-mono text-[13.5px] font-semibold tabular-nums text-white">
                        {formatMinSec(caleteraBase?.baseDelaySec ?? basePhase.kpis.avgDelaySec)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        Demora caletera
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[13.5px] font-semibold tabular-nums text-white">
                        {busesPerHour} buses/h
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        {busRoutesCount} recorridos Red
                      </span>
                    </div>
                  </div>
                </article>
              </div>

              {/* ACT B (staggered step) */}
              <div className="flex justify-start pl-4 sm:pl-6 lg:mt-[120px] lg:justify-center lg:pl-0">
                <article
                  onClick={() => goToAct("B", true)}
                  style={{ transitionDelay: "140ms" }}
                  className="reveal-on-scroll pressable group w-full max-w-[356px] cursor-pointer rounded-[6px] bg-[var(--indigo)] p-7 text-white transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(76,92,200,0.3)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[28px] font-medium leading-none">B</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--indigo-bright)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <div className="mt-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-bright)]">
                    LA OBRA · COSTO OCULTO
                  </div>
                  <p className="mt-4 text-[14px] leading-[1.55] text-[var(--indigo-bright)]">
                    El costo que nadie mide: horas-persona perdidas en la construcción.{" "}
                    {noRoadWork
                      ? "La opción que se ve ahora no hace obra vial: no cierra pistas ni pierde horas en la construcción."
                      : `Recuperarlas toma ${formatPaybackLabel(sim.payback.paybackMonthsRaw)} sin plan y ${formatPaybackLabel(sim.payback.paybackMonthsReinforced)} con plan de refuerzo.`}
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                    <div>
                      <span className="block font-mono text-[13.5px] font-semibold tabular-nums text-white">
                        {noRoadWork ? "Sin obra vial" : `−${workSavedPct}% h-p`}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        {noRoadWork ? "no cierra pistas" : `${rawLost.toLocaleString("es-CL")} → ${reinfLost.toLocaleString("es-CL")}`}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[13.5px] font-semibold tabular-nums text-white">
                        {trapLabel}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        Trampa sin pista
                      </span>
                    </div>
                  </div>
                </article>
              </div>

              {/* ACT C (staggered final step + subtle radial indigo glow) */}
              <div className="relative flex justify-start pl-8 sm:pl-12 lg:mt-[240px] lg:justify-end lg:pl-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-20 right-6 hidden h-[280px] w-[280px] rounded-full lg:block"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(223, 224, 251, 0.32) 0%, rgba(223, 224, 251, 0) 70%)",
                  }}
                />
                <article
                  onClick={() => goToAct("C", true)}
                  style={{ transitionDelay: "280ms" }}
                  className="reveal-on-scroll pressable group relative z-10 w-full max-w-[356px] cursor-pointer rounded-[6px] bg-[var(--indigo)] p-7 text-white transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(76,92,200,0.34)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[28px] font-medium leading-none">C</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--indigo-bright)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <div className="mt-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-bright)]">
                    LA DECISIÓN · CONTRATO SOCIAL
                  </div>
                  <p className="mt-4 text-[14px] leading-[1.55] text-[var(--indigo-bright)]">
                    {monthlySaved.toLocaleString("es-CL")} horas-persona ahorradas al mes tras la obra, según el gemelo con la misma demanda. El mismo gemelo sirve para cualquier cruce, corredor o acceso.
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                    <div>
                      <span className="block font-mono text-[13.5px] font-semibold tabular-nums text-white">
                        {Math.round(basePhase.kpis.avgDelaySec)} → {Math.round(postPhase.kpis.avgDelaySec)} s
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        Demora media red
                      </span>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1 font-mono text-[13.5px] font-semibold text-white">
                        {movedPost ? (
                          <ShieldAlert className="h-3.5 w-3.5 text-[#ff8c7a]" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--green)]" />
                        )}
                        {movedPost ? "SÍ" : "NO"}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9.5px] uppercase text-[var(--indigo-bright)]/85">
                        ¿Movió el taco?
                      </span>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            4. SECUENCIA Y OPTIMIZADOR DE 192 COMBINACIONES
           =================================================================== */}
        <section className="border-b border-[var(--hairline)] py-20 lg:py-24" id="secuencia">
          <div className="nud0-container">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[1.18fr_1fr] lg:gap-16">
              <div>
                <span className="mb-7 inline-block rounded bg-[var(--indigo)]/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                  SECUENCIA Y OPTIMIZADOR
                </span>
                <h2 className="mb-6 font-sans text-[36px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[48px] lg:text-[56px]">
                  192 combinaciones.
                  <br />
                  Elige una secuencia.
                </h2>
                <p className="max-w-[540px] text-[15.5px] leading-[1.6] text-[var(--ink-body)]">
                  El gemelo evalúa cada combinación con la misma demanda y la misma semilla. La bahía de camiones sola da casi todo el beneficio sin obra vial; el acceso directo sin pista de desaceleración traslada la fila a la troncal y queda descartado.
                </p>

                {/* Animated 3-Route Proportion Bar */}
                <div className="reveal-on-scroll mt-12">
                  <div
                    className="flex h-[46px] w-full overflow-hidden rounded-[6px] bg-[var(--hairline)]"
                    aria-label="Las tres rutas que compara el gemelo"
                  >
                    <div className="seq-seg h-full w-[34%] bg-[var(--indigo)]" />
                    <div
                      className="seq-seg h-full w-[33%] bg-[var(--amber)]"
                      style={{ transitionDelay: "120ms" }}
                    />
                    <div
                      className="seq-seg h-full w-[33%] bg-[var(--vermilion)]"
                      style={{ transitionDelay: "240ms" }}
                    />
                  </div>
                  <div className="mt-3.5 flex flex-wrap justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.04em] text-[var(--ink-body)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--indigo)]" />
                      Solo bahía de camiones
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--amber)]" />
                      Bahía + acceso en secuencia
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--vermilion)]" />
                      Todo junto
                    </span>
                  </div>
                </div>

                {/* Live Interactive CTM Sequence Chart */}
                {sequenceData && (
                  <div className="reveal-on-scroll mt-8">
                    <SequenceChart data={sequenceData} loading={isSimulating} compact />
                  </div>
                )}
              </div>

              {/* Right Column: Big 192 Counter + Eligibility Card */}
              <div className="flex flex-col items-start">
                <div className="font-sans text-[64px] font-extrabold leading-none tracking-[-0.045em] tabular-nums text-[var(--ink)] sm:text-[86px]">
                  192
                </div>
                <div className="mt-3 text-[14px] text-[var(--ink-body)]">
                  combinaciones evaluadas · se descartan las que mueven el taco
                </div>

                <div className="reveal-on-scroll mt-10 flex w-full max-w-[380px] flex-col gap-5 rounded-[12px] border border-[var(--hairline-mid)] bg-[var(--diagram-bg)] p-6">
                  <div>
                    <span className="mb-1.5 block font-mono text-[10.5px] text-[var(--ink-body)]">
                      Bahía de camiones primero (sin cierre vial)
                    </span>
                    <div className="flex h-11 items-center justify-between rounded-[6px] bg-[var(--indigo)] px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-white">
                      <span>VÁLIDO · SIN CERRAR PISTAS</span>
                      <span className="h-2 w-2 rounded-full bg-[var(--green)]" aria-hidden="true" />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block font-mono text-[10.5px] text-[var(--ink-body)]">
                      Acceso directo + plan de refuerzo en secuencia
                    </span>
                    <div className="flex h-11 items-center justify-between rounded-[6px] border border-[var(--indigo-light)]/35 bg-[var(--indigo)]/20 px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--indigo-bright)]">
                      <span>SECUENCIA · RECUPERA HORAS EN {formatPaybackLabel(sim.payback.paybackMonthsReinforced).toUpperCase()}</span>
                      <span className="h-2 w-2 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block font-mono text-[10.5px] text-[var(--ink-body)]">
                      Acceso directo sin pista de desaceleración
                    </span>
                    <div className="flex h-11 items-center justify-between rounded-[6px] border border-dashed border-[var(--amber)] px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#ff8c7a]">
                      <span>DESCARTADO · MUEVE EL TACO</span>
                      <span className="h-2 w-2 rounded-full bg-[var(--vermilion)]" aria-hidden="true" />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowDetails(true);
                      setDetailTab("optimizer");
                      void handleRunOptimizer();
                      document.getElementById("gemelo")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="pressable mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[7px] border border-[var(--hairline-strong)] bg-[var(--side-lane)] font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink)] hover:border-[var(--indigo-light)] hover:bg-[var(--indigo)]/15"
                  >
                    <Zap className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
                    <span>Explorar frente de Pareto y robustez</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            5. EVIDENCIA CON FUENTE PÚBLICA (ARCHITECTURAL LEDGER)
           =================================================================== */}
        <section className="dotted-guide-wrap border-b border-[var(--hairline)] py-20 lg:py-24" id="evidencia">
          <div className="nud0-container">
            <span className="mb-7 inline-block rounded bg-[var(--indigo)]/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
              EVIDENCIA CON FUENTE PÚBLICA
            </span>
            <h2 className="mb-12 font-sans text-[36px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[48px] lg:text-[56px]">
              Cada cifra, con su fuente.
            </h2>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 lg:gap-10">
              {evidenceItems.map((item, idx) => (
                <article
                  key={item.title}
                  style={{ transitionDelay: `${(idx % 3) * 80}ms` }}
                  className="evidence-item reveal-on-scroll group border-l border-[var(--hairline-strong)] py-5 pl-6 transition-colors duration-200 hover:border-l-[var(--indigo-light)]"
                >
                  <h3 className="mb-4 text-[16px] font-semibold leading-snug text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <div className="ledger-row flex items-baseline justify-between gap-3 pb-2.5">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                      {item.label}
                    </span>
                    <span className="text-right text-[15.5px] font-bold tabular-nums text-[var(--ink)] transition-colors duration-200 group-hover:text-[var(--indigo-light)]">
                      {item.value}
                    </span>
                  </div>
                  <div className="mt-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.03em] text-[var(--ink-muted)]">
                    {item.auth}
                  </div>
                  <span className="mt-3.5 inline-block rounded bg-[var(--hairline)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-body)]">
                    {item.chip}
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================
            6. CONTROL EN VIVO PARA JUECES (/juez VÍA QR + PHONE MOCKUP)
           =================================================================== */}
        <section className="dotted-guide-wrap overflow-hidden border-b border-[var(--hairline)] pt-20 lg:pt-24" id="juez">
          <div className="nud0-container">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[300px_1fr] lg:gap-16">
              {/* Left: Sculpted Hardware iPhone Frame */}
              <div className="flex h-[430px] justify-center overflow-hidden">
                <div
                  className="reveal-phone w-[292px] shrink-0 rounded-[38px] border-2 border-[var(--ink-muted)] bg-[var(--map-well)] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
                  style={{ aspectRatio: "390 / 844" }}
                  aria-label="Vista móvil /juez de controles en vivo"
                >
                  <div className="flex h-full w-full flex-col overflow-hidden rounded-[30px] border-t-2 border-[var(--indigo-light)] bg-[var(--side-lane)] px-4 pb-6 pt-3.5">
                    <div className="mb-5 flex items-center justify-between font-mono text-[10px] text-[var(--ink)]">
                      <span>9:41</span>
                      <span className="rounded bg-[var(--map-well)] px-2 py-0.5 text-[9px] text-[var(--green)]">
                        ● {remoteSession?.sessionId ?? "EN VIVO"}
                      </span>
                    </div>

                    <div className="text-center text-[15px] font-bold text-[var(--ink)]">
                      Tú decides
                    </div>
                    <div className="mb-4 mt-1 text-center text-[11px] leading-snug text-[var(--ink-body)]">
                      Prioriza lo que más importa para la ciudad
                    </div>

                    <div className="mb-4 flex items-center justify-between rounded-[8px] bg-[var(--map-well)]/80 px-3 py-2.5">
                      <span className="font-mono text-[10px] uppercase text-[var(--ink-body)]">
                        Sincronizar pantalla
                      </span>
                      <button
                        type="button"
                        onClick={() => setPhoneSyncOn((s) => !s)}
                        aria-pressed={phoneSyncOn}
                        aria-label="Sincronizar pantalla grande"
                        className={`relative h-6 w-11 rounded-full border transition-colors duration-200 ${
                          phoneSyncOn
                            ? "border-[var(--indigo-light)] bg-[var(--indigo)]"
                            : "border-[var(--hairline-strong)] bg-[var(--hairline)]"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-transform duration-200 ${
                            phoneSyncOn ? "left-[22px]" : "left-0.5"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-col">
                      {(
                        [
                          { id: "Menos taco" as PhonePriority, tag: "Prioridad 1" },
                          { id: "Menos plata" as PhonePriority, tag: "Prioridad 2" },
                          { id: "Menos molestia en la obra" as PhonePriority, tag: "Prioridad 3" },
                        ] as const
                      ).map((row) => {
                        const selected = phonePriority === row.id;
                        return (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => handlePhonePreviewSelect(row.id)}
                            className="flex w-full items-center justify-between border-t border-[var(--hairline)] px-1 py-3.5 text-left text-[12px] text-[var(--ink)] transition-colors hover:bg-white/[0.03]"
                          >
                            <span className="font-medium">{row.id}</span>
                            <span
                              className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                selected
                                  ? "bg-[var(--indigo)] text-white"
                                  : "bg-[var(--indigo)]/25 text-[var(--indigo-light)]"
                              }`}
                            >
                              {row.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Copy + Real Operator Actions */}
              <div className="pb-20 lg:pb-24">
                <span className="mb-7 inline-block rounded bg-[var(--indigo)]/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                  CONTROL EN VIVO PARA JUECES
                </span>
                <h2 className="mb-6 font-sans text-[36px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[48px] lg:text-[56px]">
                  El juez decide.
                  <br />
                  El gemelo responde.
                </h2>
                <p className="max-w-[580px] text-[15.5px] leading-[1.6] text-[var(--ink-body)]">
                  Escanea el QR desde tu celular. Elige qué pesa más — menos taco, menos plata o menos molestia durante la obra — y el optimizador revisa las 192 combinaciones ya evaluadas en el gemelo, descarta las que mueven el taco y muestra la ganadora en la pantalla grande.
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleOpenQr}
                    className="pressable inline-flex h-[46px] items-center gap-2 rounded-[8px] border border-[var(--indigo-light)] bg-[var(--indigo)]/20 px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:bg-[var(--indigo)] hover:text-white"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Activar Modo Juez</span>
                  </button>

                  <a
                    href={remoteSession?.sessionId ? `/juez?s=${encodeURIComponent(remoteSession.sessionId)}` : "/juez"}
                    className="pressable inline-flex h-[46px] items-center gap-2 rounded-[8px] border border-[var(--hairline-mid)] px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--indigo-light)] hover:bg-white/[0.03]"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>Abrir /juez</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="pressable inline-flex h-[46px] items-center gap-2 rounded-[8px] border border-[var(--hairline-mid)] px-4 font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--hairline-strong)] hover:bg-white/[0.03]"
                  >
                    {copiedSummary ? (
                      <Check className="h-4 w-4 text-[var(--green)]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedSummary ? "Resumen copiado" : "Copiar resumen"}</span>
                  </button>
                </div>

                <div className="mt-4 min-h-[20px] font-mono text-[11px] text-[var(--indigo-light)]" aria-live="polite">
                  {judgeFeedback}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            7. FULL-BLEED VERMILION HEAT SOCIAL BAND ("¿Y PARA LA GENTE?")
           =================================================================== */}
        <section
          id="social"
          className="w-full px-6 py-24 text-center"
          style={{
            background: "linear-gradient(135deg, var(--orange-heat) 0%, var(--vermilion) 100%)",
          }}
        >
          <div className="mx-auto flex max-w-[780px] flex-col items-center">
            <button
              type="button"
              onClick={handleOpenQr}
              className="pressable inline-flex items-center gap-4 rounded-[10px] border border-[#0e0e12]/25 bg-[#0e0e12]/15 py-2.5 pl-2.5 pr-5 text-left transition-colors hover:bg-[#0e0e12]/25"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-[6px] bg-[#0e0e12] text-[#f7f7f9]">
                <QrCode className="h-12 w-12" />
              </span>
              <span className="font-mono text-[11px] font-bold uppercase leading-[1.45] tracking-[0.06em] text-[#0e0e12]">
                QR JUEZ
                <br />
                /JUEZ EN VIVO
                <br />
                <span className="opacity-75">CLICK PARA ESCANEAR</span>
              </span>
            </button>

            <h2 className="mt-8 font-sans text-[44px] font-extrabold leading-[1.02] tracking-[-0.04em] text-white sm:text-[64px]">
              ¿Y para la gente?
            </h2>

            <p className="mt-5 max-w-[600px] text-[16px] font-medium leading-[1.6] text-[#0e0e12]/90">
              Menos horas perdidas en el taco. {monthlySaved.toLocaleString("es-CL")} horas-persona ahorradas al mes, demora media de{" "}
              {Math.round(basePhase.kpis.avgDelaySec)} s a {Math.round(postPhase.kpis.avgDelaySec)} s y{" "}
              alivio para los {busesPerHour} buses/h de Red Movilidad que hoy quedan atrapados frente a El Cortijo. Según el gemelo, con la misma demanda; valor social del tiempo ${Math.round(vstClp).toLocaleString("es-CL")} CLP/h-persona (MDSF 2026), tiempo de la gente, no plata que alguien recibe.
            </p>

            {/* 3 Clean Dark Impact Pills inside the Vermilion Band */}
            <div className="mt-9 grid w-full max-w-[660px] grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[8px] bg-[#0e0e12] px-4 py-4 text-left">
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#a8a8b2]">
                  AHORRO MENSUAL
                </div>
                <div className="mt-1 font-sans text-[26px] font-extrabold tabular-nums text-[#35c98a]">
                  {monthlySaved.toLocaleString("es-CL")} h-p
                </div>
              </div>
              <div className="rounded-[8px] bg-[#0e0e12] px-4 py-4 text-left">
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#a8a8b2]">
                  DEMORA MEDIA RED
                </div>
                <div className="mt-1 font-sans text-[26px] font-extrabold tabular-nums text-[#f7f7f9]">
                  {Math.round(basePhase.kpis.avgDelaySec)} → {Math.round(postPhase.kpis.avgDelaySec)} s
                </div>
              </div>
              <div className="rounded-[8px] bg-[#0e0e12] px-4 py-4 text-left">
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#a8a8b2]">
                  {noRoadWork ? "OBRA VIAL" : "RECUPERA HORAS DE OBRA"}
                </div>
                <div className="mt-1 font-sans text-[26px] font-extrabold tabular-nums text-[#8893e8]">
                  {recoveryLabel}
                </div>
              </div>
            </div>

            <a
              href="#gemelo"
              className="pressable group mt-12 inline-flex items-center gap-2 rounded-[8px] bg-[#17171c] px-6 py-3.5 font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-white hover:bg-[#0e0e12]"
            >
              <span>Operar gemelo</span>
              <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </section>

        {/* ===================================================================
            8. EDITORIAL CLOSE
           =================================================================== */}
        <section className="px-6 py-24 text-center">
          <p className="mx-auto max-w-[820px] text-[16px] leading-[1.7] text-[var(--ink-body)]">
            El nudo de Vespucio Norte no se resuelve con una obra aislada. Se resuelve con una secuencia, con evidencia verificable y con un acuerdo claro entre el Estado, la concesionaria y la comunidad.
          </p>
          <p className="mx-auto mt-5 max-w-[820px] text-[15px] leading-[1.7] text-[var(--ink-muted)]">
            El mismo gemelo sirve para cualquier cruce, corredor o acceso: cambian la red (OpenStreetMap), la demanda y el menú de
            obras; el motor, la auditoría anti-traslado y el optimizador son los mismos. Por ahora solo El Cortijo está modelado.
          </p>
          <div className="mt-10 font-mono text-[12px] text-[var(--ink-muted)]">
            nud0 · Hack Infra Futuro 2026 · Track 02 Digital Twins (Patagónica)
          </div>
        </section>
      </main>

      {/* =====================================================================
          9. ARCHITECTURAL 4-COLUMN FOOTER
         ===================================================================== */}
      <footer className="no-print border-t border-[var(--hairline-strong)] py-16">
        <div className="nud0-container">
          <div className="grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-[2.4fr_1fr_1fr_auto]">
            <div>
              <a href="#top" className="inline-flex">
                <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
              </a>
              <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-[var(--ink-muted)]">
                Gemelo digital para cualquier nudo con congestión. Caso piloto: El Cortijo / Vespucio Norte.
              </p>
            </div>

            <div className="flex flex-col gap-3 text-[14px] text-[var(--ink-body)]">
              <a href="#gemelo" className="transition-colors hover:text-[var(--ink)]">
                Gemelo A · B · C
              </a>
              <a href="#secuencia" className="transition-colors hover:text-[var(--ink)]">
                Secuencia
              </a>
            </div>

            <div className="flex flex-col gap-3 text-[14px] text-[var(--ink-body)]">
              <a href="#evidencia" className="transition-colors hover:text-[var(--ink)]">
                Evidencia
              </a>
              <a href="#juez" className="transition-colors hover:text-[var(--ink)]">
                Modo Juez
              </a>
            </div>

            <div className="flex flex-col gap-3 text-[14px] text-[var(--ink-body)]">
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

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--hairline)] pt-6 text-center text-[13px] text-[var(--ink-muted)] lg:flex-row lg:text-left">
            <span>Caso piloto: El Cortijo / Vespucio Norte, Santiago</span>
            <span>
              Cifras según el gemelo, con la misma demanda y semilla reproducible. Costos por validar.
            </span>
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
