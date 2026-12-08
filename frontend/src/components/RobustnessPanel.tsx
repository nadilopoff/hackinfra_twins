"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, TrendingUp } from "lucide-react";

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

export interface YardCapacitySensitivityRow {
  yardCapacityPcePerSec: number;
  baseDelaySec: number;
  baseCaleteraQueueM: number;
  bayOnlyDelaySec: number;
  bayBenefitPct: number;
}

export interface SensitivityAnalysisData {
  seeds: number[];
  demandMultipliers: number[];
  summary: Record<string, SensitivityPresetSummary>;
  rows?: SensitivityRow[];
  yardCapacitySensitivity?: YardCapacitySensitivityRow[];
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
    short: "Acceso simple",
    subtitle: "Sin pista de desaceleración",
    order: 1,
  },
  preset2_obra_diurna_sin_refuerzo: {
    short: "Obra diurna",
    subtitle: "Sin plan de refuerzo",
    order: 2,
  },
  preset3_nudocero_refuerzo: {
    short: "Óptimo nud0",
    subtitle: "Acceso con plan de refuerzo",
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

const fmt1 = (x: number) => x.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function formatPayback(months: number): string {
  if (!Number.isFinite(months) || months >= 999) return "más de 60 meses";
  if (months < 1) return "< 1 mes";
  const r = Math.round(months * 10) / 10;
  return `${r.toLocaleString("es-CL", { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 })} meses`;
}

function formatPaybackRange(minM: number, maxM: number): string {
  if (minM >= 999 && maxM >= 999) return "más de 60 meses";
  if (formatPayback(minM) === formatPayback(maxM)) return formatPayback(minM);
  return `${formatPayback(minM)}–${formatPayback(maxM)}`;
}

function formatPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${fmt1(rounded)} %`;
}

function formatDemandDelta(mult: number): string {
  const pct = Math.round((mult - 1) * 100);
  if (pct === 0) return "Base";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

function formatMultiplier(mult: number): string {
  const rounded1 = Math.round(mult * 10) / 10;
  return Math.abs(mult - rounded1) < 1e-4
    ? `${fmt1(rounded1)}×`
    : `${mult.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×`;
}

function getHeatmapCellStyle(metric: SensitivityDemandMetrics | undefined): {
  box: string;
  pct: string;
  tag: string;
  tagLabel: string;
} {
  if (!metric) {
    return {
      box: "border-[var(--hairline-mid)] bg-[var(--canvas)]",
      pct: "text-[var(--ink-muted)]",
      tag: "text-[var(--ink-muted)]",
      tagLabel: "Sin dato",
    };
  }

  if (metric.moved && metric.postVsBasePct > 0) {
    return {
      box: "border-[rgb(var(--vermilion-rgb)/0.4)] bg-[rgb(var(--vermilion-rgb)/0.12)]",
      pct: "text-[var(--vermilion)]",
      tag: "text-[var(--vermilion)]",
      tagLabel: "Mueve taco",
    };
  }

  if (metric.moved) {
    return {
      box: "border-[rgb(var(--amber-rgb)/0.45)] bg-[rgb(var(--amber-rgb)/0.12)]",
      pct: "text-[var(--amber)]",
      tag: "text-[var(--amber)]",
      tagLabel: "Alerta derrame",
    };
  }

  if (metric.paybackReinforced >= 24) {
    return {
      box: "border-[rgb(var(--amber-rgb)/0.35)] bg-[rgb(var(--amber-rgb)/0.10)]",
      pct: "text-[var(--green)]",
      tag: "text-[var(--amber)]",
      tagLabel: "Recuperación lenta",
    };
  }

  return {
    box: "border-[rgb(var(--green-rgb)/0.35)] bg-[rgb(var(--green-rgb)/0.12)]",
    pct: "text-[var(--green)]",
    tag: "text-[var(--green)]",
    tagLabel: "Robusto",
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
    <div className={`rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4 ${loading ? "opacity-60" : ""}`}>
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            Estabilidad en {data.seeds.length} semillas y sensibilidad por demanda
          </h3>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Consistencia de veredictos ante variación estocástica y estrés de flujo (0,8× a 1,25×)
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium tabular-nums ${
              allStable
                ? "border-[rgb(var(--green-rgb)/0.38)] bg-[rgb(var(--green-rgb)/0.12)] text-[var(--green)]"
                : "border-[rgb(var(--amber-rgb)/0.38)] bg-[rgb(var(--amber-rgb)/0.12)] text-[var(--amber)]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {stableCount}/{presetEntries.length} veredictos estables
          </span>
          <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
            <span>Semillas:</span>
            {data.seeds.map((seed) => (
              <span
                key={seed}
                className="rounded border border-[var(--hairline-mid)] bg-[var(--canvas)] px-1.5 py-0.5 text-[var(--ink-body)]"
              >
                #{seed}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 5-Seed Stability Strip */}
      <div className="mb-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {presetEntries.map(([key, summary]) => {
          const meta = PRESET_META[key] ?? { short: key, subtitle: "Escenario", order: 99 };
          const delayRange = seedDelayRangeByPreset[key];
          const isHighlighted = activePresetKey === key;

          return (
            <div
              key={key}
              className={`rounded-md border p-2.5 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                isHighlighted
                  ? "border-[rgb(var(--indigo-light-rgb)/0.6)] bg-[var(--canvas)]"
                  : "border-[var(--hairline-mid)] bg-[var(--canvas)]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[var(--ink)]">{meta.short}</div>
                  <div className="truncate text-[11px] text-[var(--ink-muted)]">{meta.subtitle}</div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                    summary.verdictStableAcrossSeeds
                      ? "border-[rgb(var(--green-rgb)/0.38)] bg-[rgb(var(--green-rgb)/0.12)] text-[var(--green)]"
                      : "border-[rgb(var(--amber-rgb)/0.38)] bg-[rgb(var(--amber-rgb)/0.12)] text-[var(--amber)]"
                  }`}
                >
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  {summary.verdictStableAcrossSeeds ? `${data.seeds.length}/${data.seeds.length}` : "Varía"}
                </span>
              </div>

              <div className="mt-2 space-y-1 border-t border-[var(--hairline)] pt-2 text-[11px] tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Veredicto 1,0×</span>
                  <span
                    className={`font-medium ${
                      summary.movedCongestionPost ? "text-[var(--vermilion)]" : "text-[var(--green)]"
                    }`}
                  >
                    {summary.movedCongestionPost ? "Mueve taco" : "Sin derrame"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Recupera horas de obra ({data.seeds.length} semillas)</span>
                  <span className="font-mono font-semibold text-[var(--ink)]">
                    {formatPaybackRange(summary.paybackReinforcedMin, summary.paybackReinforcedMax)}
                  </span>
                </div>

                {delayRange && (
                  <div className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span>Demora post</span>
                    <span className="font-mono text-[var(--ink-body)]">
                      {fmt1(delayRange.min)}–{fmt1(delayRange.max)} s
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Demand Sensitivity Heatmap Table */}
      <div className="overflow-x-auto rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--map-well)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] px-3 py-2">
          <div className="text-xs font-medium text-[var(--ink)]">
            Sensibilidad por demanda (cambio de demora post-obra y recuperación)
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[var(--green)]" /> Robusto
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[var(--amber)]" /> Umbral o recuperación lenta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[var(--vermilion)]" /> Mueve taco
            </span>
          </div>
        </div>

        <table className="w-full min-w-[560px] border-collapse text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[var(--hairline)] text-[11px] text-[var(--ink-muted)]">
              <th className="px-3 py-2 text-left font-medium">Escenario</th>
              {sortedMultipliers.map((mult) => {
                const isThreshold10 = Math.abs(mult - 1.1) < 1e-4;
                const isMall25 = Math.abs(mult - 1.25) < 1e-4;
                const isNominal = Math.abs(mult - 1.0) < 1e-4;
                return (
                  <th
                    key={mult}
                    className={`px-2 py-2 text-center font-medium ${
                      isMall25
                        ? "bg-[rgb(var(--indigo-rgb)/0.12)] text-[var(--indigo-light)]"
                        : isThreshold10
                          ? "bg-[rgb(var(--amber-rgb)/0.10)] text-[var(--amber)]"
                          : "text-[var(--ink-body)]"
                    }`}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="font-mono">
                        {formatMultiplier(mult)}{" "}
                        <span className="text-[10px] text-[var(--ink-muted)]">({formatDemandDelta(mult)})</span>
                      </span>
                      {isThreshold10 && (
                        <span className="rounded border border-[rgb(var(--amber-rgb)/0.45)] bg-[rgb(var(--amber-rgb)/0.14)] px-1.5 py-[1px] text-[9.5px] font-medium text-[var(--amber)]">
                          Umbral +10%
                        </span>
                      )}
                      {isMall25 && (
                        <span className="rounded border border-[rgb(var(--indigo-rgb)/0.45)] bg-[rgb(var(--indigo-rgb)/0.14)] px-1.5 py-[1px] text-[9.5px] font-medium text-[var(--indigo-light)]">
                          Mall abierto
                        </span>
                      )}
                      {isNominal && (
                        <span className="rounded border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-1.5 py-[1px] text-[9.5px] text-[var(--ink-body)]">
                          Nominal
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--hairline)]">
            {presetEntries.map(([key, summary]) => {
              const meta = PRESET_META[key] ?? { short: key, subtitle: "", order: 99 };
              return (
                <tr key={key} className="hover:bg-[rgb(var(--hairline-rgb)/0.4)]">
                  <td className="px-3 py-2 align-middle">
                    <div className="font-medium text-[var(--ink)]">{meta.short}</div>
                    {meta.subtitle && <div className="text-[11px] text-[var(--ink-muted)]">{meta.subtitle}</div>}
                  </td>

                  {sortedMultipliers.map((mult) => {
                    const metric = getDemandMetric(summary.byDemand, mult);
                    const cell = getHeatmapCellStyle(metric);
                    const isStressCol = Math.abs(mult - 1.1) < 1e-4 || Math.abs(mult - 1.25) < 1e-4;

                    return (
                      <td
                        key={`${key}-${mult}`}
                        className={`p-1.5 text-center align-middle ${
                          isStressCol ? "bg-[rgb(var(--hairline-rgb)/0.35)]" : ""
                        }`}
                      >
                        <div className={`rounded border px-2 py-1.5 ${cell.box}`}>
                          <div className={`font-mono text-xs font-semibold ${cell.pct}`}>
                            {metric ? formatPct(metric.postVsBasePct) : "—"}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[var(--ink-body)]">
                            Recupera {metric ? formatPayback(metric.paybackReinforced) : "—"}
                          </div>
                          <div className={`mt-0.5 text-[10px] font-medium ${cell.tag}`}>
                            {cell.tagLabel}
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

      {/* Stress-Test Threshold Callouts (+10% & +25% Mall Abierto) */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-md border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 text-xs leading-snug text-[var(--ink-body)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--amber)]" />
          <div className="tabular-nums">
            <span className="font-medium text-[var(--amber)]">Umbral +10% (1,1×): </span>
            {p3Stress11 ? (
              <span className="text-[var(--ink-muted)]">
                El modelo alerta derrame marginal aun con diseño completo ({formatPct(p3Stress11.postVsBasePct)} en
                demora global, recupera las horas de obra en {formatPayback(p3Stress11.paybackReinforced)}), marcando el punto para activar
                gestión adaptativa.
              </span>
            ) : (
              <span className="text-[var(--ink-muted)]">
                Señala el umbral donde aparece derrame marginal sobre corredores vecinos.
              </span>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-md border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2 text-xs leading-snug text-[var(--ink-body)]">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--indigo-light)]" />
          <div className="tabular-nums">
            <span className="font-medium text-[var(--indigo-light)]">Mall abierto +25% (1,25×): </span>
            {p3Mall125 ? (
              <span className="text-[var(--ink-muted)]">
                nud0 mantiene {formatPct(p3Mall125.postVsBasePct)} en demora sin trasladar congestión (recupera las horas de obra en{" "}
                {formatPayback(p3Mall125.paybackReinforced)}), absorbiendo el pico de demanda futura.
              </span>
            ) : (
              <span className="text-[var(--ink-muted)]">
                Mantiene reducción neta de demora y recuperación rápida bajo estrés de +25% de demanda.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Epistemic Sensitivity Strip: yardCapacityPcePerSec (unverified assumption disclosure) */}
      {data.yardCapacitySensitivity && data.yardCapacitySensitivity.length > 0 && (
        <div className="mt-2.5 rounded-md border border-[var(--hairline-mid)] bg-[var(--canvas)] px-3 py-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink)]">
              Sensibilidad al supuesto de portería El Cortijo (capacidad de patio, por validar en terreno)
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">yardCapacityPcePerSec (PCE/s)</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 tabular-nums">
            {data.yardCapacitySensitivity.map((row) => (
              <div
                key={row.yardCapacityPcePerSec}
                className="rounded border border-[var(--hairline)] bg-[var(--side-lane)] px-2 py-1.5 text-[11px]"
              >
                <div className="font-mono font-semibold text-[var(--ink)]">
                  {row.yardCapacityPcePerSec.toFixed(3).replace(".", ",")} PCE/s
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                  Cola caletera: <span className="font-mono text-[var(--ink-body)]">{fmt1(row.baseCaleteraQueueM)} m</span>
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  Solo bahía:{" "}
                  <span
                    className={`font-mono font-medium ${
                      row.bayBenefitPct < -5 ? "text-[var(--green)]" : "text-[var(--ink-body)]"
                    }`}
                  >
                    {formatPct(row.bayBenefitPct)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
