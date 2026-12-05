import { EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { GROUND_TRUTH_FALLBACK } from "@/data/groundTruthCache";
import {
  buildLocalFicha,
  parseLocalWhatIf,
  runLocalComparison,
  runLocalOptimizer,
} from "@/lib/localSim";
import {
  CompareSimulationResponse,
  FichaResponse,
  GroundTruthResponse,
  NetworkGraph,
  OptimizeResponse,
  SimulationRequest,
} from "@/types/contract";

export const API_URL_STORAGE_KEY = "nudocero_api_url";
export const DEFAULT_API_BASE_URL = "http://localhost:8000";
export const API_URL_CHANGE_EVENT = "nudocero:api-url-change";

export type BackendMode = "fastapi_live" | "local_demo";

export type PerkId = "velum" | "croma" | "firecrawl" | "mistral" | "elevenlabs";

export type PerkStatus = "live" | "cached" | "standby" | "fallback";

export interface BackendHealthDetails {
  mode: BackendMode;
  apiBaseUrl: string;
  latencyMs: number | null;
  checkedAt: string;
  perks: Record<Exclude<PerkId, "elevenlabs">, PerkStatus>;
  backendElevenLabs?: PerkStatus;
  rawStatus?: string;
  error?: string;
}

export interface FrontendPerksHealth {
  ok: boolean;
  elevenlabsConfigured: boolean;
  elevenlabsVoiceConfigured?: boolean;
  perks?: {
    elevenlabs?: {
      configured: boolean;
      mode: "live" | "web_speech_fallback";
      voiceIdCustom?: boolean;
    };
  };
  defaultApiUrl?: string;
  checkedAt?: string;
}

function normalizeApiUrl(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProtocol.replace(/\/api\/health\/?$/i, "").replace(/\/+$/, "");
}

export function getDefaultApiBaseUrl(): string {
  return normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL) || DEFAULT_API_BASE_URL;
}

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const stored = normalizeApiUrl(window.localStorage.getItem(API_URL_STORAGE_KEY));
      if (stored) {
        return stored;
      }
    } catch {
      // Ignore storage errors (private mode / restricted iframe)
    }
  }
  return getDefaultApiBaseUrl();
}

export function setApiBaseUrl(url: string | null | undefined): string {
  const normalized = normalizeApiUrl(url);
  if (typeof window !== "undefined") {
    try {
      if (normalized) {
        window.localStorage.setItem(API_URL_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(API_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    const effective = getApiBaseUrl();
    try {
      window.dispatchEvent(new CustomEvent(API_URL_CHANGE_EVENT, { detail: effective }));
    } catch {
      // Ignore event dispatch errors
    }
    return effective;
  }
  return normalized || getDefaultApiBaseUrl();
}

function parsePerkFlag(value: unknown): PerkStatus | undefined {
  if (typeof value === "boolean") {
    return value ? "live" : "fallback";
  }
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["live", "ok", "true", "ready", "configured", "active", "enabled", "connected"].includes(v)) {
      return "live";
    }
    if (["cached", "cache", "snapshot", "cached_snapshot", "warm"].includes(v)) {
      return "cached";
    }
    if (["standby", "idle", "unknown"].includes(v)) {
      return "standby";
    }
    if (["false", "missing", "unconfigured", "disabled", "fallback", "offline", "local", "mock"].includes(v)) {
      return "fallback";
    }
  }
  if (value && typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if ("configured" in rec) return parsePerkFlag(rec.configured);
    if ("enabled" in rec) return parsePerkFlag(rec.enabled);
    if ("live" in rec) return parsePerkFlag(rec.live);
    if ("status" in rec) return parsePerkFlag(rec.status);
    if ("mode" in rec) return parsePerkFlag(rec.mode);
  }
  return undefined;
}

function extractPerkStatus(payload: Record<string, unknown>, aliases: string[]): PerkStatus {
  const containers: Record<string, unknown>[] = [payload];
  for (const nestedKey of ["perks", "keys", "integrations", "services", "providers"]) {
    const candidate = payload[nestedKey];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      containers.push(candidate as Record<string, unknown>);
    }
  }

  for (const container of containers) {
    for (const [k, v] of Object.entries(container)) {
      const normalizedKey = k.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (aliases.includes(normalizedKey)) {
        const parsed = parsePerkFlag(v);
        if (parsed) return parsed;
      }
    }
  }
  return "standby";
}

async function fetchWithTimeout<T>(url: string, options: RequestInit = {}, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(id);
  }
}

