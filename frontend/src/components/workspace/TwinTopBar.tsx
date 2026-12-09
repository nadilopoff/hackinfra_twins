"use client";

import React from "react";
import {
  AlertTriangle,
  HardHat,
  Moon,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
} from "lucide-react";
import { ActColumnVisual } from "@/components/LandingVisuals";
import { formatKmOrM, type JudgeChoiceKey, type StoryAct } from "./workspaceUtils";

export interface TwinTopBarProps {
  act: StoryAct;
  actBWithPlan: boolean;
  judgeChoice: JudgeChoiceKey;
  movedPost: boolean;
  noRoadWork: boolean;
  baseMaxQueueMeters: number;
  busesPerHour: number;
  rawLost: number;
  reinfLost: number;
  workSavedPct: number;
  monthlySaved: number;
  hasFirstSim: boolean;
  metroDistanceM: number;
  seed: number;
  reproducibleHash: string;
  whatIfInput: string;
  isParsingWhatIf: boolean;
  whatIfNote: string | null;
  onSelectAct: (nextAct: StoryAct) => void;
  onSetActBWithPlan: (withPlan: boolean) => void;
  onSelectJudgeChoice: (choice: JudgeChoiceKey) => void;
  onWhatIfInputChange: (value: string) => void;
  onWhatIfSubmit: (e: React.FormEvent) => void;
}

const SCENARIO_BUTTONS = [
  {
    id: "none" as JudgeChoiceKey,
    label: "Plan de refuerzo",
    tone: "indigo",
    icon: ShieldCheck,
  },
  {
    id: "sin_pista" as JudgeChoiceKey,
    label: "Acceso sin pista",
    tone: "red",
    icon: AlertTriangle,
  },
  {
    id: "obra_sin_plan" as JudgeChoiceKey,
    label: "Obra de día sin plan",
    tone: "amber",
    icon: HardHat,
  },
  {
    id: "mall25" as JudgeChoiceKey,
    label: "Mall abierto (+25%)",
    tone: "green",
    icon: ShoppingBag,
  },
] as const;

