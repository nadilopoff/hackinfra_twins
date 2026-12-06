"use client";

// Tarjeta grande en la pantalla de la mesa con lo que el juez decidió desde su celular (/juez):
// primero la solución de ingeniería (optimizador), después la solución social (lo que gana la gente).
import type { RemoteSessionState } from "@/lib/api";
import { fmtInt, fmtMonths, fmtPct, fmtSec } from "@/lib/remote";

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="rounded-lg bg-white/5 p-2 text-center">
      <div className={`text-lg font-bold leading-tight ${tone}`}>{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  );
}

export function JudgeResultCard({ state }: { state: RemoteSessionState }) {
  const opt = state.optimizer;
  const w = opt?.winner;
  const s = state.summary;
  return (
    <div className="pointer-events-auto fixed bottom-4 left-4 z-[55] w-[min(92vw,540px)] rounded-2xl border border-white/10 bg-[#0a0f18]/92 p-4 shadow-2xl backdrop-blur">
      <div className="mb-1 text-xs uppercase tracking-widest text-amber-300">
        Decisión del juez · {state.sessionId}
      </div>
      {state.question && <div className="mb-1 text-sm italic text-slate-400">«{state.question}»</div>}

      {state.stage !== "social" && opt && (
        <div>
          <div className="text-sm text-slate-400">
            {fmtInt(opt.evaluated)} combinaciones · <span className="text-red-300">{fmtInt(opt.discardedMoved)} mueven el taco</span> ·
            prioridad <b className="text-slate-200">{opt.objectiveLabel.toLowerCase()}</b>
            {opt.needAccess ? " · con acceso directo" : ""}
            {opt.mall ? " · mall abierto (+25 %)" : ""}
          </div>
          {w ? (
            <>
              <div className="mt-2 text-xl font-bold leading-snug text-white">{w.label}</div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat value={fmtPct(w.postDelayDeltaPct)} label="demora vs hoy" tone="text-emerald-400" />
                <Stat
                  value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "sin obra vial"}
                  label="durante la obra"
                  tone={w.roadWorks && w.worksDelayDeltaPct > 50 ? "text-red-400" : "text-amber-200"}
                />
                <Stat value="NO" label="¿movió el taco?" tone="text-emerald-400" />
              </div>
              {opt.narrative && (
                <div className="mt-3 rounded-lg border border-sky-400/25 bg-sky-400/5 p-3">
                  <p className="text-[15px] leading-snug text-slate-100">{opt.narrative}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-sky-300/80">
                    {opt.narrativeSource === "velum" ? "Redactado por Velum · cifras del gemelo" : "Cifras del gemelo"}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="mt-2 text-red-300">Ninguna combinación cumple sin mover el taco.</div>
          )}
        </div>
      )}

      {state.stage === "social" && s && (
        <div>
          <div className="text-sm text-slate-400">Lo que gana la gente (según el gemelo, con la misma demanda)</div>
          <div className="mt-1 text-4xl font-black text-emerald-400">{fmtInt(s.monthlySavedHoursPost)}</div>
          <div className="text-sm text-slate-300">horas-persona ahorradas al mes</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} label="demora por vehículo" tone="text-white" />
            <Stat value={fmtInt(s.busesPerHourCaletera ?? 20)} label="buses/h liberados" tone="text-white" />
            <Stat value={fmtMonths(s.paybackMonthsReinforced)} label="se paga en" tone="text-emerald-400" />
          </div>
        </div>
      )}
    </div>
  );
}
