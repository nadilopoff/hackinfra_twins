"use client";

// Celular del juez: escanea el QR de la mesa, dice qué le importa y aprieta APLICAR.
// El optimizador elige entre las 192 combinaciones evaluadas en el gemelo y la pantalla grande cambia frente a él.
import { useCallback, useEffect, useState } from "react";
import { Building2, Car, ChevronRight, Coins, HardHat, MessageCircle, RotateCcw, Send, ShoppingBag, Sparkles, Users, type LucideIcon } from "lucide-react";
import {
  fmtInt,
  fmtMonths,
  fmtPct,
  fmtSec,
  getRemoteSession,
  getWhatsappInfo,
  investmentRecovery,
  sendRemoteAction,
  worksRecovery,
  type RemoteObjective,
  type RemoteState,
} from "@/lib/remote";

const OBJECTIVES: { id: RemoteObjective; title: string; hint: string; icon: LucideIcon; color: string }[] = [
  { id: "taco", title: "Menos taco", hint: "Que la gente pase más rápido", icon: Car, color: "from-sky-500/25 border-sky-400" },
  { id: "plata", title: "Menos plata", hint: "Lo más barato que funcione", icon: Coins, color: "from-amber-500/25 border-amber-300" },
  { id: "obra", title: "Menos molestia en la obra", hint: "Que construir no colapse el nudo", icon: HardHat, color: "from-emerald-500/25 border-emerald-400" },
];

function vibrate(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* sin vibración */
  }
}

function Toggle({ on, onChange, icon: Icon, title, hint }: { on: boolean; onChange: (v: boolean) => void; icon: LucideIcon; title: string; hint: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${on ? "border-amber-300/70 bg-amber-300/10" : "border-white/10 bg-white/[0.04]"}`}
    >
      <Icon size={22} className={on ? "text-amber-300" : "text-slate-400"} />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-slate-400">{hint}</span>
      </span>
      <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${on ? "justify-end bg-amber-400" : "justify-start bg-slate-700"}`}>
        <span className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}

