"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { useHydratedReducedMotion } from "./useHydratedReducedMotion";
import { ArrowDown, Bot, Building2, Bus, Landmark, Check, HardHat, Home, TrainFront, Cpu, MessageSquare, Moon, QrCode, Scale, Sparkles, TrafficCone, Truck, Volume2, Waypoints, Zap, type LucideIcon } from "lucide-react";
import { AmbientBackground } from "@/components/presentacion/AmbientBackground";
import { LogoSwarm } from "@/components/presentacion/LogoSwarm";
import { GraciasMosaic } from "@/components/presentacion/GraciasMosaic";
import { SmoothScroll } from "./SmoothScroll";
import { PresentationChrome, type SlideMeta } from "./PresentationChrome";
import { BlurFade } from "./ui/BlurFade";
import { ScrollWordReveal } from "./ui/ScrollWordReveal";
import { ScrollSteps } from "./ui/ScrollSteps";
import { Timeline } from "./ui/Timeline";
import { LogoMarquee } from "./ui/LogoMarquee";
import { SpotlightCard } from "./ui/SpotlightCard";
import { KnotDiagram } from "./KnotDiagram";
import { ComoSeSostiene, HoyVsNud0, PorDentro, PorQueNoBasta, QuienLoUsa } from "./RubricaSlides";
import { Body, CarQueue, Chip, CompareBars, Eyebrow, N, Slide, Source, StatCard, Title } from "./primitives";
import { cn } from "./cn";

const TEAM = "Nahum Díaz · Matías Ugarte · Sebastián Vargas";

const SLIDES: SlideMeta[] = [
  { id: "portada", label: "Portada" },
  { id: "problema", label: "El problema" },
  { id: "piloto", label: "Caso piloto" },
  { id: "hoy", label: "Hoy vs con nud0" },
  { id: "trampa", label: "La trampa" },
  { id: "obra", label: "La obra" },
  { id: "terminado", label: "Obra terminada" },
  { id: "gemelo", label: "El gemelo" },
  { id: "por-dentro", label: "Por dentro" },
  { id: "secuencia", label: "La secuencia" },
  { id: "gente", label: "Para la gente" },
  { id: "usuarios", label: "Quién lo usa" },
  { id: "negocio", label: "Cómo se sostiene" },
  { id: "existe", label: "Lo que existe" },
  { id: "costos", label: "Costos" },
  { id: "nudos", label: "Cualquier nudo" },
  { id: "mesa", label: "En la mesa" },
  { id: "gracias", label: "Gracias" },
];

/** Modo escenario = formato oficial de la Fase 1 (3 min): 01 pitch con presentación · 02 flujo principal en vivo ·
 *  03 por qué es técnicamente complejo. Los tiempos suman ~180 s. */
const SLIDES_ESCENARIO: SlideMeta[] = [
  { id: "portada", label: "Portada", seconds: 12 },
  { id: "roles", label: "Ustedes deciden (roles)", seconds: 14 },
  { id: "problema", label: "El problema", seconds: 12 },
  { id: "atrapados", label: "Quién queda atrapado", seconds: 14 },
  { id: "hoy", label: "Hoy vs con nud0", seconds: 14 },
  { id: "hallazgo", label: "La trampa y la obra", seconds: 22 },
  { id: "gemelo", label: "Demo en vivo (video)", seconds: 36 },
  { id: "por-dentro", label: "Por qué es complejo", seconds: 22 },
  { id: "impacto", label: "Para la gente · cualquier nudo", seconds: 16 },
  { id: "negocio", label: "Negocio · Patagónica", seconds: 12 },
  { id: "gracias", label: "Gracias", seconds: 6 },
];

const EASE = [0.22, 1, 0.36, 1] as const;
const SERIF = { fontFamily: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif" };

export function PresentationDeck({ escenario = false }: { escenario?: boolean }) {
  if (escenario) {
    return (
      <div className="modo-escenario relative min-h-screen overflow-x-clip bg-canvas text-ink">
        <SmoothScroll />
        <AmbientBackground />
        <PresentationChrome slides={SLIDES_ESCENARIO} escenario />
        <main className="relative z-10">
          <Portada escenario />
          <Roles />
          <Problema />
          <Atrapados />
          <HoyVsNud0 />
          {/* El hallazgo: la trampa (25 → 290 s) y la obra (Plan de Refuerzo), sin reescribir cifras. */}
          <section id="hallazgo" data-slide className="relative scroll-mt-16">
            <Trampa />
            <Obra />
          </section>
          {/* 02 · El flujo principal en vivo: 192 combinaciones + el juez decide en su celular (se cambia a la app). */}
          <section id="gemelo" data-slide className="relative scroll-mt-16">
            <GemeloIntro />
            <DemoEnVivo />
          </section>
          {/* 03 · Por qué es técnicamente complejo (arquitectura, motor propio, calibración, controles del LLM). */}
          <PorDentro />
          <ImpactoEscenario />
          <NegocioPatagonica />
          <Gracias />
        </main>
      </div>
    );
  }
  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      <SmoothScroll />
      <AmbientBackground />
      <PresentationChrome slides={SLIDES} />
      <main className="relative z-10">
        <Portada />
        <Problema />
        <Piloto />
        <HoyVsNud0 />
        <Trampa />
        <Obra />
        <Terminado />
        <Gemelo />
        <PorDentro />
        <Secuencia />
        <Gente />
        <QuienLoUsa />
        <ComoSeSostiene />
        <PorQueNoBasta />
        <Costos />
        <Nudos />
        <Mesa />
        <Gracias />
      </main>
    </div>
  );
}

