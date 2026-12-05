import { SimulationPhase, SimulationRequest } from "@/types/contract";

const VALID_PHASES: readonly SimulationPhase[] = [
  "base",
  "construction_raw",
  "construction_reinforced",
  "post_construction",
] as const;

const SCENARIO_PARAM_KEYS = [
  "seed",
  "ph",
  "cars",
  "trucks",
  "hor",
  "peak",
  "ramp",
  "decel",
  "sig",
  "bay",
  "dur",
  "lanes",
  "night",
  "shift",
  "detour",
  "tsig",
  "works",
] as const;

export interface DecodedScenarioUrl {
  request: SimulationRequest;
  phase?: SimulationPhase;
  hasScenarioParams: boolean;
}

function toFiniteNumber(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function toBoolean(raw: string | null, fallback: boolean): boolean {
  if (raw === null) return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "1" || v === "true" || v === "yes") return true;
  if (v === "0" || v === "false" || v === "no") return false;
  return fallback;
}

function toPhase(raw: string | null, fallback?: SimulationPhase): SimulationPhase | undefined {
  if (!raw) return fallback;
  const trimmed = raw.trim() as SimulationPhase;
  return VALID_PHASES.includes(trimmed) ? trimmed : fallback;
}

function toSearchParams(search: string | URLSearchParams): URLSearchParams {
  if (search instanceof URLSearchParams) {
    return search;
  }
  const trimmed = search.trim();
  if (!trimmed) return new URLSearchParams();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).searchParams;
    } catch {
      return new URLSearchParams();
    }
  }
  return new URLSearchParams(trimmed.startsWith("?") ? trimmed.slice(1) : trimmed);
}

/**
 * Codifica de forma pura y determinista una configuración de simulación y fase activa
 * a query params compactos para compartir/reproducir por URL.
 */
export function encodeScenarioToSearchParams(
  req: SimulationRequest,
  phase?: SimulationPhase
): URLSearchParams {
  const params = new URLSearchParams();

  const seed = Math.round(toFiniteNumber(String(req.seed), 0, 999999, 42));
  params.set("seed", String(seed));

  if (phase && VALID_PHASES.includes(phase)) {
    params.set("ph", phase);
  }

  params.set("cars", String(Math.round(toFiniteNumber(String(req.demandProfile.carsPerHour), 100, 20000, 2400))));
  params.set("trucks", String(Math.round(toFiniteNumber(String(req.demandProfile.trucksPerHour), 0, 5000, 380))));
  params.set("hor", String(Math.round(toFiniteNumber(String(req.demandProfile.horizonSec), 300, 14400, 3600))));

  if (req.demandProfile.peakMultiplier !== undefined && Number.isFinite(req.demandProfile.peakMultiplier)) {
    const peak = Math.round(toFiniteNumber(String(req.demandProfile.peakMultiplier), 0.5, 3, 1) * 100) / 100;
    params.set("peak", String(peak));
  }

  params.set("ramp", req.intervention.directAccessRamp ? "1" : "0");
  params.set("decel", req.intervention.decelerationLane ? "1" : "0");
  params.set("sig", req.intervention.adaptiveSignals ? "1" : "0");
  params.set("bay", req.intervention.dedicatedTruckBay ? "1" : "0");

  const dur = Math.round(toFiniteNumber(String(req.construction.durationMonths), 1, 48, 8) * 10) / 10;
  const shift = Math.round(toFiniteNumber(String(req.construction.truckOffPeakShiftPct), 0, 60, 0) * 10) / 10;
  params.set("dur", String(dur));
  params.set("lanes", req.construction.closedLanes === 2 ? "2" : "1");
  params.set("night", req.construction.nightWorkOnly ? "1" : "0");
  params.set("shift", String(shift));
  params.set("detour", req.construction.tempDetourActive ? "1" : "0");
  params.set("tsig", req.construction.tempSignalsActive ? "1" : "0");

  if (typeof req.includeNearbyRoadworks === "boolean") {
    params.set("works", req.includeNearbyRoadworks ? "1" : "0");
  }

  return params;
}