export function TwinTopBar({
  act,
  actBWithPlan,
  judgeChoice,
  movedPost,
  noRoadWork,
  baseMaxQueueMeters,
  busesPerHour,
  rawLost,
  reinfLost,
  workSavedPct,
  monthlySaved,
  hasFirstSim,
  metroDistanceM,
  seed,
  reproducibleHash,
  whatIfInput,
  isParsingWhatIf,
  whatIfNote,
  onSelectAct,
  onSetActBWithPlan,
  onSelectJudgeChoice,
  onWhatIfInputChange,
  onWhatIfSubmit,
}: TwinTopBarProps) {
  const dash = (v: string) => (hasFirstSim ? v : "—");

  return (
    <div className="border-b border-[var(--hairline)] bg-[var(--side-lane)] p-3.5 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span className="live-dot-pulse h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
          <span>Gemelo en vivo · elige un acto</span>
        </div>
        <span
          className="font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]"
          title={`Hash SHA-256 reproducible: ${reproducibleHash}`}
          suppressHydrationWarning
        >
          Metro Los Libertadores {metroDistanceM} m · Semilla {seed} · {reproducibleHash.slice(0, 8)}
        </span>
      </div>

      {/* 3 FULL-WIDTH HORIZONTAL COLUMNS */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3" role="tablist" aria-label="Actos del gemelo digital">
        {(
          [
            {
              id: "A" as StoryAct,
              code: "A · HOY",
              name: "El taco actual",
              meta: dash(`${formatKmOrM(baseMaxQueueMeters)} fila · ${busesPerHour} buses/h`),
            },
            {
              id: "B" as StoryAct,
              code: "B · LA OBRA",
              name: "Costo oculto",
              meta: dash(
                noRoadWork || (rawLost === 0 && reinfLost === 0)
                  ? "Sin obra vial · 0 pistas cerradas"
                  : `${rawLost.toLocaleString("es-CL")} → ${reinfLost.toLocaleString("es-CL")} h (−${workSavedPct}%)`
              ),
            },
            {
              id: "C" as StoryAct,
              code: "C · LA DECISIÓN",
              name: movedPost
                ? "Trampa: mueve el taco"
                : noRoadWork
                  ? "Sin cerrar pistas"
                  : judgeChoice === "none"
                    ? "Secuencia recomendada"
                    : "Opción evaluada",
              meta: dash(`${monthlySaved.toLocaleString("es-CL")} h/mes · ${movedPost ? "mueve el taco" : "no mueve el taco"}`),
            },
          ] as const
        ).map((tab) => {
          const active = act === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectAct(tab.id)}
              className={`pressable flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                active
                  ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white shadow-[0_12px_28px_rgba(76,92,200,0.3)]"
                  : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink)] hover:border-[var(--hairline-strong)]"
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`block font-mono text-[10px] font-semibold uppercase tracking-[0.07em] ${
                    active ? "text-white/90" : "text-[var(--indigo-light)]"
                  }`}
                >
                  {tab.code}
                </span>
                <span className="mt-0.5 block truncate text-[15px] font-bold leading-snug">
                  {tab.name}
                </span>
                <span
                  className={`mt-1 block truncate font-mono text-[10.5px] tabular-nums ${
                    active ? "text-[var(--indigo-bright)]" : "text-[var(--ink-muted)]"
                  }`}
                >
                  {tab.meta}
                </span>
              </div>

              {/* Custom vector mini-graphic per Act column */}
              <ActColumnVisual act={tab.id} active={active} movedPost={movedPost} />
            </button>
          );
        })}
      </div>

      {/* SCENARIO OPTIONS STRIP DIRECTLY BELOW THE 3 ACTS — EACH WITH A DEDICATED VECTOR ICON */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--hairline)] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Probar medida:
          </span>
          {SCENARIO_BUTTONS.map((sc) => {
            const Icon = sc.icon;
            const active = judgeChoice === sc.id;
            const iconTone =
              sc.tone === "red"
                ? "text-[var(--vermilion)]"
                : sc.tone === "amber"
                  ? "text-[var(--amber)]"
                  : sc.tone === "green"
                    ? "text-[var(--green)]"
                    : "text-[var(--indigo-light)]";
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectJudgeChoice(sc.id)}
                className={`pressable inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition-all ${
                  active
                    ? sc.tone === "red"
                      ? "border-[var(--vermilion)] bg-[rgb(var(--vermilion-rgb)/0.15)] text-[var(--ink)]"
                      : sc.tone === "amber"
                        ? "border-[var(--amber)] bg-[rgb(var(--amber-rgb)/0.15)] text-[var(--ink)]"
                        : sc.tone === "green"
                          ? "border-[var(--green)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--ink)]"
                          : "border-[var(--indigo-light)] bg-[rgb(var(--indigo-rgb)/0.2)] text-[var(--ink)]"
                    : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${iconTone}`} />
                <span>{sc.label}</span>
              </button>
            );
          })}

          {act === "B" && (
            <div className="ml-1 inline-flex items-center rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] p-0.5">
              <button
                type="button"
                onClick={() => onSetActBWithPlan(false)}
                className={`pressable inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] font-semibold uppercase ${
                  !actBWithPlan
                    ? "bg-[rgb(var(--vermilion-rgb)/0.2)] text-[var(--vermilion)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Sun className="h-3 w-3" />
                Sin plan
              </button>
              <button
                type="button"
                onClick={() => onSetActBWithPlan(true)}
                className={`pressable inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10px] font-semibold uppercase ${
                  actBWithPlan
                    ? "bg-[rgb(var(--green-rgb)/0.2)] text-[var(--green)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Moon className="h-3 w-3" />
                Refuerzo
              </button>
            </div>
          )}

          {judgeChoice !== "none" && (
            <button
              type="button"
              onClick={() => onSelectJudgeChoice("none")}
              className="inline-flex h-8 items-center gap-1 px-2 font-mono text-[10px] uppercase text-[var(--indigo-light)] hover:text-[var(--ink)]"
              title="Volver a la opción recomendada"
            >
              <RotateCcw className="h-3 w-3" />
              Óptimo
            </button>
          )}
        </div>

        {/* Compact Mistral What-If Prompt */}
        <form onSubmit={onWhatIfSubmit} className="flex w-full items-center gap-1.5 sm:w-auto sm:min-w-[260px]">
          <div className="flex h-8 flex-1 items-center gap-1.5 rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] px-2.5 focus-within:border-[var(--indigo-light)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--indigo-light)]" />
            <input
              type="text"
              value={whatIfInput}
              onChange={(e) => onWhatIfInputChange(e.target.value)}
              placeholder="Pregunta al gemelo…"
              className="w-full min-w-0 bg-transparent text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isParsingWhatIf}
            aria-label="Simular pregunta"
            className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
      {whatIfNote && (
        <p className="mt-2 font-mono text-[10.5px] text-[var(--green)]">{whatIfNote}</p>
      )}
    </div>
  );
}
