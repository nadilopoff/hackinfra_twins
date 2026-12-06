// Control remoto por QR: el juez manda acciones desde su celular (/juez) y la pantalla de la mesa las aplica.
// Ambos lados hablan con la MISMA API pública (Redis en Vercel guarda la sesión). La pantalla luego corre el compare
// del escenario elegido contra su propio backend (determinista: mismo request → mismo resultado).
import type { SimulationPhase, SimulationRequest } from "@/types/contract";
import { DEPLOYED_API_BASE_URL } from "@/lib/api";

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

/** Base de la API para el control remoto: en el sitio desplegado, el proxy same-origin; en local, la API pública. */
export function remoteApiBase(): string {
  const env = (process.env.NEXT_PUBLIC_REMOTE_API_URL || "").replace(/\/+$/, "");
  if (env) return env;
  if (typeof window !== "undefined" && /vercel\.app$/i.test(window.location.hostname)) return "/backend";
  return DEPLOYED_API_BASE_URL;
}

/** URL pública que abre el celular del juez (el notebook de la mesa no es alcanzable desde el celular). */
export function judgeUrl(sessionId: string): string {
  const env = (process.env.NEXT_PUBLIC_JUDGE_URL || "").replace(/\/+$/, "");
  let base = env;
  if (!base && typeof window !== "undefined") {
    base = /localhost|127\.0\.0\.1/.test(window.location.hostname) ? "https://nudocero.vercel.app" : window.location.origin;
  }
  return `${base || "https://nudocero.vercel.app"}/juez?s=${encodeURIComponent(sessionId)}`;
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

// ---------- formato (es-CL) ----------
export const fmtInt = (x: number) => Math.round(x).toLocaleString("es-CL");
export const fmtPct = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))} %`;
export const fmtSec = (s: number) => {
  const r = Math.round(s);
  return r >= 60 ? `${Math.floor(r / 60)} min ${r % 60} s` : `${r} s`;
};
export const fmtMonths = (m: number) =>
  m >= 999 ? "no se recupera" : m < 1 ? "menos de 1 mes" : `${m.toLocaleString("es-CL", { maximumFractionDigits: 1 })} meses`;
