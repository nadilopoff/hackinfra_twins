"use client";

import React from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Bus,
  CheckCircle2,
  Clock,
  Landmark,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { BlurFade } from "@/components/presentacion/ui/BlurFade";
import { SpotlightCard } from "@/components/presentacion/ui/SpotlightCard";
import { useHydratedReducedMotion } from "@/components/presentacion/useHydratedReducedMotion";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ============================================================================
   1. HERO CONTRAST VISUAL — Replaces dense prose with glanceable comparison
   ============================================================================ */
export function HeroContrastGraphic({ imivDeadline }: { imivDeadline: string }) {
  const reduce = useHydratedReducedMotion();
  return (
    <div className="mx-auto mt-6 grid max-w-[920px] grid-cols-1 gap-3 text-left md:grid-cols-[1fr_1fr_auto]">
      {/* Hoy: trámite tradicional */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--hairline-mid)] bg-[rgb(var(--side-lane-rgb)/0.9)] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--vermilion)]">
            <Clock className="h-3.5 w-3.5" />
            Hoy · Sin gemelo
          </span>
          <span className="font-mono text-[11px] font-bold tabular-nums text-[var(--vermilion)]">
            Meses a 5+ años
          </span>
        </div>
        {/* Visual segmented delay bar */}
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--map-well)] p-0.5">
          <motion.div
            className="h-full rounded-full bg-[rgb(var(--vermilion-rgb)/0.85)]"
            initial={{ width: reduce ? "88%" : "0%" }}
            animate={{ width: "88%" }}
            transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--ink-body)]">
          <span>IMIV: {imivDeadline}</span>
          <span className="text-[var(--hairline-strong)]">·</span>
          <span>Decreto MOP: años</span>
          <span className="text-[var(--hairline-strong)]">·</span>
          <span className="text-[var(--ink-muted)]">No mide la obra</span>
        </div>
      </div>

      {/* Con nud0: antes del estudio */}
      <div className="relative overflow-hidden rounded-2xl border border-[rgb(var(--indigo-rgb)/0.4)] bg-[rgb(var(--side-lane-rgb)/0.9)] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--green)]">
            <Sparkles className="h-3.5 w-3.5" />
            Con nud0 · Antes del estudio
          </span>
          <span className="font-mono text-[11px] font-bold tabular-nums text-[var(--green)]">
            Minutos
          </span>
        </div>
        {/* Fast progress bar */}
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--map-well)] p-0.5">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[var(--indigo)] to-[var(--green)]"
            initial={{ width: reduce ? "18%" : "0%" }}
            animate={{ width: "18%" }}
            transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--ink-body)]">
          <span className="font-medium text-[var(--ink)]">192 escenarios</span>
          <span className="text-[var(--hairline-strong)]">·</span>
          <span>Anti-traslado</span>
          <span className="text-[var(--hairline-strong)]">·</span>
          <a
            href="/nud0/presentacion#hoy"
            className="inline-flex items-center gap-0.5 font-medium text-[var(--indigo-light)] hover:underline"
          >
            Presentación
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Compact live schematic knot visual */}
      <div
        className="hidden items-center justify-center rounded-2xl border border-[var(--hairline-mid)] bg-[var(--diagram-bg)] px-4 py-2 md:flex"
        aria-hidden="true"
      >
        <svg viewBox="0 0 88 88" className="h-[68px] w-[68px]">
          <defs>
            <radialGradient id="hero-knot-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--indigo)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="44" cy="44" r="38" fill="url(#hero-knot-glow)" />
          <path
            d="M10 44 C30 44 36 30 44 10"
            fill="none"
            stroke="var(--indigo-light)"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M44 78 C52 58 58 44 78 44"
            fill="none"
            stroke="var(--green)"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <circle cx="44" cy="44" r="8" fill="var(--indigo)" />
          {!reduce && (
            <>
              <circle r="2.6" fill="#ffffff">
                <animateMotion dur="2.6s" repeatCount="indefinite" path="M10 44 C30 44 36 30 44 10" />
              </circle>
              <circle r="2.6" fill="#ffffff">
                <animateMotion dur="2.6s" repeatCount="indefinite" begin="-1.3s" path="M44 78 C52 58 58 44 78 44" />
              </circle>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
   2. ACT COLUMN VISUAL SCHEMATIC — Visual identity for each of the 3 Act columns
   ============================================================================ */
export function ActColumnVisual({
  act,
  active,
  movedPost,
}: {
  act: "A" | "B" | "C";
  active: boolean;
  movedPost?: boolean;
}) {
  if (act === "A") {
    // Congested queue schematic (red queued vehicles + trapped bus)
    return (
      <svg viewBox="0 0 96 40" className="h-10 w-24 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="94"
          height="38"
          rx="8"
          fill={active ? "rgba(255,255,255,0.12)" : "var(--diagram-bg)"}
          stroke={active ? "rgba(255,255,255,0.22)" : "var(--hairline-mid)"}
        />
        <line x1="10" y1="20" x2="86" y2="20" stroke={active ? "rgba(255,255,255,0.25)" : "var(--hairline-strong)"} strokeWidth="2" strokeDasharray="3 3" />
        {[12, 22, 32, 42, 52, 62].map((x, idx) => (
          <rect
            key={x}
            x={x}
            y="14"
            width={idx === 2 ? 12 : 7}
            height="12"
            rx="2.5"
            fill={idx === 2 ? "#e6a23c" : "#d65545"}
            opacity={0.55 + idx * 0.08}
          />
        ))}
        <circle cx="80" cy="20" r="5" fill="#d65545" />
        <circle cx="80" cy="20" r="2" fill="#fff" />
      </svg>
    );
  }

  if (act === "B") {
    // Construction hidden cost: tall red bar vs tiny green reinforced bar (-97%)
    return (
      <svg viewBox="0 0 96 40" className="h-10 w-24 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="94"
          height="38"
          rx="8"
          fill={active ? "rgba(255,255,255,0.12)" : "var(--diagram-bg)"}
          stroke={active ? "rgba(255,255,255,0.22)" : "var(--hairline-mid)"}
        />
        {/* Sin plan bar */}
        <rect x="12" y="10" width="58" height="7" rx="3.5" fill="#d65545" opacity="0.9" />
        {/* Con refuerzo bar */}
        <rect x="12" y="23" width="14" height="7" rx="3.5" fill="#35c98a" />
        {/* Drop arrow */}
        <path d="M77 12 L77 28 M73 24 L77 28 L81 24" stroke="#35c98a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }

  // Act C: Unknotted flow or spillback warning
  const strokeMain = movedPost ? "#d65545" : "#35c98a";
  return (
    <svg viewBox="0 0 96 40" className="h-10 w-24 shrink-0" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="94"
        height="38"
        rx="8"
        fill={active ? "rgba(255,255,255,0.12)" : "var(--diagram-bg)"}
        stroke={active ? "rgba(255,255,255,0.22)" : "var(--hairline-mid)"}
      />
      <path
        d="M12 28 C34 28 38 12 62 12"
        fill="none"
        stroke={active ? "#cfd3f8" : "var(--indigo-light)"}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M34 28 C54 28 60 20 82 20"
        fill="none"
        stroke={strokeMain}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="80" cy="20" r="4.5" fill={strokeMain} />
    </svg>
  );
}

/* ============================================================================
   3. VISUAL EVIDENCE BENTO GRID — Charts & schematics for verified public data
   ============================================================================ */
export interface EvidenceVisualProps {
  vstClp: number;
  tagOffPeak: number;
  tagPeak: number;
  tagSat: number;
  concessionStartYear: number;
  concessionEndYear: number;
  walmartUf: number;
  mallInvestmentMUsd: number;
  imivDeadline: string;
}

export function EvidenceVisualGrid({
  vstClp,
  tagOffPeak,
  tagPeak,
  tagSat,
  concessionStartYear,
  concessionEndYear,
  walmartUf,
  mallInvestmentMUsd,
  imivDeadline,
}: EvidenceVisualProps) {
  const reduce = useHydratedReducedMotion();
  const currentYear = 2026;
  const totalYears = Math.max(1, concessionEndYear - concessionStartYear);
  const elapsedPct = Math.min(100, Math.max(10, Math.round(((currentYear - concessionStartYear) / totalYears) * 100)));
  const maxTag = Math.max(tagSat, 1960);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* 1. Tarifas TAG P8 — Visual 3-tier bar chart */}
      <BlurFade delay={0.04} className="h-full">
        <SpotlightCard className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
                TAG P8 · MOP 2026
              </span>
              <span className="rounded-full bg-[var(--hairline)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--ink-body)]">
                Oficial
              </span>
            </div>
            <h3 className="mt-2 text-[16px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              Tarifa por horario
            </h3>

            {/* 3-bar visual chart */}
            <div className="mt-5 flex h-[88px] items-end gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] px-4 pb-3 pt-4">
              {[
                { label: "Base", val: tagOffPeak, color: "bg-[var(--indigo-light)]" },
                { label: "Punta", val: tagPeak, color: "bg-[var(--amber)]" },
                { label: "Sat.", val: tagSat, color: "bg-[var(--vermilion)]" },
              ].map((bar, i) => {
                const pct = Math.max(24, Math.round((bar.val / maxTag) * 100));
                return (
                  <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold tabular-nums text-[var(--ink)]">
                      ${Math.round(bar.val).toLocaleString("es-CL")}
                    </span>
                    <div className="flex h-11 w-full items-end overflow-hidden rounded-md bg-[var(--hairline)]">
                      <motion.div
                        className={`w-full rounded-t-md ${bar.color}`}
                        initial={{ height: reduce ? `${pct}%` : "0%" }}
                        whileInView={{ height: `${pct}%` }}
                        viewport={{ once: true, margin: "-40px" }}
                        transition={{ duration: 0.7, delay: 0.1 + i * 0.1, ease: EASE }}
                      />
                    </div>
                    <span className="font-mono text-[9.5px] uppercase text-[var(--ink-muted)]">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Fuente: Concesión Vespucio Norte
          </p>
        </SpotlightCard>
      </BlurFade>

      {/* 2. Valor social del tiempo — Visual ratio bars */}
      <BlurFade delay={0.1} className="h-full">
        <SpotlightCard className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--green)]">
                MDSF 2026
              </span>
              <span className="rounded-full bg-[var(--hairline)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--ink-body)]">
                Precios sociales
              </span>
            </div>
            <h3 className="mt-2 text-[16px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              Valor social del tiempo
            </h3>

            <div className="mt-5 space-y-3 rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] p-3.5">
              <div>
                <div className="flex items-baseline justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-body)]">Pasajero urbano</span>
                  <span className="font-bold tabular-nums text-[var(--green)]">
                    ${Math.round(vstClp).toLocaleString("es-CL")}/h
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                  <motion.div
                    className="h-full rounded-full bg-[var(--green)]"
                    initial={{ width: reduce ? "28%" : "0%" }}
                    whileInView={{ width: "28%" }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.75, delay: 0.12, ease: EASE }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between font-mono text-[11px]">
                  <span className="text-[var(--ink-body)]">Camión de carga</span>
                  <span className="font-bold tabular-nums text-[var(--indigo-light)]">$12.954/h</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                  <motion.div
                    className="h-full rounded-full bg-[var(--indigo)]"
                    initial={{ width: reduce ? "100%" : "0%" }}
                    whileInView={{ width: "100%" }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.85, delay: 0.22, ease: EASE }}
                  />
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Referencia social · no es flujo de caja
          </p>
        </SpotlightCard>
      </BlurFade>

      {/* 3. Concesión Vespucio Norte — Visual contract progress */}
      <BlurFade delay={0.16} className="h-full">
        <SpotlightCard className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--indigo-light)]">
                Concesión VNE · MOP
              </span>
              <span className="rounded-full bg-[var(--hairline)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--ink-body)]">
                30 años
              </span>
            </div>
            <h3 className="mt-2 text-[16px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              Vigente hasta {concessionEndYear}
            </h3>

            <div className="mt-5 rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] p-3.5">
              <div className="flex justify-between font-mono text-[10px] text-[var(--ink-muted)]">
                <span>{concessionStartYear}</span>
                <span className="font-bold text-[var(--ink)]">Hoy ({currentYear})</span>
                <span>{concessionEndYear}</span>
              </div>
              <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--indigo)] to-[var(--indigo-light)]"
                  initial={{ width: reduce ? `${elapsedPct}%` : "0%" }}
                  whileInView={{ width: `${elapsedPct}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.85, delay: 0.16, ease: EASE }}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--hairline)] pt-2.5 font-mono text-[10.5px]">
                <div>
                  <span className="block font-bold text-[var(--ink)]">26,8M</span>
                  <span className="text-[9.5px] text-[var(--ink-muted)]">pases / mes</span>
                </div>
                <div>
                  <span className="block font-bold text-[var(--amber)]">12,4%</span>
                  <span className="text-[9.5px] text-[var(--ink-muted)]">veh. pesados</span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Fuente: Díptico VNE 2026-08 · MOP
          </p>
        </SpotlightCard>
      </BlurFade>

      {/* 4. Precedente privado + IMIV + Mall — Visual co-financing block */}
      <BlurFade delay={0.22} className="h-full">
        <SpotlightCard className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--amber)]">
                Marco Legal · BCN
              </span>
              <span className="rounded-full bg-[var(--hairline)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--ink-body)]">
                DS 133 · DS 30
              </span>
            </div>
            <h3 className="mt-2 text-[16px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              Cofinanciamiento e IMIV
            </h3>

            <div className="mt-5 space-y-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ink-body)]">
                  <Landmark className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
                  Precedente DS 133
                </span>
                <span className="font-mono text-[12px] font-bold tabular-nums text-[var(--ink)]">
                  UF {Math.round(walmartUf).toLocaleString("es-CL")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ink-body)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--amber)]" />
                  Revisión IMIV
                </span>
                <span className="font-mono text-[12px] font-bold tabular-nums text-[var(--amber)]">
                  {imivDeadline}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2">
                <span className="text-[11.5px] text-[var(--ink-body)]">Mall El Cortijo</span>
                <span className="font-mono text-[12px] font-bold tabular-nums text-[var(--green)]">
                  US$ {mallInvestmentMUsd.toFixed(1).replace(".", ",")} M
                </span>
              </div>
            </div>
          </div>

          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            DS 133 Walmart · DS 30 MTT · Prensa
          </p>
        </SpotlightCard>
      </BlurFade>
    </div>
  );
}

/* ============================================================================
   4. SOCIAL IMPACT BAND ("¿Y PARA LA GENTE?") — Deep civic emerald-teal palette,
      direct copy, crystal-clear human units, visual before/after bar
   ============================================================================ */
export interface SocialVisualBandProps {
  monthlySaved: number;
  baseDelaySec: number;
  postDelaySec: number;
  busesPerHour: number;
  busRoutesCount: number;
  noRoadWork: boolean;
  recoveryLabel: string;
  vstClp: number;
  movedPost: boolean;
  onOpenQr: () => void;
}

export function SocialVisualBand({
  monthlySaved,
  baseDelaySec,
  postDelaySec,
  busesPerHour,
  busRoutesCount,
  noRoadWork,
  recoveryLabel,
  vstClp,
  movedPost,
  onOpenQr,
}: SocialVisualBandProps) {
  const reduce = useHydratedReducedMotion();
  const baseRounded = Math.round(baseDelaySec);
  const postRounded = Math.round(postDelaySec);
  const reductionPct = baseDelaySec > 0 ? Math.round(((baseDelaySec - postDelaySec) / baseDelaySec) * 100) : 0;
  const maxDelay = Math.max(baseRounded, postRounded, 1);

  return (
    <section
      id="social"
      className="relative overflow-hidden border-y border-[var(--hairline)] py-14 lg:py-16"
      style={{
        background:
          "radial-gradient(65% 85% at 15% 10%, rgba(53, 201, 138, 0.14) 0%, transparent 65%), radial-gradient(55% 75% at 88% 90%, rgba(76, 92, 200, 0.16) 0%, transparent 65%), var(--diagram-bg)",
      }}
    >
      <div className="nud0-container">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_1fr]">
          {/* Left: Direct human headline + visual before/after bar + CTA */}
          <BlurFade>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(var(--green-rgb)/0.35)] bg-[rgb(var(--green-rgb)/0.1)] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--green)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Impacto en las personas
            </span>

            <h2 className="mt-4 font-sans text-[36px] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)] sm:text-[48px]">
              ¿Y para la gente?
            </h2>

            <p className="mt-3 max-w-[460px] text-[15.5px] leading-[1.55] text-[var(--ink-body)]">
              Menos tiempo atrapado en el taco. Más tiempo libre para vecinos, conductores y pasajeros de micro.
            </p>

            {/* Visual delay comparison chart — clearly explains "demora promedio por vehículo" */}
            <div className="mt-6 max-w-[500px] rounded-2xl border border-[var(--hairline-mid)] bg-[rgb(var(--side-lane-rgb)/0.9)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink)]">
                  <TrendingDown className="h-4 w-4 text-[var(--green)]" />
                  Tiempo extra por vehículo al cruzar el sector
                </span>
                {reductionPct > 0 && (
                  <span className="rounded-full bg-[rgb(var(--green-rgb)/0.15)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--green)]">
                    −{reductionPct}%
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                Promedio de segundos de atraso por auto o bus en toda la zona modelada.
              </p>

              <div className="mt-3.5 space-y-2.5">
                <div>
                  <div className="mb-1 flex justify-between font-mono text-[11px]">
                    <span className="text-[var(--ink-body)]">Hoy (sin cambios)</span>
                    <span className="font-bold tabular-nums text-[var(--vermilion)]">{baseRounded} seg / vehículo</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--map-well)]">
                    <motion.div
                      className="h-full rounded-full bg-[var(--vermilion)]"
                      initial={{ width: reduce ? `${(baseRounded / maxDelay) * 100}%` : "0%" }}
                      whileInView={{ width: `${(baseRounded / maxDelay) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8, ease: EASE }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between font-mono text-[11px]">
                    <span className="text-[var(--ink-body)]">Con secuencia nud0</span>
                    <span className={`font-bold tabular-nums ${movedPost ? "text-[var(--vermilion)]" : "text-[var(--green)]"}`}>
                      {postRounded} seg / vehículo
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--map-well)]">
                    <motion.div
                      className={`h-full rounded-full ${movedPost ? "bg-[var(--vermilion)]" : "bg-[var(--green)]"}`}
                      initial={{ width: reduce ? `${Math.max(12, (postRounded / maxDelay) * 100)}%` : "0%" }}
                      whileInView={{ width: `${Math.max(12, (postRounded / maxDelay) * 100)}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, delay: 0.12, ease: EASE }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenQr}
                className="pressable inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--indigo)] px-5 font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-white hover:bg-[var(--indigo-hover)]"
              >
                <QrCode className="h-4 w-4" />
                <span>Probar con QR Juez</span>
              </button>
              <a
                href="#gemelo"
                className="pressable inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-5 font-mono text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
              >
                <span>Volver al gemelo</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </BlurFade>

          {/* Right: 4 crystal-clear human metric cards with self-explanatory units */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <BlurFade delay={0.08}>
              <SpotlightCard className="h-full border-[rgb(var(--green-rgb)/0.3)] p-5" color="rgba(53,201,138,0.18)">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--green)]">
                  Tiempo devuelto al mes
                </div>
                <div className="mt-2 font-sans text-[32px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[var(--green)]">
                  {monthlySaved.toLocaleString("es-CL")} h
                </div>
                <p className="mt-2 text-[12px] leading-snug text-[var(--ink-body)]">
                  Horas-persona ahorradas al mes (suma de todos los pasajeros en autos y micros).
                </p>
              </SpotlightCard>
            </BlurFade>

            <BlurFade delay={0.14}>
              <SpotlightCard className="h-full p-5">
                <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
                  <span>Transporte público</span>
                  <Bus className="h-3.5 w-3.5" />
                </div>
                <div className="mt-2 font-sans text-[32px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[var(--ink)]">
                  {busesPerHour} buses/h
                </div>
                <p className="mt-2 text-[12px] leading-snug text-[var(--ink-body)]">
                  {busRoutesCount} recorridos de Red Movilidad que hoy quedan atrapados frente a El Cortijo en hora punta.
                </p>
              </SpotlightCard>
            </BlurFade>

            <BlurFade delay={0.2}>
              <SpotlightCard className="h-full p-5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--indigo-light)]">
                  {noRoadWork ? "Intervención vial" : "Recuperación de la obra"}
                </div>
                <div className="mt-2 font-sans text-[28px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--ink)]">
                  {recoveryLabel}
                </div>
                <p className="mt-2 text-[12px] leading-snug text-[var(--ink-body)]">
                  {noRoadWork
                    ? "No cierra pistas en Vespucio Norte: beneficio inmediato sin faena."
                    : "Meses necesarios para recuperar las horas perdidas mientras se construye."}
                </p>
              </SpotlightCard>
            </BlurFade>

            <BlurFade delay={0.26}>
              <SpotlightCard className="h-full p-5">
                <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                  <span>Veredicto anti-traslado</span>
                  {movedPost ? (
                    <ShieldAlert className="h-3.5 w-3.5 text-[var(--vermilion)]" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--green)]" />
                  )}
                </div>
                <div
                  className={`mt-2 font-sans text-[28px] font-extrabold leading-none tracking-[-0.03em] ${
                    movedPost ? "text-[var(--vermilion)]" : "text-[var(--green)]"
                  }`}
                >
                  {movedPost ? "Mueve el taco" : "No mueve el taco"}
                </div>
                <p className="mt-2 text-[12px] leading-snug text-[var(--ink-body)]">
                  Referencia MDSF 2026: ${Math.round(vstClp).toLocaleString("es-CL")}/h-persona (tiempo social, no caja).
                </p>
              </SpotlightCard>
            </BlurFade>
          </div>
        </div>
      </div>
    </section>
  );
}
