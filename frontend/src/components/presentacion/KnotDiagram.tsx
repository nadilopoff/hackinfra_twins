"use client";

export type KnotState = "hoy" | "obra" | "refuerzo" | "terminada";

const RAMP_A = "M20 120C80 120 100 80 120 20";
const RAMP_B = "M120 220C140 160 160 120 220 120";

const CONFIG: Record<
  KnotState,
  { flow: string; ramp: string; dash?: string; dur: number; dots: number; node: string; caption: string; value: string; valueTone: string }
> = {
  hoy: {
    flow: "var(--vermilion)",
    ramp: "var(--hairline-strong)",
    dur: 7,
    dots: 9,
    node: "var(--ink-muted)",
    caption: "Hoy · atraso promedio por vehículo",
    value: "49 s",
    valueTone: "text-vermilion",
  },
  obra: {
    flow: "var(--orange-heat)",
    ramp: "var(--vermilion)",
    dash: "10 12",
    dur: 12,
    dots: 12,
    node: "var(--ink-muted)",
    caption: "Obra sin plan · horas-persona perdidas",
    value: "481.796",
    valueTone: "text-vermilion",
  },
  refuerzo: {
    flow: "var(--amber)",
    ramp: "var(--amber)",
    dash: "10 12",
    dur: 4.5,
    dots: 6,
    node: "var(--indigo-light)",
    caption: "Obra con refuerzo · horas-persona perdidas",
    value: "12.096",
    valueTone: "text-amberSignal",
  },
  terminada: {
    flow: "var(--green)",
    ramp: "var(--ink-body)",
    dur: 2.4,
    dots: 6,
    node: "var(--indigo-light)",
    caption: "Obra terminada · atraso promedio por vehículo",
    value: "20 s",
    valueTone: "text-greenSignal",
  },
};

/** Mini diagrama del nudo con la geometría del logo "Enlace Desatado". */
/** `active=false` omite los puntos animados (pasos ocultos de ScrollSteps). Con reduced-motion se ocultan por CSS. */
export function KnotDiagram({ state, active = true }: { state: KnotState; active?: boolean }) {
  const c = CONFIG[state];
  return (
    <figure className="flex w-full max-w-[440px] flex-col items-center gap-6">
      <svg viewBox="0 0 240 240" className="w-full max-w-[360px]" role="img" aria-label={c.caption}>
        <defs>
          <radialGradient id={`glow-${state}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={state === "terminada" ? "var(--indigo)" : c.flow} stopOpacity="0.35" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="20" y="20" width="200" height="200" rx="45" fill="var(--diagram-bg)" stroke="var(--hairline-mid)" strokeWidth="1.5" />
        <circle cx="120" cy="120" r="80" fill={`url(#glow-${state})`} />
        {[RAMP_A, RAMP_B].map((d) => (
          <path key={d} d={d} fill="none" stroke={c.ramp} strokeWidth="12" strokeLinecap="round" strokeDasharray={c.dash} opacity={c.dash ? 0.4 : 0.85} />
        ))}
        {active && (
          <g className="motion-reduce:hidden">
            {[RAMP_A, RAMP_B].flatMap((d, k) =>
              Array.from({ length: c.dots }, (_, i) => (
                <circle key={`${k}-${i}`} r="3.6" fill={c.flow} stroke="var(--diagram-bg)" strokeWidth="1.5">
                  <animateMotion dur={`${c.dur}s`} repeatCount="indefinite" begin={`-${(i * c.dur) / c.dots}s`} path={d} />
                </circle>
              )),
            )}
          </g>
        )}
        {state === "obra" &&
          [
            [62, 112],
            [98, 66],
            [150, 160],
            [178, 128],
          ].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - 10}L${x + 8} ${y + 6}H${x - 8}Z`} fill="var(--amber)" opacity="0.9" />
          ))}
        {state === "refuerzo" && (
          <path d="M196 40a14 14 0 1 0 10 24a11 11 0 1 1 -10 -24z" fill="var(--indigo-bright)" opacity="0.8" />
        )}
        <circle cx="120" cy="120" r="23.5" fill={c.node} />
        {state === "terminada" && active && (
          <circle className="motion-reduce:hidden" cx="120" cy="120" r="23.5" fill="none" stroke="var(--indigo-light)" strokeWidth="2">
            <animate attributeName="r" values="24;44" dur="2.2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.8;0" dur="2.2s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>
      <figcaption className="text-center">
        <p className={`font-mono text-3xl font-semibold tabular-nums tracking-[-0.03em] ${c.valueTone}`}>{c.value}</p>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">{c.caption}</p>
      </figcaption>
    </figure>
  );
}
