"use client";
import type { GroundTruth, LawRef } from "@/lib/api";
import { fmt } from "@/lib/format";
import { Card, Chip } from "./ui";
import { host } from "./Linkify";

const Verified = ({ href }: { href?: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <Chip tone="good" icon="✓">Verificado</Chip>
    {href && <a href={href} target="_blank" rel="noreferrer" className="text-[11px] text-[#8fbdf5] underline decoration-dotted underline-offset-2">{host(href)}</a>}
  </span>
);

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-lg border border-good/25 bg-page/60 p-2.5">
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 text-[15px] font-semibold tabular text-ink">{value}{unit && <span className="ml-1 text-[11px] font-normal text-ink-2">{unit}</span>}</div>
    </div>
  );
}

function Law({ l }: { l: LawRef }) {
  return (
    <li className="border-t border-grid py-1.5">
      <a href={l.url} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-[#8fbdf5] underline decoration-dotted underline-offset-2 hover:text-ink">{l.name}</a>
      <span className="ml-2 text-[11px] text-muted">publicado {l.publicationDate}</span>
      <div className="text-[11px] leading-snug text-ink-2">{l.what ?? l.title}</div>
      {l.timeline && <div className="text-[11px] text-muted">Tramitación: {l.timeline}</div>}
    </li>
  );
}

export function VerifiedPanel({ gt, id }: { gt: GroundTruth; id?: string }) {
  const c = gt.concession, sp = gt.socialPrices, lg = gt.legal, tr = gt.transit;
  const laws = [lg?.imivLaw, lg?.imivRegulation, ...(lg?.concessionModificationPrecedents ?? [])].filter(Boolean) as LawRef[];
  const end = c ? Number(c.startDate.slice(0, 4)) + c.termYears : null;
  return (
    <Card
      id={id}
      title="Datos verificados (Croma)"
      subtitle={`Fuentes públicas oficiales · ${gt.source === "live" ? "consulta en vivo" : "snapshot guardado"} ${gt.fetchedAt.slice(0, 10)}`}
      right={<div className="flex flex-wrap gap-1.5"><Chip tone="good" icon="✓">Verificado = dato con fuente</Chip><Chip tone="warning" icon="!">Supuesto = por validar</Chip></div>}
    >
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {c && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted">Concesión Vespucio Norte (MOP)</span>
              <Verified href={c.source} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Fact label="Pasadas/mes (ago 2026)" value={fmt(c.monthlyTransactionsAug2026 / 1e6, 1)} unit="millones" />
              <Fact label="Vehículos pesados" value={fmt(c.heavyVehicleSharePct, 1)} unit="%" />
              <Fact label="Fin de concesión" value={end ? String(end) : "—"} unit={`(${c.termYears} años)`} />
              <Fact label="Largo" value={fmt(c.lengthKm, 1)} unit="km" />
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">{c.concessionaire} · {c.contract}{c.topGantries ? ` · Pórticos principales: ${c.topGantries}` : ""}</p>
          </div>
        )}
        {sp && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted">Precios sociales 2026 (MDSF)</span>
              <Verified href={sp.source} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Fact label="Valor tiempo en vehículo" value={`$${fmt(sp.vstUrbanInVehicleClpPerPaxHour)}`} unit="CLP/h-persona" />
              <Fact label="Espera y caminata" value={`$${fmt(sp.vstUrbanWaitWalkClpPerPaxHour)}`} unit="CLP/h-persona" />
              <Fact label="Tiempo de carga" value={`$${fmt(sp.vstFreightClpPerTruckHour)}`} unit="CLP/h-camión" />
              <Fact label="Tasa social" value={fmt(sp.socialDiscountRatePct, 1)} unit="%" />
            </div>
          </div>
        )}
        {tr && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted">Transporte público frente a El Cortijo</span>
              <Chip tone="good" icon="✓">Verificado · Red Movilidad</Chip>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tr.busesPerHourCaleteraEb !== undefined && <Fact label="Buses caletera oriente (obra)" value={fmt(tr.busesPerHourCaleteraEb, 1)} unit="buses/h" />}
              {tr.busesPerHourCaleteraWb !== undefined && <Fact label="Buses caletera poniente" value={fmt(tr.busesPerHourCaleteraWb, 1)} unit="buses/h" />}
              <Fact label={`Paraderos en ${fmt(tr.radiusM)} m`} value={fmt(tr.stopsCount)} />
              {tr.metro && <Fact label="Metro Los Libertadores" value={fmt(tr.metro.distanceM)} unit="m" />}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">
              Recorridos frente al acceso: {tr.routesAtFrontStops.join(" · ")}. {tr.busesSource ?? tr.source}
            </p>
          </div>
        )}
        {laws.length > 0 && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted">Marco legal (Ley Chile · bcn.cl)</span>
              <Chip tone="good" icon="✓">Verificado</Chip>
            </div>
            <ul>{laws.map((l) => <Law key={l.normId} l={l} />)}</ul>
          </div>
        )}
        {gt.tagTariffs.length > 0 && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted">Tarifas TAG de referencia (CLP por pasada)</span>
              <a href={gt.tagTariffs[0].url} target="_blank" rel="noreferrer" className="text-[11px] text-[#8fbdf5] underline decoration-dotted">{host(gt.tagTariffs[0].url)}</a>
            </div>
            <table className="w-full text-[12px] tabular">
              <thead><tr className="text-left text-[10px] uppercase text-muted"><th className="font-medium">Pórtico</th><th className="text-right font-medium">Fuera punta</th><th className="text-right font-medium">Punta</th><th className="text-right font-medium">Saturación</th></tr></thead>
              <tbody>
                {gt.tagTariffs.map((t) => (
                  <tr key={t.gantry} className="border-t border-grid text-ink-2">
                    <td className="py-1 text-ink">{t.gantry}</td><td className="text-right">${fmt(t.offPeakClp)}</td><td className="text-right">${fmt(t.peakClp)}</td><td className="text-right">${fmt(t.saturationClp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {gt.activeRoadworks.length > 0 && (
          <div>
            <div className="mb-1 text-[11px] uppercase tracking-wide text-muted">Obras activas en la zona norte ({gt.activeRoadworks.length})</div>
            <ul className="space-y-1">
              {gt.activeRoadworks.map((w) => (
                <li key={w.url + w.title} className="border-t border-grid pt-1">
                  <a href={w.url} target="_blank" rel="noreferrer" className="text-[12px] text-[#8fbdf5] underline decoration-dotted underline-offset-2 hover:text-ink">{w.title}</a>
                  <div className="text-[10px] text-muted">{host(w.url)} · {w.location}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
