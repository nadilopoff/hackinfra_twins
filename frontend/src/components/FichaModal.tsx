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

function formatDeltaVsBase(current: number, base: number): string {
  if (base <= 0) return "0%";
  const pct = Math.round(((current - base) / base) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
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
  // Durante la obra con refuerzo puede haber derrame aunque al terminar no: se avisa en ámbar (datos del contrato)
  const reinfSpill = sim.phases.construction_reinforced.spillback;
  const reinfRisk = reinfSpill.byCorridor?.find((c) => c.status === "spillback_risk");
  const obraSpill = !moved && (reinfSpill.spillbackScore > 0 || Boolean(reinfRisk));
  // Hash "NC-…" = aproximación local sin conexión (no es el gemelo)
  const isApprox = sim.reproducibleHash.startsWith("NC-") || ficha.reproducibleHash.startsWith("NC-");
  const twinSays = isApprox ? "Aproximación local sin conexión (no es el gemelo)" : "Según el gemelo";

  const mult = sim.request.demandProfile.peakMultiplier ?? 1;
  const totalCars = Math.round(sim.request.demandProfile.carsPerHour * mult);
  const totalTrucks = Math.round(sim.request.demandProfile.trucksPerHour * mult);
  const coFunding = sim.payback.concessionImpact.recommendedCoFunding;
  const tagDelta = Math.round(sim.payback.concessionImpact.tagRevenueDeltaAnnualMClp);

  const shortHash =
    ficha.reproducibleHash.length > 16
      ? ficha.reproducibleHash.slice(0, 12)
      : ficha.reproducibleHash;

  const paybackRawLabel = formatPaybackMonths(sim.payback.paybackMonthsRaw);
  const paybackReinfLabel = formatPaybackMonths(sim.payback.paybackMonthsReinforced);
  const postDeltaLabel = formatDeltaVsBase(post.avgDelaySec, base.avgDelaySec);
  const postImproved = post.avgDelaySec <= base.avgDelaySec;

  const phaseRows = [
    {
      label: "Base (hoy)",
      kpi: base,
      delta: "Referencia",
      tone: "base" as const,
    },
    {
      label: "En obra sin refuerzo",
      kpi: raw,
      delta: formatDeltaVsBase(raw.avgDelaySec, base.avgDelaySec),
      tone: "danger" as const,
    },
    {
      label: "En obra con plan de refuerzo",
      kpi: reinf,
      delta: formatDeltaVsBase(reinf.avgDelaySec, base.avgDelaySec),
      tone: "warn" as const,
    },
    {
      label: "Post-obra (solución activa)",
      kpi: post,
      delta: postDeltaLabel,
      tone: moved || !postImproved ? ("danger" as const) : ("ok" as const),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ficha-brief-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0C0E]/82 p-4 backdrop-blur-[2px] print:static print:inset-auto print:z-auto print:block print:bg-white print:p-0 print:backdrop-blur-none"
    >
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 13mm 15mm;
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

      <article className="print-only-sheet animate-surface-enter relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#22262C] bg-[#121417] text-[#F3F4F6] shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:text-slate-900 print:shadow-none">
        {/* Top bar (screen only) */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#22262C] bg-[#121417]/95 px-7 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-3 text-xs text-[#9CA3AF]">
            <span className="font-medium text-[#F3F4F6]">Ficha breve reproducible</span>
            <span className="h-3.5 w-px bg-[#22262C]" aria-hidden="true" />
            <span className="font-mono tabular-nums" title={ficha.reproducibleHash}>
              Hash {shortHash}
            </span>
            <span className="h-3.5 w-px bg-[#22262C]" aria-hidden="true" />
            <span className="font-mono tabular-nums">Semilla {Math.round(sim.request.seed)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="pressable inline-flex items-center gap-1.5 rounded-lg bg-[#F3F4F6] px-3 py-1.5 text-xs font-semibold text-[#0B0C0E] hover:bg-white"
            >
              <Printer className="h-3.5 w-3.5" />
              Exportar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pressable rounded-lg border border-[#22262C] bg-[#171A1F] p-1.5 text-[#9CA3AF] hover:border-[#303640] hover:text-[#F3F4F6]"
              aria-label="Cerrar ficha breve"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 1-Page Executive Brief Content */}
        <div className="space-y-5 p-7 sm:px-9 sm:py-7 print:space-y-4 print:p-0">
          {/* Header + 1-line Actionable Verdict */}
          <header className="space-y-3.5 border-b border-[#22262C] pb-5 print:space-y-2.5 print:border-slate-300 print:pb-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-[#9CA3AF] print:text-[10px] print:text-slate-600">
              <span>nud0, evaluación vial El Cortijo y Vespucio Norte</span>
              <span className="font-mono tabular-nums">
                {totalCars.toLocaleString("es-CL")} autos/h, {totalTrucks.toLocaleString("es-CL")} camiones/h (semilla{" "}
                {Math.round(sim.request.seed)}, hash {shortHash})
              </span>
            </div>

            <h2
              id="ficha-brief-title"
              className="font-display text-2xl font-semibold tracking-tight text-[#F3F4F6] print:text-xl print:text-slate-950"
            >
              {moved
                ? "No construir este diseño: traslada la congestión a Vespucio Norte"
                : "Recomendación: ejecutar en secuencia, bahía primero y acceso con refuerzo"}
            </h2>

            <div
              className={`flex items-start gap-2.5 rounded-lg border border-[#22262C] border-l-[3px] bg-[#171A1F] px-3.5 py-2.5 text-xs leading-relaxed print:border-slate-200 print:px-3 print:py-2 print:text-[11px] ${
                moved
                  ? "border-l-[#EF4444] text-[#E5E7EB] print:border-l-red-700 print:bg-red-50/70 print:text-red-950"
                  : obraSpill
                  ? "border-l-[#F59E0B] text-[#E5E7EB] print:border-l-amber-700 print:bg-amber-50/70 print:text-amber-950"
                  : "border-l-[#22C55E] text-[#E5E7EB] print:border-l-emerald-700 print:bg-emerald-50/70 print:text-emerald-950"
              }`}
            >
              {moved ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444] print:text-red-700" />
              ) : obraSpill ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B] print:text-amber-700" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E] print:text-emerald-700" />
              )}
              <p className="m-0">
                <strong className="font-semibold text-[#F3F4F6] print:text-slate-950">
                  {moved
                    ? "Derrame detectado:"
                    : obraSpill
                    ? reinfRisk
                      ? `Sin traslado al terminar; durante la obra sube ${reinfRisk.name} (${Math.round(reinfRisk.baseDelaySec)}→${Math.round(reinfRisk.phaseDelaySec)} s/veh):`
                      : "Sin traslado al terminar; durante la obra sí carga la troncal:"
                    : "Sin traslado de fila:"}
                </strong>{" "}
                {ficha.antiSpillbackVerdict}
              </p>
            </div>
          </header>

          {/* 3 Hero Figures (clearly separating CTM outputs vs verified precedent) */}
          <section
            aria-label="Indicadores principales"
            className="print-avoid-break grid grid-cols-1 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-3"
          >
            <div className="rounded-lg border border-[#22262C] bg-[#171A1F] p-4 print:border-slate-300 print:bg-slate-50 print:p-3">
              <div className="text-xs text-[#9CA3AF] print:text-[10px] print:text-slate-600">
                Demora post-obra
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={`font-mono text-2xl font-semibold tabular-nums print:text-xl ${
                    moved || !postImproved
                      ? "text-[#FCA5A5] print:text-red-800"
                      : "text-[#86EFAC] print:text-emerald-800"
                  }`}
                >
                  {formatInt(post.avgDelaySec)} s
                </span>
                <span className="font-mono text-xs tabular-nums text-[#9CA3AF] print:text-[10px] print:text-slate-700">
                  {postDeltaLabel} vs hoy
                </span>
              </div>
              <div className="mt-1.5 text-[11px] tabular-nums text-[#6B7280] print:text-[9px] print:text-slate-600">
                {twinSays}, con la misma demanda (base hoy: {formatInt(base.avgDelaySec)} s)
              </div>
            </div>

            <div className="rounded-lg border border-[#22262C] bg-[#171A1F] p-4 print:border-slate-300 print:bg-slate-50 print:p-3">
              <div className="text-xs text-[#9CA3AF] print:text-[10px] print:text-slate-600">
                Payback vial con refuerzo
              </div>
              <div
                className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums leading-tight print:text-xl ${
                  sim.payback.paybackMonthsReinforced >= 999
                    ? "text-base text-[#FCA5A5] print:text-sm print:text-red-800"
                    : "text-[#F3F4F6] print:text-slate-950"
                }`}
              >
                {paybackReinfLabel}
              </div>
              <div className="mt-1.5 text-[11px] tabular-nums text-[#6B7280] print:text-[9px] print:text-slate-600">
                {twinSays} (sin plan: {paybackRawLabel})
              </div>
            </div>

            <div className="rounded-lg border border-[#22262C] bg-[#171A1F] p-4 print:border-slate-300 print:bg-slate-50 print:p-3">
              <div className="text-xs text-[#9CA3AF] print:text-[10px] print:text-slate-600">
                Precedente privado MOP (verificado)
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#F3F4F6] print:text-xl print:text-slate-950">
                UF 98.483
              </div>
              <div className="mt-1.5 text-[11px] text-[#6B7280] print:text-[9px] print:text-slate-600">
                DS MOP 133 Walmart – Autopista Central (fuente bcn.cl)
              </div>
            </div>
          </section>

          {/* Clean 4-Phase Table */}
          <section className="print-avoid-break">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                Comparación de 4 fases · {twinSays.toLowerCase()}, con la misma demanda
              </h3>
              <span className="text-xs tabular-nums text-[#6B7280] print:text-[10px] print:text-slate-500">
                Obra de {Math.round(sim.request.construction.durationMonths)} meses, semilla {Math.round(sim.request.seed)}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#22262C] print:overflow-visible print:border-slate-300">
              <table className="w-full border-collapse text-left text-xs print:text-[11px]">
                <thead>
                  <tr className="border-b border-[#22262C] bg-[#171A1F] text-[#9CA3AF] print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                    <th className="px-3.5 py-2.5 font-medium print:px-3 print:py-2">Fase</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Demora</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Cambio</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Fila máx.</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Completados</th>
                    <th className="px-3.5 py-2.5 text-right font-medium print:px-3 print:py-2">Pendientes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22262C] print:divide-slate-200">
                  {phaseRows.map((row) => {
                    const rowClass =
                      row.tone === "ok"
                        ? "bg-[#171A1F] text-[#86EFAC] font-semibold print:bg-emerald-50/50 print:text-emerald-950"
                        : row.tone === "danger"
                          ? "bg-[#121417] text-[#FCA5A5] print:bg-red-50/40 print:text-red-900"
                          : row.tone === "warn"
                            ? "bg-[#121417] text-[#FCD34D] print:bg-amber-50/40 print:text-amber-950"
                            : "bg-[#121417] text-[#F3F4F6] print:bg-white print:text-slate-900";

                    return (
                      <tr key={row.label} className={rowClass}>
                        <td className="px-3.5 py-2.5 font-medium print:px-3 print:py-2">{row.label}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums print:px-3 print:py-2">
                          {formatInt(row.kpi.avgDelaySec)} s
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums print:px-3 print:py-2">
                          {row.delta}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums print:px-3 print:py-2">
                          {formatInt(row.kpi.maxQueueMeters)} m
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#D1D5DB] print:px-3 print:py-2 print:text-slate-900">
                          {formatInt(row.kpi.completedTrips)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums print:px-3 print:py-2">
                          {formatInt(row.kpi.pendingTrips)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Concise Bottom Block: Model Estimates vs Verified Ground Truth */}
          <section className="print-avoid-break grid gap-6 border-t border-[#22262C] pt-4 md:grid-cols-2 print:grid-cols-2 print:gap-5 print:border-slate-300 print:pt-3.5">
            {/* Left: Sequence, Social Value & Cost Estimates (clearly labeled) */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                Secuencia, valor social y estimaciones
              </h3>

              <p className="text-xs leading-relaxed text-[#9CA3AF] print:text-[11px] print:text-slate-700">
                {twinSays}, con la misma demanda: la solución completa baja la demora media de {formatInt(base.avgDelaySec)} s a{" "}
                {formatInt(post.avgDelaySec)} s ({formatInt(sim.payback.monthlySavedHoursPost)} h-persona/mes ahorradas en régimen post-obra). La
                secuencia recomendada habilita primero la bahía interna de camiones, que no requiere obra vial.
              </p>

              <div className="rounded-lg border border-[#22262C] bg-[#171A1F]/70 p-3 text-xs print:border-slate-200 print:bg-slate-50 print:p-2.5 print:text-[11px]">
                <div className="text-[11px] text-[#9CA3AF] print:text-[9px] print:text-slate-600">
                  Valor social del tiempo (MDSF 2026: $3.338/h pax), no flujo de caja
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-base font-semibold tabular-nums text-[#F3F4F6] print:text-sm print:text-slate-950">
                    ${formatInt(sim.payback.socialBenefitAnnualMClp)}M CLP/año
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#9CA3AF] print:text-[9px] print:text-slate-600">
                    +{formatInt(sim.payback.monthlySavedHoursPost)} h-pax/mes (CTM)
                  </span>
                </div>
              </div>

              {/* Discreet unverified cost & concession estimates */}
              <div className="space-y-1.5 border-t border-[#22262C] pt-2.5 text-[11px] leading-relaxed text-[#9CA3AF] print:border-slate-200 print:pt-2 print:text-[10px] print:text-slate-600">
                <p className="m-0 tabular-nums">
                  <span className="font-medium text-[#D1D5DB] print:text-slate-800">
                    Costos (estimación por validar con Patagónica):
                  </span>{" "}
                  CAPEX obra ${formatInt(sim.payback.capexMClp)}M CLP, plan de refuerzo $
                  {formatInt(sim.payback.reinforcementCostMClp)}M CLP.
                </p>
                <p className="m-0 tabular-nums">
                  <span className="font-medium text-[#D1D5DB] print:text-slate-800">
                    Efecto TAG P8 estimado (CTM) y reparto sugerido:
                  </span>{" "}
                  <span
                    className={
                      tagDelta < 0
                        ? "font-mono text-[#FCA5A5] print:text-red-800"
                        : "font-mono text-[#86EFAC] print:text-emerald-800"
                    }
                  >
                    {tagDelta > 0 ? `+$${formatInt(tagDelta)}M/año` : `-$${formatInt(Math.abs(tagDelta))}M/año`}
                  </span>
                  ; cofinanciamiento Patagónica {Math.round(coFunding.patagonicaPct)}%, Vespucio Norte{" "}
                  {Math.round(coFunding.concessionairePct)}%, IMIV {Math.round(coFunding.publicImivPct)}%.
                </p>
              </div>
            </div>

            {/* Right: Verified Ground Truth & Permits (with source labels) */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F3F4F6] print:text-xs print:text-slate-950">
                  Datos duros verificados y permisos
                </h3>
                <span className="text-[10px] text-[#6B7280] print:text-[9px] print:text-slate-500">
                  Fuentes oficiales vía Croma
                </span>
              </div>

              <div className="divide-y divide-[#22262C] rounded-lg border border-[#22262C] bg-[#171A1F]/60 print:divide-slate-200 print:border-slate-200 print:bg-white">
                {groundTruth.permits.slice(0, 3).map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs print:px-2.5 print:py-1.5 print:text-[10px]"
                  >
                    <span className="min-w-0 truncate text-[#D1D5DB] print:text-slate-900">{p.name}</span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#9CA3AF] print:text-[9px] print:font-medium print:text-slate-700">
                      {p.estimatedMonths}
                    </span>
                  </div>
                ))}
              </div>

              <ul className="m-0 list-none space-y-1 p-0 text-[11px] leading-relaxed text-[#9CA3AF] print:text-[10px] print:text-slate-700">
                <li>
                  <strong className="font-medium text-[#D1D5DB] print:text-slate-900">Red Movilidad (verificado):</strong>{" "}
                  20 buses/h en caletera oriente (PB503), 11 recorridos frente a El Cortijo y Metro Los Libertadores a 333 m.
                </li>
                <li>
                  <strong className="font-medium text-[#D1D5DB] print:text-slate-900">MOP y MDSF 2026 (verificado):</strong>{" "}
                  tarifas TAG P8 ($653 / $1.306 / $1.960), concesión Vespucio Norte hasta 2033 y valor social $3.338/h-pax ($12.954/h-camión).
                </li>
                <li>
                  <strong className="font-medium text-[#D1D5DB] print:text-slate-900">Normativa bcn.cl / CGR (verificado):</strong>{" "}
                  DS MOP 133 (Walmart UF 98.483), DS 270, IMIV 60 días (DS 30 MTT) y OF144352N26 (sin consulta ciudadana obligatoria).
                </li>
              </ul>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
