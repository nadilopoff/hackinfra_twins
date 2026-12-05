"use client";
import type { BriefKPIs, CompareSimulationResponse } from "@/lib/contract";
import { fmt, fmtPct, PHASE_LABEL, PHASES } from "@/lib/format";
import { Card, Chip, type Tone } from "./ui";

const KPIS: { key: keyof BriefKPIs; label: string; unit: string; better: "lower" | "higher"; d?: number }[] = [
  { key: "avgDelaySec", label: "Demora media por viaje", unit: "s", better: "lower" },
  { key: "maxQueueMeters", label: "Fila máxima en la red", unit: "m", better: "lower" },
  { key: "completedTrips", label: "Viajes completados", unit: "viajes", better: "higher" },
  { key: "pendingTrips", label: "Viajes pendientes", unit: "viajes", better: "lower" },
  { key: "avgSpeedKmh", label: "Velocidad media", unit: "km/h", better: "higher", d: 1 },
  { key: "totalHoursLostPeak", label: "Horas-vehículo perdidas en punta", unit: "h", better: "lower" },
];

function deltaTone(pct: number, better: "lower" | "higher"): Tone {
  if (Math.abs(pct) < 2) return "neutral";
  const good = better === "lower" ? pct < 0 : pct > 0;
  if (good) return "good";
  return Math.abs(pct) > 25 ? "critical" : "serious";
}

export function KpiGrid({ res, id }: { res: CompareSimulationResponse; id?: string }) {
  const base = res.phases.base.kpis;
  return (
    <Card id={id} title="KPIs por fase · misma demanda y semilla" subtitle={`Hora punta de ${fmt(res.request.demandProfile.horizonSec / 60)} min · delta respecto a Hoy`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="pb-2 pr-3 font-medium">Indicador</th>
              {PHASES.map((p) => <th key={p} className="pb-2 pr-3 font-medium">{PHASE_LABEL[p]}</th>)}
            </tr>
          </thead>
          <tbody>
            {KPIS.map((k) => (
              <tr key={k.key} className="border-t border-grid">
                <td className="border-t border-grid py-2 pr-3 text-[13px] text-ink-2">
                  {k.label} <span className="text-muted">({k.unit})</span>
                </td>
                {PHASES.map((p) => {
                  const v = res.phases[p].kpis[k.key];
                  const b = base[k.key];
                  const pct = b ? ((v - b) / b) * 100 : 0;
                  return (
                    <td key={p} className="border-t border-grid py-2 pr-3 align-top">
                      <div className="kpi-value text-[15px] font-semibold tabular text-ink">{fmt(v, k.d ?? 0)}</div>
                      {p !== "base" && (
                        <Chip tone={deltaTone(pct, k.better)} icon={pct > 0 ? "▲" : pct < 0 ? "▼" : "●"} className="mt-0.5 tabular">
                          {fmtPct(pct)}
                        </Chip>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
