import { DEMO_PRESETS, EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { sanitizeUserText } from "@/lib/format";
import { GROUND_TRUTH_FALLBACK } from "@/data/groundTruthCache";
import {
  buildLocalFicha,
  parseLocalWhatIf,
  runLocalComparison,
  runLocalOptimizer,
} from "@/lib/localSim";
import {
  CompareSimulationResponse,
  CorridorId,
  DemandProfile,
  FichaResponse,
  GroundTruthResponse,
  NetworkEdge,
  NetworkGraph,
  NetworkLandmark,
  OptimizeResponse,
  ParetoCandidate,
  SimulationRequest,
} from "@/types/contract";

export { sanitizeUserText };

export const API_URL_STORAGE_KEY = "nudocero_api_url";
export const DEFAULT_API_BASE_URL = "http://localhost:8000";
export const API_URL_CHANGE_EVENT = "nudocero:api-url-change";

/**
 * fastapi_live: respuesta del motor de tráfico en vivo (API).
 * cached_mock: resultado precalculado por el mismo motor (archivos en /mock, mismo origen), sin API.
 * local_demo: aproximación local del navegador (localSim), cifras no comparables con la API.
 */
export type BackendMode = "fastapi_live" | "cached_mock" | "local_demo";

export type PerkId = "velum" | "croma" | "firecrawl" | "mistral" | "elevenlabs";

export type PerkStatus = "live" | "cached" | "standby" | "fallback";

export interface BackendEngineInfo {
  version?: string;
  compare?: "ctm" | "mock" | string;
  simulatePhasesCtm: string[];
}

export interface BackendHealthDetails {
  mode: BackendMode;
  apiBaseUrl: string;
  latencyMs: number | null;
  checkedAt: string;
  perks: Record<Exclude<PerkId, "elevenlabs">, PerkStatus>;
  backendElevenLabs?: PerkStatus;
  perkKeyDetails?: Partial<Record<PerkId, Record<string, string>>>;
  engine?: BackendEngineInfo;
  cacheFiles?: string[];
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

const VALID_CORRIDORS = new Set<CorridorId>([
  "vespucio_troncal",
  "caletera",
  "acceso_cortijo",
  "enlace_ruta5",
]);

// API desplegada. En el navegador se consume vía el proxy same-origin /backend (rewrite en next.config.ts),
// porque el backend solo admite CORS desde nudocero.vercel.app (localhost, previews o IP de LAN quedan bloqueados).
export const DEPLOYED_API_BASE_URL = "https://nudocero-api.vercel.app";
export const API_PROXY_PATH = "/backend";

function normalizeApiUrl(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) {
    // Ruta relativa same-origin (proxy)
    return trimmed.replace(/\/api\/health\/?$/i, "").replace(/\/+$/, "") || "/";
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProtocol.replace(/\/api\/health\/?$/i, "").replace(/\/+$/, "");
}

/** En el navegador, la URL desplegada se reescribe al proxy same-origin para evitar el bloqueo CORS. */
function viaProxyIfDeployed(url: string): string {
  if (typeof window === "undefined") return url;
  return url.toLowerCase() === DEPLOYED_API_BASE_URL ? API_PROXY_PATH : url;
}

export function getDefaultApiBaseUrl(): string {
  const fromEnv = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL);
  if (!fromEnv) {
    return typeof window !== "undefined" ? API_PROXY_PATH : DEPLOYED_API_BASE_URL;
  }
  return viaProxyIfDeployed(fromEnv);
}

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const stored = normalizeApiUrl(window.localStorage.getItem(API_URL_STORAGE_KEY));
      if (stored) {
        return viaProxyIfDeployed(stored);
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

function sanitizeFiniteNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function sanitizeDemandProfile(demand: DemandProfile): DemandProfile {
  const clean: DemandProfile = {
    carsPerHour: sanitizeFiniteNumber(demand.carsPerHour, 2400),
    trucksPerHour: sanitizeFiniteNumber(demand.trucksPerHour, 380),
    horizonSec: sanitizeFiniteNumber(demand.horizonSec, 3600),
  };
  if (demand.peakMultiplier !== undefined && demand.peakMultiplier !== null && Number.isFinite(demand.peakMultiplier)) {
    clean.peakMultiplier = demand.peakMultiplier;
  }
  return clean;
}

function sanitizeSimulationRequest(
  req: SimulationRequest,
  options: { omitPhase?: boolean } = {}
): SimulationRequest {
  const shiftPct = Math.min(60, Math.max(0, sanitizeFiniteNumber(req.construction.truckOffPeakShiftPct, 0)));
  const clean: SimulationRequest = {
    seed: Math.round(sanitizeFiniteNumber(req.seed, 42)),
    scenarioId: "el_cortijo_vespucio",
    demandProfile: sanitizeDemandProfile(req.demandProfile),
    intervention: {
      directAccessRamp: Boolean(req.intervention.directAccessRamp),
      decelerationLane: Boolean(req.intervention.decelerationLane),
      adaptiveSignals: Boolean(req.intervention.adaptiveSignals),
      dedicatedTruckBay: Boolean(req.intervention.dedicatedTruckBay),
    },
    construction: {
      durationMonths: sanitizeFiniteNumber(req.construction.durationMonths, 8),
      closedLanes: req.construction.closedLanes === 2 ? 2 : 1,
      nightWorkOnly: Boolean(req.construction.nightWorkOnly),
      truckOffPeakShiftPct: shiftPct,
      tempDetourActive: Boolean(req.construction.tempDetourActive),
      tempSignalsActive: Boolean(req.construction.tempSignalsActive),
    },
  };

  if (!options.omitPhase && req.phase) {
    clean.phase = req.phase;
  }
  if (typeof req.includeNearbyRoadworks === "boolean") {
    clean.includeNearbyRoadworks = req.includeNearbyRoadworks;
  }
  return clean;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  return entries.length > 0 && entries.every(([, v]) => typeof v === "string");
}

function parsePerkFlag(value: unknown, cachedFallback: boolean): PerkStatus | undefined {
  if (typeof value === "boolean") {
    return value ? "live" : cachedFallback ? "cached" : "fallback";
  }
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["presente", "live", "ok", "true", "ready", "configured", "active", "enabled", "connected"].includes(v)) {
      return "live";
    }
    if (["cached", "cache", "snapshot", "cached_snapshot", "warm"].includes(v)) {
      return "cached";
    }
    if (["standby", "idle", "unknown"].includes(v)) {
      return "standby";
    }
    if (["ausente", "false", "missing", "unconfigured", "disabled", "fallback", "offline", "local", "mock"].includes(v)) {
      return cachedFallback ? "cached" : "fallback";
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>;
    if ("configured" in rec) return parsePerkFlag(rec.configured, cachedFallback);
    if ("enabled" in rec) return parsePerkFlag(rec.enabled, cachedFallback);
    if ("live" in rec) return parsePerkFlag(rec.live, cachedFallback);
    if ("status" in rec) return parsePerkFlag(rec.status, cachedFallback);
    if ("mode" in rec) return parsePerkFlag(rec.mode, cachedFallback);

    // Seba's FastAPI format: { "VELUM_API_KEY": "presente" | "ausente", ... }
    const values = Object.values(rec).filter((v): v is string => typeof v === "string");
    if (values.length > 0) {
      const normalized = values.map((v) => v.trim().toLowerCase());
      const allPresent = normalized.every((v) =>
        ["presente", "live", "ok", "true", "configured", "present"].includes(v)
      );
      if (allPresent) return "live";
      return cachedFallback ? "cached" : "fallback";
    }
  }
  return undefined;
}

function extractPerkEntry(
  payload: Record<string, unknown>,
  aliases: string[],
  cachedFallback: boolean
): { status: PerkStatus; keyDetails?: Record<string, string> } {
  const containers: Record<string, unknown>[] = [];
  for (const nestedKey of ["keys", "perks", "integrations", "services", "providers"]) {
    const candidate = payload[nestedKey];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      containers.push(candidate as Record<string, unknown>);
    }
  }
  containers.push(payload);

  for (const container of containers) {
    for (const [k, v] of Object.entries(container)) {
      const normalizedKey = k.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (aliases.includes(normalizedKey)) {
        const parsed = parsePerkFlag(v, cachedFallback);
        if (parsed) {
          return {
            status: parsed,
            keyDetails: isStringRecord(v) ? v : undefined,
          };
        }
      }
    }
  }
  return { status: "standby" };
}

