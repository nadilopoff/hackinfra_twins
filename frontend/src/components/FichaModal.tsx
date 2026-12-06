"use client";

import React, { useState } from "react";
import { Printer, X, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import { formatPaybackMonths as formatPaybackMonthsShared } from "@/lib/format";
import type { BackendMode } from "@/lib/api";
import { CompareSimulationResponse, FichaResponse, GroundTruthResponse } from "@/types/contract";

interface FichaModalProps {
  open: boolean;
  onClose: () => void;
  sim: CompareSimulationResponse;
  ficha: FichaResponse;
  groundTruth: GroundTruthResponse;
  /** Origen de la simulación mostrada (API en vivo, precalculado o motor local del navegador) */
  simMode?: BackendMode;
}

function simOriginLabel(mode: BackendMode | undefined): string {
  if (mode === "fastapi_live") return "Origen: motor de tráfico en vivo (API)";
  if (mode === "cached_mock") return "Origen: resultado precalculado por el motor de tráfico (sin conexión a la API)";
  return "Origen: aproximación local del navegador, no verificada con el motor de tráfico";
}

function formatInt(value: number): string {
  return Math.round(value).toLocaleString("es-CL");
}

function formatPaybackMonths(months: number): string {
  return formatPaybackMonthsShared(months, ">60 meses (No recupera)");
}

/** "2-4" → "2-4 meses", "1" → "1 mes", "6-10 (precedente…)" → "6-10 meses (precedente…)". */
function withMonths(raw: string): string {
  const s = String(raw ?? "").trim();
  if (/^\d+(\s*[-–]\s*\d+)?\s*mes/i.test(s)) return s;
  return s.replace(/^(\d+(?:\s*[-–]\s*\d+)?)/, (m) => `${m.trim()} ${m.trim() === "1" ? "mes" : "meses"}`);
}

/** Quita URLs crudas del texto (la cita legal ya va en el nombre del permiso). */
function stripUrls(text: string): string {
  return text.replace(/\s*\(?https?:\/\/[^\s)]+\)?/g, "").replace(/\s{2,}/g, " ").trim();
}

/** Recorta en el último punto antes de maxChars para la versión impresa. */
function trimForPrint(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastDot = cut.lastIndexOf(". ");
  return lastDot > maxChars * 0.5 ? cut.slice(0, lastDot + 1) : `${cut.trimEnd()}…`;
}

/** "economics.capexAccessMClp: Brief…" → { key: "capexAccessMClp", desc: "Brief…" }; economics primero. */
function readableAssumptions(list: string[] | undefined, max = 5): Array<{ key: string; desc: string }> {
  if (!list?.length) return [];
  const sorted = [...list].sort(
    (a, b) => Number(!a.startsWith("economics.")) - Number(!b.startsWith("economics."))
  );
  return sorted.slice(0, max).map((item) => {
    const clean = item.replace(/^(physics|economics|[a-z]+)\./, "");
    const idx = clean.indexOf(": ");
    return idx > 0 ? { key: clean.slice(0, idx), desc: clean.slice(idx + 2) } : { key: clean, desc: "" };
  });
}

function SupuestoPill() {
  return (
    <span
      className="ml-1 rounded bg-amber-500/20 px-1 text-[9px] font-semibold text-amber-300 print:bg-amber-100 print:text-amber-800"
      title="Cifra supuesta, por verificar"
    >
      SUPUESTO
    </span>
  );
}