export async function checkBackendHealthDetails(overrideUrl?: string): Promise<BackendHealthDetails> {
  const apiBaseUrl = normalizeApiUrl(overrideUrl) || getApiBaseUrl();
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  try {
    const payload = await fetchWithTimeout<Record<string, unknown>>(
      `${apiBaseUrl}/api/health`,
      { method: "GET", cache: "no-store" },
      2200
    );
    const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const latencyMs = Math.max(1, Math.round(endedAt - startedAt));
    const safePayload = payload && typeof payload === "object" ? payload : {};
    const elevenLabsInBackend = extractPerkStatus(safePayload, ["elevenlabs", "elevenlabsapikey", "voice", "tts"]);

    return {
      mode: "fastapi_live",
      apiBaseUrl,
      latencyMs,
      checkedAt: new Date().toISOString(),
      rawStatus: typeof safePayload.status === "string" ? safePayload.status : "ok",
      perks: {
        velum: extractPerkStatus(safePayload, ["velum", "velumlabs", "velumapikey", "optimizer"]),
        croma: extractPerkStatus(safePayload, ["croma", "cromaapikey", "permits"]),
        firecrawl: extractPerkStatus(safePayload, ["firecrawl", "firecrawlapikey", "groundtruth"]),
        mistral: extractPerkStatus(safePayload, ["mistral", "mistralai", "mistralapikey", "llm"]),
      },
      backendElevenLabs: elevenLabsInBackend === "standby" ? undefined : elevenLabsInBackend,
    };
  } catch (err) {
    return {
      mode: "local_demo",
      apiBaseUrl,
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      perks: {
        velum: "fallback",
        croma: "cached",
        firecrawl: "cached",
        mistral: "fallback",
      },
      error: err instanceof Error ? err.message : "No disponible",
    };
  }
}

export async function checkFrontendPerksHealth(): Promise<FrontendPerksHealth> {
  try {
    return await fetchWithTimeout<FrontendPerksHealth>(
      "/api/health-perks",
      { method: "GET", cache: "no-store" },
      2500
    );
  } catch {
    return {
      ok: false,
      elevenlabsConfigured: false,
    };
  }
}

export async function checkBackendHealth(): Promise<BackendMode> {
  const details = await checkBackendHealthDetails();
  return details.mode;
}

export async function getNetworkGraph(): Promise<{ data: NetworkGraph; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<NetworkGraph>(`${getApiBaseUrl()}/api/network`, { method: "GET" }, 2500);
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: EL_CORTIJO_NETWORK, mode: "local_demo" };
  }
}

export async function compareSimulation(
  req: SimulationRequest
): Promise<{ data: CompareSimulationResponse; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<CompareSimulationResponse>(
      `${getApiBaseUrl()}/api/simulate/compare`,
      { method: "POST", body: JSON.stringify(req) },
      4500
    );
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: runLocalComparison(req), mode: "local_demo" };
  }
}

export async function runOptimizer(
  req: SimulationRequest
): Promise<{ data: OptimizeResponse; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<OptimizeResponse>(
      `${getApiBaseUrl()}/api/optimize`,
      { method: "POST", body: JSON.stringify({ demandProfile: req.demandProfile, seed: req.seed }) },
      8000
    );
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: runLocalOptimizer(req), mode: "local_demo" };
  }
}

export async function runWhatIf(
  prompt: string,
  current: SimulationRequest
): Promise<{ data: SimulationRequest; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<SimulationRequest>(
      `${getApiBaseUrl()}/api/what-if`,
      { method: "POST", body: JSON.stringify({ prompt, current }) },
      6000
    );
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: parseLocalWhatIf(prompt, current), mode: "local_demo" };
  }
}

export async function getGroundTruth(): Promise<{ data: GroundTruthResponse; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<GroundTruthResponse>(
      `${getApiBaseUrl()}/api/ground-truth`,
      { method: "GET" },
      4500
    );
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: GROUND_TRUTH_FALLBACK, mode: "local_demo" };
  }
}

export async function generateFicha(
  sim: CompareSimulationResponse
): Promise<{ data: FichaResponse; mode: BackendMode }> {
  try {
    const data = await fetchWithTimeout<FichaResponse>(
      `${getApiBaseUrl()}/api/ficha`,
      { method: "POST", body: JSON.stringify(sim) },
      6000
    );
    return { data, mode: "fastapi_live" };
  } catch {
    return { data: buildLocalFicha(sim), mode: "local_demo" };
  }
}

export async function requestVoiceAudio(text: string): Promise<{ audioUrl?: string; fallback: boolean }> {
  try {
    const res = await fetch("/api/voice-brief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.includes("audio")) {
      const blob = await res.blob();
      return { audioUrl: URL.createObjectURL(blob), fallback: false };
    }
    return { fallback: true };
  } catch {
    return { fallback: true };
  }
}
