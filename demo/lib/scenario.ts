import type { SimulationRequest } from "./contract";

/** Forma canónica para comparar requests: sin `phase`, peakMultiplier por defecto 1, sin includeNearbyRoadworks=false. */
export function canonical(r: SimulationRequest): SimulationRequest {
  const { phase: _p, ...rest } = r;
  void _p;
  const out: SimulationRequest = { ...rest, demandProfile: { ...rest.demandProfile, peakMultiplier: rest.demandProfile.peakMultiplier ?? 1 } };
  if (!out.includeNearbyRoadworks) delete out.includeNearbyRoadworks;
  return out;
}

const stableStr = (v: unknown): string =>
  v && typeof v === "object" && !Array.isArray(v)
    ? `{${Object.keys(v as object).sort().map((k) => `${k}:${stableStr((v as Record<string, unknown>)[k])}`).join(",")}}`
    : JSON.stringify(v);

export const sameRequest = (a: SimulationRequest, b: SimulationRequest) => stableStr(canonical(a)) === stableStr(canonical(b));
