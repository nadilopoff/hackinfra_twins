"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, Check, X } from "lucide-react";
import { BlurFade } from "./ui/BlurFade";
import { SpotlightCard } from "./ui/SpotlightCard";
import { Body, Eyebrow, N, Slide, Source, StatCard, Title } from "./primitives";
import { cn } from "./cn";

/* Fuentes: hechos verificados (DS 30 MTT, decretos MOP en bcn.cl, prensa con link). No agregar cifras sin fuente. */

type Ref = { label: string; href?: string };

function Refs({ refs, className }: { refs: Ref[]; className?: string }) {
  return (
    <p className={cn("mt-3 break-words font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-ink-muted", className)}>
      {refs.map((r, i) => (
        <span key={r.label}>
          {i > 0 ? " · " : ""}
          {r.href ? (
            <a href={r.href} target="_blank" rel="noreferrer" className="underline decoration-hairline-strong underline-offset-2 hover:text-ink-body">
              {r.label}
            </a>
          ) : (
            r.label
          )}
        </span>
      ))}
    </p>
  );
}

const BCN = (id: string) => `https://www.bcn.cl/leychile/navegar?idNorma=${id}`;

/* ─────────────────────────── HOY VS CON NUD0 ─────────────────────────── */

const TODAY: { step: string; who: string; duration: string; refs: Ref[] }[] = [
  {
    step: "El titular encarga el IMIV a una consultora inscrita",
    who: "Desarrollador y consultora del Registro IMIV (DS 47/2020 MTT). Modelan con TRANSYT, Synchro o Saturn: un escenario estático, sin la fase de obra.",
    duration: "IMIV Intermedio: 45 a 60 días corridos (Bimodal). Intermedio y Mayor: «varios meses» (ITM). Plazos que publican las consultoras.",
    refs: [
      { label: "bimodal.cl", href: "https://bimodal.cl/servicios/imiv/" },
      { label: "consultoresitm.cl", href: "https://www.consultoresitm.cl/imiv/" },
      { label: "norun.cl", href: "https://www.norun.cl/modelacion-imiv.html" },
    ],
  },
  {
    step: "Revisión del IMIV Intermedio o Mayor",
    who: "SEREMITT RM, con consulta a la DOM, Tránsito municipal, UOCT, Vialidad y SERVIU.",
    duration: "Hasta 60 días corridos (art. 4.3.1). Si se corrige: 30 días más (art. 4.3.3).",
    refs: [{ label: "DS 30 MTT · bcn.cl", href: BCN("1131679") }],
  },
  {
    step: "Si toca una autopista concesionada: decreto MOP",
    who: "Inspector Fiscal, DGC-MOP, Ministro de Obras Públicas y Contraloría (toma de razón).",
    duration: "DS 270 (Vespucio Norte): unos 8 meses del oficio a la publicación. DS 127 (Vespucio Norte, Huechuraba): unos 8 años.",
    refs: [
      { label: "DS 270 · bcn.cl", href: BCN("1102702") },
      { label: "DS 127 · bcn.cl", href: BCN("1207653") },
    ],
  },
  {
    step: "El privado paga la mitigación a la concesionaria",
    who: "Desarrollador (paga), concesionaria (diseña y construye), SEREMITT (RCA vial) y MOP (decreto). Sin licitación nueva.",
    duration: "Walmart / Autopista Central (DS 133): unos 5 años y 2 meses del oficio de la SEREMITT (2015) a la publicación del decreto (2020). Pago único de UF 98.483,02.",
    refs: [{ label: "DS 133 · bcn.cl", href: BCN("1146557") }, { label: "Contraloría OF144352N26 vía Croma" }],
  },
  {
    step: "La obra: cierres de pistas y desvíos",
    who: "Concesionaria o contratista. El IMIV evalúa la situación con proyecto terminado; nadie cuantifica este costo.",
    duration: "AVO I (2019): viajes Huechuraba–Vitacura de 15 a 45 minutos. AVO II: desvío en Vespucio Sur por 58 meses.",
    refs: [
      {
        label: "Chilevisión 2019",
        href: "https://www.chilevision.cl/noticias/reportajes/cronicas/tienen-para-rato-obras-en-vespucio-oriente-triplican-tiempos-de-viajes-y-se-extenderan-hasta-2022/",
      },
      { label: "concesiones.mop.gob.cl", href: "https://concesiones.mop.gob.cl/a-partir-del-4-de-febrero-se-implementara-desvio-en-vespucio-sur-en-la-comuna-de-penalolen/" },
    ],
  },
];