/* 01 · PORTADA */
function Portada({ escenario = false }: { escenario?: boolean }) {
  const reduce = useHydratedReducedMotion();
  return (
    <section id="portada" data-slide className="relative flex min-h-screen scroll-mt-16 items-center overflow-hidden pb-20 pt-24">
      <div className="mx-auto grid w-full max-w-[1440px] items-center gap-6 px-4 sm:px-8 md:pr-20 lg:grid-cols-[1.08fr_1fr] lg:gap-4 xl:px-16">
        <div className="order-2 lg:order-1">
          <BlurFade delay={0.05} yOffset={8}>
            <p className="font-mono text-[11px] uppercase tracking-[0.42em] text-indigoBrand-light sm:text-sm">Gemelo digital de tránsito</p>
          </BlurFade>
          <BlurFade delay={0.12} yOffset={18} blur="10px" duration={0.75}>
            <h1 className="mt-4 select-none font-sans text-[clamp(5.5rem,17vw,14.5rem)] font-extrabold leading-[0.86] tracking-[-0.075em] text-ink">
              nud<span className="text-indigoBrand-light">0</span>
            </h1>
          </BlurFade>
          <BlurFade delay={0.2}>
            <p className="mt-6 text-balance text-[clamp(1.45rem,2.9vw,2.6rem)] leading-[1.15] tracking-[-0.02em] text-ink">
              No improvises ante el nudo.{" "}
              <em className="italic text-indigoBrand-light" style={SERIF}>
                Proyecta el desenlace.
              </em>
            </p>
          </BlurFade>
          <BlurFade delay={0.26}>
            <p className="mt-5 max-w-xl text-pretty text-[clamp(0.98rem,1.25vw,1.12rem)] leading-relaxed text-ink-body">
              Simula obras viales antes de construirlas: mide el costo durante la faena y evita trasladar el taco.{" "}
              <span className="text-ink">Piloto: El Cortijo, Conchalí.</span>
            </p>
          </BlurFade>
          <BlurFade delay={0.32} yOffset={6} duration={0.45}>
            <p className="mt-9 font-mono text-[10px] uppercase tracking-[0.32em] text-ink-muted sm:text-xs">
              Hack Infra Futuro 2026 · Track 02 · Patagónica
            </p>
          </BlurFade>
          <BlurFade delay={0.36} yOffset={6} duration={0.45}>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.32em] text-ink-body sm:text-xs">
              {TEAM}
            </p>
          </BlurFade>
          {escenario ? (
            <BlurFade delay={0.4} yOffset={6} duration={0.45}>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.32em] text-indigoBrand-light sm:text-xs">
                3 estudiantes de primer año · 24 horas
              </p>
            </BlurFade>
          ) : null}
          {escenario ? null : (
            <BlurFade delay={0.4} yOffset={6} duration={0.45}>
              <Link
                href="/nud0/presentacion?escenario"
                className="mt-5 inline-flex items-center gap-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.24em] text-ink-muted underline decoration-hairline-strong underline-offset-4 outline-none transition-colors hover:text-indigoBrand-light focus-visible:ring-2 focus-visible:ring-[var(--indigo-light)] sm:text-[11px]"
              >
                Modo escenario (3 min)
              </Link>
            </BlurFade>
          )}
        </div>
        <div className="order-1 mx-auto w-[min(78vw,42vh,560px)] lg:order-2 lg:w-[min(44vw,72vh,640px)]">
          <motion.div
            initial={{ opacity: 0, scale: reduce ? 1 : 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.4, ease: EASE }}
          >
            <LogoSwarm />
          </motion.div>
        </div>
      </div>
      <motion.div
        aria-hidden="true"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-ink-muted sm:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 0.8 }}
      >
        <motion.span animate={reduce ? undefined : { y: [0, 5, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
          <ArrowDown className="h-3.5 w-3.5" />
        </motion.span>
        Desliza o usa ↓ para avanzar
      </motion.div>
    </section>
  );
}

/* 02 · EL PROBLEMA */
function Problema() {
  return (
    <ScrollWordReveal
      id="problema"
      kicker="El problema"
      header={
        <BlurFade>
          <h2 className="mb-8 max-w-3xl text-[clamp(1.1rem,1.8vw,1.5rem)] font-medium tracking-[-0.01em] text-ink-body">
            Santiago pierde horas en cada nudo.
          </h2>
        </BlurFade>
      }
      text="Cada acceso nuevo o mitigación promete aliviar el taco. La pregunta del reto es otra: ¿alivia el nudo o traslada la fila?"
      highlight={{ taco: "text-vermilion", alivia: "text-indigoBrand-light", nudo: "text-indigoBrand-light", traslada: "text-vermilion", fila: "text-vermilion" }}
      footer={
        <>
          <div className="mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
            <StatCard value={<N v={52.4} d={1} />} unit="%" label="nivel de congestión de Santiago en 2025" tone="vermilion" />
            <StatCard value={<N v={125} />} unit="h" label="perdidas en hora punta por conductor en 2025" tone="vermilion" delay={0.1} />
          </div>
          <Source>Fuente: TomTom Traffic Index 2025</Source>
        </>
      }
    />
  );
}

/* 03 · CASO PILOTO */
function Piloto() {
  return (
    <Slide id="piloto">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <Eyebrow>Caso piloto · El Cortijo, Conchalí</Eyebrow>
          <Title>Hoy la fila se come la caletera.</Title>
          <Body>
            Vespucio Norte con El Cortijo, en hora punta. La fila para entrar al predio ocupa la caletera y frena a toda la red.
          </Body>
          <BlurFade delay={0.25} className="mt-10">
            <div className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--diagram-bg)_80%,transparent)] p-5">
              <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                <span>Caletera Vespucio Norte</span>
                <span className="text-vermilion">fila 1,1 km</span>
              </div>
              <CarQueue count={42} />
              <div className="mt-3 h-px w-full bg-hairline-mid" />
              <div className="mt-2 flex justify-between font-mono text-[10px] text-ink-muted">
                <span>acceso al predio</span>
                <span>← la fila crece hacia atrás</span>
              </div>
            </div>
          </BlurFade>
        </div>
        <div className="grid content-center gap-4">
          <StatCard value={<N v={1.1} d={1} />} unit="km" label="fila en la caletera" tone="vermilion" big />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <StatCard
              value={
                <>
                  <N v={3} />
                  <span className="text-[0.55em] text-ink-muted"> min </span>
                  <N v={53} />
                  <span className="text-[0.55em] text-ink-muted"> s</span>
                </>
              }
              label="demora por auto, solo en la caletera"
              tone="vermilion"
              delay={0.1}
            />
            <StatCard value={<N v={49} />} unit="seg / veh" label="atraso promedio por vehículo al cruzar el sector" delay={0.2} />
          </div>
        </div>
      </div>
      <Source>Fuente: gemelo nud0, demanda de punta (preset 3, semilla 42)</Source>
    </Slide>
  );
}