function parseEngineInfo(payload: Record<string, unknown>): BackendEngineInfo | undefined {
  const version = typeof payload.engineVersion === "string" ? payload.engineVersion : undefined;
  const rawEngine = payload.engine;
  if (rawEngine && typeof rawEngine === "object" && !Array.isArray(rawEngine)) {
    const rec = rawEngine as Record<string, unknown>;
    const phases = Array.isArray(rec.simulatePhasesCtm)
      ? rec.simulatePhasesCtm.filter((p): p is string => typeof p === "string")
      : [];
    const compare = typeof rec.compare === "string" ? rec.compare : undefined;
    return {
      version,
      compare,
      simulatePhasesCtm: phases,
    };
  }
  if (version) {
    return { version, simulatePhasesCtm: [] };
  }
  return undefined;
}

interface GeoJsonFeature {
  type?: string;
  id?: string | number;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
  properties?: Record<string, unknown>;
}

interface BackendNetworkGeoJson {
  type?: string;
  features?: GeoJsonFeature[];
  properties?: {
    scenarioId?: string;
    source?: string;
    bbox?: {
      south?: number;
      west?: number;
      north?: number;
      east?: number;
    };
    tagGantries?: unknown[];
  };
  // Legacy / already-normalized NetworkGraph shape support
  edges?: NetworkEdge[];
  landmarks?: NetworkLandmark[];
  center?: [number, number];
  zoom?: number;
}

