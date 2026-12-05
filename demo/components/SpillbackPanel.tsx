"use client";
import { useEffect, useState } from "react";
import type { CompareSimulationResponse, CorridorSpillback, SimulationPhase } from "@/lib/contract";
import { fmt, fmtPct, PHASE_LABEL } from "@/lib/format";
import { Card, Chip, Segmented } from "./ui";

const STATUS: Record<CorridorSpillback["status"], { tone: "good" | "neutral" | "critical"; label: string }> = {
  improved: { tone: "good", label: "Mejora" },
  neutral: { tone: "neutral", label: "Neutro" },
  spillback_risk: { tone: "critical", label: "Riesgo de derrame" },
};

const OPTS: SimulationPhase[] = ["construction_raw", "construction_reinforced", "post_construction"];

export function SpillbackPanel({ res, id, force }: { res: CompareSimulationResponse; id?: string; force?: { key: number; phase: SimulationPhase } | null }) {
  const [phase, setPhase] = useState<SimulationPhase>("post_construction");
  useEffect(() => { if (force) setPhase(force.phase); }, [force]);
  const s = res.phases[phase].spillback;
  const moved = s.movedCongestion;
  const isPost = phase === "post_construction";
  const spill = s.spillbackScore;
  return (
    <Card
      id={id}
      title="Auditoría Anti-Spillback"
      subtitle="Se mide en los 4 corredores conectados, no solo en el acceso"
      right={<Segmented size="sm" value={phase} onChange={setPhase} options={OPTS.map((p) => ({ value: p, label: PHASE_LABEL[p] }))} />}
    >
      {isPost ? (
        <div className={`flex flex-wrap items-center gap-4 rounded-lg border p-4 ${moved ? "border-critical/50 bg-critical/10" : "border-good/40 bg-good/10"}`}>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-ink-2">¿Movió el taco?</div>
            <div className={`text-4xl font-bold tracking-tight ${moved ? "text-[#ff8a8a]" : "text-[#5fd35f]"}`}>
              {moved ? "SÍ" : "NO"} <span className="text-2xl" aria-hidden>{moved ? "⚠" : "✓"}</span>
            </div>
          </div>
          <ScoreBar score={s.spillbackScore} label="Índice de traslado (spillbackScore)" lo="0 = sin traslado" hi="1 = traslado severo" />
        </div>
      ) : (
        <div className={`flex flex-wrap items-center gap-4 rounded-lg border p-4 ${spill > 0.3 ? "border-critical/50 bg-critical/10" : spill > 0.1 ? "border-warning/40 bg-warning/10" : "border-good/40 bg-good/10"}`}>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-ink-2">Derrame de la obra</div>
            <div className={`text-4xl font-bold tracking-tight tabular ${spill > 0.3 ? "text-[#ff8a8a]" : spill > 0.1 ? "text-warning" : "text-[#5fd35f]"}`}>
              {fmt(spill * 100)}%
            </div>
            <div className="text-[11px] text-muted">de la fila total es fila nueva por la obra</div>
          </div>
          <ScoreBar score={spill} label="Índice de derrame (spillbackScore)" lo="0 = la obra no derrama fila" hi="1 = derrame severo" />
        </div>
      )}
      {!isPost && <p className="mt-2 text-[11px] text-muted">En obra no se evalúa traslado: la fila extra es costo temporal de la faena. El veredicto “¿Movió el taco?” se mide con la obra terminada.</p>}
      <p className="mt-3 text-[13px] leading-snug text-ink-2">{s.verdict}</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[460px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="pb-1.5 font-medium">Corredor</th>
              <th className="pb-1.5 text-right font-medium">Demora hoy (s)</th>
              <th className="pb-1.5 text-right font-medium">Demora fase (s)</th>
              <th className="pb-1.5 text-right font-medium">Δ demora</th>
              <th className="pb-1.5 text-right font-medium">Fila máx. (m)</th>
              <th className="pb-1.5 pl-3 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {s.byCorridor.map((c) => (
              <tr key={c.id} className="border-t border-grid">
                <td className="py-1.5 text-[13px] text-ink">{c.name}</td>
                <td className="py-1.5 text-right tabular text-ink-2">{fmt(c.baseDelaySec, 1)}</td>
                <td className="py-1.5 text-right tabular text-ink-2">{fmt(c.phaseDelaySec, 1)}</td>
                <td className={`py-1.5 text-right font-semibold tabular ${c.deltaDelayPct > 12 ? "text-[#ff8a8a]" : c.deltaDelayPct < -10 ? "text-[#5fd35f]" : "text-ink"}`}>{fmtPct(c.deltaDelayPct)}</td>
                <td className="py-1.5 text-right tabular text-ink-2">{fmt(c.maxQueueM)}</td>
                <td className="py-1.5 pl-3"><Chip tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ScoreBar({ score, label, lo, hi }: { score: number; label: string; lo: string; hi: string }) {
  return (
    <div className="min-w-[180px] flex-1">
      <div className="flex items-baseline justify-between text-[11px] text-ink-2">
        <span>{label}</span>
        <span className="font-mono text-sm text-ink tabular">{fmt(score, 2)}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-axis">
        <div className="h-2 rounded-full" style={{ width: `${Math.min(100, score * 100)}%`, background: score > 0.3 ? "var(--critical)" : score > 0.1 ? "var(--warning)" : "var(--good)" }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-muted"><span>{lo}</span><span>{hi}</span></div>
    </div>
  );
}
