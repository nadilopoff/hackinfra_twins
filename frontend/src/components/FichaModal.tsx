"use client";

import React, { useEffect } from "react";
import { Printer, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { CompareSimulationResponse, FichaResponse, GroundTruthResponse } from "@/types/contract";

interface FichaModalProps {
  open: boolean;
  onClose: () => void;
  sim: CompareSimulationResponse;
  ficha: FichaResponse;
  groundTruth: GroundTruthResponse;
}

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("es-CL");
}

function formatPaybackMonths(months: number): string {
  if (!Number.isFinite(months) || months >= 999) {
    return ">60 meses (No recupera)";
  }
  const rounded = Math.round(months * 10) / 10;
  return `${rounded.toLocaleString("es-CL", { maximumFractionDigits: 1 })} meses`;
}

function formatDelta(pct: number): string {
  const rounded = Math.round(pct);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

export function FichaModal({ open, onClose, sim, ficha, groundTruth }: FichaModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const base = sim.phases.base.kpis;
  const raw = sim.phases.construction_raw.kpis;
  const reinf = sim.phases.construction_reinforced.kpis;
  const post = sim.phases.post_construction.kpis;
  const postSpillback = sim.phases.post_construction.spillback;
  const moved = postSpillback.movedCongestion;

  const mult = sim.request.demandProfile.peakMultiplier ?? 1;
  const totalCars = Math.round(sim.request.demandProfile.carsPerHour * mult);
  const totalTrucks = Math.round(sim.request.demandProfile.trucksPerHour * mult);
  const coFunding = sim.payback.concessionImpact.recommendedCoFunding;

  const shortHash =
    ficha.reproducibleHash.length > 16
      ? ficha.reproducibleHash.slice(0, 12)
      : ficha.reproducibleHash;

  const paybackRawLabel = formatPaybackMonths(sim.payback.paybackMonthsRaw);
  const paybackReinfLabel = formatPaybackMonths(sim.payback.paybackMonthsReinforced);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ficha-report-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0C0E]/82 p-4 backdrop-blur-[2px] print:static print:inset-auto print:z-auto print:block print:bg-white print:p-0 print:backdrop-blur-none"
    >
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 14mm;
          }
          html,
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-only-sheet {
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #0f172a !important;
            animation: none !important;
            transform: none !important;
          }
          .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <article className="print-only-sheet animate-surface-enter relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-[#22262C] bg-[#121417] text-[#F3F4F6] shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:text-slate-900 print:shadow-none">
        {/* Screen toolbar */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#22262C] bg-[#121417]/95 px-6 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-3 text-xs text-[#9CA3AF]">
            <span className="font-medium text-[#F3F4F6]">Ficha técnica reproducible</span>
            <span className="h-3.5 w-px bg-[#22262C]" aria-hidden="true" />
            <span className="font-mono tabular-nums" title={ficha.reproducibleHash}>
              Hash {shortHash}
            </span>
            <span className="h-3.5 w-px bg-[#22262C]" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              Semilla {Math.round(sim.request.seed)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="pressable inline-flex items-center gap-1.5 rounded-lg border border-[#303640] bg-[#F3F4F6] px-3 py-1.5 text-xs font-semibold text-[#0B0C0E] hover:bg-white"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir o exportar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pressable rounded-lg border border-[#22262C] bg-[#171A1F] p-1.5 text-[#9CA3AF] hover:border-[#303640] hover:text-[#F3F4F6]"
              aria-label="Cerrar ficha técnica"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Report Body */}
        <div className="space-y-6 p-6 sm:px-8 sm:py-7 print:space-y-4 print:p-0">
          {/* Editorial Report Header */}
          <header className="border-b border-[#22262C] pb-5 print:border-b-2 print:border-slate-900 print:pb-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#9CA3AF] print:text-[10px] print:text-slate-600">
              <span>NudoCero, informe de evaluación vial (El Cortijo y Vespucio Norte)</span>
              <span className="font-mono tabular-nums">
                Hash {shortHash}, semilla {Math.round(sim.request.seed)}
              </span>
            </div>

            <h2
              id="ficha-report-title"
              className="mt-2 font-display text-xl font-semibold tracking-tight text-[#F3F4F6] sm:text-2xl print:mt-1 print:text-lg print:text-slate-950"
            >
              {ficha.title}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF] print:mt-1.5 print:text-xs print:text-slate-700">
              {ficha.executiveSummary}
            </p>

            <div className="mt-3.5 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#9CA3AF] print:mt-2 print:text-[10px] print:text-slate-600">
              <span className="tabular-nums">
                Demanda fija:{" "}
                <strong className="font-medium text-[#F3F4F6] print:text-slate-900">
                  {totalCars.toLocaleString("es-CL")} autos/h y {totalTrucks.toLocaleString("es-CL")} camiones/h
                </strong>
              </span>
              <span className="tabular-nums">
                Duración de obra:{" "}
                <strong className="font-medium text-[#F3F4F6] print:text-slate-900">
                  {Math.round(sim.request.construction.durationMonths)} meses
                </strong>
              </span>
              <span>
                Fuente motor:{" "}
                <strong className="font-medium text-[#F3F4F6] print:text-slate-900">
                  Simulación CTM determinista
                </strong>
              </span>
            </div>
          </header>

          {/* 1. Veredicto Anti-Spillback */}
          <section className="print-avoid-break">
            <div
              className={`rounded-lg border border-[#22262C] border-l-[3px] bg-[#171A1F] p-4 print:border-slate-300 print:p-3 ${
                moved
                  ? "border-l-[#EF4444] print:border-l-red-700 print:bg-red-50/60"
                  : "border-l-[#22C55E] print:border-l-emerald-700 print:bg-emerald-50/60"
              }`}
            >
              <div className="flex items-start gap-3">
                {moved ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444] print:text-red-700" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E] print:text-emerald-700" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3
                      className={`text-sm font-semibold print:text-xs ${
                        moved
                          ? "text-[#FCA5A5] print:text-red-900"
                          : "text-[#86EFAC] print:text-emerald-900"
                      }`}
                    >
                      {moved
                        ? "Veredicto anti-spillback: traslada la congestión a otra vía"
                        : "Veredicto anti-spillback: sin traslado de congestión"}
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-[#9CA3AF] print:text-[10px] print:text-slate-600">
                      Índice spillback {postSpillback.spillbackScore.toLocaleString("es-CL", { maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#D1D5DB] print:text-[11px] print:text-slate-800">
                    {ficha.antiSpillbackVerdict}
                  </p>
                </div>
              </div>

              {/* Compact 4-corridor readout */}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#22262C] pt-3 sm:grid-cols-4 print:mt-2 print:grid-cols-4 print:border-slate-200 print:pt-2">
                {postSpillback.byCorridor.map((c) => (
                  <div key={c.id} className="min-w-0">
                    <div className="truncate text-[11px] text-[#9CA3AF] print:text-[9px] print:text-slate-600">
                      {c.name}
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-xs tabular-nums print:text-[10px]">
                      <span className="font-semibold text-[#F3F4F6] print:text-slate-950">
                        {formatInt(c.phaseDelaySec)} s
                      </span>
                      <span
                        className={
                          c.status === "spillback_risk"
                            ? "text-[#EF4444] print:font-semibold print:text-red-700"
                            : c.status === "improved"
                              ? "text-[#22C55E] print:font-semibold print:text-emerald-700"
                              : "text-[#6B7280] print:text-slate-500"
                        }
                      >
                        {formatDelta(c.deltaDelayPct)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Tabla de 4 fases (misma demanda) */}
          <section className="print-avoid-break">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                1. Comparación de indicadores por fase
              </h3>
              <span className="text-xs text-[#6B7280] print:text-[10px] print:text-slate-500">
                Evaluado con idéntica demanda y semilla
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#22262C] print:overflow-visible print:border-slate-300">
              <table className="w-full border-collapse text-left text-xs print:text-[11px]">
                <thead>
                  <tr className="border-b border-[#22262C] bg-[#171A1F] text-[#9CA3AF] print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                    <th className="px-3.5 py-2.5 font-medium print:px-3 print:py-2">Fase de evaluación</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Demora promedio</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Fila máxima</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Viajes completados</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Viajes pendientes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22262C] print:divide-slate-200">
                  <tr className="bg-[#121417] print:bg-white">
                    <td className="px-3.5 py-2.5 font-medium text-[#F3F4F6] print:px-3 print:py-2 print:text-slate-900">
                      Escenario base (hoy)
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(base.avgDelaySec)} s
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(base.maxQueueMeters)} m
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(base.completedTrips)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(base.pendingTrips)}
                    </td>
                  </tr>
                  <tr className="bg-[#121417] print:bg-red-50/40">
                    <td className="px-3.5 py-2.5 font-medium text-[#FCA5A5] print:px-3 print:py-2 print:text-red-900">
                      En obra sin plan de refuerzo
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCA5A5] print:px-3 print:py-2 print:font-semibold print:text-red-900">
                      {formatInt(raw.avgDelaySec)} s
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCA5A5] print:px-3 print:py-2 print:font-semibold print:text-red-900">
                      {formatInt(raw.maxQueueMeters)} m
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(raw.completedTrips)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCA5A5] print:px-3 print:py-2 print:font-semibold print:text-red-900">
                      {formatInt(raw.pendingTrips)}
                    </td>
                  </tr>
                  <tr className="bg-[#121417] print:bg-amber-50/40">
                    <td className="px-3.5 py-2.5 font-medium text-[#FCD34D] print:px-3 print:py-2 print:text-amber-950">
                      En obra con plan de refuerzo
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCD34D] print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                      {formatInt(reinf.avgDelaySec)} s
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCD34D] print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                      {formatInt(reinf.maxQueueMeters)} m
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                      {formatInt(reinf.completedTrips)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#FCD34D] print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                      {formatInt(reinf.pendingTrips)}
                    </td>
                  </tr>
                  <tr className="bg-[#171A1F] print:bg-emerald-50/50">
                    <td className="px-3.5 py-2.5 font-semibold text-[#86EFAC] print:px-3 print:py-2 print:text-emerald-950">
                      Post-obra con solución activa
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#86EFAC] print:px-3 print:py-2 print:text-emerald-950">
                      {formatInt(post.avgDelaySec)} s
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#86EFAC] print:px-3 print:py-2 print:text-emerald-950">
                      {formatInt(post.maxQueueMeters)} m
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#86EFAC] print:px-3 print:py-2 print:text-emerald-950">
                      {formatInt(post.completedTrips)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#86EFAC] print:px-3 print:py-2 print:text-emerald-950">
                      {formatInt(post.pendingTrips)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Secuencia, obra y Payback + 4. Evidencia Croma y Permisos */}
          <div className="grid gap-5 md:grid-cols-2 print:grid-cols-2 print:gap-4">
            {/* Sección 3: Secuencia y Payback */}
            <section className="print-avoid-break flex flex-col justify-between rounded-lg border border-[#22262C] bg-[#171A1F]/70 p-4 print:border-slate-300 print:bg-white print:p-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                  2. Secuencia recomendada y retorno vial
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF] print:text-[11px] print:text-slate-700">
                  {ficha.constructionPlanSummary}
                </p>

                <dl className="mt-3.5 grid grid-cols-2 gap-2.5 text-xs print:mt-2.5 print:gap-2 print:text-[11px]">
                  <div className="rounded-md border border-[#22262C] bg-[#121417] px-3 py-2 print:border-slate-200 print:bg-slate-50">
                    <dt className="text-[11px] text-[#9CA3AF] print:text-[9px] print:text-slate-600">
                      Inversión obra civil
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#F3F4F6] print:text-slate-950">
                      ${formatInt(sim.payback.capexMClp)}M CLP
                    </dd>
                  </div>
                  <div className="rounded-md border border-[#22262C] bg-[#121417] px-3 py-2 print:border-slate-200 print:bg-slate-50">
                    <dt className="text-[11px] text-[#9CA3AF] print:text-[9px] print:text-slate-600">
                      Plan de refuerzo
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#86EFAC] print:text-emerald-800">
                      ${formatInt(sim.payback.reinforcementCostMClp)}M CLP
                    </dd>
                  </div>
                  <div className="rounded-md border border-[#22262C] bg-[#121417] px-3 py-2 print:border-red-200 print:bg-red-50/50">
                    <dt className="text-[11px] text-[#9CA3AF] print:text-[9px] print:text-red-900/80">
                      Payback sin refuerzo
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#FCA5A5] print:text-red-900">
                      {paybackRawLabel}
                    </dd>
                    <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#6B7280] print:text-[9px] print:text-slate-600">
                      -{formatInt(sim.payback.constructionLostHoursRaw)} h en obra
                    </div>
                  </div>
                  <div className="rounded-md border border-[#22262C] bg-[#121417] px-3 py-2 print:border-emerald-200 print:bg-emerald-50/50">
                    <dt className="text-[11px] text-[#9CA3AF] print:text-[9px] print:text-emerald-900/80">
                      Payback con refuerzo
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#86EFAC] print:text-emerald-900">
                      {paybackReinfLabel}
                    </dd>
                    <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#6B7280] print:text-[9px] print:text-slate-600">
                      -{formatInt(sim.payback.constructionLostHoursReinforced)} h en obra, +{formatInt(sim.payback.monthlySavedHoursPost)} h/mes
                    </div>
                  </div>
                </dl>
              </div>

              <div className="mt-3.5 border-t border-[#22262C] pt-3 text-[11px] leading-relaxed text-[#9CA3AF] print:mt-2.5 print:border-slate-200 print:pt-2 print:text-[10px] print:text-slate-700">
                <strong className="font-semibold text-[#F3F4F6] print:text-slate-950">
                  Hallazgo de secuencia (192 combinaciones):
                </strong>{" "}
                habilitar primero solo la bahía interna de camiones ($260M CLP, sin obra vial) reduce la demora de 51,1 s a 15,2 s desde el mes 3 (791.540 h ahorradas a 60 meses) mientras se tramita el enlace definitivo.
              </div>
            </section>

            {/* Sección 4: Evidencia Croma, Walmart DS 133 y Permisos */}
            <section className="print-avoid-break flex flex-col justify-between rounded-lg border border-[#22262C] bg-[#171A1F]/70 p-4 print:border-slate-300 print:bg-white print:p-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                  3. Evidencia de terreno, concesión y permisos (Croma)
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF] print:text-[11px] print:text-slate-700">
                  {ficha.concessionRecommendation}
                </p>

                <div className="mt-3 rounded-md border border-[#22262C] bg-[#121417] px-3 py-2 text-[11px] leading-relaxed text-[#9CA3AF] print:mt-2 print:border-slate-200 print:bg-slate-50 print:text-[10px] print:text-slate-700">
                  <strong className="font-semibold text-[#F3F4F6] print:text-slate-950">
                    Precedente MOP Decreto 133 (Walmart – Autopista Central):
                  </strong>{" "}
                  pago privado único de <span className="font-mono tabular-nums text-[#F3F4F6] print:text-slate-950">UF 98.483</span> y tramitación de ~5 años (2015–2020). En El Cortijo operan 20 buses/h Red Movilidad en caletera (PB503), Metro Los Libertadores está a 333 m y se proyecta Mall Abierto por US$ 25,2M (MDSF 2026: $3.338/h-pax y $12.954/h-camión).
                </div>

                <div className="mt-3 divide-y divide-[#22262C] rounded-md border border-[#22262C] bg-[#121417] print:mt-2 print:divide-slate-200 print:border-slate-200 print:bg-white">
                  {groundTruth.permits.slice(0, 3).map((p) => (
                    <div
                      key={p.name}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-[11px] print:px-2.5 print:py-1.5 print:text-[10px]"
                    >
                      <span className="min-w-0 truncate text-[#D1D5DB] print:text-slate-900">
                        {p.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#9CA3AF] print:text-[9px] print:font-medium print:text-slate-700">
                        {p.estimatedMonths}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#22262C] pt-3 text-[11px] text-[#9CA3AF] print:mt-2.5 print:border-slate-200 print:pt-2 print:text-[10px] print:text-slate-700">
                <span className="tabular-nums">
                  Cofinanciamiento: Patagónica {Math.round(coFunding.patagonicaPct)}%, Vespucio Norte{" "}
                  {Math.round(coFunding.concessionairePct)}%, IMIV {Math.round(coFunding.publicImivPct)}%
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#F3F4F6] print:text-slate-950">
                  Beneficio social ${formatInt(sim.payback.socialBenefitAnnualMClp)}M CLP/año
                </span>
              </div>
            </section>
          </div>
        </div>
      </article>
    </div>
  );
}
