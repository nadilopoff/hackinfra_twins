"use client";

// Tarjeta grande en la pantalla de la mesa con lo que el juez decidió desde su celular (/juez):
// primero la solución de ingeniería (optimizador), después la solución social (lo que gana la gente).
import { useState } from "react";
import { X } from "lucide-react";
import type { RemoteSessionState } from "@/lib/api";
import { fmtInt, fmtMonths, fmtPct, fmtSec } from "@/lib/remote";

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="rounded-lg border border-[#22262C] bg-[#121417] p-2.5 text-center">
      <div className={`text-lg font-semibold leading-tight tabular-nums ${tone}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-[#9CA3AF]">{label}</div>
    </div>
  );
}

export function JudgeResultCard({ state }: { state: RemoteSessionState }) {
  const [dismissedSeq, setDismissedSeq] = useState<number | null>(null);
  if (dismissedSeq === state.seq) return null;

  const opt = state.optimizer;
  const w = opt?.winner;
  const s = state.summary;
  return (
    <div className="pointer-events-auto fixed bottom-4 left-4 z-[55] w-[min(92vw,540px)] rounded-xl border border-[#22262C] bg-[#0B0C0E]/95 p-4 shadow-2xl backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#F59E0B] tabular-nums">
          Decisión del juez · {state.sessionId}
        </div>
        <button
          type="button"
          onClick={() => setDismissedSeq(state.seq)}
          aria-label="Ocultar tarjeta de decisión del juez"
          title="Ocultar (vuelve a aparecer con la siguiente acción)"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#22262C] bg-[#121417] text-[#9CA3AF] transition-colors hover:text-[#F3F4F6]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {state.question && <div className="mb-1.5 text-sm italic text-[#9CA3AF]">«{state.question}»</div>}

      {state.stage !== "social" && opt && (
        <div>
          <div className="text-xs text-[#9CA3AF] tabular-nums">
            {fmtInt(opt.evaluated)} combinaciones · <span className="text-[#EF4444]">{fmtInt(opt.discardedMoved)} mueven el taco</span> ·
            prioridad <b className="text-[#F3F4F6]">{opt.objectiveLabel.toLowerCase()}</b>
            {opt.needAccess ? " · con acceso directo" : ""}
            {opt.mall ? " · mall abierto (+25 %)" : ""}
          </div>
          {w ? (
            <>
              <div className="mt-2 text-lg font-semibold leading-snug text-[#F3F4F6]">{w.label}</div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat value={fmtPct(w.postDelayDeltaPct)} label="demora vs hoy" tone="text-[#22C55E]" />
                <Stat
                  value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "sin obra vial"}
                  label="durante la obra"
                  tone={w.roadWorks && w.worksDelayDeltaPct > 50 ? "text-[#EF4444]" : "text-[#F59E0B]"}
                />
                <Stat value="NO" label="¿movió el taco?" tone="text-[#22C55E]" />
              </div>
              {opt.narrative && (
                <div className="mt-3 rounded-lg border border-[#38BDF8]/25 bg-[#38BDF8]/5 p-3">
                  <p className="text-sm leading-snug text-[#F3F4F6]">{opt.narrative}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-[#38BDF8]/80">
                    {opt.narrativeSource === "velum" ? "Redactado por Velum · cifras del gemelo" : "Cifras del gemelo"}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="mt-2 text-sm text-[#EF4444]">Ninguna combinación cumple sin mover el taco.</div>
          )}
        </div>
      )}

      {state.stage === "social" && s && (
        <div>
          <div className="text-xs text-[#9CA3AF]">Lo que gana la gente (según el gemelo, con la misma demanda)</div>
          <div className="mt-1 text-4xl font-bold tracking-tight text-[#22C55E] tabular-nums">
            {fmtInt(s.monthlySavedHoursPost)}
          </div>
          <div className="text-sm text-[#D1D5DB]">horas-persona ahorradas al mes</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} label="demora por vehículo" tone="text-[#F3F4F6]" />
            <Stat value={fmtInt(s.busesPerHourCaletera ?? 20)} label="buses/h liberados" tone="text-[#F3F4F6]" />
            <Stat value={fmtMonths(s.paybackMonthsReinforced)} label="se paga en" tone="text-[#22C55E]" />
          </div>
        </div>
      )}
    </div>
  );
}
