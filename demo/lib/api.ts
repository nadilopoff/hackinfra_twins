import type { CompareSimulationResponse, SimulationRequest } from "./contract";
import { closestPreset, mockUrl, PRESETS, type PresetKey } from "./presets";
import { sameRequest } from "./scenario";

const API = process.env.NEXT_PUBLIC_API_BASE ?? "/nc-api";

export type DataSource = "live" | "offline";
export interface Sourced<T> { data: T; source: DataSource; note?: string }

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 5000): Promise<T> {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(id);
  }
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/**
 * Sonda de salud: si el backend no responde en 1,5 s se marca como caído y se va directo
 * a los respaldos (sin esperar el timeout en cada llamada). Se reintenta cada 15 s.
 */
let health: { ok: boolean; at: number } | null = null;
let healthInflight: Promise<boolean> | null = null;
export async function backendUp(): Promise<boolean> {
  if (health && Date.now() - health.at < 15000) return health.ok;
  // Con el proxy por defecto se consulta /backend-health (siempre 200) para no ensuciar la consola sin backend.
  const probe = API === "/nc-api" ? "/backend-health" : `${API}/health`;
  healthInflight ??= fetchJson<{ status: string }>(probe, undefined, 1500)
    .then((h) => h.status === "ok")
    .catch(() => false)
    .then((ok) => { health = { ok, at: Date.now() }; healthInflight = null; return ok; });
  return healthInflight;
}
const markDown = () => { health = { ok: false, at: Date.now() }; };

/** Intenta la API; si falla, devuelve el respaldo estático. */
async function withFallback<T>(live: () => Promise<T>, offline: () => Promise<T>, note?: string): Promise<Sourced<T>> {
  if (await backendUp()) {
    try {
      return { data: await live(), source: "live" };
    } catch {
      markDown();
    }
  }
  return { data: await offline(), source: "offline", note };
}

const mockCache = new Map<string, Promise<unknown>>();
export function loadStatic<T>(url: string): Promise<T> {
  if (!mockCache.has(url)) mockCache.set(url, fetchJson<T>(url, undefined, 15000));
  return mockCache.get(url) as Promise<T>;
}

export const loadPresetMock = (k: PresetKey) => loadStatic<CompareSimulationResponse>(mockUrl(k));

export async function loadPresetRequests(): Promise<Record<PresetKey, SimulationRequest>> {
  const entries = await Promise.all(PRESETS.map(async (p) => [p.key, (await loadPresetMock(p.key)).request] as const));
  return Object.fromEntries(entries) as Record<PresetKey, SimulationRequest>;
}

export type NetworkGeoJSON = GeoJSON.FeatureCollection<GeoJSON.Geometry, Record<string, unknown>>;

export const getNetwork = () =>
  withFallback(() => fetchJson<NetworkGeoJSON>(`${API}/network`), () => loadStatic<NetworkGeoJSON>("/mock/network.geojson"));

export interface PresetsResponse { [k: string]: { label: string; expect: string; request: SimulationRequest } }
export const getPresets = () => fetchJson<PresetsResponse>(`${API}/presets`, undefined, 3000);

export interface LawRef { normId: string; name: string; title: string; publicationDate: string; url: string; what?: string; timeline?: string }
export interface TransitStop { stopId: string; name: string; distanceM: number; routes: string[]; lat: number; lon: number }
export interface GroundTruth {
  source: "live" | "cached_snapshot";
  // Extras opcionales verificados vía Croma (pueden faltar).
  concession?: {
    source: string; contract: string; concessionaire: string; startDate: string; termYears: number; lengthKm: number;
    investmentUf?: number; monthlyTransactionsAug2026: number; heavyVehicleSharePct: number; billableSharePct?: number;
    monthlyTollRevenueUfAug2026?: number; topGantries?: string; complementaryAgreements?: string[];
  };
  transit?: {
    source: string; radiusM: number; stopsCount: number; frontStops: TransitStop[]; routesAtFrontStops: string[];
    routesWithin700m: string[]; metro?: { name: string; distanceM: number; lat?: number; lon?: number; stopId?: string };
    busesPerHourCaleteraEb?: number; busesPerHourCaleteraWb?: number; busesSource?: string;
  };
  socialPrices?: {
    source: string; vstUrbanInVehicleClpPerPaxHour: number; vstUrbanWaitWalkClpPerPaxHour: number;
    vstFreightClpPerTruckHour: number; fuelCarClpPerLiter: number; socialDiscountRatePct: number;
  };
  sponsor?: { verified: boolean; summary: string; sources: string[] };
  legal?: {
    imivLaw?: LawRef; imivRegulation?: LawRef;
    imivDeadlineArticle?: { article: string; text: string };
    concessionModificationPrecedents?: LawRef[];
    [k: string]: unknown;
  };
  fetchedAt: string;
  activeRoadworks: Array<{ title: string; location: string; impact: string; url: string }>;
  tagTariffs: Array<{ gantry: string; offPeakClp: number; peakClp: number; saturationClp: number; url: string }>;
  permits: Array<{ stage: "construction" | "operation"; name: string; authority: string; legalCitation: string; estimatedMonths: string; riskLevel: "low" | "medium" | "high" }>;
}
export const getGroundTruth = () =>
  withFallback(() => fetchJson<GroundTruth>(`${API}/ground-truth`), () => loadStatic<GroundTruth>("/mock/ground_truth.json"));

