import type { CompareSimulationResponse, SimulationRequest } from "./contract";
import { closestPreset, mockUrl, PRESETS, type PresetKey } from "./presets";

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
  healthInflight ??= fetchJson<{ status: string }>(`${API}/health`, undefined, 1500)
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

export interface GroundTruth {
  source: "live" | "cached_snapshot";
  fetchedAt: string;
  activeRoadworks: Array<{ title: string; location: string; impact: string; url: string }>;
  tagTariffs: Array<{ gantry: string; offPeakClp: number; peakClp: number; saturationClp: number; url: string }>;
  permits: Array<{ stage: "construction" | "operation"; name: string; authority: string; legalCitation: string; estimatedMonths: string; riskLevel: "low" | "medium" | "high" }>;
}
export const getGroundTruth = () =>
  withFallback(() => fetchJson<GroundTruth>(`${API}/ground-truth`), () => loadStatic<GroundTruth>("/mock/ground_truth.json"));

export async function compare(req: SimulationRequest, presetHint?: PresetKey): Promise<Sourced<CompareSimulationResponse>> {
  const { phase: _omit, ...body } = req;
  void _omit;
  try {
    if (!(await backendUp())) throw new Error("backend caído");
    return { data: await fetchJson<CompareSimulationResponse>(`${API}/simulate/compare`, post(body), 6000), source: "live" };
  } catch {
    markDown();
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