const NUD0_STEPS: { title: string; text: string }[] = [
  { title: "Red y demanda", text: "Red de OpenStreetMap (23 arcos) y la misma demanda para todas las alternativas." },
  { title: "192 combinaciones", text: "El motor de tráfico propio las corre en las 4 fases. Cada comparación tarda ~250 ms." },
  { title: "Veredicto anti-traslado", text: "Arco por arco: 96 de las 192 mueven el taco a otra calle y quedan fuera." },
  { title: "Ficha y WhatsApp", text: "Ficha con supuestos y fuentes, y la respuesta al celular con nota de voz." },
];

const CASES: { tag: string; title: string; text: string; refs: Ref[]; tone: "vermilion" | "amber" }[] = [
  {
    tag: "Vitacura · 2024–2025",
    title: "Cenco Malls: IMIV invalidado",
    text: "El municipio, con una revisión del DICTUC, acusó que la modelación carecía de datos de calibración y validación. La SEREMITT invalidó el IMIV 16 meses después de aprobarlo y Cenco no siguió con el proyecto (US$ 125 millones).",
    refs: [
      {
        label: "La Tercera",
        href: "https://www.latercera.com/pulso/noticia/municipio-acusa-irregularidades-en-informe-vial-de-proyecto-de-mall-de-cencosud-en-vitacura/KOOGMCYNUNGDJJBYDROXJIM6C4/",
      },
      { label: "Cencosud", href: "https://www.cencosud.com/centro-de-medios/inversionistas/cenco-malls-proyecto-centro-comercial-vitacura" },
    ],
    tone: "vermilion",
  },
  {
    tag: "Colina · nov 2026",
    title: "Cruce Chicureo: la fila se repartió",
    text: "A una semana del nuevo semáforo de la mitigación del mall, «el cruce semaforizado continúa concentrando congestión», con filas desde Laguna Piedra Roja hasta la rotonda.",
    refs: [{ label: "chicureohoy.cl", href: "https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/" }],
    tone: "amber",
  },
  {
    tag: "Vespucio Oriente · 2019",
    title: "AVO I: el costo de construir",
    text: "«En un viaje que normalmente me demoro 15 minutos, hoy lo hago en 45 minutos». Las obras tenían término previsto para abril de 2022.",
    refs: [
      {
        label: "Chilevisión",
        href: "https://www.chilevision.cl/noticias/reportajes/cronicas/tienen-para-rato-obras-en-vespucio-oriente-triplican-tiempos-de-viajes-y-se-extenderan-hasta-2022/",
      },
    ],
    tone: "vermilion",
  },
];

