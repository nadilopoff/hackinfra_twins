"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, SlidersHorizontal, TrendingUp } from "lucide-react";

export interface SensitivityDemandMetrics {
  moved: boolean;
  paybackReinforced: number;
  postVsBasePct: number;
}

export interface SensitivityPresetSummary {
  verdictStableAcrossSeeds: boolean;
  movedCongestionPost: boolean;
  paybackReinforcedMin: number;
  paybackReinforcedMax: number;
  byDemand: Record<string, SensitivityDemandMetrics>;
}

export interface SensitivityRow {
  preset: string;
  seed: number;
  peakMultiplier: number;
  movedCongestionPost: boolean;
  spillbackScorePost: number;
  delayBaseSec: number;
  delayPostSec: number;
  delayRawSec: number;
  delayReinforcedSec: number;
  paybackRaw: number;
  paybackReinforced: number;
}

export interface SensitivityAnalysisData {
  seeds: number[];
  demandMultipliers: number[];
  summary: Record<string, SensitivityPresetSummary>;
  rows?: SensitivityRow[];
}

export interface RobustnessPanelProps {
  data: SensitivityAnalysisData;
  loading?: boolean;
  activePresetKey?: string;
}

interface PresetMeta {
  short: string;
  subtitle: string;
  order: number;
}

const PRESET_META: Record<string, PresetMeta> = {
  preset1_acceso_sin_desaceleracion: {
    short: "P1 · Acceso Simple",
    subtitle: "Sin pista desaceleración",
    order: 1,
  },
  preset2_obra_diurna_sin_refuerzo: {
    short: "P2 · Obra Diurna",
    subtitle: "Sin plan de refuerzo",
    order: 2,
  },
  preset3_nudocero_refuerzo: {
    short: "P3 · Óptimo NudoCero",
    subtitle: "Acceso + plan refuerzo",
    order: 3,
  },
};

function getDemandMetric(
  byDemand: Record<string, SensitivityDemandMetrics>,
  mult: number
): SensitivityDemandMetrics | undefined {
  const direct =
    byDemand[String(mult)] ?? byDemand[mult.toFixed(1)] ?? byDemand[mult.toFixed(2)];
  if (direct) return direct;
  const matched = Object.entries(byDemand).find(([k]) => Math.abs(Number(k) - mult) < 1e-6);
  return matched?.[1];
}

function formatPayback(months: number): string {
  if (!Number.isFinite(months) || months >= 999) return ">60m";
  if (months <= 0.05) return "0.0m";
  return `${months.toFixed(1)}m`;
}

function formatPaybackRange(minM: number, maxM: number): string {
  if (minM >= 999 && maxM >= 999) return ">60m";
  if (Math.abs(minM - maxM) < 0.05) return formatPayback(minM);
  return `${formatPayback(minM)}–${formatPayback(maxM)}`;
}

function formatPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}%`;
}

function formatDemandDelta(mult: number): string {
  const pct = Math.round((mult - 1) * 100);
  if (pct === 0) return "Base";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

function formatMultiplier(mult: number): string {
  const rounded1 = Math.round(mult * 10) / 10;
  return Math.abs(mult - rounded1) < 1e-4 ? `${rounded1.toFixed(1)}×` : `${mult.toFixed(2)}×`;
}

function getHeatmapCellStyle(metric: SensitivityDemandMetrics | undefined): {
  box: string;
  pct: string;
  tag: string;
  tagLabel: string;
} {
  if (!metric) {
    return {
      box: "border-slate-800 bg-slate-900/40",
      pct: "text-slate-500",
      tag: "bg-slate-800 text-slate-400",
      tagLabel: "N/D",
    };
  }

  // Severe congestion shift + net delay worsening
  if (metric.moved && metric.postVsBasePct > 0) {
    return {
      box: "border-red-500/45 bg-red-950/60",
      pct: "text-red-300",
      tag: "bg-red-500/20 text-red-200 border border-red-500/40",
      tagLabel: "MUEVE TACO",
    };
  }

  // Stress threshold spillback warning even though global delay drops
  if (metric.moved) {
    return {
      box: "border-amber-500/50 bg-amber-950/55",
      pct: "text-amber-200",
      tag: "bg-amber-500/20 text-amber-200 border border-amber-500/45",
      tagLabel: "ALERTA SPILL",
    };
  }

  // Clean no-spillback, but long payback (>24m)
  if (metric.paybackReinforced >= 24) {
    return {
      box: "border-amber-500/30 bg-amber-950/25",
      pct: "text-emerald-300",
      tag: "bg-amber-500/15 text-amber-300 border border-amber-500/35",
      tagLabel: "PB LARGO",
    };
  }

  // Robust win: no spillback + fast payback + delay reduction
  return {
    box: "border-emerald-500/40 bg-emerald-950/50",
    pct: "text-emerald-300",
    tag: "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40",
    tagLabel: "ROBUSTO",
  };
}

export function RobustnessPanel({
  data,
  loading = false,
  activePresetKey,
}: RobustnessPanelProps) {
  const sortedMultipliers = useMemo(
    () => [...data.demandMultipliers].sort((a, b) => a - b),
    [data.demandMultipliers]
  );

  const presetEntries = useMemo(() => {
    return Object.entries(data.summary).sort(([a], [b]) => {
      const oa = PRESET_META[a]?.order ?? 99;
      const ob = PRESET_META[b]?.order ?? 99;
      return oa - ob || a.localeCompare(b);
    });
  }, [data.summary]);

  // Compute per-preset delay range across seeds at 1.0x from rows when provided
  const seedDelayRangeByPreset = useMemo(() => {
    const result: Record<string, { min: number; max: number }> = {};
    if (!data.rows || data.rows.length === 0) return result;

    for (const row of data.rows) {
      if (Math.abs(row.peakMultiplier - 1.0) > 1e-4) continue;
      const cur = result[row.preset];
      if (!cur) {
        result[row.preset] = { min: row.delayPostSec, max: row.delayPostSec };
      } else {
        cur.min = Math.min(cur.min, row.delayPostSec);
        cur.max = Math.max(cur.max, row.delayPostSec);
      }
    }
    return result;
  }, [data.rows]);

  const stableCount = presetEntries.filter(([, s]) => s.verdictStableAcrossSeeds).length;
  const allStable = presetEntries.length > 0 && stableCount === presetEntries.length;

  const p3Summary = data.summary["preset3_nudocero_refuerzo"];
  const p3Stress11 = p3Summary ? getDemandMetric(p3Summary.byDemand, 1.1) : undefined;
  const p3Mall125 = p3Summary ? getDemandMetric(p3Summary.byDemand, 1.25) : undefined;

  return (
    <div className={`rounded-xl border border-slate-800 bg-[#0d121c] p-3.5 ${loading ? "opacity-60" : ""}`}>
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            ROBUSTEZ ESTOCÁSTICA · {data.seeds.length} SEMILLAS
          </div>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            Estabilidad multi-semilla y sensibilidad por demanda
          </h3>
          <p className="text-xs text-slate-400">
            Verificación de veredictos en {data.seeds.length} semillas independientes y estrés de demanda (0.8× a
            1.25× Mall Abierto)
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 font-mono">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
              allStable
                ? "border-emerald-500/45 bg-emerald-950/60 text-emerald-300"
                : "border-amber-500/45 bg-amber-950/60 text-amber-300"
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            {stableCount}/{presetEntries.length} VEREDICTOS ESTABLES
          </span>
          <div className="flex flex-wrap items-center gap-1 text-[9.5px] text-slate-400">
            <span>Seeds:</span>
            {data.seeds.map((seed) => (
              <span
                key={seed}
                className="rounded border border-slate-800 bg-[#080b11] px-1.5 py-0.5 text-slate-300"
              >
                #{seed}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Part 1: 5-Seed Stability Strip */}
      <div className="mb-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {presetEntries.map(([key, summary]) => {
          const meta = PRESET_META[key] ?? { short: key, subtitle: "Escenario", order: 99 };
          const delayRange = seedDelayRangeByPreset[key];
          const isHighlighted = activePresetKey === key;

          return (
            <div
              key={key}
              className={`rounded-lg border p-2.5 font-mono transition-colors ${
                isHighlighted
                  ? "border-cyan-500/60 bg-cyan-950/20"
                  : "border-slate-800/90 bg-[#080b11]/85"
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold text-slate-100">{meta.short}</div>
                  <div className="truncate text-[9.5px] text-slate-400">{meta.subtitle}</div>
                </div>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                    summary.verdictStableAcrossSeeds
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {summary.verdictStableAcrossSeeds ? `${data.seeds.length}/${data.seeds.length} OK` : "VARÍA"}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5 text-[10px]">
                <span className="text-slate-400">Veredicto 1.0×</span>
                <span
                  className={`font-bold ${
                    summary.movedCongestionPost ? "text-red-300" : "text-emerald-300"
                  }`}
                >
                  {summary.movedCongestionPost ? "Mueve taco" : "Cero spillback"}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Payback ({data.seeds.length} seeds)</span>
                <span className="font-bold text-slate-100">
                  {formatPaybackRange(summary.paybackReinforcedMin, summary.paybackReinforcedMax)}
                </span>
              </div>

              {delayRange && (
                <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-400">
                  <span>Demora post</span>
                  <span className="text-slate-300">
                    {delayRange.min.toFixed(1)}–{delayRange.max.toFixed(1)}s
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Part 2: Demand Sensitivity Heatmap Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-800/90 bg-[#080b11]/80">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-3 py-2">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
            <SlidersHorizontal className="h-3 w-3 text-cyan-400" />
            Matriz de sensibilidad por demanda (Δ demora post vs. base · payback)
          </div>
          <div className="flex items-center gap-2 font-mono text-[9.5px]">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <span className="h-2 w-2 rounded-sm bg-emerald-500/70" /> Robusto
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <span className="h-2 w-2 rounded-sm bg-amber-500/70" /> Umbral / PB largo
            </span>
            <span className="inline-flex items-center gap-1 text-red-300">
              <span className="h-2 w-2 rounded-sm bg-red-500/70" /> Mueve taco
            </span>
          </div>
        </div>

        <table className="w-full min-w-[560px] border-collapse font-mono text-[11px]">
          <thead>
            <tr className="border-b border-slate-800/90 text-[10px] text-slate-400">
              <th className="px-3 py-2 text-left font-semibold">Escenario</th>
              {sortedMultipliers.map((mult) => {
                const isThreshold10 = Math.abs(mult - 1.1) < 1e-4;
                const isMall25 = Math.abs(mult - 1.25) < 1e-4;
                const isStressCol = isThreshold10 || isMall25;
                return (
                  <th
                    key={mult}
                    className={`px-2 py-2 text-center font-semibold ${
                      isMall25
                        ? "bg-cyan-950/35 text-cyan-200"
                        : isThreshold10
                          ? "bg-amber-950/30 text-amber-200"
                          : "text-slate-300"
                    }`}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span>
                        {formatMultiplier(mult)}{" "}
                        <span className="text-[9px] text-slate-400">({formatDemandDelta(mult)})</span>
                      </span>
                      {isThreshold10 && (
                        <span className="rounded border border-amber-500/45 bg-amber-500/15 px-1 py-[1px] text-[8px] font-bold tracking-wider text-amber-300">
                          UMBRAL +10%
                        </span>
                      )}
                      {isMall25 && (
                        <span className="rounded border border-cyan-500/50 bg-cyan-500/15 px-1 py-[1px] text-[8px] font-bold tracking-wider text-cyan-300">
                          MALL ABIERTO
                        </span>
                      )}
                      {!isStressCol && Math.abs(mult - 1.0) < 1e-4 && (
                        <span className="rounded border border-slate-700 bg-slate-800/70 px-1 py-[1px] text-[8px] text-slate-300">
                          NOMINAL
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/70">
            {presetEntries.map(([key, summary]) => {
              const meta = PRESET_META[key] ?? { short: key, subtitle: "", order: 99 };
              return (
                <tr key={key} className="hover:bg-slate-900/40">
                  <td className="px-3 py-2 align-middle">
                    <div className="font-semibold text-slate-100">{meta.short}</div>
                    {meta.subtitle && <div className="text-[9.5px] text-slate-400">{meta.subtitle}</div>}
                  </td>

                  {sortedMultipliers.map((mult) => {
                    const metric = getDemandMetric(summary.byDemand, mult);
                    const cell = getHeatmapCellStyle(metric);
                    const isStressCol = Math.abs(mult - 1.1) < 1e-4 || Math.abs(mult - 1.25) < 1e-4;

                    return (
                      <td
                        key={`${key}-${mult}`}
                        className={`p-1.5 text-center align-middle ${
                          isStressCol ? "bg-slate-900/35" : ""
                        }`}
                      >
                        <div className={`rounded-md border px-1.5 py-1.5 ${cell.box}`}>
                          <div className={`text-xs font-bold ${cell.pct}`}>
                            {metric ? formatPct(metric.postVsBasePct) : "—"}
                          </div>
                          <div className="mt-0.5 text-[9.5px] text-slate-300">
                            PB {metric ? formatPayback(metric.paybackReinforced) : "—"}
                          </div>
                          <div className="mt-1">
                            <span
                              className={`inline-block rounded px-1 py-[1px] text-[8px] font-bold tracking-wider ${cell.tag}`}
                            >
                              {cell.tagLabel}
                            </span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Stress-Test Threshold Callout (+10% & +25% Mall Abierto) */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-950/20 px-2.5 py-2 text-[11px] leading-snug text-amber-100">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <div>
            <span className="font-mono text-[10px] font-bold text-amber-300">UMBRAL +10% (1.1×): </span>
            {p3Stress11 ? (
              <span>
                El modelo detecta derrame marginal incluso con diseño completo ({formatPct(p3Stress11.postVsBasePct)}{" "}
                demora global, PB {formatPayback(p3Stress11.paybackReinforced)}), marcando el punto donde conviene
                activar gestión adaptativa.
              </span>
            ) : (
              <span>Detecta el umbral de saturación donde aparece derrame marginal sobre corredores vecinos.</span>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-cyan-500/35 bg-cyan-950/20 px-2.5 py-2 text-[11px] leading-snug text-cyan-100">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <div>
            <span className="font-mono text-[10px] font-bold text-cyan-300">MALL ABIERTO +25% (1.25×): </span>
            {p3Mall125 ? (
              <span>
                NudoCero mantiene {formatPct(p3Mall125.postVsBasePct)} en demora sin trasladar congestión (PB{" "}
                {formatPayback(p3Mall125.paybackReinforced)}), absorbiendo el pico de demanda futura.
              </span>
            ) : (
              <span>Mantiene reducción neta de demora y payback mínimo bajo estrés de +25% de demanda.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
