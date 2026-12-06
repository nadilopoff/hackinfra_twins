"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import {
  RemoteAction,
  RemoteSessionState,
  RemoteStep,
  createRemoteSession,
  getRemoteSession,
  sendRemoteAction,
  setApiBaseUrl,
} from "@/lib/api";
import { SimulationPhase } from "@/types/contract";

const ACT_BUTTONS: Array<{ step: RemoteStep; title: string; subtitle: string; choiceKey: string }> = [
  { step: "A", title: "A · Hoy", subtitle: "Taco actual", choiceKey: "hoy" },
  { step: "B", title: "B · La obra", subtitle: "Plan refuerzo", choiceKey: "obra_con_plan" },
  { step: "C", title: "C · La decisión", subtitle: "Post-obra", choiceKey: "nudocero" },
];

const CHANGE_BUTTONS: Array<{
  choice: "sin_pista" | "obra_sin_plan" | "mall25";
  label: string;
  hint: string;
}> = [
  {
    choice: "sin_pista",
    label: "Quitar pista de desaceleración",
    hint: "Prueba la trampa de traslado a la troncal",
  },
  {
    choice: "obra_sin_plan",
    label: "Obra de día sin plan",
    hint: "Compara el valle de congestión durante faenas",
  },
  {
    choice: "mall25",
    label: "Mall abierto +25%",
    hint: "Estrés con demanda futura de El Cortijo",
  },
];

const PHASE_NAMES: Record<SimulationPhase, string> = {
  base: "Base · Hoy",
  construction_raw: "Obra sin plan",
  construction_reinforced: "Obra con refuerzo",
  post_construction: "Post-obra",
};

function JuezLoadingShell() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center bg-[#0B0C0E] px-5 text-[#9CA3AF]">
      <Loader2 className="h-5 w-5 animate-spin text-[#38BDF8]" />
      <p className="mt-2.5 text-xs">Cargando control del juez…</p>
    </main>
  );
}