export function HoyVsNud0() {
  return (
    <Slide id="hoy">
      <Eyebrow>Cómo se decide hoy</Eyebrow>
      <Title>
        Hoy, meses o años para decidir. <span className="text-indigoBrand-light">Con nud0, antes del estudio, una primera respuesta en minutos.</span>
      </Title>
      <Body>
        Una mitigación vial pasa por estudio, revisión y, si toca una autopista concesionada, un decreto. Nadie mide lo que cuesta la obra mientras
        se construye. nud0 no acorta el trámite: llega antes, para que el estudio y la decisión partan por la alternativa correcta.
      </Body>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.24em] text-vermilion">Hoy</p>
          <ol className="relative space-y-3 border-l border-hairline-mid pl-5">
            {TODAY.map((t, i) => (
              <BlurFade as="li" key={t.step} delay={0.05 * i} className="relative">
                <span className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-[var(--canvas)] bg-vermilion" aria-hidden="true" />
                <div className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-4 sm:p-5">
                  <p className="text-base font-semibold tracking-[-0.01em] text-ink">
                    <span className="mr-2 font-mono text-xs text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                    {t.step}
                  </p>
                  <p className="mt-1.5 text-sm leading-snug text-ink-body">{t.who}</p>
                  <p className="mt-2 text-sm leading-snug text-ink">{t.duration}</p>
                  <Refs refs={t.refs} className="mt-2" />
                </div>
              </BlurFade>
            ))}
          </ol>
          <BlurFade delay={0.3}>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl border border-[color-mix(in_srgb,var(--vermilion)_35%,transparent)] p-4">
              <span className="font-mono text-xl tabular-nums text-vermilion">≈ 5 años y 2 meses</span>
              <span className="text-sm text-ink-body">del oficio de la SEREMITT a la publicación del decreto en el caso Walmart / Autopista Central (DS 133)</span>
            </div>
          </BlurFade>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.24em] text-indigoBrand-light">Con nud0</p>
          <BlurFade delay={0.15}>
            <SpotlightCard className="border-[color-mix(in_srgb,var(--indigo)_45%,transparent)] p-5 sm:p-6">
              <ol className="space-y-4">
                {NUD0_STEPS.map((s, i) => (
                  <li key={s.title} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--indigo)_25%,transparent)] font-mono text-xs text-indigoBrand-light">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{s.title}</p>
                      <p className="text-sm leading-snug text-ink-body">{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 border-t border-hairline pt-4">
                <p className="font-mono text-xl tabular-nums text-greenSignal">minutos</p>
                <p className="text-sm text-ink-body">para la primera respuesta, antes de pagar meses de consultoría</p>
              </div>
            </SpotlightCard>
          </BlurFade>
          <BlurFade delay={0.25}>
            <p className="mt-4 rounded-2xl border border-dashed border-hairline-strong p-4 text-sm leading-snug text-ink-body">
              <span className="text-ink">No reemplaza el IMIV ni la revisión.</span> Llega antes, para que la mitigación que se propone no traslade la
              fila. Igual que un IMIV, necesita aforos reales para calibrar.
            </p>
          </BlurFade>
        </div>
      </div>

      <p className="mb-4 mt-12 font-mono text-[11px] uppercase tracking-[0.24em] text-ink-muted">Pasó en Chile</p>
      <div className="grid gap-3 md:grid-cols-3">
        {CASES.map((c, i) => (
          <BlurFade key={c.title} delay={0.06 * i} className="h-full">
            <SpotlightCard className="h-full p-5" color={c.tone === "amber" ? "rgba(232,170,44,0.14)" : "rgba(232,69,44,0.14)"}>
              <p className={cn("font-mono text-[10px] uppercase tracking-[0.2em]", c.tone === "amber" ? "text-amberSignal" : "text-vermilion")}>{c.tag}</p>
              <h3 className="mt-2 text-lg font-semibold tracking-[-0.015em] text-ink">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-body">{c.text}</p>
              <Refs refs={c.refs} />
            </SpotlightCard>
          </BlurFade>
        ))}
      </div>
      <Source>Fuentes: DS 30 MTT (Reglamento IMIV, Ley 20.958) · decretos MOP 127, 133 y 270 en bcn.cl · prensa con link · leídos vía Croma</Source>
    </Slide>
  );
}

/* ─────────────────────────── QUIÉN LO USA ─────────────────────────── */

const USERS: { who: string; role: string; decision: string; help: string; refs: Ref[] }[] = [
  {
    who: "Revisor de IMIV",
    role: "SEREMITT RM",
    decision: "Aprobar, observar o rechazar la mitigación en 60 días corridos (30 si se corrige).",
    help: "Prueba en minutos si la mitigación traslada la fila a otro arco, con la misma demanda y los supuestos a la vista. Observa con fundamento antes de aprobar.",
    refs: [{ label: "DS 30 art. 4.3.1 y 4.3.3", href: BCN("1131679") }],
  },
  {
    who: "UOCT",
    role: "Órgano consultado y operador de semáforos",
    decision: "Pronunciarse en la consulta del IMIV (30 días corridos; 15 si es el informe corregido) y programar los semáforos de contingencia en la obra.",
    help: "Muestra qué refuerzo baja más las horas-persona perdidas en la obra. Recomienda, no controla, como Green Light.",
    refs: [{ label: "DS 30 art. 4.3.1 y 4.3.3", href: BCN("1131679") }],
  },
  {
    who: "Concesionaria Vespucio Norte",
    role: "Contrato desde 2003, 30 años · 12,4% pesados",
    decision: "Aceptar o condicionar un acceso nuevo a la troncal y planificar faenas sin degradar el servicio.",
    help: "Detecta la trampa del acceso sin pista de desaceleración (troncal de 25 a 290 s en el gemelo) y compara faena diurna, nocturna o con refuerzo.",
    refs: [{ label: "Díptico VNE 2026-08 · MOP", href: "https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf" }],
  },
  {
    who: "Desarrollador",
    role: "Patagónica Holding · mall abierto de US$ 25,2 M",
    decision: "Qué paquete de mitigación proponer en su IMIV y en qué orden construirlo.",
    help: "Antes de pagar meses de consultoría, ve qué medidas no trasladan el taco (la bahía de camiones primero) y cuánto cuesta cada secuencia en obra.",
    refs: [
      { label: "Diario Financiero", href: "https://www.df.cl/regiones/magallanes/holding-patagonica-de-magallanes-proyecta-invertir-us-25-millones-para" },
      { label: "elcortijo.cl", href: "https://elcortijo.cl/nosotros/" },
    ],
  },
  {
    who: "Municipalidad de Conchalí",
    role: "DOM y Dirección de Tránsito",
    decision: "Opinar en el IMIV y planificar el sector con el Plan Seccional El Cortijo, que dice que el flujo «supera su capacidad».",
    help: "Muestra si la obra o el acceso carga las calles locales (caleteras y 11 recorridos de bus frente al nudo), en lenguaje simple y con fuentes.",
    refs: [{ label: "Plan Seccional · MMA", href: "https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf" }],
  },
  {
    who: "Inspector Fiscal",
    role: "DGC-MOP",
    decision: "Oficiar la modificación del contrato por decreto (DS 270: unos 8 meses) y fiscalizar la obra.",
    help: "Entrega una ficha comparable de alternativas y secuencias, con el costo en obra en horas-persona y los precedentes legales.",
    refs: [
      { label: "DS 270", href: BCN("1102702") },
      { label: "DS 133", href: BCN("1146557") },
    ],
  },
];

