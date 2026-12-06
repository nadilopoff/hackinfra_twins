"use client";

// "Momento juez" en la pantalla de la mesa:
// 1) Suspenso (~3 s): las 192 combinaciones YA evaluadas en el gemelo se revelan; las que mueven el taco quedan en rojo.
// 2) Resultado: panel grande a la derecha + banner sobre los mapas (antes / después, con zoom a El Cortijo).
// 3) "¿Y para la gente?": el mismo panel muestra la solución social.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Sparkles, Users, Volume2, VolumeX, X, XCircle } from "lucide-react";
import { requestVoiceAudio, type RemoteSessionState } from "@/lib/api";
import { fmtInt, fmtMonths, fmtPct, fmtSec, investmentRecovery, worksRecovery } from "@/lib/remote";

const SCAN_MS = 3200;
type Cell = "moved" | "ok" | "none" | "winner";

function buildCells(total: number, moved: number, feasible: number): Cell[] {
  const cells: Cell[] = [
    ...Array<Cell>(moved).fill("moved"),
    ...Array<Cell>(Math.max(0, feasible - 1)).fill("ok"),
    ...Array<Cell>(Math.max(0, total - moved - feasible)).fill("none"),
  ];
  // orden determinista "revuelto" (sin Math.random: misma animación siempre)
  const order = cells.map((c, i) => ({ c, k: (i * 7919) % 1009 })).sort((a, b) => a.k - b.k).map((x) => x.c);
  order.push("winner");
  return order.slice(0, total);
}

function Big({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <div className={`font-display text-[clamp(26px,2.6vw,44px)] font-black leading-none tabular-nums ${tone}`}>{value}</div>
      <div className="mt-1.5 text-[13px] text-slate-400">{label}</div>
    </div>
  );
}

// Preferencia de "silenciar voz": sobrevive al desmontaje del panel (entre decisiones), no a una recarga.
let mutedPref = false;

