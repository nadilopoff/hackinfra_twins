"use client";

// Gemelo exploratorio con la misma forma que el de la portada: dos mapas satelitales sincronizados
// ("Hoy" vs la fase elegida), arcos por carga y fila, partículas ilustrativas y panel de KPIs a la derecha.
// Todas las cifras salen del JSON del caso y van con "≈" y el rótulo exploratorio.
import { ArrowLeft, FlaskConical, Pause, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CasePhaseId, CasePoint, ExploratoryCase, PHASE_LABEL, PHASE_ORDER } from "@/lib/cases";
import { BadgeTone, ExploratoryTwinMap, TwinCamera, TwinEdge, TwinEdgeState } from "@/components/santiago/ExploratoryTwinMap";

export const EXPLORATORY_BANNER = "Exploratorio: red OSM real, demanda supuesta (sin aforos). No es un estudio.";

const nf0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function signed(v: number, fmt: Intl.NumberFormat): string {
  const abs = fmt.format(Math.abs(v));
  if (Math.abs(v) < 0.05 || /^0([,.]0+)?$/.test(abs)) return "±0";
  return `${v > 0 ? "+" : "−"}${abs}`;
}

function formatQueue(m: number): string {
  return m >= 1000 ? `${nf1.format(m / 1000)} km` : `${nf0.format(m)} m`;
}

export function ExploratoryBanner({ className = "" }: { className?: string }) {
  return (
    <div
      role="note"
      data-testid="exploratory-label"
      className={`flex items-start gap-2 rounded-[6px] border border-dashed border-[var(--amber)] bg-[rgba(245,166,35,0.12)] px-3 py-2 text-[12px] font-semibold leading-snug text-[var(--amber)] ${className}`}
    >
      <FlaskConical className="mt-[1px] h-3.5 w-3.5 shrink-0" />
      <span>{EXPLORATORY_BANNER}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[var(--hairline-mid)] pt-4">
      <h3 className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">{title}</h3>
      <div className="text-[12.5px] leading-[1.6] text-[var(--ink-body)]">{children}</div>
    </section>
  );
}

const PHASE_TONE: Record<CasePhaseId, BadgeTone> = {
  base: "neutral",
  construction_raw: "red",
  construction_reinforced: "amber",
  post_construction: "emerald",
};

const PHASE_BADGE: Record<CasePhaseId, string> = {
  base: "Igual que la izquierda",
  construction_raw: "Pistas cerradas, sin plan",
  construction_reinforced: "Plan de refuerzo (supuesto)",
  post_construction: "Obra terminada",
};

interface Props {
  twin: ExploratoryCase;
  point: CasePoint | null;
  phase: CasePhaseId;
  onPhase: (p: CasePhaseId) => void;
  onBack: () => void;
  shortName: string;
}

