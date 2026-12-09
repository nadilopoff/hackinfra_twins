export type StoryAct = "A" | "B" | "C";
export type DetailTab = "sequence" | "kpis" | "terreno" | "optimizer";
export type JudgeChoiceKey = "none" | "sin_pista" | "obra_sin_plan" | "mall25" | "custom";
export type PhonePriority = "Menos taco" | "Menos plata" | "Menos molestia en la obra";

export interface HeroKpiMini {
  label: string;
  hint: string;
  val: string;
  tone: string;
}

export interface HeroKpiViewModel {
  eyebrow: string;
  value: string;
  tone: string;
  sub: string;
  minis: HeroKpiMini[];
}

export const COST_BENCHMARKS = [
  { item: "Acceso directo", range: "738 – 1.850 MM", source: "MOP terceras pistas 2024 + est." },
  { item: "Pista desaceleración", range: "200 – 420 MM", source: "Mercado Público · Pirque 2026" },
  { item: "Semáforos (2 cruces)", range: "124 – 255 MM", source: "4 licitaciones MP 2024–2026" },
  { item: "Bahía de camiones", range: "~260 MM", source: "SERVIU 2025 / MOP (por validar)" },
];

export function formatClock(tSec: number) {
  const baseMin = 17 * 60 + 30 + Math.floor(tSec / 60);
  const hh = Math.floor(baseMin / 60)
    .toString()
    .padStart(2, "0");
  const mm = (baseMin % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatMinSec(sec: number) {
  const rounded = Math.max(0, Math.round(sec));
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  if (m === 0) return `${s} s`;
  return `${m} min ${s.toString().padStart(2, "0")} s`;
}

export function formatKmOrM(meters: number) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(meters).toLocaleString("es-CL")} m`;
}

export function formatPaybackLabel(months: number) {
  if (months >= 999) return ">60 meses";
  if (months < 1) return "< 1 mes";
  const r = Math.round(months * 10) / 10;
  return `${r.toLocaleString("es-CL", { minimumFractionDigits: Number.isInteger(r) ? 0 : 1, maximumFractionDigits: 1 })} meses`;
}

const SPANISH_NUMBERS: Record<string, number> = {
  treinta: 30,
  cuarenta: 40,
  "cuarenta y cinco": 45,
  sesenta: 60,
  noventa: 90,
};

export function parseImivDeadline(text: string | undefined): string | null {
  if (!text) return null;
  const m = text.match(/plazo máximo de ([a-záéíóú ]+?) días (corridos|hábiles)/i);
  if (!m) return null;
  const n = SPANISH_NUMBERS[m[1].trim().toLowerCase()];
  return n ? `${n} días ${m[2].toLowerCase()}` : null;
}

export interface ComputeHeroKpiParams {
  act: StoryAct;
  actBWithPlan: boolean;
  hasFirstSim: boolean;
  baseMaxQueueMeters: number;
  baseAvgDelaySec: number;
  caleteraBaseDelaySec?: number;
  busesPerHour: number;
  busRoutesCount: number;
  rawLost: number;
  reinfLost: number;
  workSavedPct: number;
  noRoadWork: boolean;
  paybackMonthsRaw: number;
  paybackMonthsReinforced: number;
  rawAvgDelaySec: number;
  reinfAvgDelaySec: number;
  worksSpill: {
    id: string;
    name: string;
    baseDelaySec: number;
    phaseDelaySec: number;
  } | null;
  movedPost: boolean;
  troncalPostBaseDelaySec?: number;
  troncalPostPhaseDelaySec?: number;
  postAvgDelaySec: number;
  monthlySaved: number;
  optWinnerLabel?: string | null;
  recoveryLabel: string;
}

export function computeHeroKpi(params: ComputeHeroKpiParams): HeroKpiViewModel {
  const {
    act,
    actBWithPlan,
    hasFirstSim,
    baseMaxQueueMeters,
    baseAvgDelaySec,
    caleteraBaseDelaySec,
    busesPerHour,
    busRoutesCount,
    rawLost,
    reinfLost,
    workSavedPct,
    noRoadWork,
    paybackMonthsRaw,
    paybackMonthsReinforced,
    rawAvgDelaySec,
    reinfAvgDelaySec,
    worksSpill,
    movedPost,
    troncalPostBaseDelaySec,
    troncalPostPhaseDelaySec,
    postAvgDelaySec,
    monthlySaved,
    optWinnerLabel,
    recoveryLabel,
  } = params;

  const dash = (v: string) => (hasFirstSim ? v : "—");

  if (act === "A") {
    return {
      eyebrow: "FILA HORA PUNTA · EL CORTIJO",
      value: dash(formatKmOrM(baseMaxQueueMeters)),
      tone: "text-[var(--vermilion)]",
      sub: hasFirstSim
        ? `${formatMinSec(caleteraBaseDelaySec ?? baseAvgDelaySec)} de espera en caletera · ${busesPerHour} buses/h atrapados.`
        : "Conectando con el gemelo…",
      minis: [
        {
          label: "ATRASO PROM. / VEHÍCULO",
          hint: "tiempo extra medio en la zona",
          val: dash(`${Math.round(baseAvgDelaySec)} seg`),
          tone: "text-[var(--ink)]",
        },
        {
          label: "BUSES ATRAPADOS",
          hint: `${busRoutesCount} recorridos Red Movilidad`,
          val: `${busesPerHour} buses/h`,
          tone: "text-[var(--ink)]",
        },
        {
          label: "¿MOVIÓ EL TACO?",
          hint: "situación actual sin obra",
          val: "LÍNEA BASE",
          tone: "text-[var(--vermilion)]",
        },
      ],
    };
  }

  if (act === "B") {
    return {
      eyebrow: actBWithPlan ? "OBRA · CON PLAN DE REFUERZO" : "OBRA · SIN PLAN (DIURNA)",
      value: dash(`${(actBWithPlan ? reinfLost : rawLost).toLocaleString("es-CL")} h`),
      tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
      sub: actBWithPlan
        ? `Horas-persona perdidas en obra: −${workSavedPct}% frente a construir sin plan.`
        : `Faena diurna sin plan: tarda ${formatPaybackLabel(paybackMonthsRaw)} en recuperar las horas perdidas.`,
      minis: [
        {
          label: "RECUPERA HORAS DE OBRA",
          hint: "tiempo hasta quedar en positivo",
          val: dash(
            noRoadWork
              ? "sin obra vial"
              : formatPaybackLabel(paybackMonthsRaw) ===
                  formatPaybackLabel(paybackMonthsReinforced)
                ? formatPaybackLabel(paybackMonthsRaw)
                : `${formatPaybackLabel(paybackMonthsRaw)} → ${formatPaybackLabel(paybackMonthsReinforced)}`
          ),
          tone: actBWithPlan ? "text-[var(--green)]" : "text-[var(--vermilion)]",
        },
        {
          label: "ATRASO EN OBRA",
          hint: "segundos extra por vehículo",
          val: dash(`${Math.round(actBWithPlan ? reinfAvgDelaySec : rawAvgDelaySec)} seg`),
          tone: actBWithPlan ? "text-[var(--amber)]" : "text-[var(--vermilion)]",
        },
        worksSpill
          ? {
              label: "FILA SE TRASLADA A",
              hint: "calle saturada durante faena",
              val: dash(
                `${worksSpill.id === "vespucio_troncal" ? "TRONCAL" : worksSpill.name.toUpperCase()} ${Math.round(worksSpill.baseDelaySec)}→${Math.round(worksSpill.phaseDelaySec)}s`
              ),
              tone: "text-[var(--vermilion)]",
            }
          : {
              label: "¿MUEVE EL TACO EN OBRA?",
              hint: "auditoría calle por calle",
              val: "NO",
              tone: "text-[var(--green)]",
            },
      ],
    };
  }

  if (movedPost) {
    return {
      eyebrow: "ALERTA · TRAMPA DEL ACCESO SIMPLE",
      value: dash(`${Math.round(troncalPostPhaseDelaySec ?? 0)} seg`),
      tone: "text-[var(--vermilion)]",
      sub: `Sin pista de desaceleración el frenazo rebalsa la troncal (${Math.round(troncalPostBaseDelaySec ?? 0)} → ${Math.round(troncalPostPhaseDelaySec ?? 0)} seg/veh).`,
      minis: [
        {
          label: "ATRASO PROM. / VEHÍCULO",
          hint: "promedio en toda la zona",
          val: dash(`${Math.round(baseAvgDelaySec)} → ${Math.round(postAvgDelaySec)} seg`),
          tone: "text-[var(--vermilion)]",
        },
        {
          label: "RECUPERA HORAS DE OBRA",
          hint: "meses para compensar faena",
          val: dash(formatPaybackLabel(paybackMonthsReinforced)),
          tone: "text-[var(--vermilion)]",
        },
        {
          label: "¿MOVIÓ EL TACO?",
          hint: "impacto en autopista",
          val: "SÍ · A LA TRONCAL",
          tone: "text-[var(--vermilion)]",
        },
      ],
    };
  }

  return {
    eyebrow: "HORAS DE PERSONAS AHORRADAS / MES",
    value: dash(`${monthlySaved.toLocaleString("es-CL")} h`),
    tone: "text-[var(--green)]",
    sub: noRoadWork
      ? hasFirstSim
        ? `${optWinnerLabel ? optWinnerLabel : "Sin cerrar pistas"}: baja el atraso promedio de ${Math.round(baseAvgDelaySec)} s a ${Math.round(postAvgDelaySec)} s por vehículo.`
        : "Sin cerrar pistas de Vespucio Norte."
      : "Tiempo total ahorrado por pasajeros al mes, sin mover la fila a la autopista.",
    minis: [
      {
        label: "ATRASO PROM. / VEHÍCULO",
        hint: "antes → después en la zona",
        val: dash(`${Math.round(baseAvgDelaySec)} → ${Math.round(postAvgDelaySec)} seg`),
        tone: "text-[var(--ink)]",
      },
      {
        label: noRoadWork ? "OBRA VIAL" : "RECUPERA HORAS DE OBRA",
        hint: noRoadWork ? "sin cortes de pista" : "retorno de horas de faena",
        val: dash(recoveryLabel),
        tone: "text-[var(--green)]",
      },
      {
        label: "¿MOVIÓ EL TACO?",
        hint: "veredicto anti-traslado",
        val: "NO",
        tone: "text-[var(--green)]",
      },
    ],
  };
}
