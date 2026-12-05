"use client";
import { useEffect, useRef, useState } from "react";
import type { SimulationRequest } from "@/lib/contract";
import { optimize, type OptimizeResponse } from "@/lib/api";
import { fmt, fmtPayback, fmtPct } from "@/lib/format";
import { Card, Chip } from "./ui";

export function OptimizerPanel({ demand, onApply, id, runSignal = 0 }: { demand: SimulationRequest["demandProfile"]; onApply: (r: SimulationRequest) => void; id?: string; runSignal?: number }) {
  const [data, setData] = useState<OptimizeResponse | null>(null);
  const [note, setNote] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);

  const run = async () => {
    setLoading(true);
    const t0 = performance.now();
    const out = await optimize(demand);
    setElapsed(performance.now() - t0);
    setData(out.data);
    setNote(out.source === "offline" ? out.note : undefined);
    setLoading(false);
  };

  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => { if (runSignal > 0) runRef.current(); }, [runSignal]);

  return (
    <Card
      id={id}
      title="Optimizador"
      subtitle="Barre combinaciones de diseño + Plan de Refuerzo contra el gemelo CTM, con la misma demanda y semilla"
      right={
        <button type="button" onClick={run} disabled={loading}
          className="flex items-center gap-2 rounded-md bg-s1 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60">
          {loading && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          {loading ? "Evaluando…" : data ? "Volver a optimizar" : "Buscar la mejor secuencia"}
        </button>
      }
    >
      {!data && !loading && <p className="text-[13px] text-muted">Usa la demanda actual ({fmt(demand.carsPerHour)} autos/h, {fmt(demand.trucksPerHour)} camiones/h). La primera vez tarda unos segundos.</p>}
      {loading && !data && <p className="text-[13px] text-muted">Simulando cerca de 200 combinaciones con el motor…</p>}
      {data && (
        <>
          {note && <div className="mb-2 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-[12px] text-warning">{note}</div>}
          <div className="mb-2 text-[11px] text-muted">
            {fmt(data.evaluatedCount)} combinaciones evaluadas{elapsed !== null && !note ? ` · ${fmt(elapsed / 1000, 1)} s` : ""}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="pb-1.5 font-medium">Alternativa</th>
                  <th className="pb-1.5 text-right font-medium">Payback</th>
                  <th className="pb-1.5 text-right font-medium">Δ demora post-obra</th>
                  <th className="pb-1.5 text-right font-medium">Costo (MM CLP)</th>
                  <th className="pb-1.5 pl-3 font-medium">¿Movió el taco?</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.paretoCandidates.map((c) => (
                  <tr key={c.label} className="border-t border-grid">
                    <td className="py-2 pr-2 text-[13px] text-ink">{c.label}</td>
                    <td className="py-2 text-right tabular text-ink-2">{fmtPayback(c.paybackMonths)}</td>
                    <td className={`py-2 text-right font-semibold tabular ${c.delayDeltaPct < 0 ? "text-[#5fd35f]" : "text-[#ff8a8a]"}`}>{fmtPct(c.delayDeltaPct)}</td>
                    <td className="py-2 text-right tabular text-ink-2">{fmt(c.capexMClp)}</td>
                    <td className="py-2 pl-3">{c.movedCongestion ? <Chip tone="critical">Sí, lo mueve</Chip> : <Chip tone="good" icon="✓">No</Chip>}</td>
                    <td className="py-2 pl-2 text-right">
                      <button type="button" onClick={() => onApply(c.config)}
                        className="rounded-md border border-axis px-2 py-1 text-[11px] font-medium text-ink hover:border-s1 hover:bg-s1/10">
                        Aplicar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 whitespace-pre-line rounded-lg border border-grid bg-page/60 p-3 text-[12px] leading-relaxed text-ink-2">{data.reasoning}</p>
        </>
      )}
    </Card>
  );
}
