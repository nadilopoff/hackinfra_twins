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
import { ArrowRight, CheckCircle2, Layers, Sparkles } from "lucide-react";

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
      step: "01 · HOY",
      title: "Base actual",
      value: `${delaysSec.base.toFixed(1)}s`,
      delta: "Ref.",
      tone: "border-slate-700/90 bg-slate-900/75 text-slate-200",
      deltaClass: "text-slate-400",
    },
    {
      id: "truckBayOnly",
      step: `02 · MES ${assumptions.truckBayImplementationMonths}`,
      title: "Solo bahía",
      value: `${delaysSec.truckBayOnly.toFixed(1)}s`,
      delta: formatDeltaPct(delaysSec.truckBayOnly, delaysSec.base),
      tone: "border-emerald-500/40 bg-emerald-950/35 text-emerald-100",
      deltaClass: "text-emerald-400",
    },
    {
      id: "worksWithBay",
      step: `03 · M${assumptions.rampStartMonth}–M${assumptions.rampStartMonth + assumptions.rampWorksMonths}`,
      title: "Obra con bahía",
      value: `${delaysSec.worksWithBay.toFixed(1)}s`,
      delta: formatDeltaPct(delaysSec.worksWithBay, delaysSec.base),
      tone: "border-cyan-500/40 bg-cyan-950/35 text-cyan-100",
      deltaClass: delaysSec.worksWithBay < delaysSec.base ? "text-cyan-300" : "text-amber-300",
    },
    {
      id: "fullPost",
      step: "04 · POST-OBRA",
      title: "Acceso + bahía",
      value: `${delaysSec.fullPost.toFixed(1)}s`,
      delta: formatDeltaPct(delaysSec.fullPost, delaysSec.base),
      tone: "border-emerald-500/35 bg-[#0a141c] text-emerald-100",
      deltaClass: "text-emerald-300",
    },
  ];

  const pathCards = [
    {
      key: "allAtOnce",
      title: "Todo junto",
      summary: paths.allAtOnce,
      dot: "bg-amber-400",
      accent: "text-amber-300",
      border: data.best === "allAtOnce" ? "border-amber-500/60 bg-amber-950/25" : "border-slate-800/90 bg-[#080b11]/80",
    },
    {
      key: "nudoceroSequence",
      title: "Bahía 1° + acceso",
      summary: paths.nudoceroSequence,
      dot: "bg-cyan-400",
      accent: "text-cyan-300",
      border:
        data.best === "nudoceroSequence"
          ? "border-cyan-500/60 bg-cyan-950/25"
          : "border-slate-800/90 bg-[#080b11]/80",
    },
    {
      key: "truckBayOnly",
      title: "Solo bahía (inmediato)",
      summary: paths.truckBayOnly,
      dot: "bg-emerald-400",
      accent: "text-emerald-300",
      border:
        data.best === "truckBayOnly"
          ? "border-emerald-500/60 bg-emerald-950/25"
          : "border-slate-800/90 bg-[#080b11]/80",
    },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d121c] p-3.5">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-cyan-300">
            <Layers className="h-3 w-3" />
            SECUENCIACIÓN ÓPTIMA · {maxMonth} MESES
          </div>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            No elijas una obra, elige una secuencia
          </h3>
          <p className="text-xs text-slate-400">
            Horas-persona acumuladas vs. base al construir bahía en {assumptions.truckBayImplementationMonths}m antes de
            iniciar el acceso (Mes {assumptions.rampStartMonth})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Todo junto (M{paths.allAtOnce.firstPositiveMonth})
          </span>
          <span className="inline-flex items-center gap-1.5 text-cyan-300">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Bahía + acceso (M{paths.nudoceroSequence.firstPositiveMonth})
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Solo bahía (M{paths.truckBayOnly.firstPositiveMonth})
          </span>
        </div>
      </div>

      {/* 4 Mini Pills: Delay progression across sequence */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {delayStages.map((stage, idx) => (
          <div
            key={stage.id}
            className={`relative rounded-lg border px-2.5 py-2 font-mono ${stage.tone}`}
          >
            <div className="flex items-center justify-between gap-1 text-[9px] tracking-wider text-slate-400">
              <span className="truncate">{stage.step}</span>
              <span className={`font-bold ${stage.deltaClass}`}>{stage.delta}</span>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between gap-1">
              <span className="truncate text-[10px] text-slate-300">{stage.title}</span>
              <span className="text-sm font-bold text-slate-50">{stage.value}</span>
            </div>
            {idx < delayStages.length - 1 && (
              <ArrowRight className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-[#0d121c] p-0.5 text-slate-500 sm:block" />
            )}
          </div>
        ))}
      </div>

      {/* Recharts 3-curve cumulative comparison */}
      <div className={`w-full ${compact ? "h-48" : "h-56"} ${loading ? "opacity-60" : ""}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradBayId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={gradSeqId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={gradAllId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.01} />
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
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k h`}
              width={50}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#080b11",
                borderColor: "#334155",
                borderRadius: "8px",
                fontSize: "11px",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
              labelFormatter={(m) => {
                const monthNum = Number(m);
                if (monthNum <= assumptions.truckBayImplementationMonths) {
                  return `Mes ${monthNum} · Implementación bahía`;
                }
                if (
                  monthNum > assumptions.rampStartMonth &&
                  monthNum <= assumptions.rampStartMonth + assumptions.rampWorksMonths
                ) {
                  return `Mes ${monthNum} · Obra acceso (con bahía activa)`;
                }
                return `Mes ${monthNum} · Operación acumulada`;
              }}
              formatter={(value: number, name: string) => {
                const labels: Record<string, string> = {
                  truckBayOnly: "Solo bahía (inmediato)",
                  nudoceroSequence: "Bahía 1° + acceso",
                  allAtOnce: "Todo junto",
                };
                return [
                  `${value >= 0 ? "+" : ""}${Math.round(value).toLocaleString("es-CL")} h-persona`,
                  labels[name] ?? name,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#475569" strokeWidth={1.5} />
            <ReferenceLine
              x={assumptions.truckBayImplementationMonths}
              stroke="#10b981"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.truckBayImplementationMonths} Bahía`,
                position: "insideTopLeft",
                fill: "#34d399",
                fontSize: 9,
              }}
            />
            <ReferenceLine
              x={assumptions.rampStartMonth}
              stroke="#22d3ee"
              strokeDasharray="3 3"
              label={{
                value: `M${assumptions.rampStartMonth} Acceso`,
                position: "insideTopRight",
                fill: "#67e8f9",
                fontSize: 9,
              }}
            />
            <Area
              type="monotone"
              dataKey="allAtOnce"
              stroke="#f59e0b"
              strokeWidth={1.9}
              strokeDasharray="5 3"
              fill={`url(#${gradAllId})`}
            />
            <Area
              type="monotone"
              dataKey="nudoceroSequence"
              stroke="#06b6d4"
              strokeWidth={2.3}
              fill={`url(#${gradSeqId})`}
            />
            <Area
              type="monotone"
              dataKey="truckBayOnly"
              stroke="#10b981"
              strokeWidth={2.5}
              fill={`url(#${gradBayId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* 3-Path KPI Comparison Strip */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {pathCards.map((item) => {
          const isBest = data.best === item.key;
          return (
            <div key={item.key} className={`rounded-lg border px-2.5 py-2 font-mono ${item.border}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-200">
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  {item.title}
                </span>
                {isBest && (
                  <span className="inline-flex items-center gap-0.5 rounded border border-emerald-500/50 bg-emerald-500/15 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-300">
                    <Sparkles className="h-2.5 w-2.5" />
                    TOP 60M
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between text-[11px]">
                <span className="text-slate-400">60 meses:</span>
                <span className={`font-bold ${item.accent}`}>
                  {formatKHours(item.summary.cumulativeHours60)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                <span>24m: {formatKHours(item.summary.cumulativeHours24)}</span>
                <span>Positivo: M{item.summary.firstPositiveMonth}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Verdict Footer */}
      <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-800/90 bg-[#080b11]/90 px-3 py-2 text-[11px] leading-relaxed text-slate-300">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <div>
          <span className="font-mono text-[10px] font-semibold text-emerald-300">
            VEREDICTO SECUENCIA (obra todo junto: {delaysSec.worksAllAtOnce.toFixed(1)}s vs. con bahía:{" "}
            {delaysSec.worksWithBay.toFixed(1)}s):{" "}
          </span>
          <span>{data.verdict}</span>
        </div>
      </div>
    </div>
  );
}
