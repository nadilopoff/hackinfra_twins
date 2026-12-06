"use client";

// Velum, el agente ingeniero (CLAUDE.md 7.2): Velum propone planes de obra y el gemelo los evalúa.
// Las cifras de cada tarjeta salen del motor (optimize.evaluate en el backend); Velum solo aporta el plan y la razón.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Bot,
  Building2,
  Car,
  Check,
  Coins,
  Cpu,
  HardHat,
  Layers,
  Moon,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { Nud0Logo } from "@/components/Nud0Logo";
import { SpotlightCard } from "@/components/presentacion/ui/SpotlightCard";
import { useHydratedReducedMotion } from "@/components/presentacion/useHydratedReducedMotion";
import { getApiBaseUrl } from "@/lib/api";
import { fmtInt, fmtPct } from "@/lib/remote";

type Objective = "taco" | "plata" | "obra";

interface AgentMetrics {
  postDelayDeltaPct: number;
  worksDelayDeltaPct: number;
  moved: boolean;
  paybackMonths: number;
  totalCostMClp: number;
}

interface AgentPlan {
  label: string;
  construction: Record<string, number | boolean>;
  metrics: AgentMetrics;
  reason?: string;
  improvesBest?: boolean;
  beatsGrid?: boolean;
  round?: number;
  source?: "velum" | "grilla";
  fullLabel?: string;
}

interface AgentRound {
  round: number;
  plans: AgentPlan[];
  discarded: { raw: unknown; why: string }[];
  error?: string;
}

interface AgentResult {
  objective: Objective;
  objectiveLabel: string;
  needAccess: boolean;
  mall: boolean;
  status: "ok" | "partial" | "no_works" | "velum_unavailable" | "no_solution";
  note?: string | null;
  design?: { label: string };
  grid: AgentPlan | null;
  best: AgentPlan | null;
  rounds: AgentRound[];
  improved: boolean;
  improvement: { metric: string; label: string; unit: string; grid: number; agent: number; delta: number } | null;
  evaluatedByTwin: number;
  gridEvaluated: number;
  conclusion: string;
  conclusionSource: "velum" | "plantilla";
  fromCache?: boolean;
  generatedAt?: string;
  elapsedSec?: number;
}

type Origin = "api" | "cache" | "respaldo";

const OBJECTIVES: { id: Objective; title: string; hint: string; icon: LucideIcon }[] = [
  { id: "taco", title: "Menos taco", hint: "Pasar más rápido", icon: Car },
  { id: "plata", title: "Menos plata", hint: "Menor costo viable", icon: Coins },
  { id: "obra", title: "Menos molestia en obra", hint: "Cuidar el tráfico en faena", icon: HardHat },
];

const ALLOWED_PARAMS = [
  "Faena nocturna",
  "Camiones 0–60%",
  "Desvío temporal",
  "Semáforos",
  "1–2 pistas",
  "4–12 meses",
];

const STEP_MS = 520;
const EASE = [0.22, 1, 0.36, 1] as const;

function mockName(o: Objective, access: boolean, mall: boolean) {
  return `/mock/agent/${o}-${access ? "acceso" : "sin-acceso"}-${mall ? "mall" : "hoy"}.json`;
}

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 65000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