function toLonLatPair(raw: unknown): [number, number] | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const lon = Number(raw[0]);
  const lat = Number(raw[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return [lon, lat];
}

function parseNetworkGraph(raw: BackendNetworkGeoJson): NetworkGraph {
  if (Array.isArray(raw.edges) && raw.edges.length > 0 && Array.isArray(raw.landmarks)) {
    return {
      scenarioId: "el_cortijo_vespucio",
      center: toLonLatPair(raw.center) ?? EL_CORTIJO_NETWORK.center,
      zoom: typeof raw.zoom === "number" && Number.isFinite(raw.zoom) ? raw.zoom : EL_CORTIJO_NETWORK.zoom,
      edges: raw.edges,
      landmarks: raw.landmarks,
    };
  }

  if (raw.type === "FeatureCollection" && Array.isArray(raw.features)) {
    const edges: NetworkEdge[] = [];

    for (const feature of raw.features) {
      if (feature.geometry?.type !== "LineString" || !Array.isArray(feature.geometry.coordinates)) {
        continue;
      }
      const coords = feature.geometry.coordinates
        .map(toLonLatPair)
        .filter((pt): pt is [number, number] => pt !== null);
      if (coords.length < 2) continue;

      const props = feature.properties ?? {};
      const edgeId = String(feature.id ?? props.id ?? "").trim();
      if (!edgeId) continue;

      const rawCorridor = String(props.corridorId ?? props.corridor ?? "vespucio_troncal") as CorridorId;
      const corridor: CorridorId = VALID_CORRIDORS.has(rawCorridor) ? rawCorridor : "vespucio_troncal";

      edges.push({
        id: edgeId,
        name: typeof props.name === "string" && props.name.trim() ? props.name : edgeId,
        corridor,
        lanes: Math.max(1, Math.round(sanitizeFiniteNumber(props.lanes, 2))),
        lengthM: Math.max(10, Math.round(sanitizeFiniteNumber(props.lengthM, 300))),
        freeFlowKmh: Math.max(10, Math.round(sanitizeFiniteNumber(props.freeFlowKmh, 50))),
        isConstructionZone: Boolean(props.underConstruction ?? props.isConstructionZone),
        isProposedRamp: Boolean(props.proposedOnly ?? props.isProposedRamp),
        isDetour: Boolean(props.isDetour),
        coordinates: coords,
      });
    }

    if (edges.length === 0) {
      return EL_CORTIJO_NETWORK;
    }

    const bbox = raw.properties?.bbox;
    let center: [number, number] = EL_CORTIJO_NETWORK.center;
    if (
      bbox &&
      typeof bbox.west === "number" &&
      typeof bbox.east === "number" &&
      typeof bbox.south === "number" &&
      typeof bbox.north === "number"
    ) {
      center = [
        Number(((bbox.west + bbox.east) / 2).toFixed(5)),
        Number(((bbox.south + bbox.north) / 2).toFixed(5)),
      ];
    }

    // Preserve El Cortijo landmarks (reubicados sobre la geometría OSM) and enrich with any backend tagGantries.
    // Las coordenadas de EL_CORTIJO_NETWORK calzan con la red esquemática, no con la de OSM.
    const OSM_LANDMARK_OVERRIDES: Record<string, Partial<NetworkLandmark>> = {
      // Enlace Ruta 5 / Autopista Central × Vespucio (entre ramp_r5_vt y ramp_vt_r5)
      nudo_quilicura: { coordinates: [-70.7013, -33.3646] },
      // Sobre la troncal de Vespucio Norte, oriente del nudo (vt_eb_e). Ubicación y tarifa no verificadas en terreno.
      portico_p8: { coordinates: [-70.6905, -33.3665], sublabel: "Vespucio Norte · ubicación referencial" },
    };
    const landmarks: NetworkLandmark[] = EL_CORTIJO_NETWORK.landmarks.map((lm) =>
      OSM_LANDMARK_OVERRIDES[lm.id] ? { ...lm, ...OSM_LANDMARK_OVERRIDES[lm.id] } : lm
    );
    const existingIds = new Set(landmarks.map((lm) => lm.id.toLowerCase()));
    const existingLabels = new Set(landmarks.map((lm) => lm.label.toLowerCase()));

    const rawGantries = Array.isArray(raw.properties?.tagGantries) ? raw.properties.tagGantries : [];
    rawGantries.forEach((item, idx) => {
      if (!item || typeof item !== "object") return;
      const g = item as Record<string, unknown>;
      const coords =
        toLonLatPair(g.coordinates) ??
        (typeof g.lon === "number" && typeof g.lat === "number"
          ? ([g.lon, g.lat] as [number, number])
          : typeof g.lng === "number" && typeof g.lat === "number"
            ? ([g.lng, g.lat] as [number, number])
            : null);
      if (!coords) return;

      const id = String(g.id ?? `tag_gantry_${idx + 1}`);
      const label = String(g.label ?? g.name ?? g.gantry ?? `Pórtico TAG ${idx + 1}`);
      if (existingIds.has(id.toLowerCase()) || existingLabels.has(label.toLowerCase())) return;

      const sublabel = String(
        g.sublabel ??
          g.tariffSummary ??
          (typeof g.peakClp === "number" ? `Vespucio Norte · Punta $${g.peakClp}` : "Pórtico TAG Vespucio Norte")
      );
      landmarks.push({
        id,
        label,
        sublabel,
        kind: "gantry",
        coordinates: coords,
      });
      existingIds.add(id.toLowerCase());
      existingLabels.add(label.toLowerCase());
    });

    return {
      scenarioId: "el_cortijo_vespucio",
      center,
      zoom: EL_CORTIJO_NETWORK.zoom,
      edges,
      landmarks,
    };
  }

  return EL_CORTIJO_NETWORK;
}

interface BackendParetoCandidate {
  id?: string;
  label: string;
  config: SimulationRequest;
  delayDeltaPct: number;
  constructionPeakDeltaPct?: number;
  movedCongestion: boolean;
  paybackMonths: number;
  capexMClp: number;
}

interface BackendOptimizeResponse {
  source?: "velum_live" | "local_pareto";
  evaluatedCount: number;
  bestConfig: SimulationRequest;
  paretoCandidates: BackendParetoCandidate[];
  reasoning: string;
}

function adaptOptimizeResponse(raw: BackendOptimizeResponse): OptimizeResponse {
  const isFallbackReasoning = /fallback|sin velum|determinista/i.test(raw.reasoning || "");
  const source: OptimizeResponse["source"] = raw.source ?? (isFallbackReasoning ? "local_pareto" : "velum_live");

  const paretoCandidates: ParetoCandidate[] = (raw.paretoCandidates ?? []).map((cand, idx) => {
    const slug = (cand.label || `cand_${idx + 1}`)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 28);

    const constructionPeakDeltaPct =
      typeof cand.constructionPeakDeltaPct === "number" && Number.isFinite(cand.constructionPeakDeltaPct)
        ? Math.round(cand.constructionPeakDeltaPct)
        : null; // la API no lo envía: no se inventa una cifra

    return {
      id: cand.id || `pareto_${idx + 1}_${slug || "opt"}`,
      label: cand.label,
      config: cand.config,
      delayDeltaPct: Math.round(cand.delayDeltaPct * 10) / 10,
      constructionPeakDeltaPct,
      movedCongestion: Boolean(cand.movedCongestion),
      paybackMonths: Math.round(cand.paybackMonths * 10) / 10,
      capexMClp: Math.round(cand.capexMClp),
    };
  });

  return {
    source,
    evaluatedCount: raw.evaluatedCount,
    bestConfig: raw.bestConfig,
    paretoCandidates,
    reasoning: sanitizeUserText(raw.reasoning),
  };
}

