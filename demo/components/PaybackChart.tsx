"use client";
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CompareSimulationResponse } from "@/lib/contract";
import { fmt, fmtPayback, NO_PAYBACK } from "@/lib/format";
import { Card, Chip, Stat } from "./ui";

const kfmt = (v: number) => (Math.abs(v) >= 1000 ? `${fmt(v / 1000)} mil` : fmt(v));

export function PaybackChart({ res, id }: { res: CompareSimulationResponse; id?: string }) {
  const pb = res.payback;
  const dur = res.request.construction.durationMonths;
  const curve = pb.monthlyCurve;
  const maxMonth = curve[curve.length - 1]?.month ?? 24;
  const crossRaw = pb.paybackMonthsRaw < NO_PAYBACK ? dur + pb.paybackMonthsRaw : null;
  const crossRei = pb.paybackMonthsReinforced < NO_PAYBACK ? dur + pb.paybackMonthsReinforced : null;

  return (
    <Card
      id={id}
      title="Valle de la Muerte de la obra"
      subtitle="Horas-persona netas acumuladas vs. no hacer nada (bajo 0 = la obra todavía cuesta más de lo que ahorra)"
    >
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Payback sin refuerzo" value={fmtPayback(pb.paybackMonthsRaw)} foot="tras terminar la obra" />
        <Stat label="Payback con refuerzo" value={fmtPayback(pb.paybackMonthsReinforced)} foot="tras terminar la obra" />
        <Stat label="Perdidas en obra" value={kfmt(pb.constructionLostHoursRaw)} unit="h-persona"
          foot={<>con refuerzo: <b className="text-ink-2">{kfmt(pb.constructionLostHoursReinforced)}</b></>} />
        <Stat label="Ahorro post-obra" value={kfmt(pb.monthlySavedHoursPost)} unit="h-persona/mes" />
      </div>
      <div className="h-[300px] w-full">
        <ResponsiveContainer>
          <LineChart data={curve} margin={{ top: 18, right: 16, bottom: 4, left: 8 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <ReferenceArea x1={0} x2={Math.min(dur, maxMonth)} fill="#fab219" fillOpacity={0.06} />
            <XAxis dataKey="month" type="number" domain={[0, maxMonth]} tickCount={8} stroke="var(--axis)"
              tick={{ fill: "var(--muted)", fontSize: 11 }} label={{ value: "Mes", position: "insideBottomRight", offset: -2, fill: "var(--muted)", fontSize: 11 }} />
            <YAxis tickFormatter={kfmt} stroke="var(--axis)" tick={{ fill: "var(--muted)", fontSize: 11 }} width={64}
              label={{ value: "h-persona", angle: -90, position: "insideLeft", fill: "var(--muted)", fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--ink-2)" strokeWidth={1} />
            <ReferenceLine x={dur} stroke="#fab219" strokeDasharray="4 3"
              label={{ value: `Fin de obra · mes ${fmt(dur)}`, position: "top", fill: "#fab219", fontSize: 11 }} />
            {crossRei !== null && crossRei <= maxMonth && (
              <ReferenceLine x={crossRei} stroke="var(--s1)" strokeDasharray="2 3"
                label={{ value: `Recupera · mes ${fmt(crossRei, 1)}`, position: "insideTopRight", fill: "#8fbdf5", fontSize: 11 }} />
            )}
            {crossRaw !== null && crossRaw <= maxMonth && (
              <ReferenceLine x={crossRaw} stroke="var(--s2)" strokeDasharray="2 3"
                label={{ value: `Recupera · mes ${fmt(crossRaw, 1)}`, position: "insideBottomRight", fill: "#ef9a75", fontSize: 11 }} />
            )}
            <Tooltip
              contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--axis)", borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: "var(--ink)" }} itemStyle={{ color: "var(--ink-2)" }}
              labelFormatter={(m) => `Mes ${m}`}
              formatter={(v: number, n) => [`${fmt(v)} h-persona`, n]}
              cursor={{ stroke: "var(--axis)" }}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: "var(--ink-2)" }} />
            <Line type="monotone" dataKey="netHoursRaw" name="Obra sin plan" stroke="var(--s2)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="netHoursReinforced" name="Obra con Plan de Refuerzo" stroke="var(--s1)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted">
        <Chip tone="neutral" icon={false}>Banda amarilla = meses de obra</Chip>
        {pb.paybackMonthsRaw >= NO_PAYBACK && <Chip tone="critical">Sin refuerzo: no se recupera en el horizonte</Chip>}
        {pb.paybackMonthsReinforced >= NO_PAYBACK && <Chip tone="critical">Con refuerzo: no se recupera en el horizonte</Chip>}
        {crossRaw !== null && crossRaw > maxMonth && <Chip tone="serious">Sin refuerzo recupera después del mes {fmt(maxMonth)} (mes {fmt(crossRaw, 1)})</Chip>}
      </div>
    </Card>
  );
}