export function QuienLoUsa() {
  return (
    <Slide id="usuarios">
      <Eyebrow>Quién lo usa</Eyebrow>
      <Title>
        Seis decisiones reales, <span className="text-indigoBrand-light">con plazo legal.</span>
      </Title>
      <Body>Cada actor del trámite tiene una pregunta que hoy contesta sin ver la fila completa ni la fase de obra.</Body>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {USERS.map((u, i) => (
          <BlurFade key={u.who} delay={0.05 * i} className="h-full">
            <SpotlightCard className="h-full p-5">
              <div className="flex h-full flex-col">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">{u.role}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-[-0.015em] text-ink">{u.who}</h3>
                <p className="mt-3 text-sm leading-snug text-ink">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-amberSignal">Decide · </span>
                  {u.decision}
                </p>
                <p className="mt-2 text-sm leading-snug text-ink-body">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-indigoBrand-light">nud0 · </span>
                  {u.help}
                </p>
                <div className="mt-auto">
                  <Refs refs={u.refs} />
                </div>
              </div>
            </SpotlightCard>
          </BlurFade>
        ))}
      </div>
      <BlurFade delay={0.3} className="mt-6">
        <div className="grid gap-4 rounded-2xl border border-[color-mix(in_srgb,var(--green)_40%,transparent)] bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-5 sm:p-6 md:grid-cols-[auto_1fr] md:items-center md:gap-8">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-greenSignal">Quién paga</p>
            <p className="mt-2 font-mono text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
              UF <N v={98483} />
            </p>
          </div>
          <p className="text-sm leading-relaxed text-ink-body sm:text-base">
            La mitigación la paga el titular del proyecto. Precedente: Walmart pagó a Autopista Central un monto único de UF 98.483,02 por la obra
            ordenada en el DS 133, sin licitación nueva. Quien paga el estudio (el titular y su consultora) y quien lo revisa (SEREMITT, UOCT y
            municipio) son quienes ganan con una primera respuesta en minutos.
          </p>
        </div>
      </BlurFade>
      <Source>Fuentes: DS 30 MTT · DS 133, 270 MOP (bcn.cl) · Díptico VNE 2026-08 (MOP) · Diario Financiero · Plan Seccional El Cortijo (MMA)</Source>
    </Slide>
  );
}

/* ─────────────────────────── POR QUÉ NO BASTA LO QUE EXISTE ─────────────────────────── */

