// Datos de la vista /santiago: El Cortijo (piloto), gemelos exploratorios y candidatos.
// Primero la API (/api/cases), y si no responde, el respaldo versionado en /mock (sin red).
import { getApiBaseUrl } from "@/lib/api";

export type CaseKind = "piloto" | "exploratorio" | "candidato";

export const PHASE_ORDER = ["base", "construction_raw", "construction_reinforced", "post_construction"] as const;
export type CasePhaseId = (typeof PHASE_ORDER)[number];

export const PHASE_LABEL: Record<CasePhaseId, string> = {
  base: "Hoy",
  construction_raw: "Obra sin plan",
  construction_reinforced: "Obra con plan",
  post_construction: "Terminada",
};

export interface CasePoint {
  id: string;
  name: string;
  comuna: string;
  lat: number;
  lon: number;
  kind: CaseKind;
  kindLabel: string;
  hasTwin: boolean;
  href?: string;
  label?: string;
  fitScore?: string;
  problem?: string;
  problemSources?: string[];
  pendingDecision?: string;
  decisionSources?: string[];
  nud0Question?: string;
  dataNeeded?: string;
  exploratoryFit?: string;
  twin?: { label: string; confidence?: string | null };
}

export interface CasesListing {
  title: string;
  exploratoryLabel: string;
  researchedAt?: string;
  context?: { text: string; source: string };
  cases: CasePoint[];
}

export interface CaseKpis {
  avgDelaySec: number;
  maxQueueMeters: number;
  completedTrips: number;
  pendingTrips: number;
  avgSpeedKmh: number;
  totalHoursLostPeak: number;
}

export interface CaseEdgeState {
  maxQueueM: number;
  loadVc: number;
  minSpeedKmh: number;
  underConstruction: boolean;
  deltaQueueM: number;
}

export interface CaseNetworkEdge {
  id: string;
  corridor: string;
  corridorName: string;
  highway: string;
  role: string;
  lanes: number;
  realLengthM: number;
  signal: boolean;
  proposedOnly: boolean;
  coordinates: [number, number][];
}

export interface CasePhase {
  kpis: CaseKpis;
  corridorDelaySec: Record<string, number>;
  corridorMaxQueueM: Record<string, number>;
  spillback: { movedCongestion: boolean; verdict: string };
  edges: Record<string, CaseEdgeState>;
}

export interface CaseVariant {
  id: string;
  name: string;
  note?: string;
  post: { kpis: CaseKpis; spillback: { verdict: string } };
  vsBase: { avgDelaySec: number; avgDelayPct: number; maxQueueMeters: number };
}

export interface ExploratoryCase {
  case: {
    id: string;
    name: string;
    description?: string;
    label: string;
    exploratory: boolean;
    bbox: [number, number, number, number];
  };
  seed: number;
  horizonSec: number;
  network: {
    source: string;
    corridors: { id: string; name: string; audited?: boolean }[];
    edges: CaseNetworkEdge[];
  };
  assumptions: { key: string; verified: boolean }[];
  phases: Record<CasePhaseId, CasePhase>;
  intervention?: { name?: string | null; note?: string | null };
  construction?: {
    durationMonths?: number | null;
    reinforcement?: { nightWorkOnly?: boolean; truckOffPeakShiftPct?: number; tempSignalsActive?: boolean };
  };
  variants?: CaseVariant[];
  plausibility?: { allPass?: boolean; checks?: Record<string, boolean> };
  review?: { confidence?: string; summary?: string; findings?: string[]; limits?: string[]; caveats?: string[] };
}

export type DataSource = "api" | "respaldo";

async function getJson<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function loadCases(): Promise<{ data: CasesListing; source: DataSource }> {
  try {
    return { data: await getJson<CasesListing>(`${getApiBaseUrl()}/api/cases`, 3500), source: "api" };
  } catch {
    return { data: await getJson<CasesListing>("/mock/cases.json", 5000), source: "respaldo" };
  }
}

export async function loadCase(id: string): Promise<{ data: ExploratoryCase; source: DataSource }> {
  const safe = encodeURIComponent(id);
  try {
    return { data: await getJson<ExploratoryCase>(`${getApiBaseUrl()}/api/cases/${safe}`, 4000), source: "api" };
  } catch {
    return { data: await getJson<ExploratoryCase>(`/mock/cases/${safe}.json`, 6000), source: "respaldo" };
  }
}

export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