export function JudgeMoment({ state }: { state: RemoteSessionState }) {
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

  // Voz (ElevenLabs): lee la frase de Velum al revelar el resultado y el resumen social. Si falla, silencio.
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
      if (cancelled || !audioUrl) return;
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

  useEffect(() => () => audioRef.current?.pause(), []);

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

  // ---------- 1) suspenso ----------
  if (phase === "scan" && opt) {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#05070a]/92 backdrop-blur-md">
        <div className="w-[min(92vw,980px)] text-center">
          <div className="text-[13px] uppercase tracking-[0.3em] text-amber-300">El juez priorizó</div>
          <div className="mt-2 font-display text-[clamp(30px,4vw,60px)] font-black text-white">{opt.objectiveLabel}</div>
          <div className="mt-1 text-[15px] text-slate-400">
            {[opt.needAccess && "con acceso directo desde Vespucio", opt.mall && "con el mall abierto (+25 % de autos)"]
              .filter(Boolean)
              .join(" · ") || "sin condiciones"}
          </div>
          <div className="mx-auto mt-8 grid w-fit grid-cols-[repeat(24,minmax(0,1fr))] gap-[5px]">
            {cells.map((c, i) => {
              const on = i < shown;
              const cls = !on
                ? "bg-white/[0.06]"
                : c === "moved"
                ? "bg-red-500/80"
                : c === "winner"
                ? "bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.9)] scale-125"
                : c === "ok"
                ? "bg-emerald-400/70"
                : "bg-slate-500/50";
              return <div key={i} className={`h-[clamp(14px,1.5vw,24px)] w-[clamp(14px,1.5vw,24px)] rounded-[4px] transition-all duration-200 ${cls}`} />;
            })}
          </div>
          <div className="mt-7 flex items-center justify-center gap-8 text-[18px] tabular-nums">
            <span className="text-slate-200">
              <b className="font-display text-3xl">{fmtInt(shown)}</b> / {fmtInt(opt.evaluated)} combinaciones
            </span>
            <span className="flex items-center gap-2 text-red-300">
              <XCircle size={20} /> <b className="font-display text-3xl">{fmtInt(movedShown)}</b> mueven el taco
            </span>
          </div>
          <div className="mt-3 text-[13px] text-slate-500">Evaluadas en el gemelo con la misma demanda y semilla</div>
        </div>
      </div>
    );
  }

  // ---------- 2) y 3) resultado / social ----------
  const social = state.stage === "social";
  return (
    <>
      <div className="pointer-events-none fixed left-[max(1rem,calc((100vw_-_1720px)/2_+_1rem))] right-[calc(max(1rem,calc((100vw_-_1720px)/2_+_1rem))_+_min(100vw,1720px)/3)] top-[64px] z-[70]">
        <div className="pointer-events-auto inline-flex max-w-full items-center gap-3 rounded-xl border border-amber-300/40 bg-[#0B0C0E]/90 px-4 py-2.5 shadow-2xl backdrop-blur">
          <Sparkles size={18} className="shrink-0 text-amber-300" />
          <span className="truncate text-[15px] text-slate-200">
            {social ? (
              <>Lo que gana la gente con la decisión del juez</>
            ) : (
              <>
                Decisión del juez: <b className="text-white">{opt?.objectiveLabel.toLowerCase()}</b> · izquierda <b>hoy</b>,
                derecha <b>con la decisión</b>
              </>
            )}
          </span>
        </div>
      </div>

      <aside className="fixed bottom-4 right-[max(1rem,calc((100vw_-_1720px)/2_+_1rem))] top-[64px] z-[70] flex w-[calc(min(100vw,1720px)/3_-_1rem)] min-w-[380px] flex-col overflow-y-auto rounded-2xl border border-white/10 bg-[#0B0C0E] p-6 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[12px] uppercase tracking-[0.25em] text-amber-300">
            {social ? "Solución social" : "Solución de ingeniería"} · {state.sessionId}
          </span>
          <span className="flex items-center gap-3">
            <button
              onClick={() => {
                setMuted((m) => {
                  mutedPref = !m;
                  return !m;
                });
                audioRef.current?.pause();
              }}
              aria-label={muted ? "Activar voz" : "Silenciar voz"}
              title="Voz ElevenLabs"
              className="text-slate-500 hover:text-white"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              onClick={() => {
                setClosedSeq(state.seq);
                audioRef.current?.pause();
              }}
              aria-label="Cerrar"
              className="text-slate-500 hover:text-white"
            >
              <X size={18} />
            </button>
          </span>
        </div>
        {state.question && <p className="mb-2 text-[15px] italic text-slate-400">«{state.question}»</p>}

        {!social && opt && (
          <>
            <div className="flex gap-4 text-[14px] text-slate-400">
              <span>
                {fmtInt(countBase)} {opt.needAccess ? "con acceso" : "evaluadas"}
              </span>
              <span className="text-red-300">{fmtInt(opt.discardedMoved)} mueven el taco</span>
              <span className="text-emerald-300">{fmtInt(opt.feasibleCount)} sirven</span>
              {countRest > 0 && <span className="text-slate-500">{fmtInt(countRest)} no mejoran o repiten otra</span>}
            </div>
            {w ? (
              <>
                <div className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-400/[0.07] p-4">
                  <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 size={16} /> Gana
                  </div>
                  <div className="mt-1 font-display text-[clamp(20px,1.7vw,28px)] font-bold leading-snug text-white">{w.label}</div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Big value={fmtPct(w.postDelayDeltaPct)} label="demora de la red vs hoy" tone="text-emerald-400" />
                  <Big
                    value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "0"}
                    label={w.roadWorks ? "demora mientras se construye" : "sin obra vial: no cierra pistas"}
                    tone={!w.roadWorks || w.worksDelayDeltaPct <= 0 ? "text-emerald-400" : w.worksDelayDeltaPct > 50 ? "text-red-400" : "text-amber-200"}
                  />
                  <Big value="NO" label="¿mueve el taco a otra calle?" tone="text-emerald-400" />
                  <Big value={`${fmtInt(w.totalCostMClp)}`} label="MM CLP estimados (por validar)" tone="text-white" />
                </div>
                {opt.narrative && (
                  <div className="mt-4 rounded-xl border border-sky-400/25 bg-sky-400/[0.06] p-4">
                    <p className="text-[clamp(15px,1.1vw,19px)] leading-snug text-slate-100">{opt.narrative}</p>
                    <p className="mt-2 text-[11px] uppercase tracking-wider text-sky-300/80">
                      {opt.narrativeSource === "velum" ? "Redactado por Velum · cifras del gemelo" : "Cifras del gemelo"}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4 text-lg text-red-300">Ninguna combinación cumple esa prioridad sin mover el taco.</div>
            )}
          </>
        )}

        {social && s && (
          <>
            <div className="flex items-center gap-2 text-[14px] text-slate-400">
              <Users size={16} /> Según el gemelo, con la misma demanda
            </div>
            <div className="mt-3 font-display text-[clamp(56px,6vw,104px)] font-black leading-none text-emerald-400 tabular-nums">
              {fmtInt(s.monthlySavedHoursPost)}
            </div>
            <div className="mt-1 text-[18px] text-slate-300">horas-persona ahorradas al mes</div>
            <div className="mt-5 grid grid-cols-1 gap-3">
              <Big value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} label="demora media por vehículo" tone="text-white" />
              <div className="grid grid-cols-2 gap-3">
                {s.busesPerHourCaletera !== undefined && (
                  <Big value={fmtInt(s.busesPerHourCaletera)} label="buses/h que hoy quedan atrapados (Red Movilidad)" tone="text-white" />
                )}
                {recovery && <Big value={recovery.value} label={recovery.label} tone="text-emerald-400" />}
              </div>
              {invest && (
                <Big
                  value={fmtMonths(invest.months)}
                  label={`el costo estimado (${fmtInt(invest.investMClp)} MM CLP, por validar) se compensa en valor social del tiempo en`}
                  tone="text-white"
                />
              )}
            </div>
            <p className="mt-4 text-[12px] leading-snug text-slate-500">
              Valor social del tiempo 3.338 CLP/h-persona (MDSF 2026): es tiempo de la gente, no plata que alguien recibe.
            </p>
          </>
        )}
      </aside>
    </>
  );
}
