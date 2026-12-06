"use client";

// Celular del juez: escanea el QR de la mesa, dice qué le importa y aprieta APLICAR.
// El optimizador elige entre las 192 combinaciones evaluadas en el gemelo y la pantalla grande cambia frente a él.
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Car,
  Check,
  Coins,
  HardHat,
  MessageCircle,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Nud0Logo } from "@/components/Nud0Logo";
import {
  fmtInt,
  fmtMonths,
  fmtPct,
  fmtSec,
  getRemoteSession,
  getWhatsappInfo,
  investmentRecovery,
  sendRemoteAction,
  siteUrl,
  worksRecovery,
  type RemoteObjective,
  type RemoteState,
} from "@/lib/remote";

const OBJECTIVES: { id: RemoteObjective; title: string; hint: string; icon: LucideIcon }[] = [
  { id: "taco", title: "Menos taco", hint: "Que la gente pase más rápido", icon: Car },
  { id: "plata", title: "Menos plata", hint: "Lo más barato que funcione", icon: Coins },
  {
    id: "obra",
    title: "Menos molestia en la obra",
    hint: "Que construir no colapse el nudo",
    icon: HardHat,
  },
];

function vibrate(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* sin vibración */
  }
}

function ArchitecturalToggle({
  on,
  onChange,
  icon: Icon,
  title,
  hint,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  // Toda la fila es el interruptor (en el celular se toca el texto, no solo el switch)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        onChange(!on);
        vibrate(10);
      }}
      className="flex w-full items-center justify-between gap-3.5 px-4 py-2.5 text-left"
    >
      <span className="flex min-w-0 items-start gap-3">
        <Icon
          size={17}
          className={`mt-0.5 shrink-0 transition-colors ${on ? "text-[#8893e8]" : "text-[#9494a8]"}`}
        />
        <span className="min-w-0">
          <span className="block text-[13.5px] font-semibold leading-snug text-[#f7f7f9]">{title}</span>
          <span className="mt-0.5 block font-mono text-[10px] leading-snug text-[#9494a8]">{hint}</span>
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-[26px] w-[46px] shrink-0 rounded-full border transition-colors duration-200 ${
          on ? "border-[#8893e8] bg-[#4c5cc8]" : "border-[#3a3a48] bg-[#1b1b22]"
        }`}
      >
        <span
          className={`absolute top-[2px] left-[2px] h-5 w-5 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            on ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

/** Barra comparativa Hoy vs Decisión (sistema visual Juice /juez) */
function DeltaBar({ label, deltaPct }: { label: string; deltaPct: number }) {
  const after = Math.max(4, 100 + deltaPct);
  const scale = Math.max(100, after);
  const improved = deltaPct <= 0;
  const severe = deltaPct > 50;
  const deltaTone = improved ? "text-[#35c98a]" : severe ? "text-[#ff8c7a]" : "text-[#f5a623]";
  const barTone = improved ? "bg-[#8893e8]" : severe ? "bg-[#e8452c]" : "bg-[#f5a623]";

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#a8a8b2]">
          {label}
        </span>
        <span className={`font-mono text-[11px] font-bold tabular-nums ${deltaTone}`}>
          {fmtPct(deltaPct)}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-[62px_1fr_54px] items-center gap-2">
          <span className="font-mono text-[10px] uppercase text-[#9494a8]">Hoy</span>
          <div className="h-2.5 overflow-hidden rounded-[3px] bg-[#1b1b22]">
            <div
              className="h-full rounded-[3px] bg-[#e8452c] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${(100 / scale) * 100}%` }}
            />
          </div>
          <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#a8a8b2]">
            100%
          </span>
        </div>

        <div className="grid grid-cols-[62px_1fr_54px] items-center gap-2">
          <span className="font-mono text-[10px] uppercase text-[#9494a8]">Decisión</span>
          <div className="h-2.5 overflow-hidden rounded-[3px] bg-[#1b1b22]">
            <div
              className={`h-full rounded-[3px] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${barTone}`}
              style={{ width: `${Math.min(100, (after / scale) * 100)}%` }}
            />
          </div>
          <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-[#f7f7f9]">
            {Math.round(after)}%
          </span>
        </div>
      </div>
    </div>
  );
}

