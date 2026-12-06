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

export function PaybackChart({ payback, durationMonths }: PaybackChartProps) {
  const uid = useId().replace(/:/g, "");
  const reinfGradId = `paybackReinf-${uid}`;
  const rawGradId = `paybackRaw-${uid}`;
  const horizonMonths = Math.max(24, payback.monthlyCurve.length - 1);

  return (
    <div className="rounded-lg border border-[#22262C] bg-[#121417] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Balance vial acumulado y payback ({horizonMonths} meses)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Horas-persona perdidas durante la obra frente a horas recuperadas en operación
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            Sin refuerzo{" "}
            <span className="font-mono font-medium text-red-300">
              ({payback.paybackMonthsRaw >= 999 ? ">60m" : `${payback.paybackMonthsRaw}m`})
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Con refuerzo{" "}
            <span className="font-mono font-medium text-emerald-300">
              ({payback.paybackMonthsReinforced >= 999 ? ">60m" : `${payback.paybackMonthsReinforced}m`})
            </span>
          </span>
        </div>
      </div>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={payback.monthlyCurve} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={reinfGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={rawGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.12} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 3" stroke="#1F2329" />
            <XAxis
              dataKey="month"
              stroke="#4B5563"
              tick={{ fill: "#9CA3AF", fontSize: 10 }}
              tickFormatter={(v) => `M${v}`}
            />
            <YAxis
              stroke="#4B5563"
              tick={{ fill: "#9CA3AF", fontSize: 10 }}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k h`}
              width={48}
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
                name === "netHoursReinforced" ? "Con plan de refuerzo" : "Sin refuerzo",
              ]}
            />
            <ReferenceLine y={0} stroke="#3A414B" strokeWidth={1.25} />
            <ReferenceLine
              x={durationMonths}
              stroke="#d97706"
              strokeDasharray="3 3"
              label={{
                value: "Fin obra",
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
    </div>
  );
}
