"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";

export interface DemoGuideOverlayProps {
  /** ID del preset actualmente activo (opcional; resalta la tarjeta en curso) */
  activePresetId?: string;
  /** Callback opcional para saltar al preset al hacer clic en su encabezado */
  onSelectPreset?: (presetId: string) => void;
  /** Clases extra opcionales para posicionar el contenedor flotante */
  className?: string;
}

interface GuidePresetStep {
  presetId: string;
  title: string;
  timing: string;
  dotColor: string;
  activeBorder: string;
  bullets: readonly [string, string, string];
}

// Sin cifras escritas a mano: los números se leen de la pantalla (según el gemelo, con la misma demanda).
const GUIDE_STEPS: readonly GuidePresetStep[] = [
  {
    presetId: "trap_spillback",
    title: "1. Trampa: la fila se traslada (acceso sin desaceleración)",
    timing: "0:15 – 0:38",
    dotColor: "bg-[#EF4444]",
    activeBorder: "border-l-[#EF4444]",
    bullets: [
      "El acceso sin pista de desaceleración vacía El Cortijo y la caletera, pero carga la troncal de Vespucio: el taco se traslada (ver panel).",
      "La red completa empeora y la obra no se recupera: mostrar la demora media y la fila de la troncal en el panel.",
      "Mensaje: la concesionaria no aceptaría un acceso que le tira el taco a la autopista.",
    ],
  },
  {
    presetId: "construction_valley",
    title: "2. Valle de la muerte (la obra sin plan)",
    timing: "0:38 – 1:00",
    dotColor: "bg-[#F59E0B]",
    activeBorder: "border-l-[#F59E0B]",
    bullets: [
      "Después de la obra funciona, pero la faena diurna con pistas cerradas satura el nudo durante meses.",
      "Mostrar en el panel la demora en obra, la fila y las horas-persona perdidas durante la construcción.",
      "Las horas perdidas en la obra tardan años en devolverse: el costo que nadie mide.",
    ],
  },
  {
    presetId: "nudocero_optimal",
    title: "3. Óptimo nud0 y secuencia",
    timing: "1:00 – 1:50",
    dotColor: "bg-[#22C55E]",
    activeBorder: "border-l-[#22C55E]",
    bullets: [
      "El plan de refuerzo (faena nocturna, camiones fuera de punta, desvío) baja la fila en obra y el plazo para devolver las horas perdidas.",
      "La bahía de camiones sola da casi todo el beneficio sin obra vial: cifras en pantalla, según el gemelo con la misma demanda.",
      "Cierre: el juez decide con el QR, voz con la frase de Velum, ficha y WhatsApp. Costos y plazos: estimaciones por validar.",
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

  // Cerrada no muestra nada: la guía es del presentador (tecla G), no se deja a la vista del juez
  if (!open) {
    return null;
  }

  return (
    <aside
      aria-label="Guía rápida de presentador"
      className={`no-print animate-surface-enter fixed bottom-4 right-4 z-40 w-[400px] max-w-[calc(100vw-1.5rem)] rounded-[12px] border border-[#2a2a34] bg-[#0e0e12] text-[#f7f7f9] shadow-2xl ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#22262C] px-4 py-3">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-xs font-semibold text-[#F3F4F6]">
              Guía de presentador
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[#6B7280]">
              110 s
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
            No elijas una obra, elige una secuencia. Base 49,1 s y 1.121 m (semilla 42).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md border border-[#22262C] bg-[#171A1F] p-1 text-[#9CA3AF] hover:border-[#303640] hover:text-[#F3F4F6]"
          aria-label="Ocultar guía de presentador"
          title="Ocultar (G o Esc)"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 3 Presets */}
      <div className="max-h-[72vh] divide-y divide-[#22262C] overflow-y-auto">
        {GUIDE_STEPS.map((step) => {
          const isActive = activePresetId === step.presetId;

          return (
            <div
              key={step.presetId}
              className={`border-l-2 px-4 py-3 ${
                isActive
                  ? `${step.activeBorder} bg-[#171A1F]`
                  : "border-l-transparent bg-[#121417]"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                {onSelectPreset ? (
                  <button
                    type="button"
                    onClick={() => onSelectPreset(step.presetId)}
                    className="flex min-w-0 items-center gap-2 text-left text-xs font-semibold text-[#F3F4F6] hover:underline"
                    title={`Activar ${step.title}`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${step.dotColor}`} />
                    <span className="truncate">{step.title}</span>
                  </button>
                ) : (
                  <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#F3F4F6]">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${step.dotColor}`} />
                    <span className="truncate">{step.title}</span>
                  </div>
                )}
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#6B7280]">
                  {step.timing}
                </span>
              </div>

              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#D1D5DB]">
                {step.bullets.map((bullet) => (
                  <li key={bullet} className="pl-3.5 -indent-3.5">
                    <span className="mr-1.5 text-[#6B7280]" aria-hidden="true">
                      –
                    </span>
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Silent footer */}
      <div className="flex items-center justify-between border-t border-[#22262C] px-4 py-2 text-[11px] text-[#6B7280]">
        <span>Tecla G o Esc para ocultar al instante</span>
        <span>Oculto al imprimir</span>
      </div>
    </aside>
  );
}