interface BackendWhatIfResponse {
  request?: SimulationRequest;
  explanation?: string;
  source?: "live" | "cached_snapshot" | "rule_based";
}

interface BackendFichaSection {
  title: string;
  body: string;
}

interface BackendFichaResponse {
  title?: string;
  subtitle?: string;
  sections?: BackendFichaSection[];
  unverifiedAssumptions?: string[];
  source?: "live" | "template" | "mistral_live" | "local_structured";
  // Legacy / already-adapted FichaResponse fields
  executiveSummary?: string;
  antiSpillbackVerdict?: string;
  constructionPlanSummary?: string;
  concessionRecommendation?: string;
  voiceScript15s?: string;
  reproducibleHash?: string;
}

function findFichaSection(sections: BackendFichaSection[], pattern: RegExp): string | undefined {
  const match = sections.find((s) => pattern.test(s.title));
  return match?.body?.trim() || undefined;
}

function adaptFichaResponse(raw: BackendFichaResponse, sim: CompareSimulationResponse): FichaResponse {
  const local = buildLocalFicha(sim);
  const assumptions = Array.isArray(raw.unverifiedAssumptions)
    ? raw.unverifiedAssumptions.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
    : undefined;

  // If backend already returns frontend shape, keep it with local voiceScript fallback
  if (raw.executiveSummary && raw.antiSpillbackVerdict && raw.constructionPlanSummary && raw.concessionRecommendation) {
    return {
      source: raw.source === "live" || raw.source === "mistral_live" ? "mistral_live" : "local_structured",
      title: raw.title || local.title,
      executiveSummary: raw.executiveSummary,
      antiSpillbackVerdict: raw.antiSpillbackVerdict,
      constructionPlanSummary: raw.constructionPlanSummary,
      concessionRecommendation: raw.concessionRecommendation,
      voiceScript15s: raw.voiceScript15s || local.voiceScript15s,
      reproducibleHash: raw.reproducibleHash || sim.reproducibleHash || local.reproducibleHash,
      subtitle: raw.subtitle?.trim() || undefined,
      unverifiedAssumptions: assumptions,
      origin: "api",
    };
  }

  const sections = Array.isArray(raw.sections) ? raw.sections : [];
  const casoBody = findFichaSection(sections, /caso|contexto|resumen/i);
  const efectoBody = findFichaSection(sections, /efecto|kpi|medido|resultado/i);
  const spillbackBody = findFichaSection(sections, /movi|taco|spillback|veredicto/i);
  const paybackBody = findFichaSection(sections, /payback|obra|refuerzo|construcc/i);
  const concessionBody = findFichaSection(sections, /costo|permiso|incentivo|concesi/i);
  const peopleBody = findFichaSection(sections, /personas|afectad/i);

  const summaryParts = [casoBody, efectoBody].filter((p): p is string => Boolean(p));
  const executiveSummary =
    summaryParts.length > 0
      ? summaryParts.join(" ")
      : raw.subtitle
        ? `${raw.subtitle}. ${local.executiveSummary}`
        : local.executiveSummary;

  return {
    source: raw.source === "live" || raw.source === "mistral_live" ? "mistral_live" : "local_structured",
    title: raw.title?.trim() || local.title,
    executiveSummary,
    antiSpillbackVerdict: spillbackBody || local.antiSpillbackVerdict,
    constructionPlanSummary: paybackBody || local.constructionPlanSummary,
    concessionRecommendation: concessionBody || local.concessionRecommendation,
    voiceScript15s: raw.voiceScript15s?.trim() || local.voiceScript15s,
    reproducibleHash: sim.reproducibleHash || local.reproducibleHash,
    subtitle: raw.subtitle?.trim() || undefined,
    affectedPeople: peopleBody,
    unverifiedAssumptions: assumptions,
    origin: "api",
  };
}