/** Barra comparativa: hoy = 100 %, con la decisión = 100 % + delta */
function DeltaBar({ label, deltaPct }: { label: string; deltaPct: number }) {
  const after = Math.max(0, 100 + deltaPct);
  const scale = Math.max(100, after);
  const tone = deltaPct <= 0 ? "emerald" : deltaPct > 50 ? "red" : "amber";
  const txt = { emerald: "text-emerald-400", red: "text-red-400", amber: "text-amber-300" }[tone];
  const bg = { emerald: "bg-emerald-400", red: "bg-red-400", amber: "bg-amber-300" }[tone];
  return (
    <div className="rounded-2xl bg-white/[0.04] p-3.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-slate-300">{label}</span>
        <span className={`text-xl font-black tabular-nums ${txt}`}>{fmtPct(deltaPct)}</span>
      </div>
      <div className="mt-2 space-y-1.5 text-[10px] text-slate-500">
        <div className="flex items-center gap-2">
          <span className="w-14">Hoy</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/5">
            <div className="h-full rounded-full bg-slate-400" style={{ width: `${(100 / scale) * 100}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-14">Decisión</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/5">
            <div className={`h-full rounded-full transition-all duration-700 ${bg}`} style={{ width: `${(after / scale) * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label, tone = "text-white" }: { value: string; label: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-3.5">
      <div className={`text-2xl font-black leading-tight tabular-nums ${tone}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{label}</div>
    </div>
  );
}

/** Recibir la decisión por WhatsApp (Kapso responde) y reenviarla al encargado de la obra. */
function WhatsappShare({ sid, number, st }: { sid: string; number: string | null; st: RemoteState }) {
  const w = st.optimizer?.winner;
  const s = st.summary;
  const summary = [
    `nud0 · Nudo Vespucio Norte / El Cortijo (sesión ${sid})`,
    w ? `Recomendación: ${w.label}` : st.label ? `Escenario: ${st.label}` : "",
    w ? `Demora de la red ${fmtPct(w.postDelayDeltaPct)} vs hoy${w.roadWorks ? ` · durante la obra ${fmtPct(w.worksDelayDeltaPct)}` : " · sin obra vial"} · no mueve el taco` : "",
    w ? `Costo estimado ${fmtInt(w.totalCostMClp)} MM CLP (por validar)` : "",
    s
      ? `${fmtInt(s.monthlySavedHoursPost)} horas-persona ahorradas al mes${
          worksRecovery(s, w ? w.roadWorks : undefined).noWorks
            ? " · sin obra vial"
            : ` · recupera las horas perdidas en la obra en ${fmtMonths(s.paybackMonthsReinforced)}`
        }`
      : "",
    "Según el gemelo, con la misma demanda; costos por validar.",
    "Ver el gemelo: https://nudocero.vercel.app",
  ].filter(Boolean).join("\n");
  return (
    <div className="space-y-2.5 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-3.5">
      <div className="text-[11px] uppercase tracking-widest text-emerald-300">Llévatelo</div>
      {number && (
        <a
          href={`https://wa.me/${number}?text=${encodeURIComponent(`nud0 ${sid}`)}`}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] py-4 text-lg font-black text-slate-900 active:scale-[0.98]"
        >
          <MessageCircle size={22} /> Recibe la ficha en tu WhatsApp
        </a>
      )}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
        target="_blank"
        rel="noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 py-3 text-sm font-semibold"
      >
        <Send size={16} /> Mándasela al encargado de la obra
      </a>
      {number && <p className="text-[10px] leading-snug text-slate-500">Solo envías el código de la sesión; no guardamos tu número.</p>}
    </div>
  );
}

export default function JudgePage() {
  const [sid, setSid] = useState<string | null>(null);
  const [st, setSt] = useState<RemoteState | null>(null);
  const [objective, setObjective] = useState<RemoteObjective>("taco");
  const [needAccess, setNeedAccess] = useState(false);
  const [mall, setMall] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waNumber, setWaNumber] = useState<string | null>(null);
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("s");
    setSid(s ? s.toUpperCase() : null);
    if (!s) return;
    getWhatsappInfo()
      .then((i) => setWaNumber(i.enabled && i.number ? i.number : null))
      .catch(() => setWaNumber(null));
    // Carga con reintento: un 404 es una sesión vencida; cualquier otro error es la red (se reintenta solo).
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      getRemoteSession(s)
        .then((r) => {
          if (!alive) return;
          setSt((prev) => prev ?? r);
          setError(null);
          setNotFound(false);
        })
        .catch((e: unknown) => {
          if (!alive) return;
          if (e instanceof Error && e.message === "HTTP 404") {
            setNotFound(true);
            setError("No encontramos esa sesión (puede haber vencido). Pide en la mesa que muestren un QR nuevo.");
          } else {
            setError("Sin conexión con el gemelo. Reintentando…");
            timer = setTimeout(load, 2500);
          }
        });
    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const send = useCallback(
    async (action: Parameters<typeof sendRemoteAction>[1], revealDelayMs = 0) => {
      if (!sid) return;
      setBusy(true);
      setError(null);
      try {
        const res = await sendRemoteAction(sid, action);
        // La pantalla grande ve el seq nuevo en su próximo poll y recién ahí corre el suspenso.
        // Se mantiene "Mira la pantalla grande" hasta que la pantalla revele, para no adelantarle la respuesta al juez.
        if (revealDelayMs && res.stage === "ingenieria" && res.optimizer) {
          await new Promise((r) => setTimeout(r, revealDelayMs));
        }
        setSt(res);
        setEditing(false);
        vibrate([30, 60, 30]);
      } catch {
        setError("No pudimos conectar con el gemelo. Intenta de nuevo.");
      } finally {
        setBusy(false);
      }
    },
    [sid]
  );

  // Poll de la pantalla (≤0,6 s) + suspenso (3,2 s) + revelado (0,45 s) + margen de red
  const SCREEN_REVEAL_MS = 4800;
  const apply = () => {
    vibrate(20);
    const t = text.trim();
    if (t) {
      // El texto libre se usa una vez: después mandan la prioridad y los interruptores
      setText("");
      return send({ type: "ask", text: t }, SCREEN_REVEAL_MS);
    }
    return send({ type: "optimize", objective, needAccess, mall }, SCREEN_REVEAL_MS);
  };

  if (!sid) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-4 bg-[#07090c] p-6 text-slate-200">
        <div className="text-xs uppercase tracking-[0.3em] text-amber-300">nud0 · El Cortijo</div>
        <h1 className="text-3xl font-black">Tú decides</h1>
        <p className="text-sm text-slate-400">Escanea el QR de la pantalla o escribe el código de 6 letras que aparece junto a él.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const code = ((new FormData(e.currentTarget).get("code") as string) || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
            if (code.length === 6) window.location.search = `?s=${code}`;
            else setCodeErr("El código tiene 6 letras o números.");
          }}
          className="flex gap-2"
        >
          <input
            name="code"
            maxLength={6}
            autoCapitalize="characters"
            placeholder="ABC123"
            className="w-full rounded-2xl border border-white/15 bg-white/5 p-3 text-center font-mono text-xl uppercase tracking-[0.3em]"
          />
          <button className="rounded-2xl bg-amber-400 px-5 font-bold text-slate-900">Entrar</button>
        </form>
        {codeErr && <p className="text-sm text-red-300">{codeErr}</p>}
      </main>
    );
  }

  const stage = editing ? "hoy" : st?.stage ?? "hoy";
  const opt = st?.optimizer;
  const w = opt?.winner;
  const s = st?.summary;
  const countBase = opt ? (opt.needAccess ? opt.consideredCount : opt.evaluated) : 0;
  const countRest = opt ? Math.max(0, countBase - opt.discardedMoved - opt.feasibleCount) : 0;
  const recovery = s ? worksRecovery(s, w ? w.roadWorks : undefined) : null;
  const invest = s ? investmentRecovery(s) : null;

  return (
    <main className="mx-auto min-h-[100dvh] max-w-md bg-[#07090c] px-4 pb-4 pt-5 font-sans text-slate-100">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.3em] text-amber-300">nud0 · El Cortijo</div>
          <h1 className="text-2xl font-black">Tú decides</h1>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-300">{sid}</span>
      </header>

      {error && (
        <div className="mb-3 rounded-2xl bg-red-500/15 p-3 text-sm text-red-300">
          {error}
          {!st && (
            <div className="mt-2.5 flex gap-2">
              <button onClick={() => window.location.reload()} className="rounded-xl border border-red-300/40 px-3 py-1.5 text-xs font-semibold text-red-200">
                Reintentar
              </button>
              <a href="/juez" className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200">
                Escribir otro código
              </a>
            </div>
          )}
        </div>
      )}

      {busy && (
        <div className="mb-4 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-6 text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-[3px] border-amber-300 border-t-transparent" />
          <div className="text-lg font-bold text-amber-200">Mira la pantalla grande</div>
          <div className="mt-1 text-xs text-slate-400">El gemelo revisa 192 combinaciones y descarta las que mueven el taco</div>
        </div>
      )}

      {stage === "hoy" && !busy && !(notFound && !st) && (
        <section className="space-y-5">
          <p className="text-[15px] leading-snug text-slate-300">
            Hoy la fila para entrar al sector El Cortijo bloquea la caletera de Vespucio Norte. <b className="text-white">¿Qué te importa más?</b>
          </p>
          <div className="space-y-2.5">
            {OBJECTIVES.map((o) => {
              const Icon = o.icon;
              const on = objective === o.id;
              return (
                <button
                  key={o.id}
                  onClick={() => {
                    setObjective(o.id);
                    setText("");
                    vibrate(10);
                  }}
                  className={`flex w-full items-center gap-4 rounded-2xl border bg-gradient-to-r p-4 text-left transition active:scale-[0.99] ${
                    on ? `${o.color} to-transparent shadow-lg` : "border-white/10 from-white/[0.03] to-transparent"
                  }`}
                >
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${on ? "bg-white/15" : "bg-white/5"}`}>
                    <Icon size={26} className={on ? "text-white" : "text-slate-400"} />
                  </span>
                  <span>
                    <span className="block text-lg font-bold">{o.title}</span>
                    <span className="block text-xs text-slate-400">{o.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-widest text-slate-500">Condiciones</div>
            <Toggle
              on={needAccess}
              onChange={(v) => {
                setNeedAccess(v);
                setText("");
              }}
              icon={Building2}
              title="Quiero el acceso directo desde Vespucio"
              hint="¿Alivia el nudo o traslada la fila?"
            />
            <Toggle
              on={mall}
              onChange={(v) => {
                setMall(v);
                setText("");
              }}
              icon={ShoppingBag}
              title="Con el mall abierto"
              hint="25 % más autos en punta"
            />
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="O dilo con tus palabras: «me importa más el taco que la plata»"
            className="w-full rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-sm placeholder:text-slate-500"
          />
          <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-[#07090c] via-[#07090c] to-transparent px-4 pb-3 pt-3">
          <button
            onClick={apply}
            disabled={busy}
            className="w-full rounded-3xl bg-gradient-to-r from-amber-300 to-amber-500 py-5 text-2xl font-black uppercase tracking-[0.2em] text-slate-900 shadow-[0_10px_40px_rgba(251,191,36,0.35)] active:scale-[0.97] disabled:opacity-50"
          >
            Aplicar
          </button>
          </div>
        </section>
      )}

      {stage === "ingenieria" && !busy && opt && (
        <section className="space-y-3.5">
          {st?.question && <p className="text-sm italic text-slate-400">«{st.question}»</p>}
          <div className="text-[11px] uppercase tracking-widest text-slate-400">Solución de ingeniería · {opt.objectiveLabel.toLowerCase()}</div>
          <div className="flex justify-between rounded-2xl bg-white/[0.04] px-4 py-3 text-center">
            <div>
              <div className="text-2xl font-black">{fmtInt(countBase)}</div>
              <div className="text-[11px] text-slate-400">{opt.needAccess ? "con acceso" : "evaluadas"}</div>
            </div>
            <div>
              <div className="text-2xl font-black text-red-400">{fmtInt(opt.discardedMoved)}</div>
              <div className="text-[11px] text-slate-400">mueven el taco</div>
            </div>
            <div>
              <div className="text-2xl font-black text-emerald-400">{fmtInt(opt.feasibleCount)}</div>
              <div className="text-[11px] text-slate-400">sirven</div>
            </div>
            {countRest > 0 && (
              <div>
                <div className="text-2xl font-black text-slate-400">{fmtInt(countRest)}</div>
                <div className="text-[11px] text-slate-400">no mejoran o repiten</div>
              </div>
            )}
          </div>
          {w ? (
            <>
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">Gana</div>
                <div className="text-lg font-bold leading-snug">{w.label}</div>
              </div>
              <DeltaBar label="Demora de la red" deltaPct={w.postDelayDeltaPct} />
              {w.roadWorks ? (
                <DeltaBar label="Demora mientras se construye" deltaPct={w.worksDelayDeltaPct} />
              ) : (
                <Stat value="Sin obra vial" label="no cierra pistas de Vespucio" tone="text-emerald-400" />
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <Stat value={fmtInt(w.totalCostMClp)} label="MM CLP estimados (por validar)" />
                <Stat value="NO" label="¿mueve el taco?" tone="text-emerald-400" />
              </div>
              {opt.narrative && (
                <div className="rounded-2xl border border-sky-400/25 bg-sky-400/[0.06] p-4">
                  <p className="text-[15px] leading-snug text-slate-100">{opt.narrative}</p>
                  <p className="mt-1.5 flex items-center gap-1 text-[10px] uppercase tracking-wider text-sky-300/80">
                    <Sparkles size={11} /> {opt.narrativeSource === "velum" ? "Redactado por Velum · cifras del gemelo" : "Cifras del gemelo"}
                  </p>
                </div>
              )}
              {opt.alternative && (
                <p className="rounded-2xl bg-white/[0.04] p-3.5 text-sm text-slate-300">
                  Mejor alternativa: <b>{opt.alternative.label}</b> ({fmtPct(opt.alternative.postDelayDeltaPct)} de demora, {fmtInt(opt.alternative.totalCostMClp)} MM CLP).
                </p>
              )}
            </>
          ) : (
            <p className="rounded-2xl bg-red-500/10 p-3.5 text-sm text-red-300">Ninguna combinación cumple sin mover el taco. Prueba otra prioridad.</p>
          )}
          <button
            onClick={() => send({ type: "stage", stage: "social" })}
            className="flex w-full items-center justify-center gap-2 rounded-3xl bg-gradient-to-r from-emerald-300 to-emerald-500 py-5 text-xl font-black text-slate-900 shadow-[0_10px_40px_rgba(52,211,153,0.3)] active:scale-[0.97]"
          >
            <Users size={22} /> ¿Y para la gente? <ChevronRight size={22} />
          </button>
          <button onClick={() => setEditing(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 py-3 text-sm">
            <RotateCcw size={15} /> Cambiar mi prioridad
          </button>
        </section>
      )}

      {stage === "ingenieria" && !busy && !opt && st?.explanation && (
        <section className="space-y-3">
          <p className="rounded-2xl bg-white/[0.04] p-4 text-sm">{st.explanation}</p>
          <button onClick={() => send({ type: "stage", stage: "social" })} className="w-full rounded-3xl bg-emerald-400 py-5 text-xl font-black text-slate-900">
            ¿Y para la gente? →
          </button>
        </section>
      )}

      {stage === "social" && !busy && s && (
        <section className="space-y-3.5">
          <div className="text-[11px] uppercase tracking-widest text-slate-400">Solución social · lo que gana la gente</div>
          <div className="rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-emerald-400/15 to-transparent p-5 text-center">
            <div className="text-5xl font-black tabular-nums text-emerald-400">{fmtInt(s.monthlySavedHoursPost)}</div>
            <div className="mt-1 text-sm text-slate-300">horas-persona ahorradas al mes</div>
          </div>
          <Stat value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} label="demora media por vehículo" />
          <div className="grid grid-cols-2 gap-2.5">
            {s.busesPerHourCaletera !== undefined && <Stat value={fmtInt(s.busesPerHourCaletera)} label="buses/h que hoy quedan atrapados" />}
            {recovery && <Stat value={recovery.value} label={recovery.label} tone="text-emerald-400" />}
          </div>
          {invest && (
            <Stat
              value={fmtMonths(invest.months)}
              label={`el costo estimado (${fmtInt(invest.investMClp)} MM CLP, por validar) se compensa en valor social del tiempo en`}
            />
          )}
          <p className="text-xs leading-snug text-slate-500">
            Según el gemelo, con la misma demanda. Valor social del tiempo 3.338 CLP/h-persona (MDSF 2026): es tiempo de la gente, no plata que
            alguien recibe. Costos por validar con Patagónica.
          </p>
          {st && <WhatsappShare sid={sid} number={waNumber} st={st} />}
          <button onClick={() => send({ type: "stage", stage: "hoy" })} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 py-3 text-sm">
            <RotateCcw size={15} /> Probar otra prioridad
          </button>
        </section>
      )}
    </main>
  );
}