const TOOLS: { tool: string; better: string; missing: string; effort: string; refs: Ref[]; complement?: boolean }[] = [
  {
    tool: "Aimsun Next",
    better: "Macro, meso y micro, con calibración y validación formales. Estándar para estudios de alto detalle.",
    missing: "Horas-persona por fase de obra, comparar secuencias y un veredicto anti-traslado: lo arma un modelador, escenario por escenario.",
    effort: "€2.000 a €7.500 por puesto al año",
    refs: [{ label: "aimsun.com", href: "https://www.aimsun.com/aimsun-next-editions-prices/" }],
  },
  {
    tool: "PTV Vissim / Visum",
    better: "Microsimulación multimodal vehículo a vehículo, seguridad vial (TTC, PET) y planificación de red.",
    missing: "El costo de la obra mientras se construye, la secuencia óptima ni el barrido anti-traslado de cientos de combinaciones.",
    effort: "Licencia cotizada · modelador y aforos",
    refs: [{ label: "ptvgroup.com", href: "https://www.ptvgroup.com/en-us/node/2549" }],
  },
  {
    tool: "Eclipse SUMO",
    better: "Microsimulación abierta a gran escala, con importación desde OSM y control en vivo (TraCI).",
    missing: "Fases de obra, índice de beneficio acumulado, optimizador de secuencias y ficha en español para el revisor.",
    effort: "Gratis · hay que armar red, demanda y KPIs",
    refs: [{ label: "sumo.dlr.de", href: "https://sumo.dlr.de/docs/SUMO_at_a_Glance.html" }],
  },
  {
    tool: "TransModeler",
    better: "Simulación micro y meso con soporte comercial y optimización semafórica.",
    missing: "Mismo vacío de la microsimulación: no mide la obra fase por fase ni recomienda una secuencia.",
    effort: "Desde US$ 6.000 al año",
    refs: [{ label: "caliper.com", href: "https://www.caliper.com/TransModeler/pricing.htm" }],
  },
  {
    tool: "TRANSYT · Synchro · Saturn",
    better: "Son el estándar que aceptan la SEREMITT y la UOCT en los IMIV.",
    missing: "No muestran filas que se devuelven entre arcos ni la fase de obra. En Cenco, la falta de calibración terminó en invalidación.",
    effort: "IMIV Intermedio: 45 a 60 días de elaboración",
    refs: [{ label: "norun.cl", href: "https://www.norun.cl/modelacion-imiv.html" }],
  },
  {
    tool: "Google Green Light",
    better: "Afina semáforos existentes con datos reales a escala ciudad. En Santiago, con la UOCT.",
    missing: "No evalúa obras físicas, ni el costo de construir, ni secuencias. Es complemento: nud0 decide qué construir; Green Light afina después.",
    effort: "Sin hardware · convenio con Google",
    refs: [{ label: "sites.research.google", href: "https://sites.research.google/greenlight/" }],
    complement: true,
  },
];

const ONLY_NUD0 = [
  "Horas-persona perdidas en cada fase de obra, con la misma demanda",
  "Qué obra va primero: compara secuencias, no solo proyectos terminados",
  "Veredicto anti-traslado arco por arco sobre 192 combinaciones",
  "Ficha en español con cada supuesto y su fuente legal (DS 30, decretos MOP)",
];

const NOT_YET = [
  "Microsimulación vehículo a vehículo y seguridad vial",
  "Calibración con aforos reales: la demanda es supuesta, lista para reemplazar",
];

