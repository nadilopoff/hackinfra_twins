"use client";
import { useEffect, useState } from "react";
import type { CompareSimulationResponse, SimulationPhase } from "@/lib/contract";
import type { PresetKey } from "@/lib/presets";
import type { SequenceResponse } from "@/lib/api";
import { fmt, fmtPayback } from "@/lib/format";
import type { MapScene } from "./SplitMap";

export interface TourStep {
  title: string;
  body: (res: CompareSimulationResponse | null, seq: SequenceResponse | null) => string;
  preset?: PresetKey;
  scene?: Omit<MapScene, "key">;
  spill?: SimulationPhase;
  target: string;
  /** Otros paneles a resaltar sin hacer scroll (p. ej. Croma junto al precedente Walmart). */
  alsoFocus?: string[];
  runOptimizer?: boolean;
}

const corridorsAtRisk = (res: CompareSimulationResponse | null) =>
  res?.phases.post_construction.spillback.byCorridor.filter((c) => c.status === "spillback_risk") ?? [];

export const TOUR_STEPS: TourStep[] = [
  {
    title: "1 · Hoy",
    target: "sec-map",
    preset: "preset3_nudocero_refuerzo",
    scene: { left: "base", right: "base", t: 2400, play: true },
    body: (r) => {
      const cal = r?.phases.base.spillback.byCorridor.find((c) => c.id === "caletera");
      return `En hora punta, la fila de camiones y autos que entra a El Cortijo bloquea la caletera de Vespucio Norte${cal ? `: ${fmt(cal.maxQueueM)} m de fila y ${fmt(cal.baseDelaySec)} s de demora por vehículo` : ""}. La pregunta: ¿un acceso nuevo alivia el nudo o traslada la fila?`;
    },
  },
  {
    title: "2 · Un acceso mal hecho mueve el taco",
    target: "sec-spill",
    preset: "preset1_acceso_sin_desaceleracion",
    scene: { left: "base", right: "post_construction", t: 2400, play: true },
    spill: "post_construction",
    body: (r) => {
      const risk = corridorsAtRisk(r);
      const list = risk.map((c) => `${c.name} (${c.deltaDelayPct > 0 ? "+" : ""}${fmt(c.deltaDelayPct)}%)`).join(" y ");
      return `Acceso directo sin pista de desaceleración: la caletera mejora, pero el frenazo en la troncal ${list ? `empeora ${list}` : "empeora otros corredores"}. Veredicto del gemelo: sí movió el taco.`;
    },
  },
  {
    title: "3 · La obra sin plan: el Valle de la Muerte",
    target: "sec-payback",
    preset: "preset2_obra_diurna_sin_refuerzo",
    scene: { left: "base", right: "construction_raw", t: 2400, play: true },
    spill: "construction_raw",
    body: (r) => r
      ? `Acceso bien diseñado pero con faena diurna y sin plan: la demora punta pasa de ${fmt(r.phases.base.kpis.avgDelaySec)} s a ${fmt(r.phases.construction_raw.kpis.avgDelaySec)} s durante ${fmt(r.request.construction.durationMonths)} meses. Recuperar las horas perdidas toma ${fmtPayback(r.payback.paybackMonthsRaw).toLowerCase()} después de la obra.`
      : "La obra sin plan colapsa el nudo durante meses.",
  },
  {
    title: "4 · NudoCero: Plan de Refuerzo en obra",
    target: "sec-payback",
    preset: "preset3_nudocero_refuerzo",
    scene: { left: "construction_reinforced", right: "post_construction", t: 2400, play: true },
    spill: "post_construction",
    body: (r) => r
      ? `Faena pesada nocturna, ${fmt(r.request.construction.truckOffPeakShiftPct)}% de los camiones fuera de punta, desvío y semáforos de contingencia. Payback de ${fmtPayback(r.payback.paybackMonthsReinforced).toLowerCase()} (vs ${fmtPayback(r.payback.paybackMonthsRaw).toLowerCase()} sin plan) y ${r.phases.post_construction.spillback.movedCongestion ? "con traslado de fila" : "cero traslado de fila"}.`
      : "Con Plan de Refuerzo la obra se recupera en pocos meses.",
  },
  {
    title: "5 · No elijas una obra, elige una secuencia",
    target: "sec-seq",
    preset: "preset3_nudocero_refuerzo",
    runOptimizer: true,
    body: (_r, q) => {
      const m = (n: number | null | undefined) => (n == null ? "nunca" : `desde el mes ${fmt(n)}`);
      const seqTxt = q ? ` Todo junto rinde ${m(q.paths.allAtOnce.firstPositiveMonth)}; bahía primero y acceso después, ${m(q.paths.nudoceroSequence.firstPositiveMonth)}.` : "";
      return `El optimizador barrió 192 combinaciones contra el gemelo: la bahía de camiones sola, sin obra vial, da casi todo el beneficio.${seqTxt} Primero la bahía; el acceso, con gestión, cuando la demanda crezca.`;
    },
  },
  {
    title: "6 · Datos verificados y cómo se financia",
    target: "sec-walmart",
    alsoFocus: ["sec-verified"],
    body: () => "Financiamiento con precedente real: Walmart – Autopista Central (DS MOP 133), donde el privado pagó la mitigación y se incorporó a la concesión. Más abajo, los datos verificados vía Croma: operación de Vespucio Norte (MOP), valor social del tiempo (MDSF 2026), buses de Red Movilidad y Ley Chile, cada uno con su fuente.",
  },
];

