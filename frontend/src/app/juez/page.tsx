"use client";

// Celular del juez: escanea el QR de la mesa, dice qué le importa y aprieta APLICAR.
// El optimizador elige entre las 192 combinaciones evaluadas en el gemelo y la pantalla grande cambia frente a él.
import { useCallback, useEffect, useState } from "react";
import { Nud0Logo } from "@/components/Nud0Logo";
import {
  fmtInt,
  fmtMonths,
  fmtPct,
  fmtSec,
  getRemoteSession,
  sendRemoteAction,
  type RemoteObjective,
  type RemoteState,
} from "@/lib/remote";

const OBJECTIVES: { id: RemoteObjective; title: string; hint: string }[] = [
  { id: "taco", title: "Menos taco", hint: "Que la gente pase más rápido" },
  { id: "plata", title: "Menos plata", hint: "La solución más barata que funcione" },
  { id: "obra", title: "Menos molestia en la obra", hint: "Que construir no colapse el nudo" },
];

function Big({ label, value, tone = "white" }: { label: string; value: string; tone?: "white" | "green" | "red" | "amber" }) {
  const color = { white: "text-white", green: "text-emerald-400", red: "text-red-400", amber: "text-amber-300" }[tone];
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <div className={`text-2xl font-bold leading-tight ${color}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{label}</div>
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

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("s");
    setSid(s ? s.toUpperCase() : null);
    if (!s) return;
    getRemoteSession(s)
      .then(setSt)
      .catch(() => setError("No encontramos la sesión. Escanea de nuevo el QR de la pantalla."));
  }, []);

  const send = useCallback(
    async (action: Parameters<typeof sendRemoteAction>[1], minMs = 0) => {
      if (!sid) return;
      setBusy(true);
      setError(null);
      try {
        const [res] = await Promise.all([sendRemoteAction(sid, action), new Promise((r) => setTimeout(r, minMs))]);
        setSt(res);
        setEditing(false);
      } catch {
        setError("No pudimos conectar con el gemelo. Intenta de nuevo.");
      } finally {
        setBusy(false);
      }
    },
    [sid]
  );

  const apply = () =>
    text.trim()
      ? send({ type: "ask", text: text.trim() }, 1600)
      : send({ type: "optimize", objective, needAccess, mall }, 1600);

  if (!sid) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6 text-slate-200">
        <div className="flex items-center gap-2.5">
          <Nud0Logo size="sm" />
          <span className="text-xs uppercase tracking-widest text-amber-300">· El Cortijo</span>
        </div>
        <h1 className="text-2xl font-bold">Tú decides</h1>
        <p className="text-sm text-slate-400">Escanea el QR de la pantalla o escribe el código de 6 letras que aparece junto a él.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const code = (new FormData(e.currentTarget).get("code") as string || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
            if (code.length === 6) window.location.search = `?s=${code}`;
          }}
          className="flex gap-2"
        >
          <input
            name="code"
            maxLength={6}
            autoCapitalize="characters"
            placeholder="ABC123"
            className="w-full rounded-xl border border-white/15 bg-white/5 p-3 text-center font-mono text-xl uppercase tracking-[0.3em]"
          />
          <button className="rounded-xl bg-amber-400 px-4 font-bold text-slate-900">Entrar</button>
        </form>
      </main>
    );
  }

  const stage = editing ? "hoy" : st?.stage ?? "hoy";
  const opt = st?.optimizer;
  const w = opt?.winner;
  const s = st?.summary;

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-10 pt-5 font-sans text-slate-100">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <div className="mb-0.5 flex items-center gap-2">
            <Nud0Logo size="sm" />
            <span className="text-xs uppercase tracking-widest text-amber-300">· El Cortijo</span>
          </div>
          <h1 className="text-xl font-bold">Tú decides</h1>
        </div>
        <span className="rounded-full bg-white/10 px-2 py-1 font-mono text-xs text-slate-300">{sid}</span>
      </header>

      {error && <div className="mb-3 rounded-lg bg-red-500/15 p-3 text-sm text-red-300">{error}</div>}

      {busy && (
        <div className="mb-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-center">
          <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-amber-300 border-t-transparent" />
          <div className="font-semibold text-amber-200">El gemelo está revisando 192 combinaciones…</div>
          <div className="text-xs text-slate-400">Misma demanda, misma semilla. Descarta las que mueven el taco.</div>
        </div>
      )}

      {stage === "hoy" && !busy && (
        <section className="space-y-4">
          <p className="text-sm text-slate-300">
            Hoy la fila para entrar a El Cortijo bloquea la caletera de Vespucio Norte. ¿Qué te importa más?
          </p>
          <div className="space-y-2">
            {OBJECTIVES.map((o) => (
              <button
                key={o.id}
                onClick={() => setObjective(o.id)}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  objective === o.id ? "border-amber-300 bg-amber-300/15" : "border-white/10 bg-white/5"
                }`}
              >
                <div className="text-lg font-semibold">{o.title}</div>
                <div className="text-xs text-slate-400">{o.hint}</div>
              </button>
            ))}
          </div>
          <label className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={needAccess} onChange={(e) => setNeedAccess(e.target.checked)} />
            <span>
              <span className="font-medium">Quiero el acceso directo desde Vespucio</span>
              <span className="block text-xs text-slate-400">La pregunta del desafío: ¿alivia el nudo o traslada la fila?</span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={mall} onChange={(e) => setMall(e.target.checked)} />
            <span>
              <span className="font-medium">Con el mall abierto</span>
              <span className="block text-xs text-slate-400">25 % más autos en punta</span>
            </span>
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="O dilo con tus palabras: «me importa más el taco que la plata»"
            className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm placeholder:text-slate-500"
          />
          <button
            onClick={apply}
            disabled={busy || !st}
            className="w-full rounded-2xl bg-amber-400 py-5 text-xl font-black uppercase tracking-wider text-slate-900 shadow-lg active:scale-[0.98] disabled:opacity-50"
          >
            Aplicar
          </button>
        </section>
      )}

      {stage === "ingenieria" && !busy && opt && (
        <section className="space-y-4">
          {st?.question && <p className="text-sm italic text-slate-400">«{st.question}»</p>}
          <div className="text-xs uppercase tracking-widest text-slate-400">
            Solución de ingeniería · {opt.objectiveLabel.toLowerCase()}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Big label="evaluadas" value={fmtInt(opt.evaluated)} />
            <Big label="mueven el taco" value={fmtInt(opt.discardedMoved)} tone="red" />
            <Big label="sirven" value={fmtInt(opt.feasibleCount)} tone="green" />
          </div>
          {w ? (
            <>
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4">
                <div className="text-xs text-emerald-300">Gana</div>
                <div className="text-lg font-bold leading-snug">{w.label}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Big label="demora de la red vs hoy" value={fmtPct(w.postDelayDeltaPct)} tone="green" />
                <Big
                  label="demora mientras se construye"
                  value={w.roadWorks ? fmtPct(w.worksDelayDeltaPct) : "sin obra vial"}
                  tone={w.roadWorks && w.worksDelayDeltaPct > 50 ? "red" : w.roadWorks && w.worksDelayDeltaPct > 0 ? "amber" : "green"}
                />
                <Big label="costo estimado (MM CLP, por validar)" value={fmtInt(w.totalCostMClp)} />
                <Big label="¿mueve el taco?" value="NO" tone="green" />
              </div>

              {opt.narrative && (
                <div className="rounded-lg border border-sky-400/25 bg-sky-400/5 p-3">
                  <p className="text-[15px] leading-snug text-slate-100">{opt.narrative}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-sky-300/80">
                    {opt.narrativeSource === "velum" ? "Redactado por Velum · cifras del gemelo" : "Cifras del gemelo"}
                  </p>
                </div>
              )}
              {opt.alternative && (
                <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">
                  {w.access ? "Sin acceso directo" : "Con acceso directo"}, lo mejor sería:{" "}
                  <b>{opt.alternative.label}</b> ({fmtPct(opt.alternative.postDelayDeltaPct)} de demora,{" "}
                  {fmtInt(opt.alternative.totalCostMClp)} MM CLP).
                </p>
              )}
            </>
          ) : (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">
              Ninguna combinación cumple sin mover el taco. Prueba otra prioridad.
            </p>
          )}
          <button
            onClick={() => send({ type: "stage", stage: "social" })}
            className="w-full rounded-2xl bg-emerald-400 py-4 text-lg font-bold text-slate-900"
          >
            ¿Y para la gente? →
          </button>
          <button onClick={() => setEditing(true)} className="w-full rounded-2xl border border-white/15 py-3 text-sm">
            Cambiar mi prioridad
          </button>
        </section>
      )}

      {stage === "ingenieria" && !busy && !opt && st?.explanation && (
        <section className="space-y-3">
          <p className="rounded-xl bg-white/5 p-3 text-sm">{st.explanation}</p>
          <button onClick={() => send({ type: "stage", stage: "social" })} className="w-full rounded-2xl bg-emerald-400 py-4 text-lg font-bold text-slate-900">
            ¿Y para la gente? →
          </button>
        </section>
      )}

      {stage === "social" && !busy && s && (
        <section className="space-y-4">
          <div className="text-xs uppercase tracking-widest text-slate-400">Solución social · lo que gana la gente</div>
          <div className="grid grid-cols-1 gap-2">
            <Big label="horas-persona ahorradas al mes (según el gemelo)" value={fmtInt(s.monthlySavedHoursPost)} tone="green" />
            <div className="grid grid-cols-2 gap-2">
              <Big label="demora media por vehículo" value={`${fmtSec(s.baseAvgDelaySec)} → ${fmtSec(s.avgDelaySec)}`} />
              <Big label="buses por hora que hoy quedan atrapados (Red Movilidad)" value={fmtInt(s.busesPerHourCaletera ?? 20)} />
              <Big label="la obra se paga en" value={fmtMonths(s.paybackMonthsReinforced)} tone="green" />
              <Big
                label="valor social del tiempo al año (MM CLP)"
                value={fmtInt(s.socialBenefitAnnualMClp ?? 0)}
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Valor social del tiempo: 3.338 CLP por hora-persona (MDSF 2026). No es plata que alguien recibe. Cifras del
            gemelo con la misma demanda; costos por validar con Patagónica.
          </p>
          <button
            onClick={() => send({ type: "stage", stage: "hoy" })}
            className="w-full rounded-2xl border border-white/15 py-3 text-sm"
          >
            Probar otra prioridad
          </button>
        </section>
      )}
    </main>
  );
}