/* 04 · LA TRAMPA */
function Trampa() {
  return (
    <Slide id="trampa">
      <Eyebrow>La trampa</Eyebrow>
      <Title>
        La respuesta obvia <span className="text-vermilion">muda el taco</span> a la autopista.
      </Title>
      <Body>
        Un acceso directo sin pista de desaceleración libera la caletera, pero el frenazo pasa a la troncal. Es justo lo que el reto pide
        evitar.
      </Body>
      <div className="mt-12 grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
        <BlurFade delay={0.2}>
          <div className="flex flex-wrap items-baseline gap-x-4 font-mono tabular-nums">
            <span className="text-[clamp(3rem,8vw,6.5rem)] font-semibold leading-none tracking-[-0.05em] text-ink-muted">
              <N v={25} />
            </span>
            <span className="text-[clamp(2rem,5vw,4rem)] text-ink-muted">→</span>
            <span className="text-[clamp(3rem,8vw,6.5rem)] font-semibold leading-none tracking-[-0.05em] text-vermilion">
              <N v={290} delay={0.4} />
            </span>
            <span className="text-base text-ink-muted">s por vehículo</span>
          </div>
          <p className="mt-3 text-sm text-ink-body">demora en la troncal de Vespucio, acceso sin pista de desaceleración</p>
        </BlurFade>
        <BlurFade delay={0.3}>
          <div className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-6">
            <CompareBars
              max={290}
              rows={[
                { label: "Troncal de Vespucio hoy", value: 25, display: "25 s", tone: "indigo" },
                { label: "Con acceso directo sin pista de desaceleración", value: 290, display: "290 s", tone: "vermilion" },
              ]}
            />
            <p className="mt-6 border-t border-hairline pt-4 text-sm text-ink-body">
              La caletera se vacía, pero <span className="text-vermilion">el taco se muda a la autopista</span>.
            </p>
          </div>
        </BlurFade>
      </div>
      <Source>Fuente: gemelo nud0, preset 1 (misma demanda)</Source>
    </Slide>
  );
}

/* 05 · LA OBRA TAMBIÉN CUESTA */
function Obra() {
  const plan = [
    { icon: Moon, text: "Faena pesada nocturna" },
    { icon: Truck, text: "35% de los camiones fuera de punta" },
    { icon: Waypoints, text: "Desvío temporal" },
    { icon: TrafficCone, text: "Semáforos de contingencia" },
  ];
  return (
    <Slide id="obra">
      <Eyebrow>Mientras se construye</Eyebrow>
      <Title>La obra también le cuesta a la gente.</Title>
      <Body>
        Sin plan, cerrar pistas en punta colapsa el sector. El Plan de Refuerzo nud0 concentra faenas de noche, retira 35% de camiones y coordina desvíos.
      </Body>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <BlurFade delay={0.15} className="h-full">
          <SpotlightCard className="h-full border-[color-mix(in_srgb,var(--vermilion)_35%,transparent)] p-6" color="rgba(232,69,44,0.16)">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vermilion">Obra sin plan</p>
            <p className="mt-4 font-mono text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-none tracking-[-0.04em] text-vermilion tabular-nums">
              <N v={481796} />
            </p>
            <p className="mt-2 text-sm text-ink-body">horas-persona perdidas en la obra</p>
            <p className="mt-6 font-mono text-2xl text-ink tabular-nums">
              <N v={33} /> <span className="text-sm text-ink-muted">meses</span>
            </p>
            <p className="mt-1 text-sm text-ink-body">para recuperar las horas perdidas</p>
          </SpotlightCard>
        </BlurFade>
        <BlurFade delay={0.25} className="h-full">
          <SpotlightCard className="h-full border-[color-mix(in_srgb,var(--indigo)_45%,transparent)] p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-indigoBrand-light">Con Plan de Refuerzo nud0</p>
            <p className="mt-4 font-mono text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-none tracking-[-0.04em] text-greenSignal tabular-nums">
              <N v={12096} />
            </p>
            <p className="mt-2 text-sm text-ink-body">horas-persona perdidas en la obra</p>
            <p className="mt-6 font-mono text-2xl text-ink tabular-nums">
              &lt; 1 <span className="text-sm text-ink-muted">mes</span>
            </p>
            <p className="mt-1 text-sm text-ink-body">para recuperar las horas perdidas</p>
          </SpotlightCard>
        </BlurFade>
      </div>
      <BlurFade delay={0.3} className="mt-6">
        <CompareBars
          max={481796}
          rows={[
            { label: "Sin plan", value: 481796, display: "481.796 h-p", tone: "vermilion" },
            { label: "Con Plan de Refuerzo", value: 12096, display: "12.096 h-p", tone: "green" },
          ]}
        />
      </BlurFade>
      <div className="mt-8 flex flex-wrap gap-2">
        {plan.map((p, i) => (
          <BlurFade key={p.text} delay={0.35 + i * 0.07} as="span">
            <span className="inline-flex items-center gap-2 rounded-full border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] px-3 py-1.5 text-xs text-ink-body sm:text-sm">
              <p.icon className="h-3.5 w-3.5 text-indigoBrand-light" />
              {p.text}
            </span>
          </BlurFade>
        ))}
      </div>
      <Source>Fuente: gemelo nud0, cuatro fases con la misma demanda (preset 3, semilla 42) · horas-persona = vehículos × ocupación</Source>
    </Slide>
  );
}

/* 06 · NUD0 TERMINADO */
function Terminado() {
  const parts = ["Acceso", "Pista de desaceleración", "Bahía de camiones", "Semáforos adaptativos"];
  return (
    <Slide id="terminado">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
        <div>
          <Eyebrow>Obra terminada</Eyebrow>
          <Title>
            Menos demora, <span className="text-indigoBrand-light">sin mover el taco.</span>
          </Title>
          <Body>
            Acceso, pista de desaceleración, bahía de camiones y semáforos adaptativos. El atraso baja a menos de la mitad sin mover el taco.
          </Body>
          <div className="mt-8 flex flex-wrap gap-2">
            {parts.map((p, i) => (
              <BlurFade key={p} delay={0.25 + i * 0.07} as="span">
                <Chip tone="indigo">{p}</Chip>
              </BlurFade>
            ))}
          </div>
        </div>
        <div>
          <BlurFade delay={0.2}>
            <div className="flex flex-wrap items-baseline gap-x-4 font-mono tabular-nums">
              <span className="text-[clamp(3.5rem,9vw,7.5rem)] font-semibold leading-none tracking-[-0.05em] text-ink-muted">
                <N v={49} />
              </span>
              <span className="text-[clamp(2rem,5vw,4rem)] text-ink-muted">→</span>
              <span className="text-[clamp(3.5rem,9vw,7.5rem)] font-semibold leading-none tracking-[-0.05em] text-greenSignal">
                <N v={20} delay={0.3} />
              </span>
              <span className="text-base text-ink-muted">s</span>
            </div>
            <p className="mt-3 text-sm text-ink-body">atraso promedio por vehículo en el sector (misma demanda)</p>
          </BlurFade>
          <BlurFade delay={0.3} className="mt-8">
            <CompareBars
              max={49}
              rows={[
                { label: "Hoy", value: 49, display: "49 s", tone: "vermilion" },
                { label: "Con nud0 terminado", value: 20, display: "20 s", tone: "green" },
              ]}
            />
          </BlurFade>
          <BlurFade delay={0.4} className="mt-8">
            <div className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--green)_40%,transparent)] bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-4">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--green)_20%,transparent)] text-greenSignal">
                <Check className="h-4 w-4" />
              </span>
              <p className="text-sm text-ink-body">
                <span className="font-semibold text-ink">Sin taco trasladado a otra calle.</span> Lo confirma la auditoría anti-spillback
                arco por arco.
              </p>
            </div>
          </BlurFade>
        </div>
      </div>
      <Source>Fuente: gemelo nud0, misma demanda (preset 3, semilla 42)</Source>
    </Slide>
  );
}

