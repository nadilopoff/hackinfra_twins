"use client";

import React, { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { Check, Copy, QrCode, Smartphone } from "lucide-react";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { type PhonePriority } from "./workspaceUtils";

export interface JudgeLiveSectionProps {
  reduceMotion: boolean;
  remoteSessionId: string | null;
  phonePriority: PhonePriority;
  onPhonePrioritySelect: (priority: PhonePriority) => void;
  onOpenQr: () => void;
  onCopySummary: () => void;
  copiedSummary: boolean;
  judgeFeedback: string;
}

const PHONE_PRIORITIES = [
  { id: "Menos taco" as PhonePriority, tag: "P1" },
  { id: "Menos plata" as PhonePriority, tag: "P2" },
  { id: "Menos molestia en la obra" as PhonePriority, tag: "P3" },
] as const;

export function JudgeLiveSection({
  reduceMotion,
  remoteSessionId,
  phonePriority,
  onPhonePrioritySelect,
  onOpenQr,
  onCopySummary,
  copiedSummary,
  judgeFeedback,
}: JudgeLiveSectionProps) {
  const [phoneSyncOn, setPhoneSyncOn] = useState(true);
  const judgeSectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: judgeProgress } = useScroll({
    target: judgeSectionRef,
    offset: ["start end", "end start"],
  });
  const phoneParallaxY = useTransform(judgeProgress, [0, 1], reduceMotion ? [0, 0] : [28, -24]);

  return (
    <section
      ref={judgeSectionRef}
      className="dotted-guide-wrap overflow-hidden border-b border-[var(--hairline)] py-14 lg:py-16"
      id="juez"
    >
      <div className="nud0-container">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[300px_1fr] lg:gap-14">
          {/* Left: Scroll-parallax sculpted iPhone hardware mockup */}
          <div className="flex justify-center">
            <motion.div
              style={{ y: phoneParallaxY }}
              className="w-[280px] shrink-0 rounded-[36px] border-2 border-[var(--hairline-strong)] bg-[var(--map-well)] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
              aria-label="Vista móvil /juez de controles en vivo"
            >
              <div className="flex flex-col overflow-hidden rounded-[28px] border-t-2 border-[var(--indigo-light)] bg-[var(--side-lane)] px-4 pb-5 pt-3.5">
                <div className="mb-4 flex items-center justify-between font-mono text-[10px] text-[var(--ink)]">
                  <span>9:41</span>
                  <span className="rounded-full bg-[var(--map-well)] px-2 py-0.5 text-[9px] text-[var(--green)]">
                    ● {remoteSessionId ?? "EN VIVO"}
                  </span>
                </div>

                <div className="text-center text-[15px] font-bold text-[var(--ink)]">Tú decides</div>
                <div className="mb-3.5 mt-0.5 text-center text-[11px] text-[var(--ink-body)]">
                  Elige qué priorizar
                </div>

                <div className="mb-3.5 flex items-center justify-between rounded-lg bg-[rgb(var(--map-well-rgb)/0.8)] px-3 py-2">
                  <span className="font-mono text-[10px] uppercase text-[var(--ink-body)]">
                    Sincronizar pantalla
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhoneSyncOn((s) => !s)}
                    aria-pressed={phoneSyncOn}
                    aria-label="Sincronizar pantalla grande"
                    className={`relative h-5 w-10 rounded-full border transition-colors duration-200 ${
                      phoneSyncOn
                        ? "border-[var(--indigo-light)] bg-[var(--indigo)]"
                        : "border-[var(--hairline-strong)] bg-[var(--hairline)]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200 ${
                        phoneSyncOn ? "left-[21px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-col">
                  {PHONE_PRIORITIES.map((row) => {
                    const selected = phonePriority === row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => onPhonePrioritySelect(row.id)}
                        className="flex w-full items-center justify-between border-t border-[var(--hairline)] px-1 py-3 text-left text-[12px] text-[var(--ink)] transition-colors hover:bg-white/[0.03]"
                      >
                        <span className="font-medium">{row.id}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            selected
                              ? "bg-[var(--indigo)] text-white"
                              : "bg-[rgb(var(--indigo-rgb)/0.2)] text-[var(--indigo-light)]"
                          }`}
                        >
                          {row.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right: Crisp direct copy + Operator Actions */}
          <BlurFade delay={0.1}>
            <span className="inline-block rounded-full bg-[rgb(var(--indigo-rgb)/0.15)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
              Control en vivo · /juez
            </span>
            <h2 className="mt-3 font-sans text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)] sm:text-[46px]">
              El juez decide.
              <br />
              <span className="text-[var(--indigo-light)]">El gemelo responde.</span>
            </h2>
            <p className="mt-3 max-w-[500px] text-[15px] leading-[1.55] text-[var(--ink-body)]">
              Escanea el QR, elige tu prioridad y ve en pantalla grande la mejor de las 192 combinaciones sin mover el taco.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onOpenQr}
                className="pressable inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--indigo)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-white hover:bg-[var(--indigo-hover)]"
              >
                <QrCode className="h-4 w-4" />
                <span>Activar Modo Juez</span>
              </button>

              <a
                href={remoteSessionId ? `/juez?s=${encodeURIComponent(remoteSessionId)}` : "/juez"}
                className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
              >
                <Smartphone className="h-4 w-4" />
                <span>Abrir /juez</span>
              </a>

              <button
                type="button"
                onClick={onCopySummary}
                className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-4 font-mono text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
              >
                {copiedSummary ? <Check className="h-4 w-4 text-[var(--green)]" /> : <Copy className="h-4 w-4" />}
                <span>{copiedSummary ? "Copiado" : "Copiar resumen"}</span>
              </button>
            </div>

            {judgeFeedback && (
              <div className="mt-3 font-mono text-[11px] text-[var(--indigo-light)]" aria-live="polite">
                {judgeFeedback}
              </div>
            )}
          </BlurFade>
        </div>
      </div>
    </section>
  );
}