export function FichaModal({ open, onClose, sim, ficha, groundTruth, simMode }: FichaModalProps) {
  const [showFullConcession, setShowFullConcession] = useState(false);
  if (!open) return null;

  const base = sim.phases.base.kpis;
  const raw = sim.phases.construction_raw.kpis;
  const reinf = sim.phases.construction_reinforced.kpis;
  const post = sim.phases.post_construction.kpis;
  const moved = sim.phases.post_construction.spillback.movedCongestion;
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
  // La API deja movedCongestion=false durante la obra aunque el veredicto diga que derrama fila:
  // por eso se lee también el prefijo del texto.
  const reinfVerdict = sim.phases.construction_reinforced.spillback.verdict ?? "";
  const obraDerrama =
    sim.phases.construction_reinforced.spillback.movedCongestion || /^\s*La obra derrama/i.test(reinfVerdict);
  const postVerdict = sim.phases.post_construction.spillback.verdict?.trim() || ficha.antiSpillbackVerdict;
  const concessionText = stripUrls(ficha.concessionRecommendation);
  const concessionPrint = trimForPrint(concessionText, 360);
  const assumptionItems = readableAssumptions(ficha.unverifiedAssumptions);
  const isLocalFicha = ficha.origin !== "api";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:static print:inset-auto print:z-auto print:block print:bg-white print:p-0 print:backdrop-blur-none">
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
          }
          .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>
      <div className="print-only-sheet relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0b1019] p-6 text-slate-100 shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-0 print:text-slate-900 print:shadow-none">
        <div className="no-print mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
              FICHA BREVE REPRODUCIBLE
            </span>
            <span className="font-mono text-xs text-slate-400" title={ficha.reproducibleHash}>
              Hash: {shortHash} · Seed #{Math.round(sim.request.seed)}
            </span>
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                isLocalFicha
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              {isLocalFicha ? "Respaldo local (sin API)" : "API NudoCero"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="Cerrar ficha"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Print-only crisp masthead so Hash, Seed & Same-Demand guarantee appear on PDF */}
        <div className="mb-4 hidden items-center justify-between border-b-2 border-slate-900 pb-2.5 print:flex">
          <div className="flex items-center gap-2.5">
            <span className="rounded border border-slate-900 bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
              N0
            </span>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-900">
                NudoCero · Ficha Breve Reproducible
              </div>
              <div className="font-mono text-[9px] text-slate-600">
                Misma demanda: {totalCars.toLocaleString("es-CL")} autos/h · {totalTrucks.toLocaleString("es-CL")} camiones/h
              </div>
            </div>
          </div>
          <div className="text-right font-mono text-[10px] text-slate-700">
            <div className="font-bold text-slate-950">Hash: {shortHash}</div>
            <div>Seed #{Math.round(sim.request.seed)} · Determinista</div>
            <div>{simOriginLabel(simMode)}</div>
          </div>
        </div>

        <div className="space-y-5 print:space-y-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-400 print:text-[10px] print:font-semibold print:text-slate-600">
              Hack Infra Futuro 2026 · Track 02 Patagónica · NudoCero Digital Twin
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold print:text-xl print:text-slate-950">
              {ficha.title}
            </h2>
            {ficha.subtitle ? (
              <p className="mt-0.5 font-mono text-[11px] text-amber-300/90 print:text-[9px] print:text-amber-800">
                {ficha.subtitle}
              </p>
            ) : null}
            <p
              className={`mt-0.5 font-mono text-[11px] print:text-[9px] ${
                simMode === "fastapi_live"
                  ? "text-emerald-300/90 print:text-slate-700"
                  : "text-amber-300/90 print:text-amber-800"
              }`}
            >
              {simOriginLabel(simMode)}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300 print:mt-1.5 print:text-xs print:leading-relaxed print:text-slate-800">
              {ficha.executiveSummary}
            </p>
          </div>

          {/* Anti-Spillback Verdict Banner */}
          <div
            className={`print-avoid-break flex items-start gap-3 rounded-xl border p-4 print:rounded-lg print:p-3 ${
              moved
                ? "border-red-500/40 bg-red-950/30 text-red-100 print:border-red-700 print:bg-red-50 print:text-red-950"
                : "border-emerald-500/40 bg-emerald-950/30 text-emerald-100 print:border-emerald-700 print:bg-emerald-50 print:text-emerald-950"
            }`}
          >
            {moved ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400 print:h-4 print:w-4 print:text-red-700" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400 print:h-4 print:w-4 print:text-emerald-700" />
            )}
            <div>
              <div className="font-mono text-xs font-bold uppercase print:text-[11px]">
                Veredicto anti-spillback · obra terminada: {moved ? "TRASLADA LA FILA A OTRA CALLE" : "CERO TRASLADO DE CONGESTIÓN"}
              </div>
              <p className="mt-1 text-sm opacity-90 print:text-xs print:opacity-100">{postVerdict}</p>
            </div>
          </div>
          {obraDerrama ? (
            <div className="print-avoid-break -mt-3 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-amber-100 print:-mt-2 print:rounded-lg print:border-amber-600 print:bg-amber-50 print:p-2 print:text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400 print:h-3.5 print:w-3.5 print:text-amber-700" />
              <p className="text-xs print:text-[10px]">
                <span className="font-mono font-bold uppercase">Durante la obra (con refuerzo):</span> {reinfVerdict}
              </p>
            </div>
          ) : null}

          {/* 4-Phase KPI Comparison Table (Same Demand) */}
          <div className="print-avoid-break overflow-x-auto rounded-xl border border-slate-800 print:overflow-visible print:rounded-lg print:border-slate-300">
            <table className="w-full text-left text-xs print:text-[11px]">
              <thead className="bg-slate-900/90 font-mono text-[11px] uppercase text-slate-400 print:border-b print:border-slate-300 print:bg-slate-100 print:text-[10px] print:text-slate-800">
                <tr>
                  <th className="px-3.5 py-2.5 print:px-3 print:py-2">Fase (Misma Demanda)</th>
                  <th className="px-3.5 py-2.5 text-right print:px-3 print:py-2">Demora Prom.</th>
                  <th className="px-3.5 py-2.5 text-right print:px-3 print:py-2">Fila Máxima</th>
                  <th className="px-3.5 py-2.5 text-right print:px-3 print:py-2">Viajes Comp.</th>
                  <th className="px-3.5 py-2.5 text-right print:px-3 print:py-2">Pendientes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono print:divide-slate-200 print:text-slate-900">
                <tr className="print:bg-white">
                  <td className="px-3.5 py-2.5 font-sans font-medium print:px-3 print:py-2 print:text-slate-900">
                    0. Escenario Base (Hoy)
                  </td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2">{formatInt(base.avgDelaySec)} s</td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2">{formatInt(base.maxQueueMeters)} m</td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2">{formatInt(base.completedTrips)}</td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2">{formatInt(base.pendingTrips)}</td>
                </tr>
                <tr className="bg-red-950/15 print:bg-red-50">
                  <td className="px-3.5 py-2.5 font-sans font-medium text-red-300 print:px-3 print:py-2 print:text-red-900">
                    1A. En Obra (Sin Refuerzo)
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-red-300 print:px-3 print:py-2 print:font-semibold print:text-red-900">
                    {formatInt(raw.avgDelaySec)} s
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-red-300 print:px-3 print:py-2 print:font-semibold print:text-red-900">
                    {formatInt(raw.maxQueueMeters)} m
                  </td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2 print:text-slate-900">
                    {formatInt(raw.completedTrips)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-red-300 print:px-3 print:py-2 print:font-semibold print:text-red-900">
                    {formatInt(raw.pendingTrips)}
                  </td>
                </tr>
                <tr className="bg-amber-950/15 print:bg-amber-50">
                  <td className="px-3.5 py-2.5 font-sans font-medium text-amber-200 print:px-3 print:py-2 print:text-amber-950">
                    1B. En Obra (Con Plan Refuerzo)
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-amber-200 print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                    {formatInt(reinf.avgDelaySec)} s
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-amber-200 print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                    {formatInt(reinf.maxQueueMeters)} m
                  </td>
                  <td className="px-3.5 py-2.5 text-right print:px-3 print:py-2 print:text-slate-900">
                    {formatInt(reinf.completedTrips)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-amber-200 print:px-3 print:py-2 print:font-semibold print:text-amber-950">
                    {formatInt(reinf.pendingTrips)}
                  </td>
                </tr>
                <tr className="bg-emerald-950/20 print:bg-emerald-50">
                  <td className="px-3.5 py-2.5 font-sans font-semibold text-emerald-300 print:px-3 print:py-2 print:text-emerald-950">
                    2. Post-Obra (Solución Activa)
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-emerald-300 print:px-3 print:py-2 print:text-emerald-950">
                    {formatInt(post.avgDelaySec)} s
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-emerald-300 print:px-3 print:py-2 print:text-emerald-950">
                    {formatInt(post.maxQueueMeters)} m
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-emerald-300 print:px-3 print:py-2 print:text-emerald-950">
                    {formatInt(post.completedTrips)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-emerald-300 print:px-3 print:py-2 print:text-emerald-950">
                    {formatInt(post.pendingTrips)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Terreno: Obra, Costos y Concesión */}
          <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-3">
            <div className="print-avoid-break rounded-xl border border-slate-800 bg-slate-900/40 p-4 print:rounded-lg print:border-slate-300 print:bg-white print:p-3">
              <h3 className="font-display text-sm font-semibold text-amber-300 print:text-xs print:font-bold print:uppercase print:tracking-wide print:text-slate-950">
                Efecto Construcción y Plan de Refuerzo
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300 print:text-[11px] print:text-slate-700">
                {ficha.constructionPlanSummary}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs print:mt-2.5 print:text-[11px]">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 print:border-slate-300 print:bg-slate-50">
                  <div className="text-[10px] text-slate-400 print:text-[9px] print:text-slate-600">
                    CAPEX OBRA
                    <SupuestoPill />
                  </div>
                  <div className="font-bold text-slate-100 print:text-slate-950">
                    ${formatInt(sim.payback.capexMClp)}M CLP
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 print:border-slate-300 print:bg-slate-50">
                  <div className="text-[10px] text-slate-400 print:text-[9px] print:text-slate-600">
                    PLAN REFUERZO
                    <SupuestoPill />
                  </div>
                  <div className="font-bold text-emerald-300 print:text-emerald-800">
                    ${formatInt(sim.payback.reinforcementCostMClp)}M CLP
                  </div>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <div className="rounded-lg border border-red-500/30 bg-red-950/20 px-2 py-1.5 text-red-200 print:rounded print:border-red-200 print:bg-red-50 print:py-1 print:text-red-900">
                  <div>
                    Payback sin plan: <span className="font-bold">{paybackRawLabel}</span>
                  </div>
                  <div className="text-[9px] text-slate-400 print:text-red-800/80">
                    -{formatInt(sim.payback.constructionLostHoursRaw)} h obra
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-2 py-1.5 text-emerald-200 print:rounded print:border-emerald-200 print:bg-emerald-50 print:py-1 print:text-emerald-900">
                  <div>
                    Payback c/ refuerzo: <span className="font-bold">{paybackReinfLabel}</span>
                  </div>
                  <div className="text-[9px] text-slate-400 print:text-emerald-800/80">
                    -{formatInt(sim.payback.constructionLostHoursReinforced)} h obra · +{formatInt(sim.payback.monthlySavedHoursPost)} h/mes
                  </div>
                </div>
              </div>
            </div>

            <div className="print-avoid-break rounded-xl border border-slate-800 bg-slate-900/40 p-4 print:rounded-lg print:border-slate-300 print:bg-white print:p-3">
              <h3 className="font-display text-sm font-semibold text-cyan-300 print:text-xs print:font-bold print:uppercase print:tracking-wide print:text-slate-950">
                Incentivos de Concesión y Permisos (Croma)
              </h3>
              <p
                className={`mt-1.5 text-xs leading-relaxed text-slate-300 print:hidden ${showFullConcession ? "" : "line-clamp-4"}`}
              >
                {concessionText}
              </p>
              {concessionText.length > 260 ? (
                <button
                  type="button"
                  onClick={() => setShowFullConcession((v) => !v)}
                  className="mt-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 print:hidden"
                >
                  {showFullConcession ? "ver menos" : "ver más"}
                </button>
              ) : null}
              <p className="mt-1.5 hidden text-[10px] leading-snug text-slate-700 print:block">{concessionPrint}</p>
              <div className="mt-3 space-y-1.5 print:mt-2.5 print:space-y-1">
                {groundTruth.permits.slice(0, 3).map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between rounded-md border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-[11px] print:border-slate-200 print:bg-slate-50 print:px-2 print:py-1 print:text-[10px]"
                  >
                    <span className="flex items-center gap-1.5 truncate text-slate-200 print:text-slate-900">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-cyan-400 print:h-3 print:w-3 print:text-slate-700" />
                      <span className="truncate" title={`${p.name}${p.authority ? ` — ${p.authority}` : ""}`}>
                        {p.name}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-400 print:text-[9px] print:font-semibold print:text-slate-700">
                      {withMonths(p.estimatedMonths)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {ficha.affectedPeople || assumptionItems.length > 0 ? (
          <div
            className={`grid gap-4 print:gap-3 ${
              ficha.affectedPeople && assumptionItems.length > 0 ? "md:grid-cols-2 print:grid-cols-2" : ""
            }`}
          >
          {ficha.affectedPeople ? (
            <div className="print-avoid-break rounded-xl border border-slate-800 bg-slate-900/40 p-4 print:rounded-lg print:border-slate-300 print:bg-white print:p-2.5">
              <h3 className="font-display text-sm font-semibold text-emerald-300 print:text-xs print:font-bold print:uppercase print:tracking-wide print:text-slate-950">
                Personas afectadas (datos verificados)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300 print:mt-1 print:text-[10px] print:leading-snug print:text-slate-700">
                {ficha.affectedPeople}
              </p>
            </div>
          ) : null}

          {assumptionItems.length > 0 ? (
            <div className="print-avoid-break rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 print:rounded-lg print:border-amber-300 print:bg-amber-50 print:p-2">
              <h3 className="font-mono text-[11px] font-bold uppercase text-amber-300 print:text-[9px] print:text-amber-900">
                Supuestos por verificar ({ficha.unverifiedAssumptions?.length ?? assumptionItems.length})
              </h3>
              <ul className="mt-1.5 space-y-0.5 text-[11px] text-amber-100/90 print:mt-1 print:text-[9px] print:leading-snug print:text-amber-950">
                {assumptionItems.map((a, idx) => (
                  <li key={a.key} className={idx >= 3 ? "print:hidden" : undefined}>
                    <span className="font-mono font-semibold">{a.key}</span>
                    {a.desc ? ` — ${a.desc}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          </div>
          ) : null}

          {/* Print-only executive audit footer */}
          <div className="hidden items-center justify-between border-t border-slate-300 pt-2.5 font-mono text-[9px] text-slate-600 print:flex">
            <span>
              Cofinanciamiento sugerido: Patagónica {Math.round(coFunding.patagonicaPct)}% · Vespucio Norte {Math.round(coFunding.concessionairePct)}% · IMIV {Math.round(coFunding.publicImivPct)}%
            </span>
            <span>
              Beneficio social estimado: ${formatInt(sim.payback.socialBenefitAnnualMClp)}M CLP/año
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
