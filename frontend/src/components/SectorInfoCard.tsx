"use client";

// Ficha al hacer clic en el mapa: el sector El Cortijo, el sitio del mall o una intervención (costo, plazo, qué implica).
// Cifras: gemelo con la misma demanda y semilla. Costos y plazos: supuestos por validar (se dice en la ficha).
import { X } from "lucide-react";

export interface InterventionCard {
  id: string;
  name: string;
  edges: string[];
  what: string;
  costMClp: number;
  costRangeMClp?: [number, number] | null;
  costSources?: string[];
  costVerified: boolean;
  costNote: string;
  months: number;
  monthsNote: string;
  postDelayDeltaPct: number;
  worksDelayDeltaPct: number | null;
  movesCongestion: boolean;
  paybackMonths: number;
}

export interface SectorData {
  source?: string;
  sector?: { name: string; description: string; address: string; sources: string[]; polygon: number[][] };
  mallSite?: {
    name: string;
    description: string;
    approximate: boolean;
    sources: string[];
    polygon: number[][];
    effect: {
      demandPct: number;
      avgDelaySecToday: number;
      avgDelaySecWithMall: number;
      maxQueueMetersToday: number;
      maxQueueMetersWithMall: number;
      note: string;
    };
  };
  internalRoads?: { osmId: string; coordinates: number[][] }[];
  interventions: InterventionCard[];
}

export type InfoTarget =
  | { kind: "sector" }
  | { kind: "mall" }
  | { kind: "interventions"; ids: string[] };

const n0 = (x: number) => Math.round(x).toLocaleString("es-CL");
const pct = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))} %`;
const months = (m: number) =>
  m >= 999 ? "no se recupera" : m < 1 ? "menos de 1 mes" : `${m.toLocaleString("es-CL", { maximumFractionDigits: 1 })} meses`;

function Row({ k, v, tone = "text-slate-100" }: { k: string; v: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/5 py-1 last:border-0">
      <span className="text-[11px] text-slate-400">{k}</span>
      <span className={`text-right text-[13px] font-semibold tabular-nums ${tone}`}>{v}</span>
    </div>
  );
}

function Intervention({ c }: { c: InterventionCard }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
      <div className="text-[13px] font-bold text-white">{c.name}</div>
      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{c.what}</p>
      <div className="mt-1.5">
        <Row
          k={c.costRangeMClp ? "Costo (rango con fuente)" : "Costo estimado"}
          v={c.costRangeMClp ? `${n0(c.costRangeMClp[0])}–${n0(c.costRangeMClp[1])} MM CLP` : `${n0(c.costMClp)} MM CLP*`}
        />
        <Row k="Plazo de obra" v={`${c.months.toLocaleString("es-CL")} meses*`} />
        <Row
          k="Durante la obra"
          v={c.worksDelayDeltaPct === null ? "sin cierre de pistas" : `${pct(c.worksDelayDeltaPct)} de demora`}
          tone={c.worksDelayDeltaPct !== null && c.worksDelayDeltaPct > 50 ? "text-red-400" : "text-amber-200"}
        />
        <Row
          k="Después de la obra"
          v={`${pct(c.postDelayDeltaPct)} de demora en la red`}
          tone={c.postDelayDeltaPct < 0 ? "text-emerald-400" : "text-red-400"}
        />
        <Row k="¿Mueve el taco a otra calle?" v={c.movesCongestion ? "SÍ" : "NO"} tone={c.movesCongestion ? "text-red-400" : "text-emerald-400"} />
        <Row
          k="Horas perdidas en obra, devueltas en"
          v={c.worksDelayDeltaPct === null ? "sin obra vial" : months(c.paybackMonths)}
          tone={c.paybackMonths >= 999 ? "text-red-400" : "text-emerald-400"}
        />
      </div>
      {c.costSources && c.costSources.length > 0 && (
        <details className="mt-1.5 text-[10px] leading-snug text-slate-500">
          <summary className="cursor-pointer text-slate-400">De dónde sale el costo</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-3">
            {c.costSources.map((src, i) => (
              <li key={i}>{src}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function SectorInfoCard({ data, target, onClose }: { data: SectorData; target: InfoTarget; onClose: () => void }) {
  const cards = target.kind === "interventions" ? data.interventions.filter((c) => target.ids.includes(c.id)) : [];
  return (
    <div className="pointer-events-auto animate-surface-enter absolute right-2.5 top-12 z-20 max-h-[80%] w-[min(92%,340px)] overflow-y-auto rounded-[10px] border border-[#2a2a34] bg-[#0e0e12]/[0.96] p-3.5 text-[#f7f7f9] shadow-2xl backdrop-blur-md">
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8893e8]">
          {target.kind === "sector" ? "Sector" : target.kind === "mall" ? "Proyecto" : "Intervención"}
        </span>
        <button onClick={onClose} aria-label="Cerrar ficha" className="text-[#a8a8b2] hover:text-white">
          <X size={14} />
        </button>
      </div>

      {target.kind === "sector" && data.sector && (
        <>
          <div className="text-[15px] font-bold text-white">{data.sector.name}</div>
          <div className="text-[11px] text-slate-400">{data.sector.address}</div>
          <p className="mt-1.5 text-[12px] leading-snug text-slate-300">{data.sector.description}</p>
          <p className="mt-2 text-[11px] text-slate-400">Toca la bahía de camiones para ver costo, plazo y efecto. La rampa propuesta aparece en el mapa «con la solución» (acto C) y también se puede tocar ahí.</p>
        </>
      )}

      {target.kind === "mall" && data.mallSite && (
        <>
          <div className="text-[15px] font-bold text-white">{data.mallSite.name}</div>
          <p className="mt-1 text-[12px] leading-snug text-slate-300">{data.mallSite.description}</p>
          <div className="mt-2 rounded-lg border border-red-400/20 bg-red-400/5 p-2.5">
            <div className="text-[11px] text-slate-400">Si abre sin hacer nada (+{data.mallSite.effect.demandPct} % de autos en punta):</div>
            <Row
              k="Demora media de la red"
              v={`${n0(data.mallSite.effect.avgDelaySecToday)} → ${n0(data.mallSite.effect.avgDelaySecWithMall)} s/veh`}
              tone="text-red-400"
            />
            <Row
              k="Fila más larga"
              v={`${n0(data.mallSite.effect.maxQueueMetersToday)} → ${n0(data.mallSite.effect.maxQueueMetersWithMall)} m`}
              tone="text-red-400"
            />
          </div>
          <p className="mt-1.5 text-[10px] leading-snug text-slate-500">{data.mallSite.effect.note}</p>
        </>
      )}

      {cards.length > 0 && <div className="space-y-2">{cards.map((c) => <Intervention key={c.id} c={c} />)}</div>}

      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Cifras del gemelo con la misma demanda. *Plazos y costos sin rango: estimación del equipo. Rangos con fuente: docs/COSTOS_REFERENCIA.md. Todo por validar con Patagónica.
        Mapa: © OpenStreetMap.
      </p>
    </div>
  );
}
