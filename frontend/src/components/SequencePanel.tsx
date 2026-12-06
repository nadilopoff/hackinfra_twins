"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getSensitivity, getSequence, SensitivityResponse, SequenceResponse } from "@/lib/api";
import { isPaybackUnrecovered } from "@/lib/format";
import { SimulationRequest } from "@/types/contract";

interface SequencePanelProps {
  request: SimulationRequest;
  /** Solo se consulta la API cuando hay backend en vivo. */
  enabled: boolean;
  /**
   * true mientras /api/simulate/compare de este request no ha respondido. /api/sequence tarda varios
   * segundos y, si corre en paralelo, el compare supera su timeout y la UI cae a "precalculado".
   */
  paused?: boolean;
}

const PATH_ORDER = ["allAtOnce", "nudoceroSequence", "truckBayOnly"] as const;
const PATH_COLORS: Record<string, string> = {
  allAtOnce: "#ef4444",
  nudoceroSequence: "#22d3ee",
  truckBayOnly: "#10b981",
};

const PRESET_LABELS: Record<string, string> = {
  preset1_acceso_sin_desaceleracion: "Acceso sin pista de desaceleración",
  preset2_obra_diurna_sin_refuerzo: "Obra diurna sin refuerzo",
  preset3_nudocero_refuerzo: "Solución NudoCero + refuerzo",
};

function fmtInt(v: number): string {
  return Number.isFinite(v) ? Math.round(v).toLocaleString("es-CL") : "—";
}

function fmtAxis(v: number): string {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toLocaleString("es-CL", { maximumFractionDigits: 1 })}M h`;
  return `${Math.round(v / 1000).toLocaleString("es-CL")}k h`;
}

function fmtPaybackRange(min: number, max: number): string {
  if (isPaybackUnrecovered(min) || isPaybackUnrecovered(max)) return "no se recupera en el horizonte";
  const f = (m: number) => (Math.round(m * 10) / 10).toLocaleString("es-CL", { maximumFractionDigits: 1 });
  return min === max ? `${f(min)} meses` : `${f(min)}–${f(max)} meses`;
}

function humanizePreset(key: string): string {
  if (PRESET_LABELS[key]) return PRESET_LABELS[key];
  const s = key.replace(/^preset\d+_/, "").replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function SequencePanel({ request, enabled, paused = false }: SequencePanelProps) {
  const [seq, setSeq] = useState<SequenceResponse | null>(null);
  const [sens, setSens] = useState<SensitivityResponse | null>(null);
  const reqKey = JSON.stringify([
    request.seed,
    request.demandProfile,
    request.intervention,
    request.construction,
  ]);

  useEffect(() => {
    if (!enabled) {
      setSeq(null);
      return;
    }
    if (paused) return;
    let cancelled = false;
    getSequence(request).then((r) => {
      if (!cancelled) setSeq(r);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, paused, reqKey]);

  useEffect(() => {
    if (!enabled) {
      setSens(null);
      return;
    }
    if (paused || sens) return;
    let cancelled = false;
    getSensitivity().then((r) => {
      if (!cancelled) setSens(r);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, paused]);

  const paths = useMemo(
    () => (seq ? PATH_ORDER.filter((k) => seq.paths[k]).map((k) => ({ key: k, ...seq.paths[k] })) : []),
    [seq]
  );

  const data = useMemo(() => {
    if (paths.length === 0) return [];
    const len = Math.max(...paths.map((p) => p.curve.length));
    return Array.from({ length: len }, (_, i) => {
      const row: Record<string, number> = { month: paths[0].curve[i]?.month ?? i };
      for (const p of paths) {
        const v = p.curve[i]?.netHours;
        if (typeof v === "number" && Number.isFinite(v)) row[p.key] = Math.round(v);
      }
      return row;
    });
  }, [paths]);

  if (!enabled || (paths.length === 0 && !sens)) return null;

  const best = seq?.best;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d121c] p-3.5">
      {paths.length > 0 && (
        <>
          <h3 className="font-display text-sm font-semibold text-slate-100">
            No elijas una obra, elige una secuencia
          </h3>
          <p className="text-xs text-slate-400">
            Horas-persona ahorradas acumuladas (neto vs. hoy) por orden de ejecución · misma demanda y semilla
          </p>
          <div className="mt-2 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v) => `M${v}`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={fmtAxis}
                  width={64}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#080b11",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  labelFormatter={(m) => `Mes ${m}`}
                  formatter={(value: number, name: string) => [
                    `${value >= 0 ? "+" : ""}${value.toLocaleString("es-CL")} h-persona`,
                    seq?.paths[name]?.label ?? name,
                  ]}
                />
                <ReferenceLine y={0} stroke="#475569" strokeWidth={1.5} />
                {paths.map((p) => (
                  <Line
                    key={p.key}
                    type="monotone"
                    dataKey={p.key}
                    stroke={PATH_COLORS[p.key] ?? "#94a3b8"}
                    strokeWidth={p.key === best ? 2.8 : 1.8}
                    strokeDasharray={p.key === "allAtOnce" ? "4 3" : undefined}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid gap-1 font-mono text-[10px]">
            {paths.map((p) => (
              <div
                key={p.key}
                className={`flex flex-wrap items-center justify-between gap-x-3 rounded-md px-2 py-1 ${
                  p.key === best ? "bg-emerald-950/30 ring-1 ring-emerald-500/40" : "bg-[#080c14]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-slate-200">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PATH_COLORS[p.key] }} />
                  {p.label}
                  {p.key === best && <span className="text-emerald-300">· mejor a 60 meses</span>}
                </span>
                <span className="text-slate-400">
                  {typeof p.firstPositiveMonth === "number"
                    ? `rinde desde el mes ${p.firstPositiveMonth}`
                    : "no rinde en el horizonte"}
                  {" · "}
                  {fmtInt(p.cumulativeHours60)} h a 60 meses
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {sens && Object.keys(sens.summary).length > 0 && (
        <div className={paths.length > 0 ? "mt-3 border-t border-slate-800 pt-2.5" : ""}>
          <div className="font-mono text-[10px] uppercase text-slate-400">
            Robustez · {sens.seeds?.length ?? 0} semillas × {sens.demandMultipliers?.length ?? 0} niveles de demanda
          </div>
          <div className="mt-1.5 grid gap-1 font-mono text-[10px]">
            {Object.entries(sens.summary).map(([key, s]) => (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-x-3 rounded-md bg-[#080c14] px-2 py-1"
              >
                <span className="text-slate-200">{humanizePreset(key)}</span>
                <span className="text-slate-400">
                  Veredicto estable:{" "}
                  <span className={s.verdictStableAcrossSeeds ? "text-emerald-300" : "text-amber-300"}>
                    {s.verdictStableAcrossSeeds ? "Sí" : "No"}
                  </span>
                  {" · "}payback c/ refuerzo: {fmtPaybackRange(s.paybackReinforcedMin, s.paybackReinforcedMax)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
