"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Zap } from "lucide-react";
import {
  type CompareSimulationResponse,
  type GroundTruthResponse,
  type OptimizeResponse,
  type SinglePhaseResult,
  type SensitivityResponse,
  type SequenceResponse,
  type SimulationRequest,
} from "@/types/contract";
import { COST_BENCHMARKS, formatPaybackLabel, type DetailTab } from "./workspaceUtils";

const PaybackChart = dynamic(
  () => import("@/components/PaybackChart").then((m) => m.PaybackChart),
  { ssr: false }
);
const RobustnessPanel = dynamic(
  () => import("@/components/RobustnessPanel").then((m) => m.RobustnessPanel),
  { ssr: false }
);
const SequenceChart = dynamic(
  () => import("@/components/SequenceChart").then((m) => m.SequenceChart),
  { ssr: false }
);

export interface TechnicalDetailsDrawerProps {
  detailTab: DetailTab;
  onSelectDetailTab: (tab: DetailTab) => void;
  sequenceData: SequenceResponse | null;
  isSimulating: boolean;
  sim: CompareSimulationResponse;
  durationMonths: number;
  activePhaseData: SinglePhaseResult;
  basePhase: SinglePhaseResult;
  groundTruth: GroundTruthResponse;
  concessionStartYear: number;
  concessionEndYear: number;
  busesPerHour: number;
  busRoutesCount: number;
  metroDistanceM: number;
  vstClp: number;
  walmartUf: number;
  optResult: OptimizeResponse | null;
  isOptimizing: boolean;
  onRunOptimizer: () => void;
  onApplyCandidateConfig: (config: SimulationRequest) => void;
  sensitivityData: SensitivityResponse | null;
}

const DETAIL_TABS = [
  { id: "sequence" as DetailTab, label: "Secuencia y retorno" },
  { id: "kpis" as DetailTab, label: "KPIs y corredores" },
  { id: "terreno" as DetailTab, label: "Terreno, permisos y Croma" },
  { id: "optimizer" as DetailTab, label: "Optimizador 192 comb." },
] as const;

