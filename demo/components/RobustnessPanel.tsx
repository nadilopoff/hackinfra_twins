"use client";
import type { Sensitivity } from "@/lib/api";
import { PRESETS } from "@/lib/presets";
import { fmt, fmtPct, NO_PAYBACK } from "@/lib/format";
import { Card, Chip } from "./ui";

const demandLabel = (m: number) => (m === 1 ? "Hoy (×1,0)" : `×${fmt(m, 2).replace(/0$/, "")}${m === 1.25 ? " · mall" : ""}`);

export function RobustnessPanel({ data, id }: { data: Sensitivity; id?: string }) {
  const allStable = Object.values(data.summary).every((s) => s.verdictStableAcrossSeeds);
  return (
    <Card
      id={id}
      title="Robustez del veredicto"
      subtitle={`Los 3 escenarios con ${data.seeds.length} semillas (${data.seeds.join(", ")}) y 5 niveles de demanda punta`}
      right={allStable ? <Chip tone="good" icon="✓">Veredicto estable en {data.seeds.length} semillas</Chip> : <Chip tone="warning">El veredicto cambia según la semilla</Chip>}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-1 text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="pb-1 font-medium">Escenario</th>
              {data.demandMultipliers.map((m) => <th key={m} className="pb-1 text-center font-medium">{demandLabel(m)}</th>)}
            </tr>
          </thead>
          <tbody>
            {PRESETS.map((p) => {
              const s = data.summary[p.key];
              if (!s) return null;
              return (
                <tr key={p.key}>
                  <td className="pr-2 align-middle">
                    <div className="text-[13px] font-semibold text-ink">{p.short}</div>
                    <div className="text-[11px] text-muted">
                      Payback {s.paybackReinforcedMax >= NO_PAYBACK ? "no se recupera" : `${fmt(s.paybackReinforcedMin, 1)}–${fmt(s.paybackReinforcedMax, 1)} meses`} entre semillas
                    </div>
                  </td>
                  {data.demandMultipliers.map((m) => {
                    const c = s.byDemand[String(m)] ?? s.byDemand[m.toFixed(1)];
                    if (!c) return <td key={m} />;
                    return (
                      <td key={m} className={`rounded-lg border p-2 text-center align-middle ${c.moved ? "border-critical/50 bg-critical/15" : "border-good/30 bg-good/10"}`}>
                        <div className={`text-[13px] font-bold ${c.moved ? "text-[#ff8a8a]" : "text-[#5fd35f]"}`}>{c.moved ? "▲ Mueve el taco" : "✓ No lo mueve"}</div>
                        <div className="mt-0.5 text-[12px] tabular text-ink">{c.paybackReinforced >= NO_PAYBACK ? "no se recupera" : `payback ${fmt(c.paybackReinforced, 1)} m`}</div>
                        <div className="text-[11px] tabular text-ink-2">demora post-obra {fmtPct(c.postVsBasePct)}</div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-ink-2">
        Con +10% de demanda (mall abierto) el acceso directo empieza a cargar la troncal: primero la bahía de camiones, después el acceso con gestión.
        <b className="text-ink"> No elijas una obra, elige una secuencia.</b>
      </p>
      <p className="mt-1 text-[11px] text-muted">Payback en meses tras terminar la obra (con el plan de cada escenario). Demora post-obra vs. hoy con la misma demanda.</p>
    </Card>
  );
}
