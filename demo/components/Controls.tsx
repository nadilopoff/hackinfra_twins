"use client";
import type { SimulationRequest } from "@/lib/contract";
import { PRESETS, type PresetKey } from "@/lib/presets";
import { fmt } from "@/lib/format";
import { Card, Segmented, Toggle } from "./ui";

export function Controls({ req, preset, onPreset, onChange, busy }: {
  req: SimulationRequest;
  preset: PresetKey | null;
  onPreset: (k: PresetKey) => void;
  onChange: (r: SimulationRequest) => void;
  busy: boolean;
}) {
  const i = req.intervention, c = req.construction, d = req.demandProfile;
  const setI = (p: Partial<typeof i>) => onChange({ ...req, intervention: { ...i, ...p } });
  const setC = (p: Partial<typeof c>) => onChange({ ...req, construction: { ...c, ...p } });
  const setD = (p: Partial<typeof d>) => onChange({ ...req, demandProfile: { ...d, ...p } });

  return (
    <div className="flex flex-col gap-3">
      <Card title="Escenarios de la demo" subtitle="Precalculados con el motor CTM; funcionan sin backend">
        <div className="flex flex-col gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.key} type="button" onClick={() => onPreset(p.key)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${preset === p.key ? "border-s1 bg-s1/10" : "border-grid hover:border-axis hover:bg-surface-2"}`}
            >
              <div className="text-[13px] font-semibold text-ink">{p.short}</div>
              <div className="text-[11px] leading-snug text-muted">{p.label}</div>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Intervención (obra terminada)" right={busy ? <span className="text-[11px] text-s1">Calculando…</span> : null}>
        <Toggle label="Acceso directo desde Vespucio Norte" hint="Rampa nueva hacia El Cortijo" checked={i.directAccessRamp} onChange={(v) => setI({ directAccessRamp: v })} />
        <Toggle label="Pista de desaceleración" hint="Evita el frenazo en la troncal" checked={i.decelerationLane} onChange={(v) => setI({ decelerationLane: v })} />
        <Toggle label="Semáforos adaptativos" hint="Verde según largo de cola (recomendación a UOCT)" checked={i.adaptiveSignals} onChange={(v) => setI({ adaptiveSignals: v })} />
        <Toggle label="Bahía interna de camiones" hint="Pre-acumulación dentro de El Cortijo" checked={i.dedicatedTruckBay} onChange={(v) => setI({ dedicatedTruckBay: v })} />
      </Card>

      <Card title="Obra y Plan de Refuerzo">
        <div className="space-y-2 px-2 pb-2">
          <div className="flex items-center justify-between text-[13px] text-ink">
            <span>Duración de la obra</span><span className="font-mono tabular">{fmt(c.durationMonths)} meses</span>
          </div>
          <input type="range" min={2} max={18} step={1} value={c.durationMonths} onChange={(e) => setC({ durationMonths: Number(e.target.value) })} className="w-full" aria-label="Duración de la obra en meses" />
          <div className="flex items-center justify-between text-[13px] text-ink">
            <span>Pistas intervenidas</span>
            <Segmented size="sm" value={c.closedLanes} onChange={(v) => setC({ closedLanes: v })} options={[{ value: 1 as const, label: "1 pista" }, { value: 2 as const, label: "2 pistas" }]} />
          </div>
        </div>
        <Toggle label="Faena pesada nocturna" checked={c.nightWorkOnly} onChange={(v) => setC({ nightWorkOnly: v })} />
        <div className="space-y-1 px-2 py-1.5">
          <div className="flex items-center justify-between text-[13px] text-ink">
            <span>Camiones movidos fuera de punta</span><span className="font-mono tabular">{fmt(c.truckOffPeakShiftPct)}%</span>
          </div>
          <input type="range" min={0} max={50} step={5} value={c.truckOffPeakShiftPct} onChange={(e) => setC({ truckOffPeakShiftPct: Number(e.target.value) })} className="w-full" aria-label="Porcentaje de camiones fuera de punta" />
          <div className="text-[11px] text-muted">Misma demanda diaria: solo cambia la hora</div>
        </div>
        <Toggle label="Desvío temporal señalizado" checked={c.tempDetourActive} onChange={(v) => setC({ tempDetourActive: v })} />
        <Toggle label="Ajuste semafórico de contingencia" checked={c.tempSignalsActive} onChange={(v) => setC({ tempSignalsActive: v })} />
      </Card>

      <Card title="Demanda punta" subtitle={`Semilla ${req.seed} · igual en las 4 fases`}>
        <div className="space-y-2 px-2">
          <div className="flex items-center justify-between text-[13px] text-ink"><span>Autos</span><span className="font-mono tabular">{fmt(d.carsPerHour)} veh/h</span></div>
          <input type="range" min={1200} max={3600} step={100} value={d.carsPerHour} onChange={(e) => setD({ carsPerHour: Number(e.target.value) })} className="w-full" aria-label="Autos por hora" />
          <div className="flex items-center justify-between text-[13px] text-ink"><span>Camiones</span><span className="font-mono tabular">{fmt(d.trucksPerHour)} veh/h</span></div>
          <input type="range" min={100} max={700} step={20} value={d.trucksPerHour} onChange={(e) => setD({ trucksPerHour: Number(e.target.value) })} className="w-full" aria-label="Camiones por hora" />
          <div className="flex items-center justify-between pb-1 text-[13px] text-ink">
            <span>Demanda futura</span>
            <Segmented size="sm" value={d.peakMultiplier ?? 1} onChange={(v) => setD({ peakMultiplier: v })}
              options={[{ value: 1, label: "Hoy" }, { value: 1.25, label: "+25% (mall)" }]} />
          </div>
        </div>
      </Card>
    </div>
  );
}
