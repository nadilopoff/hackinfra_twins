"use client";

import React from "react";
import { Bot, Moon, QrCode, Sun } from "lucide-react";
import { type BackendMode } from "@/lib/api";
import { Nud0Logo } from "@/components/Nud0Logo";
import { PerksStatusBar } from "@/components/PerksStatusBar";

export interface WorkspaceHeaderProps {
  projectorMode: boolean;
  onToggleProjector: () => void;
  backendMode: BackendMode;
  onConnectionChange: (mode: BackendMode) => void;
  remoteSessionId: string | null;
  onOpenQr: () => void;
}

const NAV_ITEMS = [
  { href: "#gemelo", label: "Gemelo" },
  { href: "#secuencia", label: "Secuencia" },
  { href: "#evidencia", label: "Evidencia" },
  { href: "#juez", label: "Modo Juez" },
  { href: "#social", label: "Social" },
  { href: "/santiago", label: "Santiago" },
  { href: "/planificador", label: "Planificador" },
] as const;

export function WorkspaceHeader({
  projectorMode,
  onToggleProjector,
  backendMode,
  onConnectionChange,
  remoteSessionId,
  onOpenQr,
}: WorkspaceHeaderProps) {
  return (
    <header className="no-print glass-chrome sticky top-0 z-40 border-b border-[var(--hairline)]">
      <div className="nud0-container">
        <nav
          className="flex min-h-[56px] flex-nowrap items-center justify-between gap-2 py-2 sm:min-h-[60px] sm:gap-3"
          aria-label="Navegación principal"
        >
          <a href="#top" className="inline-flex shrink-0 items-center gap-2.5">
            <span className="sm:hidden">
              <Nud0Logo tone={projectorMode ? "light" : "dark"} size="sm" />
            </span>
            <span className="hidden sm:inline-flex">
              <Nud0Logo tone={projectorMode ? "light" : "dark"} size="md" />
            </span>
            <span className="hidden border-l border-[var(--hairline-mid)] pl-2.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)] xl:inline">
              El Cortijo
            </span>
          </a>

          <div className="hidden items-center gap-6 lg:flex">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[13.5px] font-medium text-[var(--ink-body)] transition-colors duration-150 hover:text-[var(--ink)]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
            <PerksStatusBar
              compact
              backendMode={backendMode}
              onConnectionChange={({ mode }) => onConnectionChange(mode)}
            />

            {/* Icon-only Sun / Moon theme toggle */}
            <button
              type="button"
              onClick={onToggleProjector}
              className={`pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                projectorMode
                  ? "border-[var(--indigo-light)] bg-[var(--indigo)] text-white"
                  : "border-[var(--hairline-mid)] bg-[var(--side-lane)] text-[var(--ink-body)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink)]"
              }`}
              title="Modo proyector / tema claro (tecla P)"
              aria-label={projectorMode ? "Cambiar a tema oscuro" : "Modo proyector / tema claro"}
            >
              {projectorMode ? (
                <Moon className="h-4 w-4 transition-transform duration-300" />
              ) : (
                <Sun className="h-4 w-4 transition-transform duration-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenQr}
              className={`pressable inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-mono text-[11px] font-semibold tracking-[0.03em] sm:h-8 sm:px-3.5 ${
                remoteSessionId
                  ? "border border-[rgb(var(--green-rgb)/0.6)] bg-[rgb(var(--green-rgb)/0.15)] text-[var(--green)]"
                  : "bg-[var(--indigo)] text-white hover:bg-[var(--indigo-hover)]"
              }`}
              title="Abrir código QR para que el juez controle el gemelo desde su celular"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{remoteSessionId ? `QR ${remoteSessionId}` : "QR Juez"}</span>
            </button>

            <a
              href="/agente"
              className="pressable hidden h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--hairline-mid)] bg-[rgb(var(--side-lane-rgb)/0.8)] px-3 font-mono text-[11px] font-semibold tracking-[0.03em] text-[var(--ink-body)] hover:border-[var(--indigo-light)] hover:text-[var(--ink)] sm:inline-flex"
              title="Velum propone planes de obra y el gemelo los evalúa"
            >
              <Bot className="h-3.5 w-3.5 text-[var(--indigo-light)]" />
              <span>Velum</span>
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