/** Índice de escenarios precalculados con el CTM real (presets + candidatos del optimizador). */
export interface IndexEntry { key: string; file: string; hash: string; request: SimulationRequest }
export const loadIndex = () => loadStatic<IndexEntry[]>("/mock/index.json").catch(() => [] as IndexEntry[]);
export async function findPrecomputed(req: SimulationRequest): Promise<IndexEntry | undefined> {
  return (await loadIndex()).find((e) => sameRequest(e.request, req));
}

export async function compare(req: SimulationRequest, presetHint?: PresetKey): Promise<Sourced<CompareSimulationResponse>> {
  const { phase: _omit, ...body } = req;
  void _omit;
  try {
    if (!(await backendUp())) throw new Error("backend caído");
    return { data: await fetchJson<CompareSimulationResponse>(`${API}/simulate/compare`, post(body), 6000), source: "live" };
  } catch {
    markDown();
    const hit = await findPrecomputed(req);
    if (hit) {
      return {
        data: await loadStatic<CompareSimulationResponse>(`/mock/${hit.file}`),
        source: "offline",
        note: "Sin backend: resultado precalculado del motor CTM para este escenario exacto.",
      };
    }
    const reqs = await loadPresetRequests();
    const k = presetHint ?? closestPreset(req, reqs);
    const exact = presetHint !== undefined;
    return {
      data: await loadPresetMock(k),
      source: "offline",
      note: exact
        ? "Sin backend: resultado precalculado del motor CTM para este preset."
        : `Sin backend: se muestra el preset precalculado más parecido (${PRESETS.find((p) => p.key === k)?.short}). Los controles no recalculan sin el motor.`,
    };
  }
}

export interface FichaSection { title: string; body: string }
export interface Ficha { title: string; subtitle: string; sections: FichaSection[]; unverifiedAssumptions: string[]; source: "live" | "template" | "local" }
export async function getFicha(req: SimulationRequest): Promise<Ficha> {
  const { phase: _omit, ...body } = req;
  void _omit;
  return fetchJson<Ficha>(`${API}/ficha`, post(body), 8000);
}

export interface ParetoCandidate { label: string; config: SimulationRequest; delayDeltaPct: number; movedCongestion: boolean; paybackMonths: number; capexMClp: number }
export interface OptimizeResponse { evaluatedCount: number; bestConfig: SimulationRequest; paretoCandidates: ParetoCandidate[]; reasoning: string }
export const optimize = (demandProfile: SimulationRequest["demandProfile"]) =>
  withFallback(
    () => fetchJson<OptimizeResponse>(`${API}/optimize`, post({ demandProfile }), 20000),
    () => loadStatic<OptimizeResponse>("/mock/optimize.json"),
    "Sin backend: resultado guardado del optimizador (192 combinaciones, demanda por defecto).",
  );

export interface WhatIfResponse { request: SimulationRequest; explanation: string; source: "live" | "cached_snapshot" | "rule_based" }
export const whatIf = (text: string) => fetchJson<WhatIfResponse>(`${API}/what-if`, post({ text }), 8000);

/** Escenario en la URL (?s=base64url(JSON)) para que el jurado reproduzca el mismo hash. */
export function encodeScenario(req: SimulationRequest): string {
  const { phase: _omit, ...body } = req;
  void _omit;
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeScenario(s: string): SimulationRequest | null {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    const r = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as SimulationRequest;
    if (r?.scenarioId !== "el_cortijo_vespucio" || !r.intervention || !r.construction || !r.demandProfile) return null;
    return r;
  } catch {
    return null;
  }
}

export interface SensitivityCell { moved: boolean; paybackReinforced: number; postVsBasePct: number }
export interface Sensitivity {
  seeds: number[];
  demandMultipliers: number[];
  summary: Record<string, {
    verdictStableAcrossSeeds: boolean; movedCongestionPost: boolean;
    paybackReinforcedMin: number; paybackReinforcedMax: number;
    byDemand: Record<string, SensitivityCell>;
  }>;
}
export const getSensitivity = () =>
  withFallback(() => fetchJson<Sensitivity>(`${API}/sensitivity`, undefined, 8000), () => loadStatic<Sensitivity>("/mock/sensitivity.json"));

export interface SequencePath { label: string; curve: { month: number; netHours: number }[]; firstPositiveMonth: number | null; cumulativeHours24: number; cumulativeHours60: number }
export interface SequenceResponse {
  delaysSec: Record<string, number>;
  assumptions: { truckBayImplementationMonths: number; rampStartMonth: number; rampWorksMonths: number };
  paths: { allAtOnce: SequencePath; nudoceroSequence: SequencePath; truckBayOnly: SequencePath };
  best: keyof SequenceResponse["paths"];
  verdict: string;
}
export const getSequence = (req: SimulationRequest) => {
  const { phase: _omit, ...body } = req;
  void _omit;
  return withFallback(
    () => fetchJson<SequenceResponse>(`${API}/sequence`, post(body), 8000),
    () => loadStatic<SequenceResponse>("/mock/sequence.json"),
    "Sin backend: curvas precalculadas para el escenario nud0 por defecto.",
  );
};
