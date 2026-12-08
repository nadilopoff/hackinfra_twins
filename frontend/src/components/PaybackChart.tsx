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
    <div className="rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--ink)]">Balance vial acumulado y mes de recuperación</h3>
        <div className="flex items-center gap-3 font-mono text-[10.5px] uppercase text-[var(--ink-body)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--green)]" />
            Con refuerzo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--vermilion)]" />
            Sin refuerzo
          </span>
        </div>
      </div>

      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-body)]">{keyFinding}</p>

      <div className="mt-3 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={payback.monthlyCurve} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
            <defs>
              <linearGradient id={reinfGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--green)" stopOpacity={0.18} />
                <stop offset="95%" stopColor="var(--green)" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={rawGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--vermilion)" stopOpacity={0.14} />
                <stop offset="95%" stopColor="var(--vermilion)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="2 3" stroke="var(--hairline)" />
            <XAxis
              dataKey="month"
              stroke="var(--hairline-strong)"
              tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
              tickLine={false}
              tickFormatter={(v) => `M${v}`}
            />
            <YAxis
              stroke="var(--hairline-strong)"
              tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k h`}
              width={46}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--side-lane)",
                borderColor: "var(--hairline-mid)",
                color: "var(--ink)",
                borderRadius: "6px",
                fontSize: "11px",
                fontVariantNumeric: "tabular-nums",
              }}
              labelStyle={{ color: "var(--ink)", marginBottom: "2px", fontWeight: 600 }}
              labelFormatter={(m) =>
                Number(m) <= durationMonths ? `Mes ${m} (en obra)` : `Mes ${m} (post-obra)`
              }
              formatter={(value: number, name: string) => [
                `${value >= 0 ? "+" : ""}${Math.round(value).toLocaleString("es-CL")} h-persona`,
                name === "netHoursReinforced" ? "Con refuerzo" : "Sin refuerzo",
              ]}
            />
            <ReferenceLine y={0} stroke="var(--hairline-strong)" strokeWidth={1.25} />
            <ReferenceLine
              x={durationMonths}
              stroke="var(--amber)"
              strokeDasharray="3 3"
              label={{
                value: `Fin obra (M${durationMonths})`,
                position: "insideTopRight",
                fill: "var(--amber)",
                fontSize: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="netHoursRaw"
              stroke="var(--vermilion)"
              strokeWidth={1.8}
              strokeDasharray="4 3"
              fill={`url(#${rawGradId})`}
            />
            <Area
              type="monotone"
              dataKey="netHoursReinforced"
              stroke="var(--green)"
              strokeWidth={2.2}
              fill={`url(#${reinfGradId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Max 3 clean summary figures */}
      <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[var(--hairline-mid)] pt-3 tabular-nums">
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Recuperación con plan</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[var(--green)]">
            {formatPaybackMonths(payback.paybackMonthsReinforced)}
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Recuperación sin plan</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#ff8c7a]">
            {formatPaybackMonths(payback.paybackMonthsRaw)}
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Ahorro mensual</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[var(--ink)]">
            +{Math.round(payback.monthlySavedHoursPost).toLocaleString("es-CL")} h/mes
          </div>
        </div>
      </div>
    </div>
  );
}
