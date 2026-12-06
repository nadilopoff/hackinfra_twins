"use client";

// Velum, el agente ingeniero (CLAUDE.md 7.2): Velum propone planes de obra y el gemelo los evalúa.
// Las cifras de cada tarjeta salen del motor (optimize.evaluate en el backend); Velum solo aporta el plan y la razón.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Building2,
  Car,
  Check,
  Coins,
  Cpu,
  HardHat,
  ShoppingBag,
  Sparkles,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { Nud0Logo } from "@/components/Nud0Logo";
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
  { id: "taco", title: "Menos taco", hint: "Que la gente pase más rápido", icon: Car },
  { id: "plata", title: "Menos plata", hint: "Lo más barato que funcione", icon: Coins },
  { id: "obra", title: "Menos molestia en la obra", hint: "Que construir no colapse el nudo", icon: HardHat },
];

const STEP_MS = 520;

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
      className="flex w-full items-center justify-between gap-3.5 px-4 py-3.5 text-left"
    >
      <span className="flex min-w-0 items-start gap-3">
        <Icon size={17} className={`mt-0.5 shrink-0 transition-colors ${on ? "text-[#8893e8]" : "text-[#62626e]"}`} />
        <span className="min-w-0">
          <span className="block text-[13.5px] font-semibold leading-snug text-[#f7f7f9]">{title}</span>
          <span className="mt-0.5 block font-mono text-[10px] leading-snug text-[#62626e]">{hint}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-[26px] w-[46px] shrink-0 rounded-full border transition-colors duration-200 ${
          on ? "border-[#8893e8] bg-[#4c5cc8]" : "border-[#3a3a48] bg-[#1b1b22]"
        }`}
      >
        <span
          className={`absolute top-[2px] left-[2px] h-5 w-5 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            on ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone: "good" | "bad" | "warn" | "neutral" }) {
  const c =
    tone === "good" ? "text-[#35c98a]" : tone === "bad" ? "text-[#ff8c7a]" : tone === "warn" ? "text-[#f5a623]" : "text-[#f7f7f9]";
  return (
    <div className="min-w-0 rounded-[6px] border border-[#1b1b22] bg-[#0a0a0e] px-2.5 py-2">
      <div className="font-mono text-[9.5px] font-semibold uppercase leading-tight tracking-[0.05em] text-[#62626e]">{label}</div>
      <div className={`mt-1 font-mono text-[14px] font-bold tabular-nums ${c}`}>{value}</div>
    </div>
  );
}

function TwinMetrics({ m }: { m: AgentMetrics }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      <Metric label="Demora en la red" value={fmtPct(m.postDelayDeltaPct)} tone={m.postDelayDeltaPct < 0 ? "good" : "bad"} />
      <Metric
        label="Durante la obra (vs hoy, punta)"
        value={fmtPct(m.worksDelayDeltaPct)}
        tone={m.worksDelayDeltaPct <= 0 ? "good" : m.worksDelayDeltaPct > 50 ? "bad" : "warn"}
      />
      <Metric label="¿Mueve el taco?" value={m.moved ? "Sí" : "No"} tone={m.moved ? "bad" : "good"} />
      <Metric label="Costo estimado" value={`${fmtInt(m.totalCostMClp)} MM`} tone="neutral" />
    </div>
  );
}