/* 07 · EL GEMELO */
function Gemelo() {
  return (
    <section id="gemelo" data-slide className="relative scroll-mt-16">
      <GemeloIntro />
      <GemeloFases />
    </section>
  );
}

function GemeloIntro() {
  return (
      <Slide id="gemelo-intro" className="min-h-[78vh]">
        <Eyebrow>Cómo funciona</Eyebrow>
        <Title>Un modelo físico, no una opinión.</Title>
        <Body>
          Motor CTM propio sobre OpenStreetMap. Simula 4 fases con la misma demanda y audita calle por calle para descartar traslados de taco.
        </Body>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <StatCard value={<N v={192} />} unit="combinaciones" label="evaluadas con la misma demanda" tone="indigo" />
          <StatCard value={<N v={96} />} unit="descartadas" label="porque mueven el taco a otra calle" tone="vermilion" delay={0.1} />
          <StatCard
            value={<N v={5} />}
            unit="semillas"
            label="veredicto estable · además se probaron 5 niveles de demanda (con +10% el acceso empieza a cargar la troncal)"
            tone="green"
            delay={0.2}
          />
        </div>
        <Source>Fuente: optimizador nud0 (192 combinaciones) · análisis de sensibilidad (5 semillas, 5 niveles de demanda)</Source>
      </Slide>
  );
}

function GemeloFases() {
  return (
      <ScrollSteps
        header={
          <p className="mb-8 font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">Cuatro fases · la misma demanda</p>
        }
        items={[
          {
            title: "Hoy",
            description: "La red actual en hora punta, con la fila de la caletera tal como la estima el gemelo.",
            visual: (a: boolean) => <KnotDiagram state="hoy" active={a} />,
          },
          {
            title: "Obra sin plan",
            description: "Faena de día que cierra pistas en punta. La demora sube mientras se construye.",
            visual: (a: boolean) => <KnotDiagram state="obra" active={a} />,
          },
          {
            title: "Obra con refuerzo",
            description: "Faena pesada de noche, camiones fuera de punta, desvío temporal y semáforos de contingencia.",
            visual: (a: boolean) => <KnotDiagram state="refuerzo" active={a} />,
          },
          {
            title: "Obra terminada",
            description: "Acceso, pista, bahía y semáforos operando. La auditoría revisa que el taco no se traslade a otra calle.",
            visual: (a: boolean) => <KnotDiagram state="terminada" active={a} />,
          },
        ]}
      />
  );
}

/* 08 · ELIGE UNA SECUENCIA */
function Secuencia() {
  return (
    <section id="secuencia" data-slide className="relative scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 md:pr-20">
        <Eyebrow>Elige una secuencia</Eyebrow>
        <Title>
          Bahía primero, <span className="text-indigoBrand-light">acceso después.</span>
        </Title>
        <Body>
          Sin condiciones, gana la bahía de camiones sola: saca la fila de la caletera sin cerrar una pista. Si se exige el acceso directo,
          ahorrarse el refuerzo sale caro.
        </Body>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            value={
              <>
                −<N v={69} />
              </>
            }
            unit="%"
            label="demora de la red con la bahía de camiones sola, sin obra vial"
            tone="green"
          />
          <StatCard
            value={
              <>
                ~<N v={260} />
              </>
            }
            unit="MM CLP"
            label="costo estimado de la bahía"
            delay={0.08}
          />
          <StatCard
            value={
              <>
                +<N v={18} />
              </>
            }
            unit="%"
            label="demora en obra · «menos molestia»: acceso + pista + bahía con refuerzo (−60% red)"
            tone="amber"
            delay={0.16}
          />
          <StatCard
            value={
              <>
                +<N v={271} />
              </>
            }
            unit="%"
            label="demora en obra · «menos plata»: el mismo paquete sin refuerzo"
            tone="vermilion"
            delay={0.24}
          />
        </div>
      </div>

      <div className="mx-auto mt-6 w-full max-w-6xl px-4 sm:px-8 md:pr-20">
        <Timeline
          data={[
            {
              title: "Hoy",
              tone: "vermilion",
              content: (
                <TimelineCard>
                  La fila de 1,1 km ocupa la caletera. Cualquier obra que cierre pistas en punta la empeora antes de mejorarla.
                </TimelineCard>
              ),
            },
            {
              title: "Primero",
              tone: "indigo",
              content: (
                <TimelineCard title="Bahía de camiones">
                  Saca la fila de la caletera sin cerrar una pista: −69% de demora en la red, sin obra vial, por ~260 MM CLP.
                </TimelineCard>
              ),
            },
            {
              title: "Mes 3",
              tone: "green",
              content: (
                <TimelineCard title="Bahía primero ya rinde" accent>
                  Primer mes con ahorro acumulado positivo de horas-persona.
                </TimelineCard>
              ),
            },
            {
              title: "Después",
              tone: "indigo",
              content: (
                <TimelineCard title="Acceso + pista, con refuerzo">
                  Si se exige el acceso directo: con refuerzo la demora en obra sube 18% y la red baja 60%; sin refuerzo, la demora sube 271% mientras se construye.
                </TimelineCard>
              ),
            },
            {
              title: "Mes 11",
              tone: "vermilion",
              content: (
                <TimelineCard title="Todo junto, recién aquí">
                  Hacer todo a la vez retrasa hasta el mes 11 el primer mes con ahorro acumulado positivo de horas-persona.
                </TimelineCard>
              ),
            },
          ]}
        />
        <Source className="mt-2">
          Fuente: optimizador nud0 (192 combinaciones, misma demanda) · secuencia mensual del gemelo · costos en docs/COSTOS_REFERENCIA.md ·
          ahorro en horas-persona, no en plata
        </Source>
      </div>
    </section>
  );
}

function TimelineCard({ title, children, accent }: { title?: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <div
      className={cn(
        "max-w-xl rounded-2xl border bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-5",
        accent ? "border-[color-mix(in_srgb,var(--green)_40%,transparent)]" : "border-hairline-mid",
      )}
    >
      {title ? <p className={cn("mb-1.5 text-lg font-semibold tracking-[-0.01em]", accent ? "text-greenSignal" : "text-ink")}>{title}</p> : null}
      <p className="text-sm leading-relaxed text-ink-body sm:text-base">{children}</p>
    </div>
  );
}

