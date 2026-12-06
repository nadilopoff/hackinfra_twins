"use client";

import React, { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PaybackAnalysis } from "@/types/contract";

interface PaybackChartProps {
  payback: PaybackAnalysis;
  durationMonths: number;
}

function formatPaybackMonths(months: number): string {
  if (!Number.isFinite(months) || months >= 999) return ">60 meses";
  if (months <= 0.05) return "0,0 meses";
  return `${months.toFixed(1).replace(".", ",")} meses`;
}

export function PaybackChart({ payback, durationMonths }: PaybackChartProps) {
  const uid = useId().replace(/:/g, "");
  const reinfGradId = `paybackReinf-${uid}`;
  const rawGradId = `paybackRaw-${uid}`;

  const keyFinding =
    payback.paybackMonthsReinforced < 999 && payback.paybackMonthsRaw >= 999
      ? `Con refuerzo las horas perdidas en la obra se devuelven en ${formatPaybackMonths(payback.paybackMonthsReinforced)}; sin refuerzo supera los 60 meses.`
      : payback.paybackMonthsReinforced < payback.paybackMonthsRaw
        ? `El plan de refuerzo reduce el retorno de ${formatPaybackMonths(payback.paybackMonthsRaw)} a ${formatPaybackMonths(payback.paybackMonthsReinforced)}.`
        : `Retorno acumulado estimado en ${formatPaybackMonths(payback.paybackMonthsReinforced)} tras terminar la obra.`;

  return (
    <div className="rounded-lg border border-[#22262C] bg-[#121417] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">Balance vial acumulado y mes de recuperación</h3>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Con refuerzo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Sin refuerzo
          </span>
        </div>
      </div>

      <p className="mt-1 text-xs leading-relaxed text-slate-400">{keyFinding}</p>

      <div className="mt-3 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={payback.monthlyCurve} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
            <defs>
              <linearGradient id={reinfGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={rawGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="2 3" stroke="#1F2329" />
            <XAxis
              dataKey="month"
              stroke="#3A414B"
              tick={{ fill: "#9CA3AF", fontSize: 10 }}
              tickLine={false}
              tickFormatter={(v) => `M${v}`}
            />
            <YAxis
              stroke="#3A414B"
              tick={{ fill: "#9CA3AF", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k h`}
              width={46}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0B0C0E",
                borderColor: "#22262C",
                borderRadius: "6px",
                fontSize: "11px",
                fontVariantNumeric: "tabular-nums",
              }}
              labelStyle={{ color: "#E5E7EB", marginBottom: "2px", fontWeight: 600 }}
              labelFormatter={(m) =>
                Number(m) <= durationMonths ? `Mes ${m} (en obra)` : `Mes ${m} (post-obra)`
              }
              formatter={(value: number, name: string) => [
                `${value >= 0 ? "+" : ""}${Math.round(value).toLocaleString("es-CL")} h-persona`,
                name === "netHoursReinforced" ? "Con refuerzo" : "Sin refuerzo",
              ]}
            />
            <ReferenceLine y={0} stroke="#3A414B" strokeWidth={1.25} />
            <ReferenceLine
              x={durationMonths}
              stroke="#d97706"
              strokeDasharray="3 3"
              label={{
                value: `Fin obra (M${durationMonths})`,
                position: "insideTopRight",
                fill: "#f59e0b",
                fontSize: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="netHoursRaw"
              stroke="#ef4444"
              strokeWidth={1.8}
              strokeDasharray="4 3"
              fill={`url(#${rawGradId})`}
            />
            <Area
              type="monotone"
              dataKey="netHoursReinforced"
              stroke="#10b981"
              strokeWidth={2.2}
              fill={`url(#${reinfGradId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Max 3 clean summary figures (hairline divider, no nested borders) */}
      <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[#22262C] pt-3 tabular-nums">
        <div>
          <div className="text-[11px] text-slate-400">Payback con refuerzo</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
            {formatPaybackMonths(payback.paybackMonthsReinforced)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Payback sin refuerzo</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-red-300">
            {formatPaybackMonths(payback.paybackMonthsRaw)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Ahorro mensual post-obra</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
            +{Math.round(payback.monthlySavedHoursPost).toLocaleString("es-CL")} h/mes
          </div>
        </div>
      </div>
    </div>
  );
}