async function fetchWithTimeout<T>(url: string, options: RequestInit = {}, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      // Content-Type solo con cuerpo: un GET simple no necesita preflight CORS
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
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
      5000
    );
    const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const latencyMs = Math.max(1, Math.round(endedAt - startedAt));
    const safePayload = payload && typeof payload === "object" ? payload : {};

    const cacheRec =
      safePayload.cache && typeof safePayload.cache === "object" && !Array.isArray(safePayload.cache)
        ? (safePayload.cache as Record<string, unknown>)
        : undefined;
    const cacheFiles = Array.isArray(cacheRec?.files)
      ? cacheRec.files.filter((f): f is string => typeof f === "string")
      : [];
    const hasGroundTruthCache = cacheFiles.some((f) => /ground_truth/i.test(f));

    const velum = extractPerkEntry(safePayload, ["velum", "velumlabs", "velumapikey", "optimizer"], false);
    const croma = extractPerkEntry(safePayload, ["croma", "cromaapikey", "permits"], hasGroundTruthCache);
    const firecrawl = extractPerkEntry(safePayload, ["firecrawl", "firecrawlapikey", "groundtruth"], hasGroundTruthCache);
    const mistral = extractPerkEntry(safePayload, ["mistral", "mistralai", "mistralapikey", "llm"], false);
    const elevenlabs = extractPerkEntry(safePayload, ["elevenlabs", "elevenlabsapikey", "voice", "tts"], false);

    const perkKeyDetails: Partial<Record<PerkId, Record<string, string>>> = {};
    if (velum.keyDetails) perkKeyDetails.velum = velum.keyDetails;
    if (croma.keyDetails) perkKeyDetails.croma = croma.keyDetails;
    if (firecrawl.keyDetails) perkKeyDetails.firecrawl = firecrawl.keyDetails;
    if (mistral.keyDetails) perkKeyDetails.mistral = mistral.keyDetails;
    if (elevenlabs.keyDetails) perkKeyDetails.elevenlabs = elevenlabs.keyDetails;

    return {
      mode: "fastapi_live",
      apiBaseUrl,
      latencyMs,
      checkedAt: new Date().toISOString(),
      rawStatus: typeof safePayload.status === "string" ? safePayload.status : "ok",
      engine: parseEngineInfo(safePayload),
      cacheFiles,
      perks: {
        velum: velum.status,
        croma: croma.status,
        firecrawl: firecrawl.status,
        mistral: mistral.status,
      },
      backendElevenLabs: elevenlabs.status === "standby" ? undefined : elevenlabs.status,
      perkKeyDetails,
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

export async function getNetworkGraph(
  timeoutMs = 6000
): Promise<{ data: NetworkGraph; mode: BackendMode }> {
  try {
    const raw = await fetchWithTimeout<BackendNetworkGeoJson>(
      `${getApiBaseUrl()}/api/network`,
      { method: "GET" },
      timeoutMs
    );
    return { data: parseNetworkGraph(raw), mode: "fastapi_live" };
  } catch {
    return { data: EL_CORTIJO_NETWORK, mode: "local_demo" };
  }
}

// Resultados precalculados por el backend (backend/data/mock) para los 3 presets de la demo,
// servidos desde frontend/public/mock (mismo origen: funcionan sin API ni internet).
const CACHED_PRESET_FILES: Record<string, string> = {
  trap_spillback: "preset1_acceso_sin_desaceleracion.json",
  construction_valley: "preset2_obra_diurna_sin_refuerzo.json",
  nudocero_optimal: "preset3_nudocero_refuerzo.json",
};

function sameFields(a: object, b: object): boolean {
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ra), ...Object.keys(rb)]);
  for (const k of keys) {
    const va = ra[k];
    const vb = rb[k];
    if (typeof va === "boolean" || typeof vb === "boolean") {
      if (Boolean(va) !== Boolean(vb)) return false;
    } else if (Number(va) !== Number(vb)) {
      return false;
    }
  }
  return true;
}

