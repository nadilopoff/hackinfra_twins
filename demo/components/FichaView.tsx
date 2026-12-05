"use client";
import type { CompareSimulationResponse } from "@/lib/contract";
import type { Ficha } from "@/lib/api";
import { fmt, fmtPayback, PHASE_LABEL, PHASES } from "@/lib/format";
import { Chip } from "./ui";

const SRC: Record<Ficha["source"], string> = {
  live: "Redactada con IA (Mistral) sobre KPIs del motor",
  template: "Plantilla del backend con KPIs del motor",
  local: "Armada en el navegador con KPIs precalculados (sin backend)",
};

export function FichaView({ ficha, res, loading }: { ficha: Ficha | null; res: CompareSimulationResponse; loading: boolean }) {
  if (!ficha) return <div className="p-6 text-sm text-muted">{loading ? "Generando ficha…" : "Sin ficha"}</div>;
  const post = res.phases.post_construction.spillback;
  return (
    <article className="ficha mx-auto max-w-[820px] rounded-xl border border-grid bg-surface p-8 text-[13px] leading-relaxed">
      <header className="avoid-break border-b border-grid pb-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-muted">Hack Infra Futuro 2026 · Track 02 Digital Twins</div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{ficha.title}</h1>
        <p className="mt-1 text-ink-2">{ficha.subtitle}</p>
        <p className="mt-2 text-base font-semibold text-ink">“No elijas una obra, elige una secuencia.”</p>
      </header>

      <section className="avoid-break mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-grid p-3">
          <div className="text-[10px] uppercase tracking-wide text-muted">¿Movió el taco? (obra terminada)</div>
          <div className="text-2xl font-bold text-ink">{post.movedCongestion ? "Sí" : "No"}</div>
          <div className="text-[11px] text-muted">spillbackScore {fmt(post.spillbackScore, 2)}</div>
        </div>
        <div className="rounded-lg border border-grid p-3">
          <div className="text-[10px] uppercase tracking-wide text-muted">Payback sin refuerzo</div>
          <div className="text-2xl font-bold text-ink">{fmtPayback(res.payback.paybackMonthsRaw)}</div>
        </div>
        <div className="rounded-lg border border-grid p-3">
          <div className="text-[10px] uppercase tracking-wide text-muted">Payback con refuerzo</div>
          <div className="text-2xl font-bold text-ink">{fmtPayback(res.payback.paybackMonthsReinforced)}</div>
        </div>
      </section>

      <section className="avoid-break mt-4">
        <table className="w-full text-[12px] tabular">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-muted">
              <th className="pb-1 font-medium">Indicador (hora punta)</th>
              {PHASES.map((p) => <th key={p} className="pb-1 text-right font-medium">{PHASE_LABEL[p]}</th>)}
            </tr>
          </thead>
          <tbody className="text-ink-2">
            {([
              ["Demora media (s/viaje)", "avgDelaySec", 0],
              ["Fila máxima (m)", "maxQueueMeters", 0],
              ["Viajes completados", "completedTrips", 0],
              ["Viajes pendientes", "pendingTrips", 0],
              ["Velocidad media (km/h)", "avgSpeedKmh", 1],
            ] as const).map(([label, k, d]) => (
              <tr key={k} className="border-t border-grid">
                <td className="py-1 text-ink">{label}</td>
                {PHASES.map((p) => <td key={p} className="py-1 text-right">{fmt(res.phases[p].kpis[k], d)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {ficha.sections.map((s) => (
        <section key={s.title} className="avoid-break mt-4">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-ink">{s.title}</h2>
          <p className="mt-1 whitespace-pre-line text-ink-2">{s.body}</p>
        </section>
      ))}

      <section className="avoid-break mt-5 rounded-lg border border-warning/40 bg-warning/5 p-3">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          Supuestos no verificados <Chip tone="warning" icon="!">no son datos duros</Chip>
        </h2>
        <p className="mt-1 text-[11px] text-muted">Valores de trabajo del modelo, pendientes de validar con aforos, la concesionaria o Patagónica. Se muestran para que el resultado sea auditable.</p>
        <ul className="mt-2 columns-1 gap-6 text-[11px] text-ink-2 md:columns-2">
          {ficha.unverifiedAssumptions.map((a) => {
            const [k, ...rest] = a.split(": ");
            return (
              <li key={a} className="mb-1 break-inside-avoid">
                <span className="font-mono text-[10px] text-ink">{k}</span>{rest.length ? ` — ${rest.join(": ")}` : ""}
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="mt-4 flex flex-wrap justify-between gap-2 border-t border-grid pt-3 text-[10px] text-muted">
        <span>{SRC[ficha.source]}</span>
        <span className="font-mono">hash {res.reproducibleHash.slice(0, 16)} · semilla {res.request.seed}</span>
      </footer>
    </article>
  );
}
