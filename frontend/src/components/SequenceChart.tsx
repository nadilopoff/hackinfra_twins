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
import { ArrowRight, CheckCircle2 } from "lucide-react";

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

function formatDeltaPct(current: number, base: number): string {
  if (!Number.isFinite(base) || base <= 0) return "0%";
  const pct = Math.round(((current - base) / base) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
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
  const maxMonth = chartData.length > 0 ? chartData[chartData.length - 1].month : 60;

  const delayStages = [
    {
      id: "base",
      step: "Hoy (base)",
      value: `${delaysSec.base.toFixed(1)} s`,
      delta: "Referencia",
      tone: "border-[#22262C] bg-[#0B0C0E]",
      deltaClass: "text-slate-400",
    },
    {
      id: "truckBayOnly",
      step: `Solo bahía (M${assumptions.truckBayImplementationMonths})`,
      value: `${delaysSec.truckBayOnly.toFixed(1)} s`,
      delta: formatDeltaPct(delaysSec.truckBayOnly, delaysSec.base),
      tone: "border-emerald-500/30 bg-[#0B0C0E]",
      deltaClass: "text-emerald-400",
    },
    {
      id: "worksWithBay",
      step: `Obra con bahía (M${assumptions.rampStartMonth}–M${assumptions.rampStartMonth + assumptions.rampWorksMonths})`,
      value: `${delaysSec.worksWithBay.toFixed(1)} s`,
      delta: formatDeltaPct(delaysSec.worksWithBay, delaysSec.base),
      tone: "border-sky-500/30 bg-[#0B0C0E]",
      deltaClass: delaysSec.worksWithBay < delaysSec.base ? "text-sky-400" : "text-amber-400",
    },
    {
      id: "fullPost",
      step: "Post-obra",
      value: `${delaysSec.fullPost.toFixed(1)} s`,
      delta: formatDeltaPct(delaysSec.fullPost, delaysSec.base),
      tone: "border-emerald-500/30 bg-[#0B0C0E]",
      deltaClass: "text-emerald-400",
    },
  ];

  const pathCards = [
    {
      key: "allAtOnce",
      title: "Todo junto",
      summary: paths.allAtOnce,
      dot: "bg-amber-500",
      accent: "text-amber-300",
      border: data.best === "allAtOnce" ? "border-amber-500/50 bg-[#0B0C0E]" : "border-[#22262C] bg-[#0B0C0E]",
    },
    {
      key: "nudoceroSequence",
      title: "Bahía primero y acceso",
      summary: paths.nudoceroSequence,
      dot: "bg-sky-400",
      accent: "text-sky-300",
      border:
        data.best === "nudoceroSequence"
          ? "border-sky-500/50 bg-[#0B0C0E]"
          : "border-[#22262C] bg-[#0B0C0E]",
    },
    {
      key: "truckBayOnly",
      title: "Solo bahía (inmediato)",
      summary: paths.truckBayOnly,
      dot: "bg-emerald-500",
      accent: "text-emerald-300",
      border:
        data.best === "truckBayOnly"
          ? "border-emerald-500/50 bg-[#0B0C0E]"
          : "border-[#22262C] bg-[#0B0C0E]",
    },
  ];

  return (
    <div className="rounded-lg border border-[#22262C] bg-[#121417] p-4">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Secuencia constructiva acumulada ({maxMonth} meses)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Balance de horas-persona al habilitar la bahía en {assumptions.truckBayImplementationMonths} meses antes de
            abrir la faena del acceso en el mes {assumptions.rampStartMonth}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Todo junto{" "}
            <span className="font-mono text-slate-400">
              ({formatPositiveMonth(paths.allAtOnce.firstPositiveMonth)})
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Bahía + acceso{" "}
            <span className="font-mono text-slate-400">
              ({formatPositiveMonth(paths.nudoceroSequence.firstPositiveMonth)})
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Solo bahía{" "}
            <span className="font-mono text-slate-400">
              ({formatPositiveMonth(paths.truckBayOnly.firstPositiveMonth)})
            </span>
          </span>
        </div>
      </div>

      {/* 4 Delay progression pills */}
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {delayStages.map((stage, idx) => (
          <div
            key={stage.id}
            className={`relative rounded-md border px-2.5 py-2 ${stage.tone}`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400">
              <span className="truncate">{stage.step}</span>
              <span className={`font-mono text-[10px] font-medium tabular-nums ${stage.deltaClass}`}>
                {stage.delta}
              </span>
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-100">
              {stage.value}
            </div>
            {idx < delayStages.length - 1 && (
              <ArrowRight className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-[#121417] p-0.5 text-slate-500 sm:block" />
            )}
          </div>
        ))}
      </div>

      {/* Recharts 3-curve cumulative comparison */}
      <div className={`w-full ${compact ? "h-44" : "h-52"} ${loading ? "opacity-60" : ""}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradBayId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={gradSeqId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.12} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={gradAllId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.08} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.01} />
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
              width={50}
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
              labelFormatter={(m) => {
                const monthNum = Number(m);
                if (monthNum <= assumptions.truckBayImplementationMonths) {
                  return `Mes ${monthNum} (implementación bahía)`;
                }
                if (
                  monthNum > assumptions.rampStartMonth &&
                  monthNum <= assumptions.rampStartMonth + assumptions.rampWorksMonths
                ) {
                  return `Mes ${monthNum} (obra acceso con bahía activa)`;
                }
                return `Mes ${monthNum} (operación acumulada)`;
              }}
              formatter={(value: number, name: string) => {
                const labels: Record<string, string> = {
                  truckBayOnly: "Solo bahía (inmediato)",
                  nudoceroSequence: "Bahía primero y acceso",
                  allAtOnce: "Todo junto",
                };
                return [
                  `${value >= 0 ? "+" : ""}${Math.round(value).toLocaleString("es-CL")} h-persona`,
                  labels[name] ?? name,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#3A414B" strokeWidth={1.25} />
            <ReferenceLine
              x={assumptions.truckBayImplementationMonths}
              stroke="#10b981"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.truckBayImplementationMonths} Bahía`,
                position: "insideTopLeft",
                fill: "#34d399",
                fontSize: 10,
              }}
            />
            <ReferenceLine
              x={assumptions.rampStartMonth}
              stroke="#38bdf8"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.rampStartMonth} Acceso`,
                position: "insideTopRight",
                fill: "#7dd3fc",
                fontSize: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="allAtOnce"
              stroke="#f59e0b"
              strokeWidth={1.8}
              strokeDasharray="4 3"
              fill={`url(#${gradAllId})`}
            />
            <Area
              type="monotone"
              dataKey="nudoceroSequence"
              stroke="#38bdf8"
              strokeWidth={2.1}
              fill={`url(#${gradSeqId})`}
            />
            <Area
              type="monotone"
              dataKey="truckBayOnly"
              stroke="#10b981"
              strokeWidth={2.3}
              fill={`url(#${gradBayId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* 3-Path Summary Strip */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {pathCards.map((item) => {
          const isBest = data.best === item.key;
          return (
            <div key={item.key} className={`rounded-md border px-3 py-2 ${item.border}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  {item.title}
                </span>
                {isBest && (
                  <span className="rounded border border-emerald-500/40 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                    Mejor 60m
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between text-xs tabular-nums">
                <span className="text-slate-400">Acumulado 60m</span>
                <span className={`font-mono font-semibold ${item.accent}`}>
                  {formatKHours(item.summary.cumulativeHours60)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums text-slate-400">
                <span>24m: {formatKHours(item.summary.cumulativeHours24)}</span>
                <span>Positivo desde {formatPositiveMonth(item.summary.firstPositiveMonth)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Verdict Footer */}
      <div className="mt-2.5 flex items-start gap-2 rounded-md border border-[#22262C] bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-slate-300">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <div className="tabular-nums">
          <span className="font-medium text-slate-100">
            Demora en obra: {delaysSec.worksAllAtOnce.toFixed(1)} s todo junto frente a{" "}
            {delaysSec.worksWithBay.toFixed(1)} s con bahía previa.{" "}
          </span>
          <span className="text-slate-400">{data.verdict}</span>
        </div>
      </div>
    </div>
  );
}
