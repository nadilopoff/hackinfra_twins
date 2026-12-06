"use client";

import React, { useId, useMemo } from "react";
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

const fmt1 = (x: number) => x.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export interface SequenceCurvePoint {
  month: number;
  netHours: number;
}

export interface SequencePathSummary {
  label: string;
  curve: SequenceCurvePoint[];
  firstPositiveMonth: number | null;
  cumulativeHours24: number;
  cumulativeHours60: number;
}

export interface SequenceAnalysisData {
  delaysSec: {
    base: number;
    worksAllAtOnce: number;
    truckBayOnly: number;
    worksWithBay: number;
    fullPost: number;
  };
  assumptions: {
    truckBayImplementationMonths: number;
    rampStartMonth: number;
    rampWorksMonths: number;
  };
  paths: {
    allAtOnce: SequencePathSummary;
    nudoceroSequence: SequencePathSummary;
    truckBayOnly: SequencePathSummary;
  };
  best: string;
  verdict: string;
}

export interface SequenceChartProps {
  data: SequenceAnalysisData;
  loading?: boolean;
  compact?: boolean;
}

interface MergedSequencePoint {
  month: number;
  allAtOnce: number;
  nudoceroSequence: number;
  truckBayOnly: number;
}

function formatKHours(value: number): string {
  const abs = Math.abs(value);
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  if (abs >= 1000) {
    return `${sign}${Math.round(abs / 1000)}k h`;
  }
  return `${sign}${Math.round(abs)} h`;
}

function formatPositiveMonth(month: number | null): string {
  return month === null || !Number.isFinite(month) ? ">60m" : `M${month}`;
}