const STEP_SEC = 30;

export function Tour({ step, res, seq, onStep, onExit }: {
  step: number; res: CompareSimulationResponse | null; seq: SequenceResponse | null; onStep: (n: number) => void; onExit: () => void;
}) {
  const [paused, setPaused] = useState(false);
  // El contador va atado al paso: al cambiar de paso, `elapsed` vale 0 en el mismo render
  // (si se reiniciara en un efecto aparte, el avance automático se dispara dos veces y salta un paso).
  const [timer, setTimer] = useState({ step, t: 0 });
  const elapsed = timer.step === step ? timer.t : 0;
  const s = TOUR_STEPS[step];
  const lastStep = step === TOUR_STEPS.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); if (!lastStep) onStep(step + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); if (step > 0) onStep(step - 1); }
      else if (e.key === "Escape") onExit();
      else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, lastStep, onStep, onExit]);

  useEffect(() => {
    if (paused || lastStep) return;
    const id = setInterval(() => setTimer((p) => ({ step, t: (p.step === step ? p.t : 0) + 0.25 })), 250);
    return () => clearInterval(id);
  }, [paused, lastStep, step]);

  useEffect(() => {
    if (elapsed >= STEP_SEC && !lastStep) onStep(step + 1);
  }, [elapsed, lastStep, step, onStep]);

  return (
    <div className="no-print fixed bottom-3 left-1/2 z-50 w-[min(1120px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border border-s1/60 bg-page/95 px-5 py-4 shadow-[0_10px_40px_rgba(0,0,0,.6)] backdrop-blur" role="dialog" aria-label="Modo demo de mesa">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-s1">Demo de mesa · paso {step + 1} de {TOUR_STEPS.length}</span>
            <span className="hidden text-[11px] text-muted sm:inline">← → · espacio {paused ? "reanuda" : "pausa"} · Esc sale</span>
          </div>
          <h3 className="mt-1 text-xl font-bold leading-tight text-ink">{s.title}</h3>
          <p className="tour-body mt-1.5 text-[16px] leading-relaxed text-ink-2">{s.body(res, seq)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2 md:w-[220px]">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => onStep(step - 1)} disabled={step === 0} aria-label="Paso anterior"
              className="rounded-md border border-axis px-3 py-1.5 text-sm text-ink hover:bg-surface-2 disabled:opacity-40">←</button>
            {lastStep ? (
              <button type="button" onClick={onExit} className="flex-1 rounded-md bg-s1 px-4 py-1.5 text-sm font-semibold text-white hover:brightness-110">Terminar</button>
            ) : (
              <button type="button" onClick={() => onStep(step + 1)} className="flex-1 rounded-md bg-s1 px-4 py-1.5 text-sm font-semibold text-white hover:brightness-110">Siguiente →</button>
            )}
            <button type="button" onClick={onExit} className="rounded-md px-2 py-1.5 text-xs text-muted hover:bg-surface-2 hover:text-ink" aria-label="Salir del recorrido">✕</button>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-axis">
            <div className="h-1 bg-s1 transition-[width] duration-200" style={{ width: `${lastStep ? 100 : Math.min(100, (elapsed / STEP_SEC) * 100)}%` }} />
          </div>
          <div className="flex justify-center gap-1">
            {TOUR_STEPS.map((_, i) => (
              <button key={i} type="button" onClick={() => onStep(i)} aria-label={`Ir al paso ${i + 1}`}
                className={`h-2 rounded-full transition-all ${i === step ? "w-6 bg-s1" : "w-2 bg-axis hover:bg-muted"}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
