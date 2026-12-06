"use client";

// "Momento juez" en la pantalla de la mesa:
// 1) Suspenso (~3 s): las 192 combinaciones YA evaluadas en el gemelo se revelan; las que mueven el taco quedan en vermilion.
// 2) Resultado: panel arquitectónico a la derecha + banner sobre los mapas (antes / después, con zoom a El Cortijo).
// 3) "¿Y para la gente?": el mismo panel cambia a la banda social vermilion.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Sparkles, Users, Volume2, VolumeX, X, XCircle } from "lucide-react";
import { requestVoiceAudio, type RemoteSessionState } from "@/lib/api";
import { fmtInt, fmtPct, fmtSec, investmentRecovery, worksRecovery } from "@/lib/remote";

const SCAN_MS = 3200;
type Cell = "moved" | "ok" | "none" | "winner";

function buildCells(total: number, moved: number, feasible: number): Cell[] {
  const cells: Cell[] = [
    ...Array<Cell>(moved).fill("moved"),
    ...Array<Cell>(Math.max(0, feasible - 1)).fill("ok"),
    ...Array<Cell>(Math.max(0, total - moved - feasible)).fill("none"),
  ];
  const order = cells
    .map((c, i) => ({ c, k: (i * 7919) % 1009 }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c);
  order.push("winner");
  return order.slice(0, total);
}

function Big({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="rounded-[8px] border border-[#2a2a34] bg-[#0a0a0e] px-4 py-3.5">
      <div
        className={`font-sans text-[clamp(24px,2.4vw,40px)] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${tone}`}
      >
        {value}
      </div>
      <div className="mt-1.5 font-mono text-[11px] text-[#a8a8b2]">{label}</div>
    </div>
  );
}

// Preferencia de "silenciar voz": sobrevive al desmontaje del panel (entre decisiones), no a una recarga.
let mutedPref = false;

export function JudgeMoment({ state, onClose }: { state: RemoteSessionState; onClose?: (seq: number) => void }) {
  const opt = state.optimizer;
  const [phase, setPhase] = useState<"scan" | "result">("result");
  const [progress, setProgress] = useState(1);
  const [closedSeq, setClosedSeq] = useState<number | null>(null);
  const lastSeq = useRef<number>(-1);
  const [muted, setMuted] = useState(() => mutedPref);
  // seq cuyo resultado ya se reveló en pantalla (la voz solo se pide después del suspenso)
  const [revealedSeq, setRevealedSeq] = useState(-1);
  const spokenSeq = useRef<number>(-1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cada decisión nueva del juez en modo ingeniería dispara el suspenso (layout effect: el ganador no se pinta ni un frame antes)
  const [scanStart, setScanStart] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (state.seq === lastSeq.current) return;
    lastSeq.current = state.seq;
    if (state.stage === "ingenieria" && opt) {
      audioRef.current?.pause();
      setPhase("scan");
      setProgress(0);
      setScanStart(performance.now());
    } else {
      setPhase("result");
      setProgress(1);
      setScanStart(null);
      setRevealedSeq(state.seq);
    }
  }, [state.seq, state.stage, opt]);

  useEffect(() => {
    if (scanStart === null) return;
    let raf = 0;
    let done: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const p = Math.min(1, (performance.now() - scanStart) / SCAN_MS);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(tick);
      else
        done = setTimeout(() => {
          setPhase("result");
          setRevealedSeq(lastSeq.current);
        }, 450);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (done) clearTimeout(done);
    };
  }, [scanStart]);

  useEffect(() => {
    if (muted || phase !== "result" || revealedSeq !== state.seq || spokenSeq.current === state.seq || state.stage === "hoy") return;
    const s = state.summary;
    const text =
      state.stage === "social" && s
        ? `Según el gemelo, con la misma demanda, la gente ahorra ${Math.round(s.monthlySavedHoursPost).toLocaleString("es-CL")} horas al mes, y la demora baja de ${Math.round(s.baseAvgDelaySec)} a ${Math.round(s.avgDelaySec)} segundos por vehículo.`
        : opt?.narrative;
    if (!text) return;
    let cancelled = false;
    void requestVoiceAudio(text).then(({ audioUrl }) => {
      if (cancelled) return;
      if (!audioUrl) {
        // Respaldo: voz del navegador (es-CL) si ElevenLabs no responde.
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          spokenSeq.current = state.seq;
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.lang = "es-CL";
          u.rate = 1.04;
          window.speechSynthesis.speak(u);
        }
        return;
      }
      // Solo cuenta como "dicha" si llegó el audio (un efecto cancelado no la consume).
      spokenSeq.current = state.seq;
      audioRef.current?.pause();
      const a = new Audio(audioUrl);
      audioRef.current = a;
      void a.play().catch(() => undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [phase, revealedSeq, state.seq, state.stage, state.summary, opt?.narrative, muted]);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    []
  );

  const cells = useMemo(
    () => (opt ? buildCells(opt.evaluated, opt.discardedMoved, opt.feasibleCount) : []),
    [opt]
  );

  if (closedSeq === state.seq || state.stage === "hoy") return null;
  const w = opt?.winner;
  const s = state.summary;
  const shown = Math.floor(progress * cells.length);
  const movedShown = cells.slice(0, shown).filter((c) => c === "moved").length;
  const countBase = opt ? (opt.needAccess ? opt.consideredCount : opt.evaluated) : 0;
  const countRest = opt ? Math.max(0, countBase - opt.discardedMoved - opt.feasibleCount) : 0;
  const recovery = s ? worksRecovery(s, w ? w.roadWorks : undefined) : null;
  const invest = s ? investmentRecovery(s) : null;

  // ---------- 1) Suspenso ----------
  if (phase === "scan" && opt) {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0a0e]/95 backdrop-blur-md">
        <div className="w-[min(92vw,980px)] text-center">
          <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.26em] text-[#8893e8]">
            El juez priorizó
          </div>
          <div className="mt-2 font-sans text-[clamp(32px,4.2vw,64px)] font-extrabold tracking-[-0.04em] text-[#f7f7f9]">
            {opt.objectiveLabel}
          </div>
          <div className="mt-1 text-[15px] text-[#a8a8b2]">
            {[opt.needAccess && "con acceso directo desde Vespucio", opt.mall && "con el mall abierto (+25 % de autos)"]
              .filter(Boolean)
              .join(" · ") || "sin condiciones"}
          </div>
          <div className="mx-auto mt-8 grid w-fit grid-cols-[repeat(24,minmax(0,1fr))] gap-[5px]">
            {cells.map((c, i) => {
              const on = i < shown;
              const cls = !on
                ? "bg-[#1b1b22]"
                : c === "moved"
                  ? "bg-[#e8452c]/85"
                  : c === "winner"
                    ? "bg-[#8893e8] shadow-[0_0_20px_rgba(136,147,232,0.95)] scale-125"
                    : c === "ok"
                      ? "bg-[#35c98a]/75"
                      : "bg-[#3a3a48]";
              return (
                <div
                  key={i}
                  className={`h-[clamp(14px,1.5vw,24px)] w-[clamp(14px,1.5vw,24px)] rounded-[4px] transition-all duration-200 ${cls}`}
                />
              );
            })}
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-8 text-[18px] tabular-nums">
            <span className="text-[#f7f7f9]">
              <b className="font-sans text-3xl font-extrabold">{fmtInt(shown)}</b> / {fmtInt(opt.evaluated)}{" "}
              combinaciones
            </span>
            <span className="flex items-center gap-2 text-[#ff8c7a]">
              <XCircle size={20} /> <b className="font-sans text-3xl font-extrabold">{fmtInt(movedShown)}</b> mueven
              el taco
            </span>
          </div>
          <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.06em] text-[#62626e]">
            Evaluadas en el gemelo con la misma demanda y semilla
          </div>
        </div>
      </div>
    );
  }

  // ---------- 2) y 3) Resultado / Social ----------
  const social = state.stage === "social";
  return (
    <>
      <div className="pointer-events-none fixed left-4 right-[calc(33vw+1.5rem)] top-[80px] z-[70]">
        <div className="pointer-events-auto animate-surface-enter inline-flex max-w-full items-center gap-3 rounded-[8px] border border-[#8893e8]/45 bg-[#0e0e12]/[0.94] px-4 py-2.5 shadow-2xl backdrop-blur-md">
          <Sparkles size={17} className="shrink-0 text-[#8893e8]" />
          <span className="truncate text-[14px] text-[#a8a8b2]">
            {social ? (
              <span className="font-semibold text-[#f7f7f9]">Lo que gana la gente con la decisión del juez</span>
            ) : (
              <>
                Decisión del juez: <b className="text-[#f7f7f9]">{opt?.objectiveLabel.toLowerCase()}</b> · izquierda{" "}
                <b className="text-[#f7f7f9]">hoy</b>, derecha <b className="text-[#f7f7f9]">con la decisión</b>
              </>
            )}
          </span>
        </div>
      </div>

      <aside
        className="animate-surface-enter fixed bottom-4 right-4 top-[80px] z-[70] flex w-[calc(33vw-1rem)] min-w-[380px] flex-col overflow-y-auto rounded-[12px] border border-[#2a2a34] bg-[#0e0e12] p-6 text-[#f7f7f9] shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <span
            className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8893e8]"
          >
            {social ? "Solución social" : "Solución de ingeniería"} · {state.sessionId}
          </span>
          <span className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMuted((m) => {
                  mutedPref = !m;
                  return !m;
                });
                audioRef.current?.pause();
                if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
              }}
              aria-label={muted ? "Activar voz" : "Silenciar voz"}
              title="Voz ElevenLabs"
              className="text-[#62626e] hover:text-[#f7f7f9]"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setClosedSeq(state.seq);
                onClose?.(state.seq);
                audioRef.current?.pause();
                if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
              }}
              aria-label="Cerrar"
              className="text-[#62626e] hover:text-[#f7f7f9]"
            >
              <X size={18} />
            </button>
          </span>
        </div>

        {state.question && (
          <p className="mb-3 text-[14.5px] italic text-[#a8a8b2]">
            «{state.question}»
          </p>
        )}

        {!social && opt && (
          <>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12px] text-[#a8a8b2]">
              <span>
                {fmtInt(countBase)} {opt.needAccess ? "con acceso" : "evaluadas"}
              </span>
              <span className="text-[#ff8c7a]">{fmtInt(opt.discardedMoved)} mueven el taco</span>
              <span className="text-[#35c98a]">{fmtInt(opt.feasibleCount)} sirven</span>
              {countRest > 0 && <span className="text-[#62626e]">{fmtInt(countRest)} no mejoran o repiten otra</span>}
            </div>
            {w ? (
              <>
                <div className="relative mt-4 shrink-0 overflow-hidden rounded-[8px] border border-[#8893e8] bg-[#17171c] p-4">
                  <div className="absolute inset-x-0 top-0 h-[3px] bg-[#4c5cc8]" />
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#8893e8]">
                    <CheckCircle2 size={15} /> Gana
                  </div>
                  <div className="mt-1.5 font-sans text-[clamp(20px,1.7vw,26px)] font-extrabold leading-snug text-[#f7f7f9]">
                    {w.label}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Big value={fmtPct(w.postDelayDeltaPct)} label="atraso prom. / vehículo vs hoy" tone="text-[#35c98a]" />
                  <Big
                    value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "0%"}
                    label={w.roadWorks ? "demora mientras se construye" : "sin obra vial: no cierra pistas"}
                    tone={!w.roadWorks || w.worksDelayDeltaPct <= 0 ? "text-[#35c98a]" : w.worksDelayDeltaPct > 50 ? "text-[#e8452c]" : "text-[#f5a623]"}
                  />
                  <Big value="NO" label="¿mueve el taco?" tone="text-[#35c98a]" />
                  <Big value={`${fmtInt(w.totalCostMClp)}`} label="MM CLP est. (por validar)" tone="text-[#f7f7f9]" />
                </div>
                {opt.narrative && (
                  <div className="mt-4 rounded-[8px] border border-[#2a2a34] border-l-2 border-l-[#8893e8] bg-[#17171c] p-4">
                    <p className="text-[15px] leading-relaxed text-[#f7f7f9]">{opt.narrative}</p>
                    <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#8893e8]">
                      {opt.narrativeSource === "velum"
                        ? "Redactado por Velum · cifras del gemelo"
                        : "Cifras del gemelo"}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4 text-base text-[#ff8c7a]">
                Ninguna combinación cumple esa prioridad sin mover el taco.
              </div>
            )}
          </>
        )}

        {social && s && (
          <>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-[#a8a8b2]">
              <Users size={15} /> Según el gemelo, con la misma demanda
            </div>
            <div className="relative mt-3 shrink-0 overflow-hidden rounded-[8px] border border-[#8893e8] bg-[#17171c] p-4">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-[#4c5cc8]" />
              <div className="font-sans text-[clamp(52px,5.5vw,92px)] font-extrabold leading-none tracking-[-0.045em] tabular-nums text-[#35c98a]">
                {fmtInt(s.monthlySavedHoursPost)}
              </div>
              <div className="mt-1 text-[17px] font-semibold text-[#f7f7f9]">
                horas-persona ahorradas al mes
              </div>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3">
              <Big
                value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`}
                label="atraso promedio por vehículo al cruzar el sector"
                tone="text-[#f7f7f9]"
              />
              <div className="grid grid-cols-2 gap-3">
                {s.busesPerHourCaletera !== undefined && (
                  <Big
                    value={fmtInt(s.busesPerHourCaletera)}
                    label="buses/h que hoy quedan atrapados (Red Movilidad)"
                    tone="text-[#f7f7f9]"
                  />
                )}
                {recovery && <Big value={recovery.value} label={recovery.label} tone="text-[#35c98a]" />}
              </div>
              {invest && (
                <Big
                  value={`${fmtInt(invest.investMClp)} MM CLP`}
                  label="costo estimado de obra + refuerzo, por validar"
                  tone="text-[#f7f7f9]"
                />
              )}
            </div>
            <p className="mt-4 rounded-[8px] border border-[#2a2a34] border-l-2 border-l-[#8893e8] bg-[#17171c] p-3 font-mono text-[11px] leading-snug text-[#a8a8b2]">
              Valor social del tiempo $3.338 CLP/h-persona (MDSF 2026): es tiempo de la gente, no plata que alguien recibe.
            </p>
          </>
        )}
      </aside>
    </>
  );
}