/* 09 · ¿Y PARA LA GENTE? */
function Gente() {
  return (
    <Slide
      id="gente"
      className="border-y border-hairline"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 80% at 15% 15%, rgba(53,201,138,0.12) 0%, transparent 65%), radial-gradient(50% 70% at 85% 85%, rgba(76,92,200,0.14) 0%, transparent 65%)",
        }}
      />
      <Eyebrow>Impacto en las personas</Eyebrow>
      <Title>¿Y para la gente?</Title>
      <Body>
        Tiempo devuelto a vecinos, conductores y pasajeros de micro — antes de que llegue el mall proyectado.
      </Body>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <StatCard value={<N v={14600} />} unit="horas-persona / mes" label="tiempo ahorrado sumando todos los pasajeros (autos y micros)" tone="green" big className="md:col-span-1" />
        <StatCard
          value={
            <>
              ≈ <N v={797} />
            </>
          }
          unit="MM CLP / año"
          label="valor social según el gemelo (no es caja) · incluye camiones, buses y combustible · VST MDSF 2026"
          tone="indigo"
          delay={0.1}
        />
        <StatCard value={<N v={20} />} unit="buses / hora" label="11 recorridos Red Movilidad que hoy quedan atrapados frente a El Cortijo (PB503)" delay={0.2} />
      </div>
      <BlurFade delay={0.2} className="mt-6">
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--vermilion)_30%,transparent)] bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vermilion">Si llega el mall proyectado</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">supuesto +25% autos · sin IMIV público</p>
          </div>
          <div className="grid gap-8 md:grid-cols-2">
            <CompareBars
              max={265}
              rows={[
                { label: "Atraso promedio por vehículo hoy", value: 49, display: "49 seg", tone: "indigo" },
                { label: "Atraso promedio por vehículo con mall", value: 265, display: "265 seg", tone: "vermilion" },
              ]}
            />
            <CompareBars
              max={2.9}
              rows={[
                { label: "Fila en la caletera hoy", value: 1.1, display: "1,1 km", tone: "indigo" },
                { label: "Fila en la caletera con el mall", value: 2.9, display: "2,9 km", tone: "vermilion" },
              ]}
            />
          </div>
        </div>
      </BlurFade>
      <Source>Fuentes: gemelo nud0 · precio social MDSF 2026 · Red Movilidad vía Croma (paradero PB503)</Source>
    </Slide>
  );
}

/* 10 · COSTOS CON FUENTE */
const COSTS: { label: string; min: number; max: number; display: string; source: string; approx?: boolean }[] = [
  { label: "Acceso directo", min: 738, max: 1850, display: "738–1.850", source: "MOP terceras pistas 2024 + estimación del equipo" },
  { label: "Pista de desaceleración", min: 200, max: 420, display: "200–420", source: "Mercado Público, Pirque 2026" },
  { label: "Semáforos, 2 intersecciones", min: 124, max: 255, display: "124–255", source: "4 licitaciones Mercado Público 2024–2026" },
  { label: "Bahía de camiones (estimación)", min: 260, max: 260, display: "~260", source: "SERVIU 2025 / MOP", approx: true },
];
const SCALE = 2000;

