"use client";

import React from "react";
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
import { isPaybackUnrecovered } from "@/lib/format";

function legendPayback(m: number): string {
  if (isPaybackUnrecovered(m)) return "no se recupera en el horizonte";
  if (m <= 0) return "inmediato";
  return `${(Math.round(m * 10) / 10).toLocaleString("es-CL", { maximumFractionDigits: 1 })} meses tras obra`;
}

function formatAxisHours(v: number): string {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toLocaleString("es-CL", { maximumFractionDigits: 1 })}M h`;
  return `${Math.round(v / 1000).toLocaleString("es-CL")}k h`;
}

interface PaybackChartProps {
  payback: PaybackAnalysis;
  durationMonths: number;
}

export function PaybackChart({ payback, durationMonths }: PaybackChartProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d121c] p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Curva del “Valle de la Muerte” · horizonte {Math.max(24, payback.monthlyCurve.length - 1)} meses desde inicio de obra
          </h3>
          <p className="text-xs text-slate-400">
            Balance acumulado de horas-persona perdidas en obra vs. recuperadas post-obra
          </p>
          <p className="text-[10px] text-slate-500">
            Payback contado desde el fin de obra (mes {durationMonths})
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-red-300">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Sin refuerzo ({legendPayback(payback.paybackMonthsRaw)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Con Plan Refuerzo ({legendPayback(payback.paybackMonthsReinforced)})
          </span>
        </div>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={payback.monthlyCurve} margin={{ top: 20, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="reinfGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="rawGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="month"
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 10 }}
              tickFormatter={(v) => `M${v}`}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 10 }}
              tickFormatter={formatAxisHours}
              width={64}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#080b11",
                borderColor: "#334155",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              labelFormatter={(m) =>
                Number(m) <= durationMonths ? `Mes ${m} (En Obra)` : `Mes ${m} (Post-Obra)`
              }
              formatter={(value: number, name: string) => [
                `${value >= 0 ? "+" : ""}${value.toLocaleString("es-CL")} h-persona`,
                name === "netHoursReinforced" ? "Con Plan Refuerzo" : "Sin Refuerzo",
              ]}
            />
            <ReferenceLine y={0} stroke="#475569" strokeWidth={1.5} />
            <ReferenceLine
              x={durationMonths}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: "Fin Obra",
                position: "top",
                fill: "#fbbf24",
                fontSize: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="netHoursRaw"
              stroke="#ef4444"
              strokeWidth={2}
              strokeDasharray="4 3"
              fill="url(#rawGrad)"
            />
            <Area
              type="monotone"
              dataKey="netHoursReinforced"
              stroke="#10b981"
              strokeWidth={2.4}
              fill="url(#reinfGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
