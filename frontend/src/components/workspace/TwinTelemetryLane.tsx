"use client";

import React from "react";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  QrCode,
  Smartphone,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type SimSource } from "@/lib/api";
import { type HeroKpiViewModel, type StoryAct } from "./workspaceUtils";

export interface TwinTelemetryLaneProps {
  judgeTakeover: boolean;
  remoteSessionId: string | null;
  remoteOffline: boolean;
  remoteBanner: string | null;
  onDismissRemoteBanner: () => void;
  act: StoryAct;
  kpiKey: string;
  heroKpi: HeroKpiViewModel;
  simSource: SimSource;
  hasFirstSim: boolean;
  showDetails: boolean;
  isSpeaking: boolean;
  onOpenQr: () => void;
  onToggleDetails: () => void;
  onVoiceBrief: () => void;
  onOpenFicha: () => void;
}

export function TwinTelemetryLane({
  judgeTakeover,
  remoteSessionId,
  remoteOffline,
  remoteBanner,
  onDismissRemoteBanner,
  act,
  kpiKey,
  heroKpi,
  simSource,
  hasFirstSim,
  showDetails,
  isSpeaking,
  onOpenQr,
  onToggleDetails,
  onVoiceBrief,
  onOpenFicha,
}: TwinTelemetryLaneProps) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 border-t border-[var(--hairline)] bg-[var(--side-lane)] p-4 sm:p-5 xl:border-l xl:border-t-0 ${
        judgeTakeover ? "hidden" : ""
      }`}
    >
      <div className="space-y-4">
        {remoteSessionId && remoteOffline && (
          <div
            role="status"
            className="rounded-lg border border-[rgb(var(--amber-rgb)/0.4)] bg-[rgb(var(--amber-rgb)/0.1)] px-3 py-2 text-[11px] text-[var(--amber)]"
          >
            Control remoto sin conexión, reintentando…
          </div>
        )}
        {remoteBanner && (
          <div className="animate-surface-enter flex items-center justify-between gap-2 rounded-lg border border-[rgb(var(--green-rgb)/0.4)] bg-[rgb(var(--green-rgb)/0.1)] px-3 py-2 text-[11px] text-[var(--green)]">
            <span className="flex items-center gap-1.5 truncate">
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{remoteBanner}</span>
            </span>
            <button
              type="button"
              onClick={onDismissRemoteBanner}
              className="font-mono text-[10px] uppercase opacity-80 hover:opacity-100"
            >
              OK
            </button>
          </div>
        )}

        <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span>Resultado clave</span>
          <span className="rounded bg-[rgb(var(--indigo-rgb)/0.15)] px-1.5 py-0.5 text-[var(--indigo-light)]">
            ACTO {act}
          </span>
        </div>

        {/* Primary Architectural KPI Well */}
        <div
          key={kpiKey}
          className="animate-kpi-swap rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] p-4"
        >
          <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            {heroKpi.eyebrow}
          </div>
          <div
            className={`mt-1.5 font-sans text-[36px] font-extrabold leading-[1.04] tracking-[-0.045em] tabular-nums ${heroKpi.tone}`}
          >
            {heroKpi.value}
          </div>
          <p className="mt-2 text-[12.5px] leading-[1.45] text-[var(--ink-body)]">
            {heroKpi.sub}
          </p>
        </div>

        {/* 3 Clarified Telemetry Rows */}
        <div className="space-y-2.5 pt-0.5">
          {heroKpi.minis.map((m) => (
            <div
              key={m.label}
              className="flex items-start justify-between gap-2 border-t border-[var(--hairline)] pt-2.5"
            >
              <div className="min-w-0">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-body)]">
                  {m.label}
                </span>
                <span className="block text-[10.5px] text-[var(--ink-muted)]">{m.hint}</span>
              </div>
              <span className={`shrink-0 font-sans text-[13.5px] font-bold tabular-nums ${m.tone}`}>
                {m.val}
              </span>
            </div>
          ))}
        </div>

        <p className="font-mono text-[10px] leading-snug text-[var(--ink-muted)]">
          {simSource === "live"
            ? "Gemelo en vivo · misma demanda."
            : simSource === "snapshot"
              ? "Precalculado del gemelo · misma demanda."
              : hasFirstSim
                ? "Respaldo local sin conexión."
                : "Conectando con el gemelo…"}
        </p>
      </div>

      {/* Operator Action Stack */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onOpenQr}
          className={`pressable flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${
            remoteSessionId
              ? "border border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
              : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
          }`}
        >
          <QrCode className="h-4 w-4" />
          <span>{remoteSessionId ? `Juez conectado · ${remoteSessionId}` : "Decide tú · QR Juez"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDetails}
          className="pressable group flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--hairline-mid)] bg-[var(--map-well)] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ink)] hover:border-[var(--indigo-light)]"
        >
          <span>{showDetails ? "Ocultar detalle técnico" : "Detalle técnico y 192 comb."}</span>
          {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onVoiceBrief}
            className={`pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
              isSpeaking
                ? "border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                : "border-[var(--hairline-mid)] bg-[var(--map-well)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
            }`}
          >
            {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{isSpeaking ? "Detener" : "Voz 15s"}</span>
          </button>

          <button
            type="button"
            onClick={onOpenFicha}
            className="pressable inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--hairline-mid)] bg-[var(--map-well)] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Ficha PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
