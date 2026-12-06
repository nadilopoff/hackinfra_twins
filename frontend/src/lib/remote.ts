// Control remoto por QR: el juez manda acciones desde su celular (/juez) y la pantalla de la mesa las aplica.
// Ambos lados hablan con la MISMA API pública (Redis en Vercel guarda la sesión). La pantalla luego corre el compare
// del escenario elegido contra su propio backend (determinista: mismo request → mismo resultado).
import type { SimulationPhase, SimulationRequest } from "@/types/contract";
import { remoteApiBase } from "@/lib/api";

export type RemoteObjective = "taco" | "plata" | "obra";
export type RemoteStage = "hoy" | "ingenieria" | "social";

export interface RemoteRow {
  label: string;
  postDelayDeltaPct: number;
  worksDelayDeltaPct: number;
  totalCostMClp: number;
  paybackMonths: number;
  socialMClp: number;
  access: boolean;
  roadWorks: boolean;
}

export interface RemoteOptimizer {
  objective: RemoteObjective;
  objectiveLabel: string;
  needAccess: boolean;
  mall: boolean;
  evaluated: number;
  consideredCount: number;
  discardedMoved: number;
  feasibleCount: number;
  winner: RemoteRow | null;
  alternative: RemoteRow | null;
  /** 2 frases: por qué ganó. Redactado por Velum (cifras del gemelo) o plantilla si Velum no respondió */
  narrative?: string;
  narrativeSource?: "velum" | "plantilla";
}

export interface RemoteSummary {
  focus: SimulationPhase;
  reproducibleHash: string;
  avgDelaySec: number;
  baseAvgDelaySec: number;
  maxQueueMeters: number;
  caleteraDelaySec: number;
  movedCongestion: boolean;
  verdict: string;
  constructionLostHoursRaw: number;
  constructionLostHoursReinforced: number;
  paybackMonthsRaw: number;
  paybackMonthsReinforced: number;
  monthlySavedHoursPost: number;
  socialBenefitAnnualMClp?: number;
  capexMClp?: number;
  reinforcementCostMClp?: number;
  busesPerHourCaletera?: number;
}

export interface RemoteState {
  sessionId: string;
  seq: number;
  stage?: RemoteStage;
  choice: string;
  label?: string;
  request: SimulationRequest;
  summary: RemoteSummary;
  optimizer?: RemoteOptimizer;
  question?: string;
  explanation?: string;
  source?: string;
}

export type RemoteAction =
  | { type: "optimize"; objective: RemoteObjective; needAccess?: boolean; mall?: boolean }
  | { type: "stage"; stage: RemoteStage }
  | { type: "ask"; text: string };

/** Dominio público del front: NEXT_PUBLIC_SITE_URL, o el dominio donde corre (fuera de localhost), o el de respaldo. */
export function siteUrl(): string {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_JUDGE_URL || "").replace(/\/+$/, "");
  if (env) return env;
  if (typeof window !== "undefined" && !/localhost|127\.0\.0\.1/.test(window.location.hostname)) {
    return window.location.origin;
  }
  return "https://nudocero.vercel.app";
}

/** URL pública que abre el celular del juez (el notebook de la mesa no es alcanzable desde el celular). */
export function judgeUrl(sessionId: string): string {
  const env = (process.env.NEXT_PUBLIC_JUDGE_URL || "").replace(/\/+$/, "");
  return `${env || siteUrl()}/juez?s=${encodeURIComponent(sessionId)}`;
}

async function call<T>(path: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`${remoteApiBase()}${path}`, { ...init, signal: ctl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export const createRemoteSession = () => call<RemoteState>("/api/remote/session", { method: "POST" });
export const getRemoteSession = (sid: string) => call<RemoteState>(`/api/remote/${encodeURIComponent(sid)}`, undefined, 6000);
export const sendRemoteAction = (sid: string, action: RemoteAction) =>
  call<RemoteState>(`/api/remote/${encodeURIComponent(sid)}/action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  }, 30000);

export const getWhatsappInfo = () => call<{ enabled: boolean; number: string | null }>("/api/whatsapp/info", undefined, 6000);

// ---------- formato (es-CL) ----------
export const fmtInt = (x: number) => Math.round(x).toLocaleString("es-CL");
export const fmtPct = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))} %`;
export const fmtSec = (s: number) => {
  const r = Math.round(s);
  return r >= 60 ? `${Math.floor(r / 60)} min ${r % 60} s` : `${r} s`;
};
export const fmtMonths = (m: number) =>
  m >= 999
    ? "no se recupera"
    : m < 1
      ? "menos de 1 mes"
      : m >= 12
        ? `${Math.round(m).toLocaleString("es-CL")} meses`
        : `${m.toLocaleString("es-CL", { maximumFractionDigits: 1 })} meses`;

type RecoverySummary = {
  constructionLostHoursReinforced: number;
  paybackMonthsReinforced: number;
  capexMClp?: number;
  reinforcementCostMClp?: number;
  socialBenefitAnnualMClp?: number;
};

/**
 * Meses para devolver las horas-persona que se pierden DURANTE la obra (no es plata).
 * Sin obra vial no hay horas perdidas que recuperar.
 */
export function worksRecovery(s: RecoverySummary, roadWorks?: boolean): { value: string; label: string; noWorks: boolean } {
  if (roadWorks === false) {
    return { value: "sin obra vial", label: "no hay horas perdidas en obra que recuperar", noWorks: true };
  }
  if (s.constructionLostHoursReinforced <= 0) {
    return { value: "nada que recuperar", label: "según el gemelo, la obra reforzada no suma demora", noWorks: true };
  }
  return { value: fmtMonths(s.paybackMonthsReinforced), label: "recupera las horas perdidas en la obra", noWorks: false };
}

/**
 * Meses en que el costo estimado (obra + refuerzo) se compensa con valor social del tiempo (no es caja).
 * Todo viene de la API; null si falta el dato.
 */
export function investmentRecovery(s: RecoverySummary): { investMClp: number; months: number } | null {
  if (s.capexMClp === undefined) return null;
  const invest = s.capexMClp + (s.reinforcementCostMClp ?? 0);
  if (invest <= 0) return null;
  const perMonth = (s.socialBenefitAnnualMClp ?? 0) / 12;
  return { investMClp: invest, months: perMonth > 0 ? invest / perMonth : 999 };
}
