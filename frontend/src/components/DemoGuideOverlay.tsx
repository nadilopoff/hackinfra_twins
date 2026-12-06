"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  HardHat,
  Keyboard,
  X,
} from "lucide-react";

export interface DemoGuideOverlayProps {
  /** ID del preset actualmente activo (opcional; resalta la tarjeta en curso) */
  activePresetId?: string;
  /** Callback opcional para saltar al preset al hacer clic en su bloque */
  onSelectPreset?: (presetId: string) => void;
  /** Clases extra opcionales para posicionar el contenedor flotante */
  className?: string;
}

interface GuidePresetStep {
  presetId: string;
  stepLabel: string;
  title: string;
  timing: string;
  tone: "red" | "amber" | "emerald";
  bullets: readonly [string, string, string];
}

// Solo narrativa: las cifras las muestra la API en pantalla (KPIs, Payback, Ficha). Fijarlas aquí
// hace que la guía contradiga los números vivos apenas cambia el motor o la semilla.
const GUIDE_STEPS: readonly GuidePresetStep[] = [
  {
    presetId: "trap_spillback",
    stepLabel: "1. TRAMPA SPILLBACK",
    title: "Acceso Directo sin Desaceleración",
    timing: "0:15 – 0:40",
    tone: "red",
    bullets: [
      "El acceso descongestiona El Cortijo y la caletera, pero la cola sube a la troncal de Vespucio (spillback): mirar la cola en rojo en el mapa.",
      "Mostrar el KPI de demora de red y viajes completados frente a Hoy, y en Obra & Payback que la obra no se recupera.",
      "Pestaña En Terreno: el impacto TAG es negativo para Vespucio Norte; moviste el taco y la concesionaria lo frena.",
    ],
  },
  {
    presetId: "construction_valley",
    stepLabel: "2. VALLE DE LA MUERTE",
    title: "Buen Diseño pero 8 meses de Obra sin Plan",
    timing: "0:40 – 1:05",
    tone: "amber",
    bullets: [
      "La obra terminada se ve bien (sin traslado de taco), pero cerrar 2 pistas de día colapsa la faena.",
      "Cambiar a la fase En Obra (Sin Refuerzo): mostrar la demora en obra, la fila máxima y las horas-persona perdidas.",
      "Pestaña Obra & Payback: los meses que tarda la ciudad solo en devolver el tiempo perdido construyendo.",
    ],
  },
  {
    presetId: "nudocero_optimal",
    stepLabel: "3. ÓPTIMO NUDOCERO",
    title: "Plan de Refuerzo + Concesión + Voz",
    timing: "1:05 – 1:50",
    tone: "emerald",
    bullets: [
      "Plan de Refuerzo (noche, 1 pista, camiones en horario valle): comparar fila y payback con y sin refuerzo en la pestaña Obra & Payback.",
      "En Terreno: impacto TAG, valor social y cofinanciamiento 50/30/20 (IMIV · DS 900 MOP), tal como los entrega la API.",
      "Remate: clic en Veredicto Voz (15 s) + abrir Ficha Breve PDF (hash auditable en papel blanco).",
    ],
  },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function DemoGuideOverlay({
  activePresetId,
  onSelectPreset,
  className = "",
}: DemoGuideOverlayProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`no-print fixed bottom-3 right-3 z-40 hidden items-center min-[1600px]:inline-flex gap-1.5 rounded-full border border-slate-700/80 bg-[#0b1019]/90 px-3 py-1.5 font-mono text-[11px] font-medium text-slate-300 opacity-65 shadow-lg backdrop-blur-md transition hover:border-cyan-500/60 hover:text-cyan-200 hover:opacity-100 ${className}`}
        title="Abrir guía rápida de pitch para Torneo por Mesas (atajo: tecla G)"
        aria-expanded={false}
      >
        <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
        <span>Guía Mesa</span>
        <kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-[9px] text-slate-400">
          G
        </kbd>
      </button>
    );
  }

  return (
    <aside
      aria-label="Guía rápida Torneo por Mesas"
      className={`no-print fixed bottom-3 right-3 z-40 w-[370px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-700/90 bg-[#0b1019]/95 text-slate-100 shadow-2xl backdrop-blur-md ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Guía Torneo Mesas
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                110s
              </span>
            </div>
            <p className="font-mono text-[9px] text-slate-400">
              Motor de tráfico (modelo de celdas) · 2.400 autos/h + 380 camiones/h · semilla 42
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-slate-800 p-1 text-slate-400 transition hover:border-slate-600 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Cerrar guía de mesa"
          title="Ocultar (G o Esc)"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 3 Presets Cards */}
      <div className="max-h-[72vh] space-y-2 overflow-y-auto p-3">
        {GUIDE_STEPS.map((step) => {
          const isActive = activePresetId === step.presetId;
          const toneClasses =
            step.tone === "red"
              ? isActive
                ? "border-red-500/70 bg-red-950/30"
                : "border-slate-800 bg-[#0f1522] hover:border-red-500/40"
              : step.tone === "amber"
                ? isActive
                  ? "border-amber-500/70 bg-amber-950/30"
                  : "border-slate-800 bg-[#0f1522] hover:border-amber-500/40"
                : isActive
                  ? "border-emerald-500/70 bg-emerald-950/30"
                  : "border-slate-800 bg-[#0f1522] hover:border-emerald-500/40";

          const headerColor =
            step.tone === "red"
              ? "text-red-400"
              : step.tone === "amber"
                ? "text-amber-300"
                : "text-emerald-400";

          const Icon =
            step.tone === "red"
              ? AlertTriangle
              : step.tone === "amber"
                ? HardHat
                : CheckCircle2;

          return (
            <div
              key={step.presetId}
              className={`rounded-xl border p-2.5 transition ${toneClasses}`}
            >
              <div className="flex items-center justify-between gap-2">
                {onSelectPreset ? (
                  <button
                    type="button"
                    onClick={() => onSelectPreset(step.presetId)}
                    className="flex min-w-0 items-center gap-1.5 text-left hover:underline"
                    title={`Activar ${step.title}`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${headerColor}`} />
                    <span className={`truncate font-mono text-[10px] font-bold ${headerColor}`}>
                      {step.stepLabel}
                    </span>
                  </button>
                ) : (
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${headerColor}`} />
                    <span className={`truncate font-mono text-[10px] font-bold ${headerColor}`}>
                      {step.stepLabel}
                    </span>
                  </div>
                )}
                <span className="shrink-0 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                  {step.timing}
                </span>
              </div>

              <div className="mt-0.5 text-[11px] font-semibold text-slate-100">
                {step.title}
              </div>

              <ul className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-300">
                {step.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-1.5">
                    <span className={`mt-1 h-1 w-1 shrink-0 rounded-full ${
                      step.tone === "red"
                        ? "bg-red-400"
                        : step.tone === "amber"
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                    }`} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Discreet Footer */}
      <div className="flex items-center justify-between border-t border-slate-800 px-3.5 py-2 font-mono text-[9px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Keyboard className="h-3 w-3" />
          Tecla G o Esc para ocultar
        </span>
        <span>Oculto al imprimir PDF</span>
      </div>
    </aside>
  );
}