/** Devuelve el archivo precalculado si el request coincide exactamente con un preset de la demo. */
function matchCachedPresetFile(req: SimulationRequest): string | null {
  if (req.includeNearbyRoadworks) return null;
  for (const preset of DEMO_PRESETS) {
    const file = CACHED_PRESET_FILES[preset.id];
    if (!file) continue;
    const p = preset.request;
    if (
      Number(req.seed) === Number(p.seed) &&
      sameFields(req.demandProfile, p.demandProfile) &&
      sameFields(req.intervention, p.intervention) &&
      sameFields(req.construction, p.construction)
    ) {
      return file;
    }
  }
  return null;
}

async function loadCachedComparison(req: SimulationRequest): Promise<CompareSimulationResponse | null> {
  const file = matchCachedPresetFile(req);
  if (!file || typeof window === "undefined") return null;
  try {
    const data = await fetchWithTimeout<CompareSimulationResponse>(`/mock/${file}`, { method: "GET" }, 5000);
    if (!data?.phases?.base?.frames?.length || !data.reproducibleHash) return null;
    return data;
  } catch {
    return null;
  }
}

/** Red de la API guardada como snapshot (mismos ids que los resultados precalculados y en vivo). */
export async function getCachedNetworkGraph(): Promise<NetworkGraph | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = await fetchWithTimeout<BackendNetworkGeoJson>("/mock/network.json", { method: "GET" }, 5000);
    const parsed = parseNetworkGraph(raw);
    return parsed.edges.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function compareSimulation(
  req: SimulationRequest
): Promise<{ data: CompareSimulationResponse; mode: BackendMode }> {
  try {
    const payload = sanitizeSimulationRequest(req, { omitPhase: true });
    const data = await fetchWithTimeout<CompareSimulationResponse>(
      `${getApiBaseUrl()}/api/simulate/compare`,
      { method: "POST", body: JSON.stringify(payload) },
      6000
    );
    return { data, mode: "fastapi_live" };
  } catch {
    const cached = await loadCachedComparison(req);
    if (cached) return { data: cached, mode: "cached_mock" };
    return { data: runLocalComparison(req), mode: "local_demo" };
  }
}

