"use client";

import React from "react";
import type { KnotSequencePath } from "@/types/knots";

const PATH_COLORS = ["var(--vermilion)", "var(--green)", "var(--indigo-light)"] as const;

export function SequenceCurveSvg({
  paths,
  horizonMonths,
}: {
  paths: KnotSequencePath[];
  horizonMonths: number;
}) {
  if (!paths.length) return null;

  const width = 640;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 28, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = paths.flatMap((p) => p.monthlyCurve.map((pt) => pt.netHours));
  const minY = Math.min(0, ...allValues);
  const maxY = Math.max(100, ...allValues);
  const spanY = Math.max(maxY - minY, 1);

  const xOf = (m: number) => pad.left + (m / Math.max(horizonMonths, 1)) * plotW;
  const yOf = (v: number) => pad.top + ((maxY - v) / spanY) * plotH;
  const zeroY = yOf(0);

  return (
    <div className="rounded-xl border border-[var(--hairline)] bg-[var(--diagram-bg)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Horas-persona netas acumuladas (0–{horizonMonths} meses)
        </span>
        <div className="flex flex-wrap gap-3">
          {paths.map((p, idx) => (
            <span key={p.pathId} className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-body)]">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: PATH_COLORS[idx % PATH_COLORS.length] }}
              />
              {p.name}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Curvas acumuladas de horas-persona por secuencia constructiva"
      >
        <line
          x1={pad.left}
          y1={zeroY}
          x2={width - pad.right}
          y2={zeroY}
          stroke="var(--hairline-strong)"
          strokeDasharray="4 4"
        />
        <text
          x={pad.left - 8}
          y={zeroY + 4}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize="10"
          fontFamily="monospace"
        >
          0
        </text>
        <text
          x={pad.left - 8}
          y={pad.top + 8}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize="10"
          fontFamily="monospace"
        >
          {Math.round(maxY).toLocaleString("es-CL")}
        </text>
        <text
          x={pad.left - 8}
          y={height - pad.bottom}
          textAnchor="end"
          fill="var(--ink-muted)"
          fontSize="10"
          fontFamily="monospace"
        >
          {Math.round(minY).toLocaleString("es-CL")}
        </text>

        {paths.map((p, idx) => {
          const d = p.monthlyCurve
            .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.month).toFixed(1)},${yOf(pt.netHours).toFixed(1)}`)
            .join(" ");
          return (
            <path
              key={p.pathId}
              d={d}
              fill="none"
              stroke={PATH_COLORS[idx % PATH_COLORS.length]}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        })}

        {[0, Math.round(horizonMonths / 2), horizonMonths].map((m) => (
          <text
            key={m}
            x={xOf(m)}
            y={height - 8}
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="10"
            fontFamily="monospace"
          >
            Mes {m}
          </text>
        ))}
      </svg>
    </div>
  );
}