function Costos() {
  const reduce = useHydratedReducedMotion();
  return (
    <Slide id="costos">
      <Eyebrow>Costos</Eyebrow>
      <Title>Rangos con fuente, no un presupuesto.</Title>
      <Body>Obras parecidas, públicas y con link, buscadas con Croma. Por validar con Patagónica.</Body>
      <BlurFade delay={0.2} className="mt-10">
        <div className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-5 sm:p-7">
          <div className="space-y-6">
            {COSTS.map((c, i) => (
              <div key={c.label} className="grid gap-2 md:grid-cols-[minmax(0,15rem)_1fr_auto] md:items-center md:gap-6">
                <div>
                  <p className="text-sm font-medium text-ink">{c.label}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">{c.source}</p>
                </div>
                <div className="relative h-3 rounded-full bg-hairline">
                  <motion.div
                    className={cn("absolute top-0 h-full rounded-full", c.approx ? "bg-indigoBrand-light" : "bg-indigoBrand")}
                    style={{
                      left: `${(c.min / SCALE) * 100}%`,
                      width: c.approx ? "12px" : `${((c.max - c.min) / SCALE) * 100}%`,
                      marginLeft: c.approx ? "-6px" : undefined,
                      transformOrigin: "left",
                    }}
                    initial={{ scaleX: reduce ? 1 : 0, opacity: reduce ? 1 : 0 }}
                    whileInView={{ scaleX: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.1, delay: 0.25 + i * 0.12, ease: EASE }}
                  />
                </div>
                <p className="font-mono text-sm tabular-nums text-ink md:min-w-[9rem] md:text-right">
                  {c.display} <span className="text-ink-muted">MM CLP</span>
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 hidden grid-cols-[minmax(0,15rem)_1fr_auto] gap-6 md:grid">
            <span />
            <div className="flex justify-between font-mono text-[10px] text-ink-muted">
              {[0, 500, 1000, 1500, 2000].map((t) => (
                <span key={t}>{new Intl.NumberFormat("es-CL").format(t)}</span>
              ))}
            </div>
            <span className="min-w-[9rem]" />
          </div>
          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-hairline pt-5">
            <span className="font-mono text-xl tabular-nums text-amberSignal">+10% a +25%</span>
            <span className="text-sm text-ink-body">sobrecosto sobre la parte de la obra hecha de noche</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">Illinois DOT; sin recargo legal en Chile</span>
          </div>
        </div>
      </BlurFade>
      <Source>Fuentes: Mercado Público · MOP · SERVIU · Ley Chile, vía Croma · docs/COSTOS_REFERENCIA.md</Source>
    </Slide>
  );
}

/* 11 · CUALQUIER NUDO */
const NUDOS: { name: string; place: string; text: string; featured?: boolean }[] = [
  { name: "Mallplaza Trébol", place: "Talcahuano", text: "Acceso nuevo desde la caletera. ¿Alivia la entrada al mall o traslada la fila a la autopista?" },
  { name: "Cruce Chicureo", place: "Colina", text: "La mitigación del mall sigue con congestión. ¿Movió el taco a la caletera?" },
  { name: "Nudo Quilicura / Túnel Lo Ruiz", place: "Quilicura y Renca", text: "Obra MOP de US$ 450 millones con cortes totales mientras se construye." },
  {
    name: "Enlace Los Batros, Ruta 160",
    place: "San Pedro de la Paz",
    text: "El MOP postergó los ramales hasta que opere el Puente Industrial, para no cerrar pistas en la Ruta 160. Eso es elegir una secuencia.",
    featured: true,
  },
  { name: "Cenco Malls Vitacura", place: "Vitacura", text: "IMIV invalidado; se le criticó modelar sin datos de calibración. nud0 deja cada supuesto a la vista." },
  { name: "AVO II, Vespucio Oriente", place: "La Reina y Peñalolén", text: "Desvío de 58 meses. ¿Cuántas horas-persona cuesta cada fase?" },
  { name: "Enea + conexión Ruta 78–68", place: "Pudahuel y Maipú", text: "¿Descarga Vespucio Norte o traslada camiones a los accesos?" },
];

function Nudos() {
  return (
    <Slide id="nudos">
      <Eyebrow>Más allá del piloto</Eyebrow>
      <Title>El Cortijo es solo el piloto.</Title>
      <Body>El motor, las cuatro fases, el optimizador y la auditoría no dependen de El Cortijo. Cambian la red, los aforos y los costos.</Body>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-flow-dense lg:grid-cols-3">
        {NUDOS.map((n, i) => (
          <BlurFade key={n.name} delay={0.05 * i} className={cn("h-full", n.featured && "sm:col-span-2 lg:col-span-1 lg:col-start-3 lg:row-span-3 lg:row-start-1")}>
            <SpotlightCard
              className={cn(
                "h-full p-5",
                n.featured && "border-[var(--indigo)] bg-[color-mix(in_srgb,var(--indigo)_12%,var(--side-lane))]",
              )}
              color={n.featured ? "rgba(136,147,232,0.28)" : undefined}
            >
              <div className="flex h-full flex-col">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">{n.place}</p>
                  {n.featured ? (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-indigoBrand px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white">
                      Elige una secuencia
                    </span>
                  ) : null}
                </div>
                <h3 className={cn("mt-2 font-semibold tracking-[-0.015em] text-ink", n.featured ? "text-2xl" : "text-lg")}>{n.name}</h3>
                <p className={cn("mt-2 leading-relaxed text-ink-body", n.featured ? "text-base" : "text-sm")}>{n.text}</p>
                {n.featured ? (
                  <div className="mt-auto pt-6">
                    <svg viewBox="0 0 24 24" className="h-16 w-16" aria-hidden="true">
                      <path d="M2 12C8 12 10 8 12 2" stroke="var(--indigo-light)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                      <path
                        d="M12 22C14 16 16 12 22 12"
                        stroke="var(--hairline-strong)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray="2 3"
                        fill="none"
                      />
                      <circle cx="12" cy="12" r="2.35" fill="var(--indigo-light)" />
                    </svg>
                  </div>
                ) : null}
              </div>
            </SpotlightCard>
          </BlurFade>
        ))}
      </div>
      <Source>Fuente: docs/OTROS_NUDOS.md (fuentes públicas vía Croma)</Source>
    </Slide>
  );
}



/* ESCENARIO · QUIÉN QUEDA ATRAPADO EN EL CORTIJO (datos del repo: Red Movilidad vía Croma, díptico MOP, MINVU). */
const ATRAPADOS: { who: string; text: string; data: string; icon: LucideIcon }[] = [
  {
    who: "Quienes trabajan en el Barrio Industrial",
    text: "Llegan en micro al paradero «Barrio Industrial El Cortijo», a 70 m del acceso, en la caletera donde se forma la fila.",
    data: "11 recorridos · ≈ 75 buses/h en punta AM",
    icon: Bus,
  },
  {
    who: "Pasajeros que combinan con el Metro",
    text: "Los Libertadores (Línea 3) está a 333 m: la micro atrapada es parte de su viaje diario.",
    data: "34 recorridos a menos de 700 m",
    icon: TrainFront,
  },
  {
    who: "Camioneros y bodegas",
    text: "El barrio vive de la logística: cada hora detenida es tiempo de un camión y su conductor.",
    data: "$12.954 por hora-camión (MDSF 2026)",
    icon: Truck,
  },
  {
    who: "Obreros de las faenas",
    text: "Trabajan con el tráfico encima. Una obra sin plan los expone más tiempo.",
    data: "1 de cada 5 auxilios en Vespucio Norte, por faenas en la calzada (ago 2026)",
    icon: HardHat,
  },
  {
    who: "Vecinos de Conchalí",
    text: "El Plan Seccional El Cortijo pasa parte del Parque Conchalí a viviendas de interés público: más viajes en el mismo nudo.",
    data: "Plan Seccional El Cortijo (MINVU)",
    icon: Home,
  },
];

/* ESCENARIO · ROLES: el jurado no evalúa desde afuera; cada uno se sienta en una silla real del nudo. */
const ROLES: { who: string; pain: string; pick: string; icon: LucideIcon }[] = [
  {
    who: "Jefe de proyectos · nodo Vespucio–El Cortijo",
    pain: "Responde por presupuesto y plazo. Paga la mitigación del IMIV (Ley 20.958): quiere la obra que cumpla al menor costo.",
    pick: "En el QR elige «Menos plata»",
    icon: Building2,
  },
  {
    who: "Gerencia de la concesionaria",
    pain: "Si la troncal se tranca, pierde nivel de servicio y TAG: ≈ 870 MM CLP al año en juego.",
    pick: "En el QR elige «Menos taco»",
    icon: Waypoints,
  },
  {
    who: "Administración de la obra",
    pain: "Ocho meses de faena con tránsito vivo: micros, camiones y obreros en la calzada.",
    pick: "En el QR elige «Menos molestia en la obra»",
    icon: HardHat,
  },
  {
    who: "MOP · Seremi de Transportes",
    pain: "Aprueba o rechaza. Su regla: ninguna obra puede mudar el taco a la calle de al lado.",
    pick: "El gemelo descarta 96 de 192 por esa regla",
    icon: Landmark,
  },
];

function Roles() {
  return (
    <Slide id="roles">
      <Eyebrow>Por tres minutos</Eyebrow>
      <Title>
        Ustedes no son jurado. <span className="text-indigoBrand-light">Son los dueños del nudo.</span>
      </Title>
      <Body>Cada uno se sienta en una silla real de El Cortijo. Al final, deciden con su celular.</Body>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r, i) => {
          const Icon = r.icon;
          return (
            <BlurFade key={r.who} delay={0.06 * i} className="h-full">
              <SpotlightCard className="flex h-full flex-col p-5">
                <Icon className="h-6 w-6 text-indigoBrand-light" />
                <p className="mt-3 text-lg font-semibold leading-snug text-ink">{r.who}</p>
                <p className="mt-2 text-sm leading-snug text-ink-body">{r.pain}</p>
                <p className="mt-auto pt-4 font-mono text-[11px] uppercase leading-snug tracking-[0.12em] text-[var(--amber)]">{r.pick}</p>
              </SpotlightCard>
            </BlurFade>
          );
        })}
      </div>
      <Source>Roles ilustrativos · TAG: gemelo, preset 1 (−866,7 MM CLP/año) · IMIV: Ley 20.958 / DS 30 · regla de no traslado: 96 de 192 combinaciones descartadas</Source>
    </Slide>
  );
}