function PlanCard({ p, index, isBest, sameAs }: { p: AgentPlan; index: number; isBest: boolean; sameAs?: string }) {
  return (
    <article
      className={`animate-surface-enter rounded-[10px] border p-4 ${
        isBest ? "border-[#35c98a]/60 bg-[#35c98a]/[0.06]" : "border-[#2a2a34] bg-[#17171c]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8893e8]">Plan {index}</div>
          <h4 className="mt-1 text-[14.5px] font-semibold leading-snug text-[#f7f7f9]">{p.label}</h4>
        </div>
        {p.improvesBest && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#35c98a]/15 px-2 py-1 font-mono text-[10px] font-semibold uppercase text-[#35c98a]">
            <Sparkles size={11} />
            Nuevo mejor
          </span>
        )}
      </div>
      {p.reason && (
        <p className="mt-2.5 flex gap-2 text-[13px] leading-[1.5] text-[#a8a8b2]">
          <Bot size={14} className="mt-[3px] shrink-0 text-[#8893e8]" />
          <span>
            <span className="font-semibold text-[#c4c7f2]">Velum: </span>
            {p.reason}
          </span>
        </p>
      )}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#62626e]">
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
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const verdictRef = useRef<HTMLElement | null>(null);

  const flat = useMemo(
    () => (result?.rounds ?? []).flatMap((r) => r.plans.map((p) => ({ ...p, round: r.round }))),
    [result],
  );
  // pasos: 1 (punto de partida) + 1 por ronda (encabezado) + 1 por plan + 1 (veredicto)
  const totalSteps = useMemo(
    () => (result ? 1 + (result.rounds?.length ?? 0) + flat.length + 1 : 0),
    [result, flat.length],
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
          "La API no respondió y esta combinación no está pre-generada. Prueba sin el mall o vuelve a intentar con la API encendida.",
        );
      }
    } finally {
      setBusy(false);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }, [objective, needAccess, mall]);

  // índice de paso en que aparece cada elemento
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
    <div className="min-h-[100dvh] bg-[#0a0a0e] text-[#f7f7f9]">
      <header className="sticky top-0 z-40 border-b border-[#1b1b22] bg-[#0e0e12]/[0.92] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="/" className="flex items-center gap-3" aria-label="Volver al gemelo">
            <Nud0Logo tone="dark" size="sm" />
          </a>
          <a
            href="/"
            className="pressable inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[#2a2a34] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#a8a8b2] hover:border-[#3a3a48] hover:text-[#f7f7f9]"
          >
            <ArrowLeft size={13} />
            <span>Volver al gemelo</span>
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-8 sm:px-6">
        <span className="inline-flex items-center gap-1.5 rounded bg-[#4c5cc8]/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8893e8]">
          <Bot size={12} />
          Agente ingeniero · Velum (Inkling 2 Mini)
        </span>
        <h1 className="mt-3 text-[34px] font-extrabold leading-[1.08] tracking-[-0.04em] text-[#f7f7f9] sm:text-[44px]">
          Velum, el agente ingeniero
        </h1>
        <p className="mt-3 max-w-[680px] text-[15px] leading-[1.6] text-[#a8a8b2]">
          Parte de la mejor de las 192 combinaciones que ya evaluó el gemelo y busca un plan de obra mejor. En cada ronda Velum
          propone planes con su razón de ingeniería; el gemelo los simula con la misma demanda y le devuelve los resultados.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-[8px] border border-[#35c98a]/40 bg-[#35c98a]/10 px-3 py-2 text-[13px] font-semibold text-[#35c98a]">
          <Check size={15} className="shrink-0" />
          <span>Velum propone, el gemelo evalúa: ninguna cifra la inventa el LLM</span>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[340px_1fr]">
          {/* Controles */}
          <section className="space-y-5 lg:sticky lg:top-[76px] lg:self-start">
            <div>
              <div className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#62626e]">
                Prioridad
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
                      className={`pressable flex w-full items-center justify-between gap-3 rounded-[8px] border px-3.5 py-3 text-left transition-all ${
                        sel
                          ? "border-[#8893e8] bg-[#4c5cc8] text-white shadow-[0_10px_28px_rgba(76,92,200,0.28)]"
                          : "border-[#2a2a34] bg-[#17171c] text-[#f7f7f9] hover:border-[#3a3a48]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] ${
                            sel ? "bg-white/15 text-white" : "bg-[#0a0a0e] text-[#8893e8]"
                          }`}
                        >
                          <Icon size={18} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14.5px] font-bold leading-snug">{o.title}</span>
                          <span className={`block text-[12px] leading-snug ${sel ? "text-[#c4c7f2]" : "text-[#a8a8b2]"}`}>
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
              <div className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#62626e]">
                Condiciones
              </div>
              <div className="divide-y divide-[#1b1b22] overflow-hidden rounded-[8px] border border-[#2a2a34] bg-[#121218]">
                <Toggle
                  on={needAccess}
                  onChange={setNeedAccess}
                  icon={Building2}
                  title="Con acceso directo desde Vespucio"
                  hint="Diseño: acceso + pista de desaceleración + bahía"
                />
                <Toggle on={mall} onChange={setMall} icon={ShoppingBag} title="Con el mall abierto" hint="+25% autos en hora punta" />
              </div>
            </div>

            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="pressable flex h-[52px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#4c5cc8] px-4 font-mono text-[12.5px] font-bold uppercase tracking-[0.06em] text-white shadow-[0_10px_28px_rgba(76,92,200,0.3)] hover:bg-[#3a48b8] disabled:opacity-60"
            >
              <Sparkles size={16} />
              <span>{busy ? "Velum está trabajando…" : "Pedirle a Velum un plan mejor"}</span>
            </button>
            <p className="font-mono text-[10px] leading-relaxed text-[#62626e]">
              Espacio permitido: diseño fijo; Velum solo cambia el plan de obra (faena nocturna, % de camiones fuera de punta
              0–60, desvío, semáforos de contingencia, 1 o 2 pistas cerradas, 4 a 12 meses). Lo inválido o repetido se descarta.
              La grilla de 192 solo probó 0 % o 35 % de camiones, 1 pista y 8 meses: Velum busca más allá.
            </p>
          </section>

          {/* Resultado */}
          <section ref={resultRef} className="min-w-0 scroll-mt-20 space-y-4" aria-live="polite">
            {!result && !busy && !error && (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-[10px] border border-dashed border-[#2a2a34] bg-[#0e0e12] px-6 py-10 text-center">
                <Bot size={28} className="text-[#62626e]" />
                <p className="mt-3 max-w-[380px] text-[14px] leading-relaxed text-[#a8a8b2]">
                  Elige la prioridad y las condiciones. Velum hará 3 rondas de 4 planes y el gemelo evaluará cada uno.
                </p>
              </div>
            )}

            {busy && (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-[10px] border border-[#2a2a34] bg-[#0e0e12] px-6 py-10 text-center">
                <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#4c5cc8] border-t-[#8893e8]" />
                <div className="mt-4 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8893e8]">
                  Velum propone · el gemelo evalúa
                </div>
                <p className="mt-2 max-w-[340px] text-[13.5px] leading-relaxed text-[#a8a8b2]">
                  Si esta combinación no está pre-generada, Velum la calcula en vivo (puede tardar hasta un minuto).
                </p>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-[8px] border border-[#e8452c]/40 bg-[#e8452c]/15 px-3.5 py-3 text-[13px] text-[#ff8c7a]">
                <TriangleAlert size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#62626e]">
                  <span className="rounded border border-[#2a2a34] px-2 py-1">
                    {origin === "api" ? "En vivo: API + Velum" : origin === "cache" ? "Pre-generado (API, caché)" : "Respaldo local (sin API)"}
                  </span>
                  <span className="rounded border border-[#2a2a34] px-2 py-1">{result.objectiveLabel}</span>
                  <span className="rounded border border-[#2a2a34] px-2 py-1">
                    {result.needAccess ? "Con acceso directo" : "Sin exigir acceso"}
                  </span>
                  {result.mall && <span className="rounded border border-[#2a2a34] px-2 py-1">Mall +25%</span>}
                </div>

                {result.grid && revealed >= 1 && (
                  <article className="animate-surface-enter rounded-[10px] border border-[#2a2a34] bg-[#121218] p-4">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#62626e]">
                      Punto de partida · mejor de las {result.gridEvaluated} combinaciones
                    </div>
                    <h3 className="mt-1 text-[15px] font-semibold leading-snug text-[#f7f7f9]">
                      {result.design?.label ?? result.grid.fullLabel}
                    </h3>
                    <p className="mt-0.5 text-[13px] text-[#a8a8b2]">
                      {result.status === "no_works" ? "Sin obra vial: no cierra pistas de Vespucio" : `Plan de obra: ${result.grid.label}`}
                    </p>
                    <div className="mt-3">
                      <TwinMetrics m={result.grid.metrics} />
                    </div>
                  </article>
                )}

                {result.status === "no_works" && revealed >= 1 && (
                  <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 py-3 text-[13.5px] leading-relaxed text-[#a8a8b2]">
                    {result.note} Activa «Con acceso directo» para que Velum tenga una obra que planificar.
                  </div>
                )}

                {result.rounds.map((r, ri) =>
                  revealed >= roundSteps[ri].header ? (
                    <div key={r.round} className="space-y-2.5">
                      <div className="flex items-center gap-3 pt-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#8893e8]">
                          Ronda {r.round}
                        </span>
                        <span className="h-px flex-1 bg-[#1b1b22]" />
                        {r.discarded.length > 0 && (
                          <span className="font-mono text-[10px] text-[#62626e]">
                            {r.discarded.length} descartado{r.discarded.length > 1 ? "s" : ""} (inválido o repetido)
                          </span>
                        )}
                      </div>
                      {r.error && (
                        <div className="rounded-[8px] border border-[#f5a623]/40 bg-[#f5a623]/10 px-3.5 py-2.5 text-[13px] text-[#f5a623]">
                          Velum no respondió en esta ronda. Se muestran las rondas que alcanzó.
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
                        ) : null,
                      )}
                    </div>
                  ) : null,
                )}

                {result.grid && result.best && revealed >= verdictStep && (
                  <article
                    ref={verdictRef}
                    className={`animate-surface-enter scroll-mt-20 rounded-[12px] border p-5 ${
                      result.improved ? "border-[#35c98a]/60 bg-[#35c98a]/[0.08]" : "border-[#3a3a48] bg-[#17171c]"
                    }`}
                  >
                    <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#62626e]">
                      Mejor que las {result.gridEvaluated} combinaciones
                    </div>
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-full ${
                          result.improved ? "bg-[#35c98a] text-[#0e0e12]" : "bg-[#2a2a34] text-[#a8a8b2]"
                        }`}
                      >
                        {result.improved ? <Check size={20} strokeWidth={3} /> : <X size={20} strokeWidth={3} />}
                      </span>
                      <span className="text-[30px] font-extrabold tracking-[-0.03em] text-[#f7f7f9]">
                        {result.improved ? "Sí" : "No"}
                      </span>
                    </div>
                    {result.improved && result.improvement ? (
                      <p className="mt-2 text-[14.5px] leading-relaxed text-[#f7f7f9]">
                        En {result.improvement.label}: {fmtPct1(result.improvement.grid)} → {fmtPct1(result.improvement.agent)}{" "}
                        <strong className="text-[#35c98a]">
                          ({fmtPts(result.improvement.delta)} {result.improvement.unit} mejor)
                        </strong>
                        , sin mover el taco.
                        {Number(result.best.construction?.truckOffPeakShiftPct ?? 0) > 35 ? " Usó un valor que la grilla no probó." : ""}
                      </p>
                    ) : (
                      <p className="mt-2 text-[14.5px] leading-relaxed text-[#a8a8b2]">
                        {result.status === "no_works"
                          ? "No hay plan de obra que mejorar: la mejor solución no tiene obra vial."
                          : "Ningún plan de Velum superó a la grilla para esta prioridad. Lo decimos tal cual."}
                      </p>
                    )}
                    {result.improved && (
                      <div className="mt-3">
                        <div className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#62626e]">
                          Plan de Velum · {result.best.label}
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
                    <p className="mt-4 border-t border-[#2a2a34] pt-3 text-[13.5px] leading-[1.6] text-[#c4c7f2]">
                      {result.conclusion}
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-[#62626e]">
                      {result.conclusionSource === "velum"
                        ? "Conclusión redactada por Velum; cifras verificadas contra el gemelo."
                        : "Conclusión de plantilla (sin LLM)."}{" "}
                      {result.evaluatedByTwin} planes evaluados por el gemelo. Según el gemelo, con la misma demanda diaria; costos por
                      validar.
                    </div>
                  </article>
                )}

                {!done && (
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#62626e]">Mostrando ronda por ronda…</div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