export function PorQueNoBasta() {
  return (
    <Slide id="existe">
      <Eyebrow>Por qué no basta lo que existe</Eyebrow>
      <Title>
        Las herramientas simulan. <span className="text-indigoBrand-light">nud0 decide la secuencia.</span>
      </Title>
      <Body>Comparación honesta: lo que ellas hacen mejor y lo que nadie trae de fábrica.</Body>

      <BlurFade delay={0.2} className="mt-10">
        <div className="overflow-hidden rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)]">
          <div className="hidden grid-cols-[11rem_1fr_1fr_11rem] gap-5 border-b border-hairline-mid px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted lg:grid">
            <span>Herramienta</span>
            <span>Hace mejor</span>
            <span>No trae de fábrica</span>
            <span>Esfuerzo típico</span>
          </div>
          <ul>
            {TOOLS.map((t) => (
              <li
                key={t.tool}
                className="grid gap-2 border-b border-hairline px-5 py-4 last:border-b-0 lg:grid-cols-[11rem_1fr_1fr_11rem] lg:gap-5"
              >
                <div>
                  <p className="font-semibold text-ink">{t.tool}</p>
                  {t.complement ? (
                    <span className="mt-1 inline-block rounded-full border border-[color-mix(in_srgb,var(--green)_40%,transparent)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-greenSignal">
                      Complemento
                    </span>
                  ) : null}
                </div>
                <p className="text-sm leading-snug text-ink-body">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-greenSignal lg:hidden">Hace mejor · </span>
                  {t.better}
                </p>
                <p className="text-sm leading-snug text-ink-body">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion lg:hidden">No trae · </span>
                  {t.missing}
                </p>
                <div>
                  <p className="font-mono text-xs leading-snug text-ink">{t.effort}</p>
                  <Refs refs={t.refs} className="mt-1" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </BlurFade>

      <div className="mt-6 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <BlurFade delay={0.25} className="h-full">
          <SpotlightCard className="h-full border-[color-mix(in_srgb,var(--indigo)_45%,transparent)] p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-indigoBrand-light">Solo nud0</p>
            <ul className="mt-3 space-y-2">
              {ONLY_NUD0.map((s) => (
                <li key={s} className="flex gap-2.5 text-sm leading-snug text-ink">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-greenSignal" />
                  {s}
                </li>
              ))}
            </ul>
          </SpotlightCard>
        </BlurFade>
        <BlurFade delay={0.3} className="h-full">
          <div className="h-full rounded-2xl border border-dashed border-hairline-strong p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-ink-muted">Lo que nud0 todavía no hace</p>
            <ul className="mt-3 space-y-2">
              {NOT_YET.map((s) => (
                <li key={s} className="flex gap-2.5 text-sm leading-snug text-ink-body">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </BlurFade>
      </div>
      <Source>Fuentes: precios y manuales públicos de cada herramienta · FHWA (calibración de microsimulación) · consultoras IMIV · Google Research</Source>
    </Slide>
  );
}

/* ─────────────────────────── CÓMO SE SOSTIENE (hipótesis) ─────────────────────────── */
/* Hipótesis de modelo de negocio, NO validada. Sin precios ni tamaño de mercado inventados. */

const PAYERS: { who: string; examples: string; offer: string; why: string; refs: Ref[]; tone: "indigo" | "green" | "ink" }[] = [
  {
    who: "Desarrolladores",
    examples: "Malls, logística, inmobiliarias. Ej.: Patagónica en El Cortijo",
    offer: "Ficha nud0 por nudo, antes de encargar el IMIV",
    why: "Llegar al IMIV con la mitigación correcta. Hoy: IMIV Intermedio de 45 a 60 días de consultora, más hasta 60 días de revisión. En Vitacura el IMIV de Cenco se invalidó; Walmart tardó unos 5 años del oficio al decreto.",
    refs: [
      { label: "bimodal.cl", href: "https://bimodal.cl/servicios/imiv/" },
      { label: "DS 30 art. 4.3.1 · bcn.cl", href: BCN("1131679") },
      { label: "DS 133 · bcn.cl", href: BCN("1146557") },
    ],
    tone: "indigo",
  },
  {
    who: "Concesionarias",
    examples: "Ej.: Vespucio Norte, concesión hasta 2033",
    offer: "Suscripción para evaluar obras y desvíos y monitorear el nivel de servicio",
    why: "Cada obra en la faja cierra pistas, y el MOP ya cobra tarifa de saturación donde el tramo se congestiona (P10, de 8 a 9). Proteger el nivel de servicio es su negocio.",
    refs: [{ label: "Díptico VNE 2026-08 · MOP", href: "https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf" }],
    tone: "indigo",
  },
  {
    who: "Consultoras de tránsito",
    examples: "Las que elaboran IMIV y estudios de tránsito",
    offer: "Licencia de la herramienta: primera respuesta antes de la microsimulación",
    why: "Descartar en minutos las alternativas que mueven el taco y llevar a Aimsun o Vissim solo las que sirven. Referencia: Aimsun Next cuesta €2.000 a €7.500 por puesto al año.",
    refs: [{ label: "aimsun.com", href: "https://www.aimsun.com/aimsun-next-editions-prices/" }],
    tone: "indigo",
  },
  {
    who: "Municipios y MOP",
    examples: "SEREMITT, DOM, Tránsito municipal, UOCT, DGC-MOP",
    offer: "Acceso gratuito o de bajo costo para revisar IMIV",
    why: "No es ingreso: es adopción. Si el revisor usa la misma herramienta, el titular tiene un motivo más para llegar con la ficha, y los datos de cada revisión mejoran el gemelo.",
    refs: [{ label: "DS 30 MTT · bcn.cl", href: BCN("1131679") }],
    tone: "green",
  },
];

export function ComoSeSostiene() {
  return (
    <Slide id="negocio">
      <Eyebrow>Cómo se sostiene</Eyebrow>
      <Title>
        Lo paga quien hoy <span className="text-indigoBrand-light">arriesga el error.</span>
      </Title>
      <Body>
        Hipótesis de modelo de negocio, todavía no validada con clientes: por nudo o por suscripción, según quién decide.
      </Body>
      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        {PAYERS.map((p, i) => (
          <BlurFade key={p.who} delay={0.05 * i} className="h-full">
            <SpotlightCard
              className={cn(
                "h-full p-5",
                p.tone === "green" ? "border-[color-mix(in_srgb,var(--green)_40%,transparent)]" : "border-[color-mix(in_srgb,var(--indigo)_35%,transparent)]",
              )}
            >
              <div className="flex h-full flex-col">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">{p.examples}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-[-0.015em] text-ink">{p.who}</h3>
                <p className="mt-3 text-sm leading-snug text-ink">
                  <span
                    className={cn(
                      "font-mono text-[10px] uppercase tracking-[0.16em]",
                      p.tone === "green" ? "text-greenSignal" : "text-indigoBrand-light",
                    )}
                  >
                    Qué compra ·{" "}
                  </span>
                  {p.offer}
                </p>
                <p className="mt-2 text-sm leading-snug text-ink-body">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-amberSignal">Por qué · </span>
                  {p.why}
                </p>
                <div className="mt-auto">
                  <Refs refs={p.refs} />
                </div>
              </div>
            </SpotlightCard>
          </BlurFade>
        ))}
      </div>
      <BlurFade delay={0.3} className="mt-6">
        <div className="grid gap-4 rounded-2xl border border-[color-mix(in_srgb,var(--indigo)_45%,transparent)] bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-center md:gap-8">
          <p className="text-base leading-relaxed text-ink sm:text-lg">
            «Lo paga quien hoy arriesga el error: el desarrollador que debe mitigar y la concesionaria que protege su nivel de servicio.»
          </p>
          <div className="rounded-xl border border-dashed border-hairline-strong px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">Precio</p>
            <p className="mt-1 text-sm leading-snug text-ink-body">A validar con el primer cliente (Patagónica)</p>
          </div>
        </div>
      </BlurFade>
      <Source>Hipótesis del equipo, no validada · Plazos y casos: DS 30 MTT, DS 133 MOP (bcn.cl), consultoras IMIV, prensa · Precio de referencia: aimsun.com</Source>
    </Slide>
  );
}

/* ─────────────────────────── CÓMO FUNCIONA POR DENTRO ─────────────────────────── */

const PIPELINE: { title: string; detail: string; tone: "ink" | "indigo" | "vermilion" | "green" }[] = [
  { title: "Red OSM", detail: "23 arcos (22 de OpenStreetMap)", tone: "ink" },
  { title: "Motor de tráfico propio", detail: "CTM en NumPy · dt 5 s · autos y camiones (PCE 2,8) · nodo con prioridad y FIFO: filas que se devuelven", tone: "indigo" },
  { title: "4 fases", detail: "Hoy · obra sin plan · obra con refuerzo · terminada, con la misma demanda", tone: "indigo" },
  { title: "Auditoría anti-traslado", detail: "Arco por arco: ¿la fila creció en otra calle?", tone: "vermilion" },
  { title: "Horas-persona", detail: "Vehículos × ocupación (1,4 por auto, 1,0 por camión)", tone: "green" },
];

const TONE_BORDER: Record<string, string> = {
  ink: "border-hairline-strong",
  indigo: "border-[color-mix(in_srgb,var(--indigo)_55%,transparent)]",
  vermilion: "border-[color-mix(in_srgb,var(--vermilion)_45%,transparent)]",
  green: "border-[color-mix(in_srgb,var(--green)_45%,transparent)]",
};

function Box({ title, children, className, tone = "ink" }: { title: string; children: ReactNode; className?: string; tone?: string }) {
  return (
    <div className={cn("rounded-xl border bg-[color-mix(in_srgb,var(--diagram-bg)_85%,transparent)] p-4", TONE_BORDER[tone], className)}>
      <p className="font-semibold tracking-[-0.01em] text-ink">{title}</p>
      <div className="mt-1 text-[13px] leading-snug text-ink-body">{children}</div>
    </div>
  );
}

export function PorDentro() {
  return (
    <Slide id="por-dentro">
      <Eyebrow>Cómo funciona por dentro</Eyebrow>
      <Title>
        Un sistema real, <span className="text-indigoBrand-light">no una capa encima.</span>
      </Title>
      <Body>
        Cada cifra de la demo sale de este motor. El lenguaje natural solo explica: no puede poner números que el motor no calculó.
      </Body>

      <BlurFade delay={0.2} className="mt-10">
        <figure
          aria-label="Arquitectura de nud0: red OSM, motor de tráfico, cuatro fases, auditoría y horas-persona; encima el optimizador y la capa de lenguaje con controles"
          className="rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_70%,transparent)] p-4 sm:p-6"
        >
          {/* Capa superior */}
          <div className="grid gap-3 md:grid-cols-2">
            <Box title="Optimizador · 192 combinaciones" tone="indigo">
              Barre acceso, pista, bahía, semáforos y plan de obra contra el motor. 96 quedan fuera por mover el taco.
            </Box>
            <Box title="Capa de lenguaje con controles" tone="indigo">
              Velum y Mistral redactan. Si el texto trae una cifra que no está en el input, o la llamada falla o se demora, sale la plantilla determinista.
            </Box>
          </div>
          <div className="my-2 flex justify-center text-ink-muted" aria-hidden="true">
            <ArrowDown className="h-4 w-4" />
          </div>

          {/* Flujo principal */}
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">Flujo principal · determinista</p>
          <ol className="flex flex-col items-stretch gap-1 lg:flex-row lg:gap-1.5">
            {PIPELINE.map((p, i) => (
              <li key={p.title} className="flex flex-col items-center gap-1 lg:flex-1 lg:flex-row lg:items-stretch lg:gap-1.5">
                <Box title={p.title} tone={p.tone} className="w-full lg:min-h-[8.5rem]">
                  {p.detail}
                </Box>
                {i < PIPELINE.length - 1 ? (
                  <span className="self-center text-ink-muted" aria-hidden="true">
                    <ArrowDown className="h-4 w-4 lg:hidden" />
                    <ArrowRight className="hidden h-4 w-4 lg:block" />
                  </span>
                ) : null}
              </li>
            ))}
          </ol>

          <div className="my-2 flex justify-center text-ink-muted" aria-hidden="true">
            <ArrowDown className="h-4 w-4" />
          </div>
          {/* Salidas */}
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">Salidas</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Box title="Gemelo y ficha">API FastAPI · comparación en ~250 ms · ficha con supuestos y fuentes</Box>
            <Box title="WhatsApp · Kapso">Webhook con firma HMAC y botones de respuesta</Box>
            <Box title="Voz · ElevenLabs">Nota de voz con el veredicto</Box>
            <Box title="Control por QR · Redis">El juez elige en su celular; la sesión vive en Redis</Box>
          </div>
        </figure>
      </BlurFade>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard value={<N v={23} />} unit="arcos" label="red del nudo, 22 desde OpenStreetMap" tone="indigo" />
        <StatCard value={<N v={51} />} unit="tests" label="motor, contrato, API, controles del LLM, WhatsApp y control remoto" tone="green" delay={0.08} />
        <StatCard value="SHA-256" label="determinista: el mismo request da el mismo hash y las mismas cifras" delay={0.16} />
        <StatCard
          value={
            <>
              <N v={5} /> × <N v={5} />
            </>
          }
          unit="semillas × demandas"
          label="3 de 3 escenarios con veredicto estable entre semillas (sensitivity.json)"
          tone="indigo"
          delay={0.24}
        />
      </div>
      <BlurFade delay={0.3}>
        <p className="mt-6 rounded-2xl border border-dashed border-hairline-strong p-4 text-sm leading-snug text-ink-body">
          <span className="text-ink">Calibración:</span> la demanda es supuesta (supuestos con fuente en assumptions.yaml), lista para reemplazar por
          aforos reales sin tocar el motor.
        </p>
      </BlurFade>
      <Source>
        Fuente: backend/app/engine/ctm.py · optimize.py · ai.py · backend/data/cache/sensitivity.json (semillas 42, 7, 13, 101, 2026; demanda ×0,8 a ×1,25)
      </Source>
    </Slide>
  );
}