function JuezRemoteClient() {
  const searchParams = useSearchParams();
  const initialSid = (searchParams.get("s") || "").trim().toUpperCase();
  const apiOverride = (searchParams.get("api") || "").trim();

  const [sessionId, setSessionId] = useState<string>(initialSid);
  const [codeInput, setCodeInput] = useState<string>(initialSid);
  const [session, setSession] = useState<RemoteSessionState | null>(null);
  const [isConnecting, setIsConnecting] = useState<boolean>(Boolean(initialSid));
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [askText, setAskText] = useState<string>("");
  const [editingCode, setEditingCode] = useState<boolean>(!initialSid);

  const busyRef = useRef<boolean>(false);

  const connectToSession = useCallback(async (rawSid: string) => {
    const clean = rawSid.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (!clean) {
      setErrorMsg("Ingresa el código de 6 letras que aparece junto al QR.");
      return;
    }
    setIsConnecting(true);
    setErrorMsg(null);
    try {
      const state = await getRemoteSession(clean);
      setSession(state);
      setSessionId(state.sessionId);
      setCodeInput(state.sessionId);
      setEditingCode(false);
    } catch {
      setSession(null);
      setErrorMsg(`No encontramos la sesión ${clean}. Verifica el código o crea una nueva.`);
      setEditingCode(true);
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Apply optional ?api= override and auto-connect to ?s= on mount
  useEffect(() => {
    if (apiOverride) {
      setApiBaseUrl(apiOverride);
    }
    if (initialSid) {
      void connectToSession(initialSid);
    }
  }, [apiOverride, initialSid, connectToSession]);

  // Light background sync (3s) so phone reflects desk updates without fighting user taps
  useEffect(() => {
    if (!sessionId || editingCode) return;
    const iv = setInterval(async () => {
      if (busyRef.current) return;
      try {
        const latest = await getRemoteSession(sessionId);
        setSession((prev) => (!prev || latest.seq >= prev.seq ? latest : prev));
      } catch {
        // Keep last valid state quietly during transient mobile hiccups
      }
    }, 3000);
    return () => clearInterval(iv);
  }, [sessionId, editingCode]);

  const handleDispatch = async (action: RemoteAction, key: string) => {
    if (!sessionId || busyRef.current) return;
    busyRef.current = true;
    setPendingKey(key);
    setErrorMsg(null);
    try {
      const updated = await sendRemoteAction(sessionId, action);
      setSession(updated);
      if (action.type === "ask") {
        setAskText("");
      }
    } catch {
      setErrorMsg("No se pudo enviar el cambio. Intenta nuevamente.");
    } finally {
      busyRef.current = false;
      setPendingKey(null);
    }
  };

  const handleCreateNew = async () => {
    setIsConnecting(true);
    setErrorMsg(null);
    try {
      const created = await createRemoteSession();
      setSession(created);
      setSessionId(created.sessionId);
      setCodeInput(created.sessionId);
      setEditingCode(false);
    } catch {
      setErrorMsg("No pudimos conectar con el servidor de NudoCero.");
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void connectToSession(codeInput);
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = askText.trim();
    if (!trimmed) return;
    void handleDispatch({ type: "ask", text: trimmed }, "ask");
  };

  const summary = session?.summary;
  const isBusy = pendingKey !== null;

  return (
    <div className="min-h-[100dvh] bg-[#0B0C0E] text-[#F3F4F6]">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col gap-4 px-4 pb-6 pt-4">
        {/* Minimal Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[#22262C] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#22262C] bg-[#121417] font-mono text-xs font-semibold text-[#38BDF8]">
              N0
            </span>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-[#F3F4F6]">NudoCero</h1>
              <p className="text-[11px] text-[#9CA3AF]">Control remoto del juez</p>
            </div>
          </div>

          {session && !editingCode && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#22262C] bg-[#121417] px-2.5 py-1 font-mono text-[11px] text-[#E5E7EB]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                {session.sessionId}
              </span>
              <button
                type="button"
                onClick={() => setEditingCode(true)}
                className="pressable rounded-lg px-2 py-1 text-[11px] text-[#9CA3AF] hover:bg-[#171A1F] hover:text-[#F3F4F6]"
              >
                Cambiar
              </button>
            </div>
          )}
        </header>

        {/* Session Code Entry (when no ?s= or changing session) */}
        {editingCode ? (
          <section className="animate-surface-enter flex flex-1 flex-col justify-center">
            <div className="rounded-2xl border border-[#22262C] bg-[#121417] p-5">
              <h2 className="text-base font-semibold text-[#F3F4F6]">Conectar con la mesa</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                Escribe el código de 6 caracteres que aparece en la pantalla principal.
              </p>

              <form onSubmit={handleCodeSubmit} className="mt-4 space-y-3">
                <label htmlFor="juez-session-code" className="sr-only">
                  Código de sesión de 6 letras
                </label>
                <input
                  id="juez-session-code"
                  type="text"
                  value={codeInput}
                  onChange={(e) =>
                    setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
                  }
                  placeholder="ABC123"
                  maxLength={6}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#22262C] bg-[#0B0C0E] px-4 py-3 text-center font-mono text-xl tracking-[0.28em] text-[#F3F4F6] placeholder:text-[#4B5563] focus:border-[#38BDF8]/60 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={isConnecting || codeInput.trim().length === 0}
                  className="pressable flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F3F4F6] px-4 text-sm font-semibold text-[#0B0C0E] hover:bg-white disabled:opacity-50"
                >
                  {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {isConnecting ? "Conectando…" : "Conectar"}
                </button>
              </form>

              {errorMsg && (
                <p role="alert" className="mt-3 text-xs text-[#F87171]">
                  {errorMsg}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-[#22262C] pt-3">
                <button
                  type="button"
                  onClick={handleCreateNew}
                  disabled={isConnecting}
                  className="text-xs text-[#9CA3AF] underline-offset-4 hover:text-[#F3F4F6] hover:underline disabled:opacity-50"
                >
                  Crear sesión nueva
                </button>
                {session && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCode(false);
                      setErrorMsg(null);
                    }}
                    className="text-xs text-[#38BDF8] hover:underline"
                  >
                    Volver a {session.sessionId}
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : isConnecting && !session ? (
          <div className="flex flex-1 flex-col items-center justify-center text-[#9CA3AF]">
            <Loader2 className="h-5 w-5 animate-spin text-[#38BDF8]" />
            <p className="mt-2.5 text-xs">Sincronizando sesión {sessionId}…</p>
          </div>
        ) : (
          <>
            {/* 1. Three Big Act Buttons: A · Hoy / B · La obra / C · La decisión */}
            <section aria-label="Actos de la demostración">
              <p className="mb-2 text-xs font-medium text-[#9CA3AF]">Recorrido guiado</p>
              <div className="grid grid-cols-3 gap-2">
                {ACT_BUTTONS.map((act) => {
                  const isActive = session?.choice === act.choiceKey;
                  const isLoading = pendingKey === `step-${act.step}`;
                  return (
                    <button
                      key={act.step}
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDispatch({ type: "goto", step: act.step }, `step-${act.step}`)}
                      className={`pressable flex min-h-[68px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors disabled:opacity-60 ${
                        isActive
                          ? "border-[#38BDF8]/65 bg-[#38BDF8]/10 text-[#F3F4F6]"
                          : "border-[#22262C] bg-[#121417] text-[#E5E7EB] hover:border-[#303640] hover:bg-[#171A1F]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-semibold leading-tight">{act.title}</span>
                        {isLoading ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#38BDF8]" />
                        ) : isActive ? (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" />
                        ) : null}
                      </div>
                      <span className="text-[11px] text-[#9CA3AF]">{act.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. "¿Qué cambiarías?" — 3 Big Buttons */}
            <section aria-label="Qué cambiarías">
              <p className="mb-2 text-xs font-medium text-[#9CA3AF]">¿Qué cambiarías?</p>
              <div className="flex flex-col gap-2">
                {CHANGE_BUTTONS.map((btn) => {
                  const isActive = session?.choice === btn.choice;
                  const isLoading = pendingKey === `choice-${btn.choice}`;
                  return (
                    <button
                      key={btn.choice}
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleDispatch({ type: "choose", choice: btn.choice }, `choice-${btn.choice}`)
                      }
                      className={`pressable flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-60 ${
                        isActive
                          ? "border-[#38BDF8]/65 bg-[#38BDF8]/10 text-[#F3F4F6]"
                          : "border-[#22262C] bg-[#121417] text-[#E5E7EB] hover:border-[#303640] hover:bg-[#171A1F]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium leading-snug">{btn.label}</div>
                        <div className="text-[11px] text-[#9CA3AF]">{btn.hint}</div>
                      </div>
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
                      ) : (
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isActive ? "bg-[#38BDF8]" : "bg-[#22262C]"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Free Question Input (Mistral AI / what-if) */}
            <section aria-label="Pregunta libre al gemelo">
              <label htmlFor="juez-ask-input" className="mb-2 block text-xs font-medium text-[#9CA3AF]">
                Pregunta libre (Mistral)
              </label>
              <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
                <input
                  id="juez-ask-input"
                  type="text"
                  value={askText}
                  onChange={(e) => setAskText(e.target.value)}
                  maxLength={300}
                  disabled={isBusy}
                  placeholder="Ej: Obra 6 meses de noche con 45% camiones…"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[#22262C] bg-[#121417] px-3.5 text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#38BDF8]/60 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isBusy || askText.trim().length === 0}
                  aria-label="Enviar pregunta"
                  className="pressable inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#303640] bg-[#171A1F] px-3.5 text-xs font-semibold text-[#F3F4F6] hover:border-[#38BDF8]/50 hover:text-[#38BDF8] disabled:opacity-45"
                >
                  {pendingKey === "ask" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Probar</span>
                </button>
              </form>
              {session?.choice === "custom" && session.explanation && (
                <p className="mt-1.5 text-[11px] text-[#9CA3AF]">{session.explanation}</p>
              )}
            </section>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]"
              >
                {errorMsg}
              </p>
            )}

            {/* 4. Live Result Card */}
            {summary && (
              <section
                aria-live="polite"
                aria-label="Resultado en vivo"
                className="animate-surface-enter mt-auto rounded-2xl border border-[#22262C] bg-[#121417] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#F3F4F6]">
                      {session.label}
                    </div>
                    <div className="text-[11px] text-[#9CA3AF]">
                      {PHASE_NAMES[summary.focus] ?? summary.focus}
                    </div>
                  </div>

                  {/* "¿Movió el taco? SÍ / NO" Chip */}
                  <div
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      summary.movedCongestion
                        ? "border-[#EF4444]/40 bg-[#EF4444]/12 text-[#FCA5A5]"
                        : "border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]"
                    }`}
                  >
                    {summary.movedCongestion ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#EF4444]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                    )}
                    <span>¿Movió el taco? {summary.movedCongestion ? "SÍ" : "NO"}</span>
                  </div>
                </div>

                {/* Primary Live Numbers */}
                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#22262C] bg-[#0B0C0E] px-3 py-2.5">
                    <div className="text-[11px] text-[#9CA3AF]">Demora media</div>
                    <div className="tabular-nums mt-0.5 font-mono text-2xl font-semibold text-[#F3F4F6]">
                      {Math.round(summary.avgDelaySec)} s
                    </div>
                    <div className="tabular-nums text-[11px] text-[#6B7280]">
                      Hoy: {Math.round(summary.baseAvgDelaySec)} s
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#22262C] bg-[#0B0C0E] px-3 py-2.5">
                    <div className="text-[11px] text-[#9CA3AF]">Fila máxima</div>
                    <div className="tabular-nums mt-0.5 font-mono text-2xl font-semibold text-[#F3F4F6]">
                      {Math.round(summary.maxQueueMeters).toLocaleString("es-CL")} m
                    </div>
                    <div className="tabular-nums text-[11px] text-[#6B7280]">
                      Caletera: {Math.round(summary.caleteraDelaySec)} s
                    </div>
                  </div>
                </div>

                {summary.verdict && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                    {summary.verdict}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-[#22262C] pt-2.5 font-mono text-[11px] text-[#6B7280]">
                  <span>Hash {summary.reproducibleHash.slice(0, 12)}</span>
                  <span className="tabular-nums">Actualización #{session.seq}</span>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function JuezPage() {
  return (
    <Suspense fallback={<JuezLoadingShell />}>
      <JuezRemoteClient />
    </Suspense>
  );
}