/** Recibir la decisión por WhatsApp (Kapso responde) y reenviarla al encargado de la obra. */
function WhatsappShare({ sid, number, st }: { sid: string; number: string | null; st: RemoteState }) {
  const w = st.optimizer?.winner;
  const s = st.summary;
  const summary = [
    `nud0 · Caso piloto: nudo Vespucio Norte / El Cortijo (sesión ${sid})`,
    w ? `Recomendación: ${w.label}` : st.label ? `Escenario: ${st.label}` : "",
    w ? `Demora de la red ${fmtPct(w.postDelayDeltaPct)} vs hoy${w.roadWorks ? ` · durante la obra ${fmtPct(w.worksDelayDeltaPct)}` : " · sin obra vial"} · no mueve el taco` : "",
    w ? `Costo estimado ${fmtInt(w.totalCostMClp)} MM CLP (por validar)` : "",
    s
      ? `${fmtInt(s.monthlySavedHoursPost)} horas-persona ahorradas al mes${(() => {
          const r = worksRecovery(s, w ? w.roadWorks : undefined);
          if (!r.noWorks) return ` · recupera las horas perdidas en la obra en ${fmtMonths(s.paybackMonthsReinforced)}`;
          // «sin obra vial» ya va en la línea de la demora; no repetirlo.
          return w && w.roadWorks === false ? "" : ` · ${r.label}`;
        })()}`
      : "",
    "Según el gemelo, con la misma demanda; costos por validar.",
    `Ver el gemelo: ${siteUrl()}`,
  ].filter(Boolean).join("\n");
  return (
    <div className="mt-4 space-y-2.5 rounded-[10px] border border-[#2a2a34] bg-[#17171c] p-4 text-[#f7f7f9]">
      <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#35c98a]">
        Llévatelo por WhatsApp
      </div>
      {number && (
        <a
          href={`https://wa.me/${number}?text=${encodeURIComponent(`nud0 ${sid}`)}`}
          target="_blank"
          rel="noreferrer"
          className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-[8px] bg-[#25D366] px-4 text-[14px] font-extrabold text-[#0e0e12]"
        >
          <MessageCircle size={18} />
          <span>Recibe la ficha en tu WhatsApp</span>
        </a>
      )}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
        target="_blank"
        rel="noreferrer"
        className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#f7f7f9] hover:border-[#3a3a48]"
      >
        <Send size={14} />
        <span>Mándasela al encargado de la obra</span>
      </a>
      {number && (
        <p className="font-mono text-[10px] leading-snug text-[#a8a8b2]">
          Solo envías el código de la sesión; no guardamos tu número.
        </p>
      )}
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
  const [busyKind, setBusyKind] = useState<"optimize" | "stage">("optimize");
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
      setBusyKind(action.type === "stage" ? "stage" : "optimize");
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

  // Pantalla sin código de sesión
  if (!sid) {
    return (
      <div className="min-h-[100dvh] bg-[#0a0a0e] text-[#f7f7f9]">
        <main className="mx-auto flex min-h-[100dvh] w-full max-w-[440px] flex-col justify-between border-x border-[#1b1b22] bg-[#0e0e12]">
          <header className="border-b border-[#1b1b22] px-5 py-4">
            <Nud0Logo tone="dark" size="sm" />
            <div className="mt-1 pl-7 font-mono text-[10px] text-[#9494a8]">
              El Cortijo · Vespucio Norte
            </div>
          </header>

          <section className="flex flex-1 flex-col justify-center px-5 py-10">
            <span className="mb-3.5 inline-flex w-fit items-center gap-1.5 rounded bg-[#4c5cc8]/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8893e8]">
              Control remoto en vivo
            </span>
            <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.04em] text-[#f7f7f9]">
              Tú decides
            </h1>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#a8a8b2]">
              Escanea el QR de la pantalla de mesa o escribe el código de 6 caracteres que aparece junto a él.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const code = ((new FormData(e.currentTarget).get("code") as string) || "")
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 6);
                if (code.length === 6) window.location.search = `?s=${code}`;
                else setCodeErr("El código tiene 6 letras o números.");
              }}
              className="mt-6 flex flex-col gap-3"
            >
              <input
                name="code"
                maxLength={6}
                autoCapitalize="characters"
                placeholder="K7M2P9"
                className="h-14 w-full rounded-[8px] border border-[#2a2a34] bg-[#0a0a0e] px-4 text-center font-mono text-2xl font-bold uppercase tracking-[0.32em] text-[#f7f7f9] placeholder:text-[#9494a8] focus:border-[#8893e8] focus:outline-none focus:ring-2 focus:ring-[#4c5cc8]/25"
              />
              <button
                type="submit"
                className="pressable h-[52px] w-full rounded-[8px] bg-[#4c5cc8] font-mono text-[13px] font-bold uppercase tracking-[0.09em] text-white shadow-[0_10px_28px_rgba(76,92,200,0.3)] hover:bg-[#3a48b8]"
              >
                Conectar sesión
              </button>
            </form>
            {codeErr && <p className="mt-3 text-sm text-[#ff8c7a]">{codeErr}</p>}
          </section>

          <footer className="flex items-center justify-between border-t border-[#1b1b22] px-5 py-4 font-mono text-[10px] text-[#9494a8]">
            <span>nud0 · El Cortijo</span>
            <span>/juez</span>
          </footer>
        </main>
      </div>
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
    <div className="min-h-[100dvh] bg-[#0a0a0e] text-[#f7f7f9]">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[440px] flex-col border-x border-[#1b1b22] bg-[#0e0e12]">
        {/* 1. Sticky Architectural Header */}
        <header className="sticky top-0 z-40 border-b border-[#1b1b22] bg-[#0e0e12]/[0.92] px-5 py-3.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Nud0Logo tone="dark" size="sm" />
              <div className="mt-0.5 pl-7 font-mono text-[10px] tracking-[0.03em] text-[#9494a8]">
                El Cortijo · Vespucio Norte
              </div>
            </div>
            <div
              className="inline-flex h-[30px] shrink-0 items-center gap-2 rounded-[6px] border border-[#2a2a34] bg-[#17171c] px-2.5 font-mono text-[11px] font-semibold tracking-[0.08em] text-[#f7f7f9]"
              aria-label={`Código de sesión ${sid}`}
            >
              <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[#35c98a] shadow-[0_0_0_3px_rgba(53,201,138,0.16)]" />
              <span>{sid}</span>
            </div>
          </div>
        </header>

        {/* Step Navigation Rail */}
        <nav className="grid grid-cols-3 gap-1.5 border-b border-[#1b1b22] bg-[#0a0a0e] px-5 py-2.5" aria-label="Etapas">
          {[
            { id: "hoy", label: "1. Decidir" },
            { id: "ingenieria", label: "2. Ingeniería" },
            { id: "social", label: "3. Social" },
          ].map((step) => {
            const active = stage === step.id;
            return (
              <div
                key={step.id}
                className={`rounded-[6px] border px-2 py-1.5 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.04em] transition-colors ${
                  active
                    ? "border-[#2a2a34] bg-[#17171c] text-[#f7f7f9]"
                    : "border-transparent text-[#9494a8]"
                }`}
              >
                {step.label}
              </div>
            );
          })}
        </nav>

        {error && (
          <div className="mx-5 mt-4 rounded-[8px] border border-[#e8452c]/40 bg-[#e8452c]/15 px-3.5 py-3 text-xs text-[#ff8c7a]">
            {error}
            {!st && (
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="pressable rounded-[6px] border border-[#ff8c7a]/40 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-[#ff8c7a]"
                >
                  Reintentar
                </button>
                <a
                  href="/juez"
                  className="pressable rounded-[6px] border border-[#2a2a34] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-[#f7f7f9]"
                >
                  Escribir otro código
                </a>
              </div>
            )}
          </div>
        )}

        {/* Busy / Scanning Suspense State */}
        {busy && (
          <section className="animate-surface-enter flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-5 h-10 w-10 animate-spin rounded-full border-[3px] border-[#4c5cc8] border-t-[#8893e8]" />
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8893e8]">
              Sincronizando pantalla grande
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#f7f7f9]">
              Mira la pantalla grande
            </h2>
            <p className="mt-2 max-w-[280px] text-[13.5px] leading-relaxed text-[#a8a8b2]">
              {busyKind === "optimize"
                ? "El gemelo revisa 192 combinaciones y descarta las que mueven el taco."
                : "Actualizando la pantalla…"}
            </p>
          </section>
        )}

        {/* STAGE 1: TÚ DECIDES */}
        {stage === "hoy" && !busy && !(notFound && !st) && (
          <section className="animate-surface-enter flex-1 px-5 py-4">
            <span className="mb-2 inline-flex items-center gap-1.5 rounded bg-[#4c5cc8]/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8893e8]">
              Paso 01 · Prioridad del juez
            </span>
            <h1 className="text-[28px] font-extrabold leading-[1.08] tracking-[-0.04em] text-[#f7f7f9]">
              Tú decides
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.45] text-[#a8a8b2]">
              Hoy la fila para entrar a El Cortijo bloquea la caletera de Vespucio Norte.{" "}
              <strong className="font-semibold text-[#f7f7f9]">¿Qué te importa más?</strong>
            </p>

            {/* 3 Priority Cards */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9494a8]">
                <span>PRIORIDAD PRINCIPAL</span>
                <span>192 COMBINACIONES</span>
              </div>
              <div className="space-y-2">
                {OBJECTIVES.map((o) => {
                  const Icon = o.icon;
                  const selected = objective === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setObjective(o.id);
                        setText("");
                        vibrate(10);
                      }}
                      className={`pressable flex w-full items-center justify-between gap-3.5 rounded-[8px] border px-4 py-3 text-left transition-all ${
                        selected
                          ? "border-[#8893e8] bg-[#4c5cc8] text-white shadow-[0_10px_28px_rgba(76,92,200,0.28)]"
                          : "border-[#2a2a34] bg-[#17171c] text-[#f7f7f9] hover:border-[#3a3a48]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] ${
                            selected ? "bg-white/15 text-white" : "bg-[#0a0a0e] text-[#8893e8]"
                          }`}
                        >
                          <Icon size={20} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[16px] font-bold leading-snug tracking-[-0.015em]">
                            {o.title}
                          </span>
                          <span
                            className={`mt-0.5 block text-[12.5px] leading-snug ${
                              selected ? "text-[#e3e5fb]" : "text-[#a8a8b2]"
                            }`}
                          >
                            {o.hint}
                          </span>
                        </span>
                      </div>

                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition-all ${
                          selected
                            ? "border-white bg-white text-[#4c5cc8]"
                            : "border-[#3a3a48] bg-[#0a0a0e] text-transparent"
                        }`}
                      >
                        <Check size={13} strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2 Architectural Condition Toggles */}
            <div className="mt-4">
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9494a8]">
                CONDICIONES DE BORDE
              </div>
              <div className="divide-y divide-[#1b1b22] overflow-hidden rounded-[8px] border border-[#2a2a34] bg-[#121218]">
                <ArchitecturalToggle
                  on={needAccess}
                  onChange={(v) => {
                    setNeedAccess(v);
                    setText("");
                  }}
                  icon={Building2}
                  title="Quiero el acceso directo desde Vespucio"
                  hint="¿Alivia el nudo o traslada la fila?"
                />
                <ArchitecturalToggle
                  on={mall}
                  onChange={(v) => {
                    setMall(v);
                    setText("");
                  }}
                  icon={ShoppingBag}
                  title="Con el mall abierto"
                  hint="+25% autos en hora punta"
                />
              </div>
            </div>

            {/* Free Text Input */}
            <div className="mt-4">
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9494a8]">
                O DILO CON TUS PALABRAS (VELUM / MISTRAL)
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="Ej.: «me importa más el taco que la plata»"
                className="w-full rounded-[8px] border border-[#2a2a34] bg-[#0a0a0e] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#f7f7f9] placeholder:text-[#9494a8] focus:border-[#8893e8] focus:outline-none focus:ring-2 focus:ring-[#4c5cc8]/20"
              />
            </div>

            {/* Primary Indigo CTA (fijo abajo: siempre a la vista en el celular) */}
            <div className="sticky bottom-0 z-10 -mx-5 mt-4 bg-gradient-to-t from-[#0e0e12] via-[#0e0e12] to-transparent px-5 pb-3 pt-2.5">
              <button
                type="button"
                onClick={apply}
                disabled={busy}
                className="pressable flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[8px] bg-[#4c5cc8] font-mono text-[13px] font-bold uppercase tracking-[0.1em] text-white shadow-[0_10px_28px_rgba(76,92,200,0.32)] hover:bg-[#3a48b8] disabled:opacity-45"
              >
                <span>Aplicar</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </section>
        )}

        {/* STAGE 2: SOLUCIÓN DE INGENIERÍA */}
        {stage === "ingenieria" && !busy && opt && (
          <section className="animate-surface-enter flex-1 bg-[#0a0a0e] px-5 py-7">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded bg-[#4c5cc8]/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8893e8]">
              Paso 02 · Solución de ingeniería · {opt.objectiveLabel}
            </span>

            {st?.question && (
              <p className="mb-4 text-[13.5px] italic text-[#a8a8b2]">«{st.question}»</p>
            )}

            {/* Contadores que suman: base = evaluadas (o con acceso) = mueven + sirven + resto */}
            <div className={`mb-4 grid gap-2 ${countRest > 0 ? "grid-cols-4" : "grid-cols-3"}`}>
              <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-3">
                <span className="block text-2xl font-extrabold leading-none tabular-nums text-[#f7f7f9]">
                  {fmtInt(countBase)}
                </span>
                <span className="mt-1.5 block font-mono text-[9.5px] uppercase text-[#9494a8]">
                  {opt.needAccess ? "Con acceso" : "Evaluadas"}
                </span>
              </div>
              <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-3">
                <span className="block text-2xl font-extrabold leading-none tabular-nums text-[#e8452c]">
                  {fmtInt(opt.discardedMoved)}
                </span>
                <span className="mt-1.5 block font-mono text-[9.5px] uppercase text-[#9494a8]">
                  Mueven taco
                </span>
              </div>
              <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-3">
                <span className="block text-2xl font-extrabold leading-none tabular-nums text-[#35c98a]">
                  {fmtInt(opt.feasibleCount)}
                </span>
                <span className="mt-1.5 block font-mono text-[9.5px] uppercase text-[#9494a8]">
                  Sirven
                </span>
              </div>
              {countRest > 0 && (
                <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-3">
                  <span className="block text-2xl font-extrabold leading-none tabular-nums text-[#a8a8b2]">
                    {fmtInt(countRest)}
                  </span>
                  <span className="mt-1.5 block font-mono text-[9.5px] uppercase text-[#9494a8]">
                    No mejoran o repiten
                  </span>
                </div>
              )}
            </div>

            {w ? (
              <>
                {/* Winner Card with Top Indigo Bar */}
                <div className="relative mb-4 overflow-hidden rounded-[10px] border border-[#8893e8] bg-[#121218] p-4">
                  <div className="absolute inset-x-0 top-0 h-[3px] bg-[#4c5cc8]" />
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#8893e8]">
                      Gana
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#35c98a] bg-[#35c98a]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.04em] text-[#35c98a]">
                      ¿Mueve el taco? NO
                    </span>
                  </div>

                  <h2 className="text-[20px] font-extrabold leading-snug tracking-[-0.025em] text-[#f7f7f9]">
                    {w.label}
                  </h2>

                  <div className="mt-4 space-y-4 border-t border-[#2a2a34] pt-4">
                    <DeltaBar label="Demora de la red" deltaPct={w.postDelayDeltaPct} />
                    {w.roadWorks ? (
                      <DeltaBar label="Demora mientras se construye" deltaPct={w.worksDelayDeltaPct} />
                    ) : (
                      <div className="flex items-center justify-between rounded-[6px] border border-[#35c98a]/30 bg-[#35c98a]/10 px-3 py-2">
                        <span className="font-mono text-[10px] uppercase text-[#a8a8b2]">
                          Durante la obra
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#35c98a]">
                          Sin obra vial · no cierra pistas
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-[#2a2a34] pt-3.5">
                    <span className="font-mono text-[10px] uppercase text-[#9494a8]">
                      Costo estimado
                    </span>
                    <div className="text-right">
                      <span className="text-[15px] font-bold tabular-nums text-[#f7f7f9]">
                        {fmtInt(w.totalCostMClp)} MM CLP
                      </span>
                      <span className="block font-mono text-[9.5px] text-[#8893e8]">
                        Por validar con Patagónica
                      </span>
                    </div>
                  </div>
                </div>

                {/* Velum Narrative Synthesis */}
                {opt.narrative && (
                  <div className="mb-4 rounded-[6px] border border-[#2a2a34] border-l-2 border-l-[#8893e8] bg-[#17171c] p-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#8893e8]">
                      <Sparkles size={12} />
                      <span>
                        {opt.narrativeSource === "velum"
                          ? "Redactado por Velum · cifras del gemelo"
                          : "Cifras del gemelo"}
                      </span>
                    </div>
                    <p className="text-[13.5px] leading-relaxed text-[#a8a8b2]">{opt.narrative}</p>
                  </div>
                )}

                {opt.alternative && (
                  <p className="mb-4 rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-3.5 text-[13px] leading-snug text-[#a8a8b2]">
                    Mejor alternativa:{" "}
                    <strong className="font-semibold text-[#f7f7f9]">{opt.alternative.label}</strong> (
                    {fmtPct(opt.alternative.postDelayDeltaPct)} de demora,{" "}
                    {fmtInt(opt.alternative.totalCostMClp)} MM CLP).
                  </p>
                )}
              </>
            ) : (
              <p className="mb-4 rounded-[8px] border border-[#e8452c]/40 bg-[#e8452c]/10 p-4 text-sm text-[#ff8c7a]">
                Ninguna combinación cumple sin mover el taco. Prueba otra prioridad.
              </p>
            )}

            <button
              type="button"
              onClick={() => send({ type: "stage", stage: "social" })}
              className="pressable mb-2.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#4c5cc8] font-mono text-[12.5px] font-bold uppercase tracking-[0.06em] text-white hover:bg-[#3a48b8] shadow-[0_10px_28px_rgba(76,92,200,0.3)]"
            >
              <Users size={18} />
              <span>¿Y para la gente?</span>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-[#2a2a34] bg-[#17171c] font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#a8a8b2] hover:border-[#3a3a48] hover:text-[#f7f7f9]"
            >
              <RotateCcw size={14} />
              <span>Cambiar mi prioridad</span>
            </button>
          </section>
        )}

        {/* STAGE 2 FALLBACK (ask without optimizer) */}
        {stage === "ingenieria" && !busy && !opt && st?.explanation && (
          <section className="animate-surface-enter flex-1 space-y-4 bg-[#0a0a0e] px-5 py-7">
            {st.explanation.startsWith("No reconocí") ? (
              <>
                <p className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-4 text-sm leading-relaxed text-[#f7f7f9]">
                  No reconocí un cambio concreto; prueba con «menos taco», «menos plata» o «menos molestia en la obra».
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="pressable flex h-[52px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#4c5cc8] font-mono text-[12.5px] font-bold uppercase tracking-[0.06em] text-white hover:bg-[#3a48b8]"
                >
                  <RotateCcw size={16} />
                  <span>Cambiar mi prioridad</span>
                </button>
              </>
            ) : (
              <>
                <p className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] p-4 text-sm leading-relaxed text-[#f7f7f9]">
                  {st.explanation}
                </p>
                <button
                  type="button"
                  onClick={() => send({ type: "stage", stage: "social" })}
                  className="pressable flex h-[52px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#4c5cc8] font-mono text-[12.5px] font-bold uppercase tracking-[0.06em] text-white hover:bg-[#3a48b8]"
                >
                  <span>¿Y para la gente?</span>
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </section>
        )}

        {/* STAGE 3: IMPACTO SOCIAL (misma paleta que ingeniería; verde = beneficio) */}
        {stage === "social" && !busy && s && (
          <section className="animate-surface-enter flex-1 bg-[#0a0a0e] px-5 py-8 text-[#f7f7f9]">
            <span className="mb-3.5 inline-block rounded bg-[#4c5cc8]/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#8893e8]">
              Paso 03 · Impacto social
            </span>

            <h2 className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.04em] text-[#f7f7f9]">
              ¿Y para la gente?
            </h2>

            <div className="relative mt-5 overflow-hidden rounded-[10px] border border-[#8893e8] bg-[#17171c] p-5">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-[#4c5cc8]" />
              <span className="block text-[52px] font-extrabold leading-none tracking-[-0.05em] tabular-nums text-[#35c98a]">
                {fmtInt(s.monthlySavedHoursPost)}
              </span>
              <span className="mt-2 block text-[15px] font-semibold text-[#f7f7f9]">
                horas-persona ahorradas al mes
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 py-3.5">
                <span className="font-mono text-[10.5px] font-semibold uppercase text-[#a8a8b2]">
                  Demora media
                </span>
                <span className="text-[15px] font-extrabold tabular-nums text-[#f7f7f9]">
                  {fmtSec(s.baseAvgDelaySec)} → {fmtSec(s.avgDelaySec)}
                </span>
              </div>

              {s.busesPerHourCaletera !== undefined && (
                <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 py-3.5">
                  <span className="font-mono text-[10.5px] font-semibold uppercase text-[#a8a8b2]">
                    Buses/h que hoy quedan atrapados
                  </span>
                  <span className="text-[15px] font-extrabold tabular-nums text-[#f7f7f9]">
                    {fmtInt(s.busesPerHourCaletera)}
                  </span>
                </div>
              )}

              {recovery && (
                <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 py-3.5">
                  <span className="font-mono text-[10.5px] font-semibold uppercase text-[#a8a8b2]">
                    {recovery.label}
                  </span>
                  <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-[#35c98a]">
                    {recovery.value}
                  </span>
                </div>
              )}

              {invest && (
                <div className="rounded-[8px] border border-[#2a2a34] bg-[#17171c] px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10.5px] font-semibold uppercase text-[#a8a8b2]">
                      Costo estimado (obra + refuerzo)
                    </span>
                    <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-[#f7f7f9]">
                      {`${fmtInt(invest.investMClp)} MM CLP`}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-[#a8a8b2]">
                    Por validar con Patagónica y la concesionaria
                  </div>
                </div>
              )}
            </div>

            <p className="mt-4 rounded-[8px] border border-[#2a2a34] border-l-2 border-l-[#8893e8] bg-[#17171c] p-3.5 font-mono text-[10.5px] leading-[1.55] text-[#a8a8b2]">
              <strong className="font-bold text-[#f7f7f9]">Nota transparente:</strong> Según el gemelo, con la misma demanda. Valor social del tiempo $3.338 CLP/h-persona (MDSF 2026): es tiempo de la gente, no plata que alguien recibe. Costos por validar con Patagónica.
            </p>

            {st && <WhatsappShare sid={sid} number={waNumber} st={st} />}

            <button
              type="button"
              onClick={() => send({ type: "stage", stage: "hoy" })}
              className="pressable mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[8px] border border-[#2a2a34] bg-[#17171c] font-mono text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#f7f7f9] hover:border-[#3a3a48]"
            >
              <RotateCcw size={15} />
              <span>Probar otra prioridad</span>
            </button>
          </section>
        )}

        {/* Mobile Architectural Footer */}
        <footer className="flex items-center justify-between border-t border-[#1b1b22] bg-[#0e0e12] px-5 py-4 font-mono text-[10px] text-[#9494a8]">
          <span>nud0 · El Cortijo</span>
          <span>Sesión {sid}</span>
        </footer>
      </main>
    </div>
  );
}