export function SequenceChart({ data, loading = false, compact = false }: SequenceChartProps) {
  const uid = useId().replace(/:/g, "");
  const gradBayId = `seqBayGrad-${uid}`;
  const gradSeqId = `seqNudoGrad-${uid}`;
  const gradAllId = `seqAllGrad-${uid}`;

  const chartData = useMemo<MergedSequencePoint[]>(() => {
    const byMonth = new Map<number, MergedSequencePoint>();

    const upsert = (month: number) => {
      let row = byMonth.get(month);
      if (!row) {
        row = { month, allAtOnce: 0, nudoceroSequence: 0, truckBayOnly: 0 };
        byMonth.set(month, row);
      }
      return row;
    };

    for (const pt of data.paths.allAtOnce.curve) {
      upsert(pt.month).allAtOnce = pt.netHours;
    }
    for (const pt of data.paths.nudoceroSequence.curve) {
      upsert(pt.month).nudoceroSequence = pt.netHours;
    }
    for (const pt of data.paths.truckBayOnly.curve) {
      upsert(pt.month).truckBayOnly = pt.netHours;
    }

    return Array.from(byMonth.values()).sort((a, b) => a.month - b.month);
  }, [data]);

  const { delaysSec, assumptions, paths } = data;

  return (
    <div className="rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--ink)]">
          No elijas una obra, elige una secuencia
        </h3>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px] uppercase text-[var(--ink-body)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#35c98a]" />
            Solo bahía
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#8893e8]" />
            Bahía + acceso
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#f5a623]" />
            Todo junto
          </span>
        </div>
      </div>

      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-body)] tabular-nums">
        Habilitar la bahía primero baja la demora de {fmt1(delaysSec.base)} s a{" "}
        {fmt1(delaysSec.truckBayOnly)} s antes de abrir la faena ({fmt1(delaysSec.worksWithBay)} s en obra
        frente a {fmt1(delaysSec.worksAllAtOnce)} s todo junto).
      </p>

      <div className={`mt-3 w-full ${compact ? "h-48" : "h-56"} ${loading ? "opacity-60" : ""}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
            <defs>
              <linearGradient id={gradBayId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#35c98a" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#35c98a" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={gradSeqId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8893e8" stopOpacity={0.16} />
                <stop offset="95%" stopColor="#8893e8" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={gradAllId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f5a623" stopOpacity={0.12} />
                <stop offset="95%" stopColor="#f5a623" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="2 3" stroke="#22222c" />
            <XAxis
              dataKey="month"
              stroke="#3a3a48"
              tick={{ fill: "#a8a8b2", fontSize: 10 }}
              tickLine={false}
              tickFormatter={(v) => `M${v}`}
            />
            <YAxis
              stroke="#3a3a48"
              tick={{ fill: "#a8a8b2", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k h`}
              width={48}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0e0e12",
                borderColor: "#2a2a34",
                borderRadius: "6px",
                fontSize: "11px",
                fontVariantNumeric: "tabular-nums",
              }}
              labelStyle={{ color: "#f7f7f9", marginBottom: "2px", fontWeight: 600 }}
              labelFormatter={(m) => {
                const monthNum = Number(m);
                if (monthNum <= assumptions.truckBayImplementationMonths) {
                  return `Mes ${monthNum} (habilitación bahía)`;
                }
                if (
                  monthNum > assumptions.rampStartMonth &&
                  monthNum <= assumptions.rampStartMonth + assumptions.rampWorksMonths
                ) {
                  return `Mes ${monthNum} (obra acceso con bahía)`;
                }
                return `Mes ${monthNum} (operación acumulada)`;
              }}
              formatter={(value: number, name: string) => {
                const labels: Record<string, string> = {
                  truckBayOnly: "Solo bahía",
                  nudoceroSequence: "Bahía + acceso",
                  allAtOnce: "Todo junto",
                };
                return [
                  `${value >= 0 ? "+" : ""}${Math.round(value).toLocaleString("es-CL")} h-persona`,
                  labels[name] ?? name,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#3a3a48" strokeWidth={1.25} />
            <ReferenceLine
              x={assumptions.truckBayImplementationMonths}
              stroke="#35c98a"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.truckBayImplementationMonths} Bahía`,
                position: "insideTopLeft",
                fill: "#35c98a",
                fontSize: 10,
              }}
            />
            <ReferenceLine
              x={assumptions.rampStartMonth}
              stroke="#8893e8"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.rampStartMonth} Acceso`,
                position: "insideTopRight",
                fill: "#8893e8",
                fontSize: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="allAtOnce"
              stroke="#f5a623"
              strokeWidth={1.8}
              strokeDasharray="4 3"
              fill={`url(#${gradAllId})`}
            />
            <Area
              type="monotone"
              dataKey="nudoceroSequence"
              stroke="#8893e8"
              strokeWidth={2.1}
              fill={`url(#${gradSeqId})`}
            />
            <Area
              type="monotone"
              dataKey="truckBayOnly"
              stroke="#35c98a"
              strokeWidth={2.3}
              fill={`url(#${gradBayId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Max 3 clean summary figures */}
      <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[var(--hairline-mid)] pt-3 tabular-nums">
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Solo bahía (60m)</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#35c98a]">
            {formatKHours(paths.truckBayOnly.cumulativeHours60)}
          </div>
          <div className="text-[10.5px] text-[var(--ink-muted)]">
            {fmt1(delaysSec.truckBayOnly)} s desde {formatPositiveMonth(paths.truckBayOnly.firstPositiveMonth)}
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Bahía + acceso (60m)</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#8893e8]">
            {formatKHours(paths.nudoceroSequence.cumulativeHours60)}
          </div>
          <div className="text-[10.5px] text-[var(--ink-muted)]">
            {fmt1(delaysSec.fullPost)} s post-obra ({formatPositiveMonth(paths.nudoceroSequence.firstPositiveMonth)})
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Todo junto (60m)</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#f5a623]">
            {formatKHours(paths.allAtOnce.cumulativeHours60)}
          </div>
          <div className="text-[10.5px] text-[var(--ink-muted)]">
            Positivo en {formatPositiveMonth(paths.allAtOnce.firstPositiveMonth)}
          </div>
        </div>
      </div>
    </div>
  );
}