export function ExploratoryTwinView({ twin, point, phase, onPhase, onBack, shortName }: Props) {
  const [camera, setCamera] = useState<TwinCamera | null>(null);
  const [playing, setPlaying] = useState(true);

  const edges = twin.network.edges as TwinEdge[];
  const baseStates = twin.phases.base.edges as Record<string, TwinEdgeState>;
  const phaseStates = twin.phases[phase].edges as Record<string, TwinEdgeState>;

  // ← → cambian de fase dentro del gemelo
  const stepPhase = useCallback(
    (dir: 1 | -1) => {
      const i = PHASE_ORDER.indexOf(phase);
      onPhase(PHASE_ORDER[(i + dir + PHASE_ORDER.length) % PHASE_ORDER.length]);
    },
    [phase, onPhase],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepPhase(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepPhase(-1);
      } else if (e.key === " " && !(t && (t.tagName === "BUTTON" || t.tagName === "A"))) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepPhase]);

  const ph = twin.phases[phase];
  const base = twin.phases.base;
  const k = ph.kpis;
  const b = base.kpis;
  const isBase = phase === "base";
  const moved = ph.spillback.movedCongestion;
  // Contrato: movedCongestion solo aplica en post_construction; en obra es false y el derrame
  // se mide con spillbackScore (> 0 = fila nueva en corredores en riesgo). No decir "No" si hay derrame.
  const spills = !moved && ((ph.spillback as { spillbackScore?: number }).spillbackScore ?? 0) > 0;
  const persons = (twin as ExploratoryCase & { personHours?: Record<string, number> }).personHours;
  const months = twin.construction?.durationMonths ?? persons?.durationMonths;

  const personRow = useMemo(() => {
    if (!persons) return null;
    if (phase === "base") return { val: "referencia", tone: "text-[var(--ink-body)]", note: `≈ ${nf0.format(persons.personTripsPeakHour ?? 0)} viajes-persona en la punta` };
    if (phase === "construction_raw" || phase === "construction_reinforced") {
      const monthly = phase === "construction_raw" ? persons.monthlyLossHoursRaw : persons.monthlyLossHoursReinforced;
      const total = phase === "construction_raw" ? persons.constructionLostHoursRaw : persons.constructionLostHoursReinforced;
      return {
        val: `≈ ${signed(-(monthly ?? 0), nf0)} h-p/mes`,
        tone: (monthly ?? 0) > 0.5 ? "text-[var(--vermilion)]" : "text-[var(--green)]",
        note: months ? `≈ ${nf0.format(total ?? 0)} h-persona perdidas en ${nf0.format(months)} meses de obra` : undefined,
      };
    }
    const saved = persons.monthlySavedHoursPost ?? 0;
    return {
      val: `≈ ${signed(saved, nf0)} h-p/mes`,
      tone: saved > 0.5 ? "text-[var(--green)]" : saved < -0.5 ? "text-[var(--vermilion)]" : "text-[var(--ink-body)]",
      note: saved > 0.5 ? "ahorradas cada mes después de la obra" : saved < -0.5 ? "perdidas cada mes después de la obra" : "sin cambio después de la obra",
    };
  }, [persons, phase, months]);

  const queueDelta = k.maxQueueMeters - b.maxQueueMeters;
  const delayDelta = k.avgDelaySec - b.avgDelaySec;
  const heroTone = isBase
    ? "text-[var(--ink)]"
    : queueDelta > 15
      ? "text-[var(--vermilion)]"
      : queueDelta < -15
        ? "text-[var(--green)]"
        : "text-[var(--ink)]";

  const review = twin.review;
  const reviewText = review?.summary ?? review?.findings?.[0];
  const reviewLimits = (review?.limits ?? review?.caveats ?? []).slice(0, 3);
  const rein = twin.construction?.reinforcement;
  const phaseNote =
    phase === "construction_reinforced" && rein
      ? rein.nightWorkOnly
        ? `Obra con plan (supuesto): faenas solo de noche, sin cierre de pistas en la punta${
            rein.truckOffPeakShiftPct ? ` y ${nf0.format(rein.truckOffPeakShiftPct)}% de los camiones del polo fuera de la punta` : ""
          }. Por eso la punta queda casi igual que hoy.`
        : "Obra con plan (supuesto): pistas cerradas con desvío reforzado."
      : null;
  const hash = (twin as ExploratoryCase & { reproducibleHash?: string }).reproducibleHash;

  return (
    <section data-testid="twin-view" className="overflow-hidden rounded-[10px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] shadow-[0_28px_80px_rgba(0,0,0,0.45)]">
      {/* Barra superior: volver, nombre, rótulo y fases */}
      <div className="flex flex-col gap-3 border-b border-[var(--hairline-mid)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            data-testid="twin-back"
            className="pressable inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[7px] border border-[var(--hairline-mid)] px-3 text-[13px] font-semibold text-[var(--ink-body)] transition-colors hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a Santiago</span>
          </button>
          <div className="w-full min-w-0 sm:w-auto">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--amber)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--amber)]" />
              Gemelo exploratorio
            </div>
            <h2 className="truncate text-[17px] font-bold leading-tight tracking-[-0.02em] text-[var(--ink)]" title={twin.case.name}>
              {shortName}
              {point?.comuna ? <span className="font-normal text-[var(--ink-muted)]"> · {point.comuna}</span> : null}
            </h2>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="Fase del gemelo exploratorio"
          data-testid="phase-switch"
          className="grid grid-cols-2 gap-1 rounded-[8px] border border-[var(--hairline-mid)] bg-[var(--map-well)] p-1 sm:flex"
        >
          {PHASE_ORDER.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={phase === p}
              onClick={() => onPhase(p)}
              className={`pressable min-h-[36px] rounded-[6px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                phase === p ? "bg-[var(--indigo)] text-white" : "text-[var(--ink-body)] hover:text-[var(--ink)]"
              }`}
            >
              {PHASE_LABEL[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-3">
        <ExploratoryBanner />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Mapas lado a lado */}
        <div className="relative flex flex-col bg-[var(--map-well)] p-3 lg:m-3 lg:mr-0 lg:rounded-[8px]">
          <div className="grid gap-2.5 md:h-[560px] md:grid-cols-2 lg:h-[600px]">
            <div className="h-[300px] md:h-full">
              <ExploratoryTwinMap
                testId="twin-map-base"
                title="Hoy"
                badgeText="Misma demanda"
                badgeTone="neutral"
                edges={edges}
                states={baseStates}
                bbox={twin.case.bbox}
                isPlaying={playing}
                syncedCamera={camera}
                onCameraMove={setCamera}
                showLegend
                showControls={false}
              />
            </div>
            <div className="h-[300px] md:h-full">
              <ExploratoryTwinMap
                testId="twin-map-phase"
                title={PHASE_LABEL[phase]}
                badgeText={PHASE_BADGE[phase]}
                badgeTone={PHASE_TONE[phase]}
                edges={edges}
                states={phaseStates}
                bbox={twin.case.bbox}
                isPlaying={playing}
                syncedCamera={camera}
                onCameraMove={setCamera}
                showLegend={false}
                showControls
              />
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-pressed={playing}
              className="pressable inline-flex h-9 items-center gap-1.5 rounded-[7px] border border-[var(--hairline-mid)] bg-[var(--side-lane)] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink-body)] hover:text-[var(--ink)]"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? "Pausar" : "Animar"}
            </button>
            <p className="font-mono text-[10px] leading-snug text-[var(--ink-muted)]">
              Mapas sincronizados · color por carga y fila de cada arco en la hora punta · vehículos ilustrativos
              <span className="hidden sm:inline"> · ← → cambian de fase</span>
            </p>
          </div>
        </div>

        {/* Panel de KPIs (mismo estilo que la portada) */}
        <aside className="flex flex-col gap-4 border-t border-[var(--hairline-mid)] p-5 lg:h-[680px] lg:overflow-y-auto lg:border-t-0" data-testid="twin-panel">
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            <span>Indicador principal</span>
            <span className="text-[var(--amber)]">{PHASE_LABEL[phase]}</span>
          </div>

          <div key={phase} className="animate-kpi-swap rounded-[6px] border border-dashed border-[rgb(var(--amber-rgb)/0.6)] bg-[var(--map-well)] p-4" data-testid="twin-kpis">
            <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">Fila máxima · hora punta</div>
            <div className={`mt-2 font-sans text-[38px] font-extrabold leading-[1.04] tracking-[-0.045em] tabular-nums ${heroTone}`}>
              ≈ {formatQueue(k.maxQueueMeters)}
            </div>
            <p className="mt-2.5 text-[12.5px] leading-[1.5] text-[var(--ink-body)]">
              {isBase
                ? "Situación actual supuesta: la referencia para comparar con la misma demanda."
                : `≈ ${signed(queueDelta, nf0)} m de fila y ≈ ${signed(delayDelta, nf1)} s/veh de demora frente a hoy, con la misma demanda.`}
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">Demora media</span>
              <span className="text-right font-sans text-[13.5px] font-bold tabular-nums text-[var(--ink)]">
                ≈ {nf1.format(k.avgDelaySec)} s/veh
                {!isBase && <span className="ml-1 font-mono text-[11px] font-medium text-[var(--ink-body)]">(≈ {signed(delayDelta, nf1)})</span>}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">Fila máxima</span>
              <span className="text-right font-sans text-[13.5px] font-bold tabular-nums text-[var(--ink)]">
                ≈ {nf0.format(k.maxQueueMeters)} m
                {!isBase && <span className="ml-1 font-mono text-[11px] font-medium text-[var(--ink-body)]">(≈ {signed(queueDelta, nf0)})</span>}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">¿Movió el taco?</span>
              {isBase ? (
                <span className="font-sans text-[13.5px] font-bold text-[var(--ink-body)]">Línea base</span>
              ) : (
                <span
                  data-testid="twin-moved"
                  className={`inline-flex items-center gap-1 font-sans text-[13.5px] font-bold ${moved ? "text-[var(--vermilion)]" : spills ? "text-[var(--amber)]" : "text-[var(--green)]"}`}
                >
                  {moved || spills ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  {moved ? "Sí" : spills ? (phase === "post_construction" ? "Riesgo de derrame" : "La obra derrama fila") : "No"}
                </span>
              )}
            </div>
            {personRow && (
              <div className="border-t border-[var(--hairline-mid)] pt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">Horas-persona vs hoy</span>
                  <span className={`font-sans text-[13.5px] font-bold tabular-nums ${personRow.tone}`}>{personRow.val}</span>
                </div>
                {personRow.note && <p className="mt-1 text-right font-mono text-[10px] text-[var(--ink-muted)]">{personRow.note}</p>}
              </div>
            )}
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--hairline-mid)] pt-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">Viajes completados / pendientes</span>
              <span className="text-right font-sans text-[13.5px] font-bold tabular-nums text-[var(--ink)]">
                ≈ {nf0.format(k.completedTrips)} / {nf0.format(k.pendingTrips)}
              </span>
            </div>
          </div>

          <p className="text-[12.5px] leading-[1.55] text-[var(--ink-body)]">
            <span className="font-semibold text-[var(--ink)]">¿Movió el taco? </span>
            {ph.spillback.verdict}
          </p>
          {phaseNote && <p className="text-[12px] leading-snug text-[var(--ink-body)]">{phaseNote}</p>}

          <p className="font-mono text-[10px] leading-snug text-[var(--ink-muted)]">
            Según el gemelo exploratorio, con la misma demanda supuesta en las 4 fases. 1 hora punta, {twin.assumptions.length} supuestos, ninguno verificado
            con aforos{review?.confidence ? ` · confianza ${review.confidence}` : ""}.
            <br />
            <span title={hash ? `Hash reproducible: ${hash}` : undefined}>
              REPRODUCIBLE · SEMILLA {twin.seed}
              {hash ? ` · ${hash.slice(0, 8)}` : ""}
            </span>
          </p>

          {(twin.intervention?.name || months) && (
            <Section title="Qué se modeló">
              {twin.intervention?.name && <p className="font-semibold text-[var(--ink)]">{twin.intervention.name}</p>}
              {twin.intervention?.note && <p className="mt-1">{twin.intervention.note}</p>}
              {months ? <p className="mt-1">Obra supuesta: {nf0.format(months)} meses.</p> : null}
            </Section>
          )}

          {twin.variants && twin.variants.length > 0 && (
            <Section title="Alternativas que probó el motor (supuestas)">
              <ul className="space-y-2">
                {twin.variants.map((v) => (
                  <li key={v.id} className="rounded-[6px] border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2.5 py-2">
                    <div className="text-[12.5px] font-semibold text-[var(--ink)]">{v.name}</div>
                    <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[var(--ink-body)]">
                      demora ≈ {signed(v.vsBase.avgDelaySec, nf1)} s/veh vs hoy · fila ≈ {signed(v.vsBase.maxQueueMeters, nf0)} m
                    </div>
                    <div className="mt-1 text-[11.5px] leading-snug">{v.post.spillback.verdict}</div>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                No son proyectos anunciados. La obra propia de cada alternativa no se modeló. El motor representa cada semáforo como capacidad reducida, sin la
                espera propia del rojo: una mejora cercana al 100% es optimista.
              </p>
            </Section>
          )}

          {reviewText && (
            <Section title="Revisión de plausibilidad del equipo">
              <p>{reviewText}</p>
              {reviewLimits.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[11.5px] leading-snug">
                  {reviewLimits.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
              {twin.plausibility && twin.plausibility.allPass === false && (
                <p className="mt-2 text-[11px] text-[var(--amber)]">
                  No pasa todos los chequeos automáticos de plausibilidad
                  {twin.plausibility.checks?.queuesWithinBbox === false ? " (la fila máxima supera el área modelada)" : ""}.
                </p>
              )}
            </Section>
          )}
        </aside>
      </div>
    </section>
  );
}
