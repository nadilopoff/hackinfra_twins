"use client";

import React from "react";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { Nud0Logo } from "@/components/Nud0Logo";

export interface WorkspaceFooterProps {
  projectorMode: boolean;
  onOpenFicha: () => void;
}

const EDITORIAL_CHIPS = [
  "Red OpenStreetMap",
  "Motor físico determinista",
  "Auditoría anti-traslado",
  "Piloto: El Cortijo",
] as const;

export function WorkspaceFooter({ projectorMode, onOpenFicha }: WorkspaceFooterProps) {
  return (
    <>
      {/* ===================================================================
          7. CONCISE EDITORIAL CLOSE (NO WALL OF TEXT)
         =================================================================== */}
      <section className="no-print px-6 py-12 text-center lg:py-14">
        <BlurFade className="mx-auto max-w-[680px]">
          <p className="font-sans text-[20px] font-bold leading-[1.35] tracking-[-0.025em] text-[var(--ink)] sm:text-[24px]">
            Un mismo gemelo para cualquier cruce o corredor de Chile.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {EDITORIAL_CHIPS.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 py-1 font-mono text-[10.5px] text-[var(--ink-body)]"
              >
                {chip}
              </span>
            ))}
          </div>
          <div className="mt-6 font-mono text-[11px] text-[var(--ink-muted)]">
            nud0 · Hack Infra Futuro 2026 · Track 02 Digital Twins (Patagónica)
          </div>
        </BlurFade>
      </section>

      {/* =====================================================================
          8. CLEAN 4-COLUMN FOOTER
         ===================================================================== */}
      <footer className="no-print border-t border-[var(--hairline)] py-10">
        <div className="nud0-container">
          <div className="grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-[2.2fr_1fr_1fr_auto]">
            <div>
              <a href="#top" className="inline-flex">
                <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
              </a>
              <p className="mt-2.5 max-w-xs text-[13px] leading-relaxed text-[var(--ink-muted)]">
                Secuencia obras viales con datos reproducibles. Piloto: El Cortijo / Vespucio Norte.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#gemelo" className="transition-colors hover:text-[var(--ink)]">
                Gemelo A · B · C
              </a>
              <a href="#secuencia" className="transition-colors hover:text-[var(--ink)]">
                Secuencia
              </a>
              <a href="/agente" className="transition-colors hover:text-[var(--ink)]">
                Agente Velum
              </a>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#evidencia" className="transition-colors hover:text-[var(--ink)]">
                Evidencia
              </a>
              <a href="#juez" className="transition-colors hover:text-[var(--ink)]">
                Modo Juez
              </a>
              <a href="/nud0/presentacion" className="transition-colors hover:text-[var(--ink)]">
                Presentación
              </a>
            </div>

            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--ink-body)]">
              <a href="#social" className="transition-colors hover:text-[var(--ink)]">
                Social
              </a>
              <a href="/santiago" className="transition-colors hover:text-[var(--ink)]">
                Santiago
              </a>
              <button
                type="button"
                onClick={onOpenFicha}
                className="text-left transition-colors hover:text-[var(--ink)]"
              >
                Ficha ejecutiva PDF
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[var(--hairline)] pt-5 text-center text-[12px] text-[var(--ink-muted)] lg:flex-row lg:text-left">
            <span>El Cortijo / Vespucio Norte, Santiago</span>
            <span>Cifras según el gemelo, misma demanda y semilla reproducible. Costos por validar.</span>
            <span>© 2026 nud0</span>
          </div>
        </div>
      </footer>
    </>
  );
}
