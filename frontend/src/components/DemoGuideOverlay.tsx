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

const GUIDE_STEPS: readonly GuidePresetStep[] = [
  {
    presetId: "trap_spillback",
    title: "1. Trampa spillback (acceso sin desaceleración)",
    timing: "0:15 – 0:38",
    dotColor: "bg-[#EF4444]",
    activeBorder: "border-l-[#EF4444]",
    bullets: [
      "El Cortijo y la caletera bajan 99%, pero Vespucio Troncal salta a 290 s (3.173 m de cola, índice 0,91).",
      "La red empeora 290% (de 51,1 s a 199,4 s), caen 1.209 viajes/h y el payback supera 60 meses (no recupera).",
      "Vespucio Norte pierde $867M CLP/año en TAG: el taco se traslada y la concesionaria bloquea el acceso.",
    ],
  },
  {
    presetId: "construction_valley",
    title: "2. Valle de la muerte (35,9 meses de payback)",
    timing: "0:38 – 1:00",
    dotColor: "bg-[#F59E0B]",
    activeBorder: "border-l-[#F59E0B]",
    bullets: [
      "Post-obra funciona (19,6 s y cero spillback), pero 8 meses de faena diurna con 2 pistas cerradas saturan el nudo.",
      "La demora en obra llega a 202,5 s (+296%), con 3.181 m de fila (afecta 20 buses Red/h) y 563.569 h perdidas.",
      "El payback vial sube a 35,9 meses: casi 3 años solo para devolver el tiempo perdido durante la construcción.",
    ],
  },
  {
    presetId: "nudocero_optimal",
    title: "3. Óptimo nud0 (0,7 meses) y secuencia",
    timing: "1:00 – 1:50",
    dotColor: "bg-[#22C55E]",
    activeBorder: "border-l-[#22C55E]",
    bullets: [
      "Plan de refuerzo ($182M, 6,8% del CAPEX): fila en obra cae 83% (480 m) y el payback baja de 30,1 a 0,7 meses.",
      "Secuencia (192 combinaciones): solo bahía ($260M) baja de 51,1 s a 15,2 s sin obra vial frente a 5 años del DS 133 Walmart (UF 98.483).",
      "Cierre con terreno Croma (MDSF 2026 $856M/año, Metro a 333 m, Mall US$ 25,2M, reparto 50/30/20), Veredicto de voz y Ficha PDF.",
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
        className={`no-print pressable fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-[8px] border border-[#2a2a34] bg-[#17171c]/95 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#a8a8b2] shadow-lg backdrop-blur-sm hover:border-[#8893e8] hover:text-[#f7f7f9] ${className}`}
        title="Mostrar guía de presentador (tecla G)"
        aria-expanded={false}
      >
        <span>Guía de mesa</span>
        <kbd className="rounded border border-[#2a2a34] bg-[#0a0a0e] px-1.5 py-0.5 font-mono text-[10px] text-[#8893e8]">
          G
        </kbd>
      </button>
    );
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
