"use client";

// Pantalla de la mesa: muestra el QR, escucha lo que el juez decide en su celular y aplica el escenario al mapa.
// Autocontenido: el workspace solo le pasa `onApply(request, phase)`.
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { QrCode, X } from "lucide-react";
import type { SimulationPhase, SimulationRequest } from "@/types/contract";
import {
  createRemoteSession,
  fmtInt,
  fmtMonths,
  fmtPct,
  fmtSec,
  getRemoteSession,
  judgeUrl,
  type RemoteState,
} from "@/lib/remote";

interface Props {
  onApply: (request: SimulationRequest, phase: SimulationPhase) => void;
}

export function JudgeRemote({ onApply }: Props) {
  const [st, setSt] = useState<RemoteState | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSeq = useRef<number>(-1);
  const applyRef = useRef(onApply);
  applyRef.current = onApply;

  const start = async () => {
    setOpen(true);
    setError(null);
    try {
      const s = await createRemoteSession();
      lastSeq.current = s.seq; // el estado inicial ("hoy") no cambia el mapa
      setSt(s);
      setQr(await QRCode.toDataURL(judgeUrl(s.sessionId), { margin: 1, width: 360, color: { dark: "#0a0f18", light: "#ffffff" } }));
    } catch {
      setError("No se pudo crear la sesión (¿hay internet?).");
    }
  };

  // Polling ~1 s: cuando cambia `seq`, aplicar el escenario del juez
  useEffect(() => {
    if (!st?.sessionId) return;
    let alive = true;
    const iv = setInterval(async () => {
      try {
        const s = await getRemoteSession(st.sessionId);
        if (!alive || s.seq === lastSeq.current) return;
        lastSeq.current = s.seq;
        setSt(s);
        if (s.stage !== "social") applyRef.current(s.request, s.summary.focus);
      } catch {
        /* red intermitente: se reintenta en el siguiente tick */
      }
    }, 1000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [st?.sessionId]);

  const stop = () => {
    setOpen(false);
    setSt(null);
    setQr(null);
  };

  if (!open) {
    return (
      <button
        onClick={start}
        className="fixed bottom-4 left-4 z-[60] flex items-center gap-2 rounded-full border border-amber-300/50 bg-[#0a0f18]/90 px-4 py-2 text-sm font-semibold text-amber-200 shadow-lg backdrop-blur hover:bg-amber-300/10"
      >
        <QrCode size={16} /> Modo juez
      </button>
    );
  }

  const opt = st?.optimizer;
  const w = opt?.winner;
  const s = st?.summary;
  const waiting = !st || st.stage === "hoy" || (!opt && st.stage !== "social" && !st.explanation);

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-[60] flex max-w-[min(92vw,560px)] flex-col gap-3">
      <div className="pointer-events-auto rounded-2xl border border-white/10 bg-[#0a0f18]/92 p-4 shadow-2xl backdrop-blur">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs uppercase tracking-widest text-amber-300">Modo juez{st ? ` · ${st.sessionId}` : ""}</span>
          <button onClick={stop} aria-label="Cerrar modo juez" className="text-slate-400 hover:text-white">
            <X size={16} />
          </button>
        </div>
        {error && <div className="text-sm text-red-300">{error}</div>}

        {waiting && (
          <div className="flex items-center gap-4">
            {qr ? <img src={qr} alt="QR para el juez" className="h-40 w-40 rounded-lg" /> : <div className="h-40 w-40 animate-pulse rounded-lg bg-white/10" />}
            <div className="text-slate-200">
              <div className="text-lg font-bold leading-tight">Escanea y decide tú</div>
              <div className="mt-1 text-sm text-slate-400">
                Dinos qué te importa. El gemelo evalúa 192 combinaciones y descarta las que mueven el taco.
              </div>
            </div>
          </div>
        )}

        {!waiting && st?.stage === "ingenieria" && opt && (
          <div>
            {st.question && <div className="mb-1 text-sm italic text-slate-400">«{st.question}»</div>}
            <div className="text-sm text-slate-400">
              {fmtInt(opt.evaluated)} combinaciones · <span className="text-red-300">{fmtInt(opt.discardedMoved)} mueven el taco</span> ·{" "}
              prioridad: <b className="text-slate-200">{opt.objectiveLabel.toLowerCase()}</b>
              {opt.needAccess ? " · con acceso directo" : ""}
              {opt.mall ? " · mall abierto (+25 %)" : ""}
            </div>
            {w ? (
              <>
                <div className="mt-2 text-xl font-bold leading-snug text-white">{w.label}</div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Stat value={fmtPct(w.postDelayDeltaPct)} label="demora vs hoy" tone="text-emerald-400" />
                  <Stat
                    value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "sin obra vial"}
                    label="durante la obra"
                    tone={w.roadWorks && w.worksDelayDeltaPct > 50 ? "text-red-400" : "text-amber-200"}
                  />
                  <Stat value="NO" label="¿movió el taco?" tone="text-emerald-400" />
                </div>
              </>
            ) : (
              <div className="mt-2 text-red-300">Ninguna combinación cumple sin mover el taco.</div>
            )}
          </div>
        )}

        {!waiting && st?.stage === "ingenieria" && !opt && st.explanation && (
          <div className="text-slate-200">
            <div className="mb-1 text-sm italic text-slate-400">«{st.question}»</div>
            {st.explanation}
          </div>
        )}

        {!waiting && st?.stage === "social" && s && (
          <div>
            <div className="text-sm text-slate-400">Lo que gana la gente (según el gemelo, con la misma demanda)</div>
            <div className="mt-1 text-4xl font-black text-emerald-400">{fmtInt(s.monthlySavedHoursPost)}</div>
            <div className="text-sm text-slate-300">horas-persona ahorradas al mes</div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Stat value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} label="demora por vehículo" tone="text-white" />
              <Stat value={fmtInt(s.busesPerHourCaletera ?? 20)} label="buses/h liberados" tone="text-white" />
              <Stat value={fmtMonths(s.paybackMonthsReinforced)} label="se paga en" tone="text-emerald-400" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="rounded-lg bg-white/5 p-2">
      <div className={`text-lg font-bold leading-tight ${tone}`}>{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  );
}
