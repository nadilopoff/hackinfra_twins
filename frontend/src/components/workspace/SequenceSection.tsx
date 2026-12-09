"use client";

import React from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { Bot, Zap } from "lucide-react";
import { type SequenceResponse } from "@/types/contract";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { SpotlightCard } from "@/components/presentacion/ui/SpotlightCard";
import { formatPaybackLabel } from "./workspaceUtils";

const SequenceChart = dynamic(
  () => import("@/components/SequenceChart").then((m) => m.SequenceChart),
  { ssr: false }
);

export interface SequenceSectionProps {
  reduceMotion: boolean;
  sequenceData: SequenceResponse | null;
  isSimulating: boolean;
  paybackMonthsReinforced: number;
  onOpenPareto: () => void;
}

export function SequenceSection({
  reduceMotion,
  sequenceData,
  isSimulating,
  paybackMonthsReinforced,
  onOpenPareto,
}: SequenceSectionProps) {
  return (
    <section className="border-b border-[var(--hairline)] py-14 lg:py-16" id="secuencia">
      <div className="nud0-container">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <BlurFade>
            <span className="inline-block rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
              Secuencia y optimizador
            </span>
            <h2 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[46px]">
              192 combinaciones.
              <br />
              <span className="text-[var(--indigo-light)]">Una secuencia recomendada.</span>
            </h2>
            <p className="mt-3 max-w-[480px] text-[15px] leading-[1.55] text-[var(--ink-body)]">
              Primero la bahía de camiones sin cerrar pistas; el acceso sin pista de desaceleración se descarta por mover el taco.
            </p>

            {/* Animated 3-Route Proportion Bar */}
            <div className="mt-7">
              <div
                className="flex h-9 w-full overflow-hidden rounded-xl bg-[var(--hairline)]"
                aria-label="Las tres rutas que compara el gemelo"
              >
                <motion.div
                  className="h-full bg-[var(--indigo)]"
                  initial={{ width: reduceMotion ? "34%" : "0%" }}
                  whileInView={{ width: "34%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.div
                  className="h-full bg-[var(--amber)]"
                  initial={{ width: reduceMotion ? "33%" : "0%" }}
                  whileInView={{ width: "33%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.div
                  className="h-full bg-[var(--vermilion)]"
                  initial={{ width: reduceMotion ? "33%" : "0%" }}
                  whileInView={{ width: "33%" }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-[10.5px] text-[var(--ink-body)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--indigo)]" />
                  Solo bahía (mes 3)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--amber)]" />
                  Bahía + acceso en secuencia
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--vermilion)]" />
                  Todo junto (mes 11)
                </span>
              </div>
            </div>

            {sequenceData && (
              <div className="mt-6">
                <SequenceChart data={sequenceData} loading={isSimulating} compact />
              </div>
            )}
          </BlurFade>

          {/* Right Column: Visual Decision Matrix Card */}
          <BlurFade delay={0.12}>
            <SpotlightCard className="p-6">
              <div className="flex items-baseline justify-between gap-4 border-b border-[var(--hairline)] pb-4">
                <div>
                  <div className="font-sans text-[56px] font-extrabold leading-none tracking-[-0.045em] tabular-nums text-[var(--ink)] sm:text-[68px]">
                    192
                  </div>
                  <div className="mt-1 text-[13px] text-[var(--ink-body)]">
                    combinaciones · <span className="text-[var(--vermilion)]">96 descartadas</span> por mover el taco
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3.5">
                <div className="rounded-xl bg-[var(--indigo)] px-4 py-3 text-white">
                  <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em]">
                    <span>1 · Bahía de camiones primero</span>
                    <span className="rounded bg-white/15 px-2 py-0.5 text-[var(--green)]">−69% atraso</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[var(--indigo-bright)]">
                    0 obra vial · ~260 MM · rinde desde el mes 3
                  </div>
                </div>

                <div className="rounded-xl border border-[rgb(var(--indigo-light-rgb)/0.35)] bg-[rgb(var(--indigo-rgb)/0.15)] px-4 py-3">
                  <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--ink)]">
                    <span>2 · Acceso + pista con refuerzo</span>
                    <span className="rounded bg-[rgb(var(--amber-rgb)/0.2)] px-2 py-0.5 text-[var(--amber)]">+18% en obra</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[var(--ink-body)]">
                    −60% atraso final · recupera en {formatPaybackLabel(paybackMonthsReinforced)}
                  </div>
                </div>

                <div className="rounded-xl border border-dashed border-[rgb(var(--vermilion-rgb)/0.6)] bg-[rgb(var(--vermilion-rgb)/0.1)] px-4 py-3">
                  <div className="flex items-center justify-between font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--vermilion)]">
                    <span>Descartado · Acceso sin pista</span>
                    <span>Mueve el taco</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[var(--ink-body)]">
                    Troncal Vespucio salta de 25 s a 290 s por vehículo
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={onOpenPareto}
                    className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--hairline-strong)] bg-[var(--map-well)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
                  >
                    <Zap className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
                    <span>Ver frente Pareto</span>
                  </button>

                  <a
                    href="/agente"
                    className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--indigo)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)]"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>Abrir Agente Velum</span>
                  </a>
                </div>
              </div>
            </SpotlightCard>
          </BlurFade>
        </div>
      </div>
    </section>
  );
}
