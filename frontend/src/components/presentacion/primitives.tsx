"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useHydratedReducedMotion } from "./useHydratedReducedMotion";
import { BlurFade } from "./ui/BlurFade";
import { NumberTicker } from "./ui/NumberTicker";
import { SpotlightCard } from "./ui/SpotlightCard";
import { cn } from "./cn";

export type Tone = "ink" | "indigo" | "vermilion" | "green" | "amber";

export const TONE_TEXT: Record<Tone, string> = {
  ink: "text-ink",
  indigo: "text-indigoBrand-light",
  vermilion: "text-vermilion",
  green: "text-greenSignal",
  amber: "text-amberSignal",
};

export const TONE_BG: Record<Tone, string> = {
  ink: "bg-ink",
  indigo: "bg-indigoBrand",
  vermilion: "bg-vermilion",
  green: "bg-greenSignal",
  amber: "bg-amberSignal",
};

export function Slide({
  id,
  children,
  className,
  inner,
}: {
  id: string;
  children: ReactNode;
  className?: string;
  inner?: string;
}) {
  return (
    <section id={id} data-slide className={cn("relative flex min-h-[82vh] scroll-mt-16 items-center py-16 sm:py-20", className)}>
      <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-8 md:pr-20", inner)}>{children}</div>
    </section>
  );
}

export function Eyebrow({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <BlurFade delay={delay} yOffset={8}>
      <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.3em] text-indigoBrand-light sm:text-xs">{children}</p>
    </BlurFade>
  );
}

export function Title({ children, delay = 0.08, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <BlurFade delay={delay}>
      <h2
        className={cn(
          "max-w-4xl text-balance text-[clamp(2.1rem,5.4vw,4.4rem)] font-semibold leading-[1.03] tracking-[-0.04em] text-ink",
          className,
        )}
      >
        {children}
      </h2>
    </BlurFade>
  );
}

export function Body({ children, delay = 0.16, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <BlurFade delay={delay}>
      <p className={cn("mt-5 max-w-2xl text-pretty text-[clamp(1rem,1.35vw,1.2rem)] leading-relaxed text-ink-body", className)}>
        {children}
      </p>
    </BlurFade>
  );
}

export function Source({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <BlurFade delay={0.3} yOffset={4}>
      <p className={cn("mt-8 font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-ink-muted sm:text-[11px]", className)}>
        {children}
      </p>
    </BlurFade>
  );
}

/** Atajo para una cifra animada con formato chileno. */
export function N({ v, d = 0, delay = 0 }: { v: number; d?: number; delay?: number }) {
  return <NumberTicker target={v} decimals={d} delay={delay} />;
}

export function StatCard({
  value,
  unit,
  label,
  tone = "ink",
  delay = 0,
  className,
  big = false,
}: {
  value: ReactNode;
  unit?: ReactNode;
  label: ReactNode;
  tone?: Tone;
  delay?: number;
  className?: string;
  big?: boolean;
}) {
  return (
    <BlurFade delay={delay} className={cn("h-full", className)}>
      <SpotlightCard className="h-full p-5 sm:p-6">
        <div className="flex h-full flex-col justify-between gap-4">
          <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono tabular-nums", TONE_TEXT[tone])}>
            <span
              className={cn(
                "whitespace-nowrap font-semibold leading-none tracking-[-0.04em]",
                big ? "text-[clamp(2.6rem,6vw,4.75rem)]" : "text-[clamp(2rem,3.6vw,3rem)]",
              )}
            >
              {value}
            </span>
            {unit ? <span className="text-sm font-medium tracking-normal text-ink-muted sm:text-base">{unit}</span> : null}
          </div>
          <p className="text-sm leading-snug text-ink-body">{label}</p>
        </div>
      </SpotlightCard>
    </BlurFade>
  );
}

export interface BarRow {
  label: ReactNode;
  value: number;
  display: ReactNode;
  tone: Tone;
}

/** Barras comparativas que crecen al entrar en pantalla (misma escala). */
export function CompareBars({ rows, max, className }: { rows: BarRow[]; max: number; className?: string }) {
  const reduce = useHydratedReducedMotion();
  return (
    <div className={cn("space-y-5", className)}>
      {rows.map((r, i) => (
        <div key={i}>
          <div className="mb-2 flex items-baseline justify-between gap-4">
            <span className="min-w-0 text-sm text-ink-body">{r.label}</span>
            <span className={cn("shrink-0 whitespace-nowrap font-mono text-sm tabular-nums sm:text-base", TONE_TEXT[r.tone])}>{r.display}</span>
          </div>
          {/* El disparo va en la pista (ancho real); con scaleX 0 la barra no siempre entra al IntersectionObserver. */}
          <motion.div
            className="h-3 w-full overflow-hidden rounded-full bg-hairline"
            initial="hide"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
          >
            <motion.div
              className={cn("h-full origin-left rounded-full", TONE_BG[r.tone])}
              style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }}
              variants={{
                hide: { scaleX: reduce ? 1 : 0 },
                show: { scaleX: 1, transition: { duration: 1.4, delay: 0.2 + i * 0.18, ease: [0.22, 1, 0.36, 1] } },
              }}
            />
          </motion.div>
        </div>
      ))}
    </div>
  );
}

/** Fila de autos detenidos que se arma de a uno. */
export function CarQueue({ count, tone = "vermilion", className }: { count: number; tone?: Tone; className?: string }) {
  const reduce = useHydratedReducedMotion();
  return (
    <div className={cn("flex flex-wrap gap-1", className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <motion.span
          key={i}
          className={cn("block h-2.5 w-4 rounded-[3px]", TONE_BG[tone])}
          initial={{ opacity: reduce ? 0.85 : 0, x: reduce ? 0 : 24 }}
          whileInView={{ opacity: 0.35 + 0.6 * (1 - i / count), x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 + i * 0.035, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}

export function Chip({ children, tone = "ink" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] px-3 py-1.5 text-xs text-ink-body sm:text-sm",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", TONE_BG[tone])} />
      {children}
    </span>
  );
}