function Atrapados() {
  return (
    <Slide id="atrapados">
      <Eyebrow>El Cortijo · Conchalí</Eyebrow>
      <Title>
        El taco de El Cortijo lo paga <span className="text-indigoBrand-light">gente que trabaja.</span>
      </Title>
      <Body>Vespucio Norte con El Cortijo, Conchalí. Aquí corre todo el gemelo.</Body>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {ATRAPADOS.map((a, i) => {
          const Icon = a.icon;
          return (
            <BlurFade key={a.who} delay={0.05 * i} className="h-full">
              <SpotlightCard className="flex h-full flex-col p-4">
                <Icon className="h-5 w-5 text-indigoBrand-light" />
                <p className="mt-3 text-[15px] font-semibold leading-snug text-ink">{a.who}</p>
                <p className="mt-2 text-sm leading-snug text-ink-body">{a.text}</p>
                <p className="mt-auto pt-4 font-mono text-[11px] leading-snug text-[var(--amber)]">{a.data}</p>
              </SpotlightCard>
            </BlurFade>
          );
        })}
      </div>
      <Source>
        Fuentes: Red Movilidad (DTPM) vía Croma, paraderos PB503 y PB519, salidas programadas 07:00–09:00 · díptico MOP Vespucio Norte ago 2026 · MDSF
        Precios Sociales 2026 · MINVU, Plan Seccional El Cortijo
      </Source>
    </Slide>
  );
}

/* ESCENARIO · DEMO EN VIVO: grabación del flujo del juez (celular + gemelo) + QR. */
/** Reproduce la grabación desde 0 cada vez que la slide entra en pantalla (Nahum la narra en vivo). */
function DemoVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio > 0.5) {
          v.currentTime = 0;
          v.play().catch(() => {});
        } else if (!e.isIntersecting) {
          v.pause();
        }
      },
      { threshold: [0, 0.5] },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      src="/presentacion/demo_celu.mp4"
      poster="/presentacion/demo_celu_poster.jpg"
      muted
      playsInline
      controls
      preload="auto"
      className="aspect-video w-full rounded-2xl border border-hairline-mid bg-black object-contain"
    />
  );
}

function DemoEnVivo() {
  return (
    <Slide id="demo-en-vivo">
      <Eyebrow>Demo en vivo · de principio a fin</Eyebrow>
      <Title>
        Pruébenlo ustedes: <span className="text-indigoBrand-light">nudocero.vercel.app</span>
      </Title>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_220px]">
        <BlurFade>
          <figure>
            <DemoVideo />
            <figcaption className="mt-3 grid gap-2 font-mono text-[11px] uppercase leading-snug tracking-[0.14em] text-ink-body sm:grid-cols-4">
              <span><span className="text-indigoBrand-light">1 ·</span> El juez escanea el QR</span>
              <span><span className="text-indigoBrand-light">2 ·</span> Elige qué le importa y aplica</span>
              <span><span className="text-indigoBrand-light">3 ·</span> 192 combinaciones: fuera las que mueven el taco</span>
              <span><span className="text-indigoBrand-light">4 ·</span> ¿Y para la gente? → WhatsApp</span>
            </figcaption>
          </figure>
        </BlurFade>
        <BlurFade delay={0.25}>
          <a
            href="https://nudocero.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="block rounded-2xl border border-[var(--indigo)] bg-[color-mix(in_srgb,var(--indigo)_12%,var(--side-lane))] p-4 text-center outline-none transition-colors hover:border-[var(--indigo-light)] focus-visible:ring-2 focus-visible:ring-[var(--indigo-light)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/presentacion/qr_demo.svg" alt="QR a nudocero.vercel.app" className="mx-auto w-full max-w-[170px] rounded-lg bg-white p-2" />
            <p className="mt-3 font-mono text-xs uppercase tracking-[0.18em] text-ink">Abrir el gemelo ↗</p>
            <p className="mt-1 text-xs leading-snug text-ink-body">Izquierda: el celular del juez. Derecha: el gemelo reaccionando en vivo.</p>
          </a>
        </BlurFade>
      </div>
      <Source>Grabación real de nudocero.vercel.app en producción (celular del juez + pantalla), misma demanda en las 4 fases · sin cortes, 38 s</Source>
    </Slide>
  );
}

/* ESCENARIO · 07 · PARA LA GENTE (y cualquier nudo). Cifras del gemelo, preset 3 (y preset 1 para el TAG). */
function ImpactoEscenario() {
  return (
    <Slide id="impacto" className="border-y border-hairline">
      <Eyebrow>Impacto social</Eyebrow>
      <Title>¿Qué cambia para la gente?</Title>
      <Body>Durante los 8 meses de obra, en cada cruce del nudo, según el gemelo y con la misma demanda.</Body>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <StatCard
          value={
            <>
              133 <span className="text-ink-muted">→</span> 9 s
            </>
          }
          unit="extra por vehículo y por viaje"
          label="2 min 13 s sin plan vs 9 s con Plan de Refuerzo (demora 182,3 s y 57,8 s, contra 49,1 s hoy)"
          tone="green"
        />
        <StatCard
          value={
            <>
              ≈ <N v={470} /> mil
            </>
          }
          unit="horas-persona ahorradas"
          label="481.796 − 12.096 durante la obra: casi 59 mil jornadas de trabajo de 8 horas"
          tone="indigo"
          delay={0.1}
        />
        <StatCard
          value={
            <>
              $<N v={12954} />
            </>
          }
          unit="por hora de camión detenido"
          label="precio social del tiempo de un camión (MDSF, Precios Sociales 2026). La logística también gana"
          delay={0.2}
        />
      </div>
      <BlurFade delay={0.25} className="mt-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-indigoBrand-light">Concesionaria</p>
            <p className="mt-2 text-base leading-relaxed text-ink-body">
              Evita perder <span className="text-ink">≈ 870 MM CLP al año</span> en peaje TAG que le costaría el acceso sin pista de desaceleración.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--indigo)] bg-[color-mix(in_srgb,var(--indigo)_12%,var(--side-lane))] p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-indigoBrand-light">Cualquier nudo</p>
            <p className="mt-2 text-base leading-relaxed text-ink-body">
              El Cortijo es solo el piloto. El motor, las 4 fases, el optimizador y la auditoría no dependen del lugar:{" "}
              <span className="text-ink">12 nudos de Santiago ya mapeados.</span>
            </p>
          </div>
        </div>
      </BlurFade>
      <Source>
        Fuentes: gemelo nud0 (preset 3, semilla 42; TAG: preset 1) · horas-persona = horas de vehículo × ocupación · MDSF Precios Sociales 2026 vía Croma · docs/OTROS_NUDOS.md
      </Source>
    </Slide>
  );
}

