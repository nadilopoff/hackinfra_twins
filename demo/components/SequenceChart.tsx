"use client";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SequenceResponse } from "@/lib/api";
import { fmt } from "@/lib/format";
import { Card, Chip } from "./ui";

const PATHS = [
  { key: "nudoceroSequence", color: "var(--s1)" },
  { key: "allAtOnce", color: "var(--s2)" },
  { key: "truckBayOnly", color: "var(--s3)" },
] as const;

const kfmt = (v: number) => (Math.abs(v) >= 1000 ? `${fmt(v / 1000)} mil` : fmt(v));

export function SequenceChart({ data, note, id }: { data: SequenceResponse; note?: string; id?: string }) {
  const rows = data.paths.allAtOnce.curve.map((p, i) => ({
    month: p.month,
    allAtOnce: p.netHours,
    nudoceroSequence: data.paths.nudoceroSequence.curve[i]?.netHours,
    truckBayOnly: data.paths.truckBayOnly.curve[i]?.netHours,
  }));
  return (
    <Card
      id={id}
      title="No elijas una obra, elige una secuencia"
      subtitle="Horas-persona ahorradas acumuladas vs. no hacer nada, mismo nudo y misma demanda, 60 meses"
      right={<Chip tone="good" icon="★">Mejor a 60 meses: {data.paths[data.best].label}</Chip>}
    >
      {note && <div className="mb-2 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-[12px] text-warning">{note}</div>}
      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-3">
        {PATHS.map(({ key, color }) => {
          const p = data.paths[key];
          return (
            <div key={key} className="rounded-lg border border-grid bg-page/60 p-3">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />{p.label}
              </div>
              <div className="stat-value mt-1 text-xl font-semibold tabular text-ink">
                {p.firstPositiveMonth == null ? "No rinde" : `Rinde desde el mes ${fmt(p.firstPositiveMonth)}`}
              </div>
              <div className="text-[11px] text-muted tabular">
                Acumulado: {kfmt(p.cumulativeHours24)} h-persona a 24 meses · {kfmt(p.cumulativeHours60)} a 60 meses
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer>
          <LineChart data={rows} margin={{ top: 10, right: 16, bottom: 4, left: 8 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey="month" type="number" domain={[0, 60]} ticks={[0, 6, 12, 18, 24, 36, 48, 60]} stroke="var(--axis)"
              tick={{ fill: "var(--muted)", fontSize: 11 }} label={{ value: "Mes", position: "insideBottomRight", offset: -2, fill: "var(--muted)", fontSize: 11 }} />
            <YAxis tickFormatter={kfmt} stroke="var(--axis)" tick={{ fill: "var(--muted)", fontSize: 11 }} width={64}
              label={{ value: "h-persona", angle: -90, position: "insideLeft", fill: "var(--muted)", fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--ink-2)" />
            <ReferenceLine x={24} stroke="var(--axis)" strokeDasharray="3 3" label={{ value: "24 meses", position: "insideTopLeft", fill: "var(--muted)", fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--axis)", borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: "var(--ink)" }} itemStyle={{ color: "var(--ink-2)" }}
              labelFormatter={(m) => `Mes ${m}`} formatter={(v: number, n) => [`${fmt(v)} h-persona`, n]} cursor={{ stroke: "var(--axis)" }}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: "var(--ink-2)" }} />
            {PATHS.map(({ key, color }) => (
              <Line key={key} type="monotone" dataKey={key} name={data.paths[key].label} stroke={color} strokeWidth={key === "nudoceroSequence" ? 3 : 2} dot={false} activeDot={{ r: 4 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{data.verdict}</p>
      <p className="mt-1 text-[11px] text-muted">
        Supuestos de calendario: bahía en {fmt(data.assumptions.truckBayImplementationMonths)} meses; acceso desde el mes {fmt(data.assumptions.rampStartMonth)} con {fmt(data.assumptions.rampWorksMonths)} meses de obra.
      </p>
    </Card>
  );
}