const fmtPct1 = (x: number) =>
  `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;
const fmtPts = (x: number) => `${x.toLocaleString("es-CL", { maximumFractionDigits: 1 })}`;

/* ============================================================================
   ANIMATED CLOSED-LOOP ARCHITECTURE DIAGRAM (Velum ⇄ Motor físico)
   ============================================================================ */
function VelumLoopVisual({
  busy,
  done,
  improved,
  evaluatedCount,
}: {
  busy: boolean;
  done: boolean;
  improved: boolean;
  evaluatedCount: number;
}) {
  const reduce = useHydratedReducedMotion();
  const loopStatus = busy
    ? "Iterando rondas en vivo…"
    : done
      ? improved
        ? `Superó la grilla (${evaluatedCount} planes)`
        : `Grilla confirmada (${evaluatedCount} planes)`
      : "Ciclo cerrado · 3 rondas × 4 planes";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--hairline-mid)] bg-[var(--diagram-bg)] p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
          <span
            className={`h-2 w-2 rounded-full ${
              busy ? "live-dot-pulse bg-[var(--amber)]" : done && improved ? "bg-[var(--green)]" : "bg-[var(--indigo-light)]"
            }`}
          />
          Arquitectura verificada
        </span>
        <span className="font-mono text-[10px] text-[var(--ink-muted)]">{loopStatus}</span>
      </div>

      {/* Interactive SVG schematic */}
      <svg viewBox="0 0 468 156" className="w-full" role="img" aria-label="Ciclo cerrado: 192 grilla, Velum propone, Motor físico simula, Veredicto verificado">
        <defs>
          <linearGradient id="velum-flow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--indigo-light)" />
            <stop offset="100%" stopColor="var(--green)" />
          </linearGradient>
        </defs>

        {/* Flow connectors */}
        <path d="M98 78 L142 78" stroke="var(--hairline-strong)" strokeWidth="2" strokeDasharray="4 4" fill="none" />
        {/* Upper loop: Velum -> Motor físico */}
        <path
          id="loop-top"
          d="M206 46 C238 14, 286 14, 318 46"
          stroke="var(--indigo-light)"
          strokeWidth="2.4"
          fill="none"
          opacity={busy ? 1 : 0.75}
        />
        {/* Lower feedback loop: Motor físico -> Velum */}
        <path
          id="loop-bottom"
          d="M318 110 C286 142, 238 142, 206 110"
          stroke="var(--green)"
          strokeWidth="2.4"
          fill="none"
          opacity={busy ? 1 : 0.75}
        />
        {/* Output arrow */}
        <path d="M376 78 L404 78" stroke="url(#velum-flow-grad)" strokeWidth="2.4" fill="none" />
        <polygon points="402,73 411,78 402,83" fill="var(--green)" />

        {/* Animated data packets */}
        {!reduce && (
          <>
            <circle r="4" fill="var(--indigo-light)">
              <animateMotion dur={busy ? "1.2s" : "2.6s"} repeatCount="indefinite" path="M206 46 C238 14, 286 14, 318 46" />
            </circle>
            <circle r="4" fill="var(--green)">
              <animateMotion dur={busy ? "1.2s" : "2.6s"} repeatCount="indefinite" begin="-0.9s" path="M318 110 C286 142, 238 142, 206 110" />
            </circle>
          </>
        )}

        {/* Labels on arcs */}
        <text x="262" y="18" textAnchor="middle" fill="var(--indigo-light)" fontSize="9.5" fontFamily="monospace" fontWeight="600">
          PROPONE PLAN
        </text>
        <text x="262" y="148" textAnchor="middle" fill="var(--green)" fontSize="9.5" fontFamily="monospace" fontWeight="600">
          CIFRAS REALES
        </text>

        {/* Node 1: 192 Grilla */}
        <rect x="8" y="48" width="90" height="60" rx="12" fill="var(--side-lane)" stroke="var(--hairline-mid)" strokeWidth="1.5" />
        <text x="53" y="75" textAnchor="middle" fill="var(--ink)" fontSize="15" fontWeight="800" fontFamily="sans-serif">
          192
        </text>
        <text x="53" y="93" textAnchor="middle" fill="var(--ink-muted)" fontSize="9.5" fontFamily="monospace">
          GRILLA BASE
        </text>

        {/* Node 2: Velum AI */}
        <rect
          x="142"
          y="42"
          width="94"
          height="72"
          rx="14"
          fill="var(--side-lane)"
          stroke={busy ? "var(--indigo-light)" : "var(--indigo)"}
          strokeWidth={busy ? "2.4" : "1.8"}
        />
        <text x="189" y="73" textAnchor="middle" fill="var(--ink)" fontSize="13.5" fontWeight="800" fontFamily="sans-serif">
          Velum AI
        </text>
        <text x="189" y="91" textAnchor="middle" fill="var(--indigo-light)" fontSize="9" fontFamily="monospace">
          3 RONDAS × 4
        </text>

        {/* Node 3: Motor físico (extra horizontal padding so text never touches border on mobile) */}
        <rect
          x="278"
          y="42"
          width="98"
          height="72"
          rx="14"
          fill="var(--side-lane)"
          stroke="var(--green)"
          strokeWidth="1.8"
        />
        <text x="327" y="73" textAnchor="middle" fill="var(--ink)" fontSize="12.5" fontWeight="800" fontFamily="sans-serif">
          Motor físico
        </text>
        <text x="327" y="91" textAnchor="middle" fill="var(--green)" fontSize="9" fontFamily="monospace">
          SIMULA TRÁFICO
        </text>

        {/* Node 4: Veredicto */}
        <circle
          cx="436"
          cy="78"
          r="24"
          fill={done && improved ? "var(--green)" : "var(--side-lane)"}
          stroke={done && improved ? "var(--green)" : "var(--hairline-strong)"}
          strokeWidth="2"
        />
        {done ? (
          <text
            x="436"
            y="82"
            textAnchor="middle"
            fill={improved ? "#0b0b0f" : "var(--ink)"}
            fontSize="11.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            {improved ? "MEJOR" : "OK"}
          </text>
        ) : (
          <path
            d="M427 78.5 L433 84.5 L445 72"
            fill="none"
            stroke="var(--green)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

/* ============================================================================
   VISUAL COMPARISON CHART (Grilla vs Velum)
   ============================================================================ */
function GridVsVelumChart({ grid, best }: { grid: AgentPlan; best: AgentPlan }) {
  const reduce = useHydratedReducedMotion();
  const maxWorks = Math.max(Math.abs(grid.metrics.worksDelayDeltaPct), Math.abs(best.metrics.worksDelayDeltaPct), 25);
  const gridWorksPct = Math.min(100, Math.max(8, (Math.max(0, grid.metrics.worksDelayDeltaPct) / maxWorks) * 100));
  const bestWorksPct = Math.min(100, Math.max(8, (Math.max(0, best.metrics.worksDelayDeltaPct) / maxWorks) * 100));

  return (
    <div className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--diagram-bg)] p-4">
      <div className="mb-3 flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
        <span>Comparación visual · Impacto durante la obra</span>
        <span className="text-[var(--green)]">Menor barra = mejor</span>
      </div>
      <div className="space-y-3">
        <div>
          <div className="mb-1 flex justify-between text-[12px]">
            <span className="text-[var(--ink-body)]">Mejor de las 192 combinaciones (Grilla)</span>
            <span className="font-mono font-bold tabular-nums text-[var(--amber)]">
              {fmtPct(grid.metrics.worksDelayDeltaPct)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
            <motion.div
              className="h-full rounded-full bg-[var(--amber)]"
              initial={{ width: reduce ? `${gridWorksPct}%` : "0%" }}
              animate={{ width: `${gridWorksPct}%` }}
              transition={{ duration: 0.7, ease: EASE }}
            />
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[12px]">
            <span className="font-semibold text-[var(--ink)]">Mejor plan de Velum</span>
            <span className="font-mono font-bold tabular-nums text-[var(--green)]">
              {fmtPct(best.metrics.worksDelayDeltaPct)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
            <motion.div
              className="h-full rounded-full bg-[var(--green)]"
              initial={{ width: reduce ? `${bestWorksPct}%` : "0%" }}
              animate={{ width: `${bestWorksPct}%` }}
              transition={{ duration: 0.85, delay: 0.12, ease: EASE }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Toggle({
  on,
  onChange,
  icon: Icon,
  title,
  hint,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-3.5 px-4 py-3 text-left"
    >
      <span className="flex min-w-0 items-start gap-3">
        <Icon size={17} className={`mt-0.5 shrink-0 transition-colors ${on ? "text-[var(--indigo-light)]" : "text-[var(--ink-muted)]"}`} />
        <span className="min-w-0">
          <span className="block text-[13.5px] font-semibold leading-snug text-[var(--ink)]">{title}</span>
          <span className="mt-0.5 block font-mono text-[10px] leading-snug text-[var(--ink-muted)]">{hint}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-[24px] w-[44px] shrink-0 rounded-full border transition-colors duration-200 ${
          on ? "border-[var(--indigo-light)] bg-[var(--indigo)]" : "border-[var(--hairline-strong)] bg-[var(--map-well)]"
        }`}
      >
        <span
          className={`absolute left-[2px] top-[2px] h-[18px] w-[18px] rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            on ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone: "good" | "bad" | "warn" | "neutral" }) {
  const c =
    tone === "good"
      ? "text-[var(--green)]"
      : tone === "bad"
        ? "text-[var(--vermilion)]"
        : tone === "warn"
          ? "text-[var(--amber)]"
          : "text-[var(--ink)]";
  return (
    <div className="min-w-0 rounded-lg border border-[var(--hairline)] bg-[var(--map-well)] px-2.5 py-2">
      <div className="font-mono text-[9.5px] font-semibold uppercase leading-tight tracking-[0.04em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className={`mt-1 font-mono text-[14px] font-bold tabular-nums ${c}`}>{value}</div>
    </div>
  );
}

function TwinMetrics({ m }: { m: AgentMetrics }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      <Metric label="Atraso final / veh" value={fmtPct(m.postDelayDeltaPct)} tone={m.postDelayDeltaPct < 0 ? "good" : "bad"} />
      <Metric
        label="Durante la obra (vs hoy, punta)"
        value={fmtPct(m.worksDelayDeltaPct)}
        tone={m.worksDelayDeltaPct <= 0 ? "good" : m.worksDelayDeltaPct > 50 ? "bad" : "warn"}
      />
      <Metric label="¿Mueve el taco?" value={m.moved ? "Sí" : "No"} tone={m.moved ? "bad" : "good"} />
      <Metric label="Costo est. (MM)" value={`${fmtInt(m.totalCostMClp)} MM`} tone="neutral" />
    </div>
  );
}

function PlanCard({ p, index, isBest, sameAs }: { p: AgentPlan; index: number; isBest: boolean; sameAs?: string }) {
  return (
    <article
      className={`animate-surface-enter rounded-xl border p-4 ${
        isBest ? "border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.06)]" : "border-[var(--hairline-mid)] bg-[var(--side-lane)]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
            Plan {index}
          </div>
          <h4 className="mt-1 text-[14.5px] font-semibold leading-snug text-[var(--ink)]">{p.label}</h4>
        </div>
        {p.improvesBest && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[rgb(var(--green-rgb)/0.15)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-[var(--green)]">
            <Sparkles size={11} />
            Nuevo mejor
          </span>
        )}
      </div>
      {p.reason && (
        <p className="mt-2.5 flex gap-2 text-[13px] leading-[1.48] text-[var(--ink-body)]">
          <Bot size={14} className="mt-[3px] shrink-0 text-[var(--indigo-light)]" />
          <span>
            <span className="font-semibold text-[var(--ink)]">Velum: </span>
            {p.reason}
          </span>
        </p>
      )}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          <Cpu size={11} />
          Evaluación del gemelo
        </div>
        <TwinMetrics m={p.metrics} />
        {sameAs && (
          <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-[#8a8a96]">
            Mismas cifras que {sameAs}: según el gemelo, este cambio de plan no mueve la demora ni el costo.
          </p>
        )}
      </div>
    </article>
  );
}

export function VelumEngineerPanel() {
  const [objective, setObjective] = useState<Objective>("obra");
  const [needAccess, setNeedAccess] = useState(true);
  const [mall, setMall] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AgentResult | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [lightTheme, setLightTheme] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const verdictRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    setLightTheme(document.documentElement.dataset.projector === "true");
  }, []);

  const toggleTheme = () => {
    setLightTheme((prev) => {
      const next = !prev;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.projector = next ? "true" : "false";
      }
      return next;
    });
  };

  const flat = useMemo(
    () => (result?.rounds ?? []).flatMap((r) => r.plans.map((p) => ({ ...p, round: r.round }))),
    [result]
  );
  const totalSteps = useMemo(
    () => (result ? 1 + (result.rounds?.length ?? 0) + flat.length + 1 : 0),
    [result, flat.length]
  );
  const done = result !== null && revealed >= totalSteps;

  useEffect(() => {
    if (!result) return;
    let reduced = false;
    try {
      reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      /* sin matchMedia */
    }
    if (reduced) {
      setRevealed(totalSteps);
      return;
    }
    setRevealed(1);
    timer.current = setInterval(() => {
      setRevealed((n) => {
        if (n + 1 >= totalSteps && timer.current) clearInterval(timer.current);
        return n + 1;
      });
    }, STEP_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [result, totalSteps]);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    setRevealed(0);
    const body = JSON.stringify({ objective, needAccess, mall });
    try {
      // 12 s: si la API está colgada (wifi que no responde), cae rápido al respaldo local.
      const r = await fetchJson<AgentResult>(
        `${getApiBaseUrl()}/api/agent/engineer`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body },
        12000,
      );
      setResult(r);
      setOrigin(r.fromCache ? "cache" : "api");
    } catch {
      try {
        const r = await fetchJson<AgentResult>(mockName(objective, needAccess, mall), undefined, 8000);
        setResult(r);
        setOrigin("respaldo");
      } catch {
        setError(
          "La API no respondió y esta combinación no está pre-generada. Prueba sin el mall o vuelve a intentar con la API encendida."
        );
      }
    } finally {
      setBusy(false);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }, [objective, needAccess, mall]);

  let step = 1;
  const roundSteps = (result?.rounds ?? []).map((r) => {
    const header = step++;
    const plans = r.plans.map(() => step++);
    return { header, plans };
  });
  const verdictStep = step;

  // Planes con cifras idénticas a uno anterior (p. ej. solo cambia el plazo): se rotulan, no parecen vueltas en círculo.
  const sameAs: Record<string, string> = {};
  {
    const seen: Record<string, string> = {};
    const key = (m: AgentMetrics) => `${m.postDelayDeltaPct}|${m.worksDelayDeltaPct}|${m.moved}|${m.totalCostMClp}`;
    if (result?.grid) seen[key(result.grid.metrics)] = "la grilla";
    for (const r of result?.rounds ?? []) {
      r.plans.forEach((p, pi) => {
        const k = key(p.metrics);
        if (seen[k]) sameAs[`${r.round}-${pi}`] = seen[k];
        else seen[k] = `R${r.round} · Plan ${pi + 1}`;
      });
    }
  }

  useEffect(() => {
    if (done && result?.grid && result?.best) {
      const id = setTimeout(() => verdictRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
      return () => clearTimeout(id);
    }
  }, [done, result]);

  return (
    <div className="min-h-[100dvh] bg-[var(--canvas)] text-[var(--ink)]">
      <header className="glass-chrome sticky top-0 z-40 border-b border-[var(--hairline)]">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="/" className="flex items-center gap-3" aria-label="Volver al gemelo">
            <Nud0Logo tone={lightTheme ? "light" : "dark"} size="sm" />
          </a>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:text-[var(--ink)]"
              aria-label={lightTheme ? "Cambiar a tema oscuro" : "Cambiar a tema claro"}
              title={lightTheme ? "Tema oscuro" : "Tema claro"}
            >
              {lightTheme ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <a
              href="/"
              className="pressable inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3.5 font-mono text-[11px] font-semibold tracking-[0.03em] text-[var(--ink-body)] hover:border-[var(--indigo-light)] hover:text-[var(--ink)]"
            >
              <ArrowLeft size={13} />
              <span>Volver al gemelo</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-4 pb-14 pt-7 sm:px-6">
        {/* TOP VISUAL SPLIT HERO — Direct phrases + Live Architecture Visual */}
        <div className="grid items-center gap-6 lg:grid-cols-[1.08fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
              <Bot size={12} />
              Agente ingeniero · Velum (Inkling 2 Mini)
            </span>

            <h1 className="mt-3 text-[34px] font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--ink)] sm:text-[44px]">
              Velum, el agente ingeniero
            </h1>

            {/* Direct scannable phrases instead of dense prose */}
            <ul className="mt-4 space-y-2 text-[14.5px] text-[var(--ink-body)]">
              <li className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 shrink-0 text-[var(--indigo-light)]" />
                <span>
                  <strong className="font-semibold text-[var(--ink)]">Base:</strong> parte de la mejor de las 192 combinaciones.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--indigo-light)]" />
                <span>
                  <strong className="font-semibold text-[var(--ink)]">Itera:</strong> propone 3 rondas de planes de obra.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--green)]" />
                <span>
                  <strong className="font-semibold text-[var(--green)]">Verifica:</strong> el gemelo calcula cada cifra, nunca el LLM.
                </span>
              </li>
            </ul>
          </div>

          <VelumLoopVisual
            busy={busy}
            done={done}
            improved={Boolean(result?.improved)}
            evaluatedCount={result?.evaluatedByTwin ?? 0}
          />
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[336px_1fr]">
          {/* Controles */}
          <section className="space-y-4 lg:sticky lg:top-[72px] lg:self-start">
            <div>
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                1 · Prioridad
              </div>
              <div className="space-y-2">
                {OBJECTIVES.map((o) => {
                  const Icon = o.icon;
                  const sel = objective === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setObjective(o.id)}
                      aria-pressed={sel}
                      className={`pressable flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        sel
                          ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white shadow-[0_10px_24px_rgba(76,92,200,0.28)]"
                          : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            sel ? "bg-white/15 text-white" : "bg-[var(--map-well)] text-[var(--indigo-light)]"
                          }`}
                        >
                          <Icon size={17} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-bold leading-snug">{o.title}</span>
                          <span className={`block text-[11.5px] leading-snug ${sel ? "text-[var(--indigo-bright)]" : "text-[var(--ink-body)]"}`}>
                            {o.hint}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                2 · Condiciones
              </div>
              <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                <Toggle
                  on={needAccess}
                  onChange={setNeedAccess}
                  icon={Building2}
                  title="Acceso directo Vespucio"
                  hint="Acceso + pista + bahía"
                />
                <Toggle on={mall} onChange={setMall} icon={ShoppingBag} title="Mall abierto" hint="+25% autos en punta" />
              </div>
            </div>

            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--indigo)] px-4 font-mono text-[12px] font-bold uppercase tracking-[0.05em] text-white shadow-[0_10px_28px_rgba(76,92,200,0.3)] hover:bg-[var(--indigo-hover)] disabled:opacity-60"
            >
              <Sparkles size={16} />
              <span>{busy ? "Velum trabajando…" : "Pedir plan a Velum"}</span>
            </button>

            <div>
              <div className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Variables que ajusta Velum
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALLOWED_PARAMS.map((param) => (
                  <span
                    key={param}
                    className="rounded-md border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-body)]"
                  >
                    {param}
                  </span>
                ))}
              </div>
            </div>
            <p className="font-mono text-[10px] leading-relaxed text-[var(--ink-muted)]">
              Espacio permitido: diseño fijo; Velum solo cambia el plan de obra (faena nocturna, % de camiones fuera de punta
              0–60, desvío, semáforos de contingencia, 1 o 2 pistas cerradas, 4 a 12 meses). Lo inválido o repetido se descarta.
              La grilla de 192 solo probó 0 % o 35 % de camiones, 1 pista y 8 meses: Velum busca más allá.
            </p>
          </section>

          {/* Resultado */}
          <section ref={resultRef} className="min-w-0 scroll-mt-20 space-y-4" aria-live="polite">
            {!result && !busy && !error && (
              <SpotlightCard className="p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[
                    { n: "01", title: "Elige prioridad", sub: "Taco, plata o molestia en obra" },
                    { n: "02", title: "3 rondas × 4 planes", sub: "Velum ajusta horarios y desvíos" },
                    { n: "03", title: "Veredicto del gemelo", sub: "El gemelo valida cada número" },
                  ].map((item) => (
                    <div
                      key={item.n}
                      className="rounded-xl border border-[var(--hairline)] bg-[var(--map-well)] p-4"
                    >
                      <span className="font-mono text-[11px] font-bold text-[var(--indigo-light)]">{item.n}</span>
                      <div className="mt-1.5 text-[14px] font-bold text-[var(--ink)]">{item.title}</div>
                      <p className="mt-1 text-[12px] text-[var(--ink-body)]">{item.sub}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
                  <Sparkles size={13} className="text-[var(--indigo-light)]" />
                  <span>Presiona «Pedir plan a Velum» para iniciar el ciclo</span>
                </div>
              </SpotlightCard>
            )}

            {busy && (
              <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-6 py-10 text-center">
                <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--indigo)] border-t-[var(--indigo-light)]" />
                <div className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--indigo-light)]">
                  Velum propone · el gemelo simula
                </div>
                <p className="mt-2 max-w-[340px] text-[13px] text-[var(--ink-body)]">
                  Calculando rondas con la misma demanda (puede tardar hasta 1 min si no está en caché).
                </p>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-[rgb(var(--vermilion-rgb)/0.4)] bg-[rgb(var(--vermilion-rgb)/0.15)] px-4 py-3 text-[13px] text-[var(--vermilion)]">
                <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                  <span className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2.5 py-1">
                    {origin === "api" ? "En vivo: API + Velum" : origin === "cache" ? "Pre-generado (caché)" : "Respaldo local"}
                  </span>
                  <span className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2.5 py-1">
                    {result.objectiveLabel}
                  </span>
                  <span className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2.5 py-1">
                    {result.needAccess ? "Con acceso directo" : "Sin exigir acceso"}
                  </span>
                  {result.mall && (
                    <span className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-2.5 py-1">
                      Mall +25%
                    </span>
                  )}
                </div>

                {/* Visual bar comparison when verdict arrives */}
                {result.grid && result.best && revealed >= verdictStep && (
                  <GridVsVelumChart grid={result.grid} best={result.best} />
                )}

                {result.grid && revealed >= 1 && (
                  <article className="animate-surface-enter rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                      Punto de partida · mejor de {result.gridEvaluated} combinaciones
                    </div>
                    <h3 className="mt-1 text-[15px] font-bold leading-snug text-[var(--ink)]">
                      {result.design?.label ?? result.grid.fullLabel}
                    </h3>
                    <p className="mt-0.5 text-[12.5px] text-[var(--ink-body)]">
                      {result.status === "no_works" ? "Sin obra vial: no cierra pistas de Vespucio" : `Plan de obra: ${result.grid.label}`}
                    </p>
                    <div className="mt-3">
                      <TwinMetrics m={result.grid.metrics} />
                    </div>
                  </article>
                )}

                {result.status === "no_works" && revealed >= 1 && (
                  <div className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 py-3 text-[13px] text-[var(--ink-body)]">
                    {result.note} Activa «Acceso directo Vespucio» para optimizar plan de obra.
                  </div>
                )}

                {result.rounds.map((r, ri) =>
                  revealed >= roundSteps[ri].header ? (
                    <div key={r.round} className="space-y-2.5">
                      <div className="flex items-center gap-3 pt-1">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--indigo-light)]">
                          Ronda {r.round}
                        </span>
                        <span className="h-px flex-1 bg-[var(--hairline)]" />
                        {r.discarded.length > 0 && (
                          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                            {r.discarded.length} descartado{r.discarded.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      {r.error && (
                        <div className="rounded-xl border border-[rgb(var(--amber-rgb)/0.4)] bg-[rgb(var(--amber-rgb)/0.1)] px-3.5 py-2.5 text-[13px] text-[var(--amber)]">
                          Velum no respondió en esta ronda.
                        </div>
                      )}
                      {r.plans.map((p, pi) =>
                        revealed >= roundSteps[ri].plans[pi] ? (
                          <PlanCard
                            key={pi}
                            p={p}
                            index={pi + 1}
                            isBest={!!result.best && result.best.source === "velum" && result.best.round === r.round && result.best.label === p.label}
                            sameAs={sameAs[`${r.round}-${pi}`]}
                          />
                        ) : null
                      )}
                    </div>
                  ) : null
                )}

                {result.grid && result.best && revealed >= verdictStep && (
                  <article
                    ref={verdictRef}
                    className={`animate-surface-enter scroll-mt-20 rounded-2xl border p-5 ${
                      result.improved
                        ? "border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.07)]"
                        : "border-[var(--hairline-strong)] bg-[var(--side-lane)]"
                    }`}
                  >
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      ¿Superó a las {result.gridEvaluated} combinaciones?
                    </div>
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-full ${
                          result.improved ? "bg-[var(--green)] text-[#0b0b0f]" : "bg-[var(--hairline-mid)] text-[var(--ink-body)]"
                        }`}
                      >
                        {result.improved ? <Check size={20} strokeWidth={3} /> : <X size={20} strokeWidth={3} />}
                      </span>
                      <span className="text-[30px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
                        {result.improved ? "Sí" : "No"}
                      </span>
                    </div>
                    {result.improved && result.improvement ? (
                      <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink)]">
                        {result.improvement.label}: {fmtPct1(result.improvement.grid)} → {fmtPct1(result.improvement.agent)}{" "}
                        <strong className="text-[var(--green)]">
                          ({fmtPts(result.improvement.delta)} {result.improvement.unit} mejor)
                        </strong>
                        , sin mover el taco.
                        {Number(result.best.construction?.truckOffPeakShiftPct ?? 0) > 35 ? " Usó un valor que la grilla no probó." : ""}
                      </p>
                    ) : (
                      <p className="mt-2 text-[14px] text-[var(--ink-body)]">
                        {result.status === "no_works"
                          ? "Sin obra vial que optimizar."
                          : "La grilla ya era óptima para esta prioridad."}
                      </p>
                    )}
                    {result.improved && (
                      <div className="mt-3">
                        <div className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                          Plan ganador · {result.best.label}
                        </div>
                        <TwinMetrics m={result.best.metrics} />
                        {Number(result.best.construction?.truckOffPeakShiftPct ?? 0) > 0 && (
                          <p className="mt-2 text-[12.5px] leading-snug text-[#a8a8b2]">
                            Baja porque el plan saca de la hora punta el {Number(result.best.construction.truckOffPeakShiftPct)} % de los
                            camiones mientras dura la obra: la demanda del día es la misma, la de la punta no.
                          </p>
                        )}
                      </div>
                    )}
                    <p className="mt-4 border-t border-[var(--hairline)] pt-3 text-[13.5px] leading-[1.55] text-[var(--ink-body)]">
                      {result.conclusion}
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-[var(--ink-muted)]">
                      {result.conclusionSource === "velum"
                        ? "Conclusión redactada por Velum; cifras verificadas contra el gemelo."
                        : "Conclusión de plantilla (sin LLM)."}{" "}
                      {result.evaluatedByTwin} planes evaluados por el gemelo. Según el gemelo, con la misma demanda diaria; costos por
                      validar.
                    </div>
                  </article>
                )}

                {!done && (
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                    Revelando rondas…
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