export async function runOptimizer(
  req: SimulationRequest
): Promise<{ data: OptimizeResponse; mode: BackendMode }> {
  try {
    // Seba's OptimizeRequest uses extra='forbid': send ONLY { demandProfile } (no seed)
    const body = { demandProfile: sanitizeDemandProfile(req.demandProfile) };
    const raw = await fetchWithTimeout<BackendOptimizeResponse>(
      `${getApiBaseUrl()}/api/optimize`,
      { method: "POST", body: JSON.stringify(body) },
      8000
    );
    return { data: adaptOptimizeResponse(raw), mode: "fastapi_live" };
  } catch {
    return { data: runLocalOptimizer(req), mode: "local_demo" };
  }
}

export async function runWhatIf(
  prompt: string,
  current: SimulationRequest
): Promise<{
  data: SimulationRequest;
  mode: BackendMode;
  source?: "live" | "cached_snapshot" | "rule_based";
  explanation?: string;
}> {
  try {
    // Seba's WhatIfRequest uses extra='forbid': send ONLY { text }
    const raw = await fetchWithTimeout<BackendWhatIfResponse & Partial<SimulationRequest>>(
      `${getApiBaseUrl()}/api/what-if`,
      { method: "POST", body: JSON.stringify({ text: prompt }) },
      6000
    );
    if (raw.request && raw.request.demandProfile && raw.request.intervention && raw.request.construction) {
      return { data: raw.request, mode: "fastapi_live", source: raw.source, explanation: raw.explanation };
    }
    if (raw.demandProfile && raw.intervention && raw.construction) {
      return { data: raw as SimulationRequest, mode: "fastapi_live", source: raw.source, explanation: raw.explanation };
    }
    throw new Error("Invalid what-if payload");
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
    // Seba's POST /api/ficha expects SimulationRequest (extra='forbid', without phase)
    const payload = sanitizeSimulationRequest(sim.request, { omitPhase: true });
    const raw = await fetchWithTimeout<BackendFichaResponse>(
      `${getApiBaseUrl()}/api/ficha`,
      { method: "POST", body: JSON.stringify(payload) },
      6000
    );
    return { data: adaptFichaResponse(raw, sim), mode: "fastapi_live" };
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

// ---------------------------------------------------------------------------
// Extras fuera del contrato: /api/sequence y /api/sensitivity.
// Devuelven null ante cualquier error (el panel se oculta en modo sin backend).
// ---------------------------------------------------------------------------

export interface SequencePath {
  label: string;
  curve: { month: number; netHours: number }[];
  firstPositiveMonth: number | null;
  cumulativeHours24: number;
  cumulativeHours60: number;
}

export interface SequenceResponse {
  paths: Record<string, SequencePath>;
  best?: string;
}

export interface SensitivityPresetSummary {
  verdictStableAcrossSeeds: boolean;
  movedCongestionPost: boolean;
  paybackReinforcedMin: number;
  paybackReinforcedMax: number;
}

export interface SensitivityResponse {
  seeds: number[];
  demandMultipliers: number[];
  summary: Record<string, SensitivityPresetSummary>;
}

export async function getSequence(req: SimulationRequest): Promise<SequenceResponse | null> {
  try {
    const payload = sanitizeSimulationRequest(req, { omitPhase: true });
    const raw = await fetchWithTimeout<SequenceResponse>(
      `${getApiBaseUrl()}/api/sequence`,
      { method: "POST", body: JSON.stringify(payload) },
      8000
    );
    if (!raw || !raw.paths || typeof raw.paths !== "object") return null;
    const valid = Object.values(raw.paths).every((p) => p && Array.isArray(p.curve) && p.curve.length > 1);
    return valid && Object.keys(raw.paths).length > 0 ? raw : null;
  } catch {
    return null;
  }
}

export async function getSensitivity(): Promise<SensitivityResponse | null> {
  try {
    const raw = await fetchWithTimeout<SensitivityResponse>(
      `${getApiBaseUrl()}/api/sensitivity`,
      { method: "GET" },
      8000
    );
    if (!raw || !raw.summary || typeof raw.summary !== "object") return null;
    return raw;
  } catch {
    return null;
  }
}