/* 12 · EN LA MESA */
const PIECES: { name: string; text: string; icon: LucideIcon }[] = [
  { name: "Motor CTM propio", text: "Python/NumPy sobre OpenStreetMap", icon: Cpu },
  { name: "QR en vivo", text: "El juez prioriza taco, plata o molestia en obra", icon: QrCode },
  { name: "Velum", text: "Propone planes y narra solo con cifras del gemelo", icon: Bot },
  { name: "Mistral", text: "Preguntas en lenguaje natural con red de seguridad", icon: Sparkles },
  { name: "ElevenLabs", text: "Resumen en voz chilena (15 s)", icon: Volume2 },
  { name: "Kapso", text: "Cierre directo a WhatsApp con nota de voz", icon: MessageSquare },
  { name: "Croma", text: "Datos públicos verificados: MOP, MDSF, Red, BCN", icon: Scale },
];

function Mesa() {
  return (
    <Slide id="mesa" inner="max-w-none px-0 sm:px-0 md:pr-0">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 md:pr-20">
        <Eyebrow>En la mesa</Eyebrow>
        <Title>El juez decide en su celular.</Title>
        <Body>Escanea el QR, elige qué le importa más y el gemelo responde con lo ya simulado. La decisión llega a su WhatsApp.</Body>
      </div>
      <BlurFade delay={0.2} className="mt-10">
        <LogoMarquee
          label="Tecnología y sponsors"
          speed={30}
          items={[
            { id: "ctm", label: "Motor CTM" },
            { id: "osm", label: "OpenStreetMap" },
            { id: "numpy", label: "Python · NumPy" },
            { id: "velum", label: "Velum" },
            { id: "mistral", label: "Mistral" },
            { id: "eleven", label: "ElevenLabs" },
            { id: "kapso", label: "Kapso" },
            { id: "croma", label: "Croma" },
            { id: "patagonica", label: "Patagónica · Track 02" },
          ]}
        />
      </BlurFade>
      <div className="mx-auto mt-10 max-w-6xl px-4 sm:px-8 md:pr-20">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIECES.map((p, i) => {
            const Icon = p.icon;
            return (
              <BlurFade key={p.name} delay={0.05 * i} className="h-full">
                <SpotlightCard className="h-full p-4">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-indigoBrand-light" />
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-indigoBrand-light">{p.name}</p>
                  </div>
                  <p className="mt-2 text-sm leading-snug text-ink-body">{p.text}</p>
                </SpotlightCard>
              </BlurFade>
            );
          })}
          <BlurFade delay={0.4} className="h-full">
            <div className="flex h-full items-center rounded-2xl border border-dashed border-hairline-strong p-4">
              <p className="text-sm leading-snug text-ink-body">
                <span className="text-ink">El LLM no pone cifras propias:</span> si inventa una o tarda más de 6 s, sale la plantilla determinista.
              </p>
            </div>
          </BlurFade>
        </div>
      </div>
    </Slide>
  );
}

/* ESCENARIO · NEGOCIO: hipótesis de modelo + guiño al Holding Patagónica (líneas tomadas de su pendón en el evento). */
const HOLDING: { name: string; area: string; icon: LucideIcon; ours?: boolean }[] = [
  { name: "Eigenify", area: "Inteligencia artificial", icon: Sparkles },
  { name: "DKo Home", area: "Muebles y decoración", icon: Home },
  { name: "iEnergía", area: "Energía", icon: Zap },
  { name: "nud0", area: "Movilidad", icon: Waypoints, ours: true },
];

function NegocioPatagonica() {
  return (
    <Slide id="negocio">
      <Eyebrow>Modelo de negocio · hipótesis</Eyebrow>
      <Title>
        Holding Patagónica: IA, hogar y energía. <span className="text-indigoBrand-light">Les falta la movilidad.</span>
      </Title>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HOLDING.map((h, i) => {
          const Icon = h.icon;
          return (
            <BlurFade key={h.name} delay={0.06 * i} className="h-full">
              <div
                className={cn(
                  "flex h-full items-center gap-3 rounded-2xl border p-4",
                  h.ours
                    ? "border-dashed border-[var(--indigo-light)] bg-[color-mix(in_srgb,var(--indigo)_16%,var(--side-lane))]"
                    : "border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)]",
                )}
              >
                <Icon className={cn("h-6 w-6 shrink-0", h.ours ? "text-indigoBrand-light" : "text-ink-muted")} />
                <div>
                  <p className={cn("text-lg font-semibold leading-tight", h.ours ? "text-indigoBrand-light" : "text-ink")}>{h.name}</p>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">{h.area}</p>
                </div>
              </div>
            </BlurFade>
          );
        })}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {[
          { k: "Quién paga", v: "El desarrollador que debe mitigar (IMIV, Ley 20.958) y la concesionaria que cuida su TAG: ≈ 870 MM CLP al año en juego." },
          { k: "Cómo cobra", v: "Por nudo evaluado o por suscripción. El precio lo validamos con Patagónica, nuestro primer cliente natural." },
          { k: "Dónde crece", v: "12 nudos en Santiago ya mapeados. El mismo motor sirve en cualquier región: compromiso regional." },
        ].map((b, i) => (
          <BlurFade key={b.k} delay={0.25 + 0.06 * i} className="h-full">
            <SpotlightCard className="h-full p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--amber)]">{b.k}</p>
              <p className="mt-2 text-sm leading-snug text-ink-body">{b.v}</p>
            </SpotlightCard>
          </BlurFade>
        ))}
      </div>
      <Source>Líneas del Holding Patagónica según su pendón en Hack Infra Futuro 2026 · modelo de negocio: hipótesis, precio por validar · TAG: gemelo, preset 1</Source>
    </Slide>
  );
}

/* 13 · GRACIAS */
function Gracias() {
  return (
    <section id="gracias" data-slide className="relative flex min-h-screen scroll-mt-16 flex-col items-center justify-center overflow-hidden py-24">
      <div className="w-full max-w-[1280px] px-4 sm:px-8 md:pr-20">
        <GraciasMosaic credits="nud0 · Hack Infra Futuro 2026 · Track 02 · Patagónica" />
        <BlurFade delay={0.6}>
          <p className="mt-10 text-center text-[clamp(1.2rem,2.4vw,2rem)] tracking-[-0.02em] text-ink">
            No improvises ante el nudo.{" "}
            <em className="italic text-indigoBrand-light" style={SERIF}>
              Proyecta el desenlace.
            </em>
          </p>
        </BlurFade>
        <BlurFade delay={0.75} yOffset={6}>
          <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.32em] text-ink-muted sm:text-xs">{TEAM}</p>
        </BlurFade>
      </div>
    </section>
  );
}