export function TechnicalDetailsDrawer({
  detailTab,
  onSelectDetailTab,
  sequenceData,
  isSimulating,
  sim,
  durationMonths,
  activePhaseData,
  basePhase,
  groundTruth,
  concessionStartYear,
  concessionEndYear,
  busesPerHour,
  busRoutesCount,
  metroDistanceM,
  vstClp,
  walmartUf,
  optResult,
  isOptimizing,
  onRunOptimizer,
  onApplyCandidateConfig,
  sensitivityData,
}: TechnicalDetailsDrawerProps) {
  return (
    <section className="animate-surface-enter border-t border-[var(--hairline-mid)] bg-[var(--diagram-bg)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {DETAIL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectDetailTab(t.id)}
              className={`pressable rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] ${
                detailTab === t.id
                  ? "bg-[var(--indigo)] text-white"
                  : "text-[var(--ink-body)] hover:bg-[var(--side-lane)] hover:text-[var(--ink)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Profundidad técnica bajo demanda
        </span>
      </div>

      <div className="p-5">
        {detailTab === "sequence" && (
          <div className="grid gap-4 lg:grid-cols-2">
            {sequenceData && <SequenceChart data={sequenceData} loading={isSimulating} compact />}
            <PaybackChart payback={sim.payback} durationMonths={durationMonths} />
          </div>
        )}

        {detailTab === "kpis" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid grid-cols-2 divide-x divide-y divide-[var(--hairline-mid)] rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
              {[
                {
                  label: "Atraso promedio / veh",
                  val: `${Math.round(activePhaseData.kpis.avgDelaySec)} s`,
                  base: `Base ${Math.round(basePhase.kpis.avgDelaySec)} s`,
                },
                {
                  label: "Fila máxima",
                  val: `${Math.round(activePhaseData.kpis.maxQueueMeters).toLocaleString("es-CL")} m`,
                  base: `Base ${Math.round(basePhase.kpis.maxQueueMeters).toLocaleString("es-CL")} m`,
                },
                {
                  label: "Viajes completados",
                  val: Math.round(activePhaseData.kpis.completedTrips).toLocaleString("es-CL"),
                  base: `Base ${Math.round(basePhase.kpis.completedTrips).toLocaleString("es-CL")}`,
                },
                {
                  label: "Viajes pendientes",
                  val: Math.round(activePhaseData.kpis.pendingTrips).toLocaleString("es-CL"),
                  base: `Base ${Math.round(basePhase.kpis.pendingTrips).toLocaleString("es-CL")}`,
                },
              ].map((k) => (
                <div key={k.label} className="p-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                    {k.label}
                  </div>
                  <div className="mt-1.5 font-sans text-2xl font-extrabold tabular-nums text-[var(--ink)]">
                    {k.val}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-body)]">
                    {k.base}
                  </div>
                </div>
              ))}
            </div>

            <div className="divide-y divide-[var(--hairline-mid)] rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
              {activePhaseData.spillback.byCorridor.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-[var(--ink)]">{c.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-body)]">
                      {Math.round(c.baseDelaySec)} s → {Math.round(c.phaseDelaySec)} s · fila{" "}
                      {Math.round(c.maxQueueM).toLocaleString("es-CL")} m
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      c.status === "spillback_risk"
                        ? "bg-[rgb(var(--vermilion-rgb)/0.15)] text-[var(--vermilion)]"
                        : c.status === "improved"
                          ? "bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                          : "bg-[var(--hairline-mid)] text-[var(--ink-body)]"
                    }`}
                  >
                    {c.deltaDelayPct > 0 ? `+${Math.round(c.deltaDelayPct)}%` : `${Math.round(c.deltaDelayPct)}%`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === "terreno" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { k: "Concesión VNE", v: `${concessionStartYear}–${concessionEndYear}`, sub: "26,8M tx/mes · 12,4% pesados" },
                { k: "Red Movilidad", v: `${busesPerHour} buses/h`, sub: `${busRoutesCount} rec. · Metro ${metroDistanceM} m` },
                { k: "Precio social MDSF", v: `$${Math.round(vstClp).toLocaleString("es-CL")}/h`, sub: "$12.954/h camión (no es caja)" },
                { k: "Precedente DS 133", v: `UF ${Math.round(walmartUf).toLocaleString("es-CL")}`, sub: "Mitigación privada · BCN" },
              ].map((tile) => (
                <div
                  key={tile.k}
                  className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 py-3"
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    {tile.k}
                  </div>
                  <div className="mt-1 font-sans text-[20px] font-extrabold tabular-nums text-[var(--ink)]">
                    {tile.v}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-body)]">{tile.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Permisos verificados */}
              <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-2.5">
                  <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                    Permisos y normativa (Croma · BCN)
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">Plazo</span>
                </div>
                <div className="divide-y divide-[var(--hairline)]">
                  {groundTruth.permits.map((p) => (
                    <div key={p.name} className="grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--ink)]">{p.name}</div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-muted)]">
                          {p.legalCitation}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-[var(--map-well)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--indigo-light)]">
                        {p.estimatedMonths}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tarifas TAG + Costos de referencia */}
              <div className="space-y-4">
                <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                  <div className="grid grid-cols-[1fr_repeat(3,minmax(56px,auto))] items-center gap-2 border-b border-[var(--hairline)] px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                    <span>TAG 2026 (MOP)</span>
                    <span className="text-right text-[var(--ink-muted)]">Base</span>
                    <span className="text-right text-[var(--amber)]">Punta</span>
                    <span className="text-right text-[var(--vermilion)]">Sat.</span>
                  </div>
                  <div className="divide-y divide-[var(--hairline)]">
                    {groundTruth.tagTariffs.map((t) => (
                      <div
                        key={t.gantry}
                        className="grid grid-cols-[1fr_repeat(3,minmax(56px,auto))] items-center gap-2 px-4 py-2.5 text-xs"
                      >
                        <span className="truncate font-medium text-[var(--ink)]">{t.gantry}</span>
                        <span className="text-right font-mono tabular-nums text-[var(--ink-body)]">
                          ${Math.round(t.offPeakClp)}
                        </span>
                        <span className="text-right font-mono tabular-nums text-[var(--ink)]">
                          ${Math.round(t.peakClp).toLocaleString("es-CL")}
                        </span>
                        <span className="text-right font-mono font-semibold tabular-nums text-[var(--vermilion)]">
                          ${Math.round(t.saturationClp).toLocaleString("es-CL")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)]">
                  <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--indigo-light)]">
                    <span>Costos de referencia (por validar)</span>
                    <span className="text-[var(--ink-muted)]">MM CLP</span>
                  </div>
                  <div className="divide-y divide-[var(--hairline)]">
                    {COST_BENCHMARKS.map((c) => (
                      <div key={c.item} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                        <div>
                          <div className="font-medium text-[var(--ink)]">{c.item}</div>
                          <div className="font-mono text-[10px] text-[var(--ink-muted)]">{c.source}</div>
                        </div>
                        <span className="shrink-0 font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ink)]">
                          {c.range}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === "optimizer" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-bold text-[var(--ink)]">
                    Optimizador Pareto · 192 combinaciones
                  </h3>
                  <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                    Motor físico + síntesis Velum · misma demanda
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRunOptimizer}
                  disabled={isOptimizing}
                  className="pressable inline-flex items-center gap-1.5 rounded-lg bg-[var(--indigo)] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{isOptimizing ? "Evaluando…" : "Re-ejecutar barrido"}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-[var(--hairline)] bg-[var(--map-well)] px-3 py-2">
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">Evaluadas</div>
                  <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--ink)]">192</div>
                </div>
                <div className="rounded-lg border border-[rgb(var(--vermilion-rgb)/0.3)] bg-[rgb(var(--vermilion-rgb)/0.1)] px-3 py-2">
                  <div className="font-mono text-[10px] uppercase text-[var(--vermilion)]">Descartadas</div>
                  <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--vermilion)]">96</div>
                </div>
                <div className="rounded-lg border border-[rgb(var(--green-rgb)/0.3)] bg-[rgb(var(--green-rgb)/0.1)] px-3 py-2">
                  <div className="font-mono text-[10px] uppercase text-[var(--green)]">Factibles</div>
                  <div className="mt-0.5 font-sans text-[20px] font-extrabold tabular-nums text-[var(--green)]">96</div>
                </div>
              </div>

              {optResult ? (
                <div className="space-y-3">
                  <p className="rounded-lg border border-[rgb(var(--indigo-rgb)/0.3)] bg-[rgb(var(--indigo-rgb)/0.1)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                    {optResult.reasoning}
                  </p>
                  <div className="space-y-2">
                    {optResult.paretoCandidates.map((cand) => {
                      const barPct = Math.min(100, Math.max(15, Math.abs(Math.round(cand.delayDeltaPct))));
                      return (
                        <div
                          key={cand.id}
                          className="rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-bold text-[var(--ink)]">{cand.label}</div>
                              <div className="mt-0.5 font-mono text-[10.5px] text-[var(--ink-body)]">
                                Atraso {cand.delayDeltaPct}% · recupera horas en {formatPaybackLabel(cand.paybackMonths)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onApplyCandidateConfig(cand.config)}
                              className="pressable shrink-0 rounded-lg border border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1.5 font-mono text-[10.5px] font-semibold uppercase text-[var(--ink)] hover:bg-[var(--indigo)] hover:text-white"
                            >
                              Aplicar
                            </button>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                            <div
                              className="h-full rounded-full bg-[var(--green)]"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-body)]">Calculando frente de Pareto…</p>
              )}
            </div>

            {sensitivityData && <RobustnessPanel data={sensitivityData} />}
          </div>
        )}
      </div>
    </section>
  );
}