/**
 * Decodifica de forma pura y tolerante a errores los query params de una URL compartida
 * en un SimulationRequest válido (respetando rangos del contrato) y la fase seleccionada.
 */
export function decodeScenarioFromSearchParams(
  search: string | URLSearchParams,
  fallbackReq: SimulationRequest,
  fallbackPhase?: SimulationPhase
): DecodedScenarioUrl {
  const params = toSearchParams(search);
  const hasScenarioParams = SCENARIO_PARAM_KEYS.some((key) => params.has(key));

  if (!hasScenarioParams) {
    return {
      request: fallbackReq,
      phase: fallbackPhase,
      hasScenarioParams: false,
    };
  }

  const rawLanes = params.get("lanes");
  const closedLanes: 1 | 2 =
    rawLanes === "2" ? 2 : rawLanes === "1" ? 1 : fallbackReq.construction.closedLanes === 2 ? 2 : 1;

  const fallbackPeak = fallbackReq.demandProfile.peakMultiplier;
  const peakRaw = params.get("peak");
  const peakMultiplier =
    peakRaw !== null
      ? Math.round(toFiniteNumber(peakRaw, 0.5, 3, fallbackPeak ?? 1) * 100) / 100
      : fallbackPeak;

  const worksRaw = params.get("works");
  const includeNearbyRoadworks =
    worksRaw !== null
      ? toBoolean(worksRaw, Boolean(fallbackReq.includeNearbyRoadworks))
      : fallbackReq.includeNearbyRoadworks;

  const request: SimulationRequest = {
    seed: Math.round(toFiniteNumber(params.get("seed"), 0, 999999, fallbackReq.seed)),
    scenarioId: "el_cortijo_vespucio",
    demandProfile: {
      carsPerHour: Math.round(
        toFiniteNumber(params.get("cars"), 100, 20000, fallbackReq.demandProfile.carsPerHour)
      ),
      trucksPerHour: Math.round(
        toFiniteNumber(params.get("trucks"), 0, 5000, fallbackReq.demandProfile.trucksPerHour)
      ),
      horizonSec: Math.round(
        toFiniteNumber(params.get("hor"), 300, 14400, fallbackReq.demandProfile.horizonSec)
      ),
      ...(peakMultiplier !== undefined ? { peakMultiplier } : {}),
    },
    intervention: {
      directAccessRamp: toBoolean(params.get("ramp"), fallbackReq.intervention.directAccessRamp),
      decelerationLane: toBoolean(params.get("decel"), fallbackReq.intervention.decelerationLane),
      adaptiveSignals: toBoolean(params.get("sig"), fallbackReq.intervention.adaptiveSignals),
      dedicatedTruckBay: toBoolean(params.get("bay"), fallbackReq.intervention.dedicatedTruckBay),
    },
    construction: {
      durationMonths:
        Math.round(
          toFiniteNumber(params.get("dur"), 1, 48, fallbackReq.construction.durationMonths) * 10
        ) / 10,
      closedLanes,
      nightWorkOnly: toBoolean(params.get("night"), fallbackReq.construction.nightWorkOnly),
      truckOffPeakShiftPct:
        Math.round(
          toFiniteNumber(params.get("shift"), 0, 60, fallbackReq.construction.truckOffPeakShiftPct) * 10
        ) / 10,
      tempDetourActive: toBoolean(params.get("detour"), fallbackReq.construction.tempDetourActive),
      tempSignalsActive: toBoolean(params.get("tsig"), fallbackReq.construction.tempSignalsActive),
    },
    ...(includeNearbyRoadworks !== undefined ? { includeNearbyRoadworks } : {}),
  };

  return {
    request,
    phase: toPhase(params.get("ph"), fallbackPhase),
    hasScenarioParams: true,
  };
}

/**
 * Helper puro para construir una URL compartible completa a partir de baseUrl (ej. origin + pathname).
 */
export function buildShareableScenarioUrl(
  baseUrl: string,
  req: SimulationRequest,
  phase?: SimulationPhase
): string {
  const cleanBase = baseUrl.split("?")[0];
  const qs = encodeScenarioToSearchParams(req, phase).toString();
  return qs ? `${cleanBase}?${qs}` : cleanBase;
}
