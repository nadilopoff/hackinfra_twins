import type { SimulationRequest } from "./contract";

export type PresetKey =
  | "preset1_acceso_sin_desaceleracion"
  | "preset2_obra_diurna_sin_refuerzo"
  | "preset3_nudocero_refuerzo";

export interface PresetMeta {
  key: PresetKey;
  short: string;
  label: string;
  expect: string;
}

// Mismos textos que backend/app/presets.py (GET /api/presets los sobrescribe si hay backend).
export const PRESETS: PresetMeta[] = [
  {
    key: "preset1_acceso_sin_desaceleracion",
    short: "1 · Acceso simple",
    label: "Acceso directo simple sin pista de desaceleración",
    expect: "Mejora el acceso, pero mueve el taco a la troncal",
  },
  {
    key: "preset2_obra_diurna_sin_refuerzo",
    short: "2 · Obra sin refuerzo",
    label: "Acceso completo + obra diurna sin refuerzo",
    expect: "Post-obra excelente, colapso durante la obra, payback largo",
  },
  {
    key: "preset3_nudocero_refuerzo",
    short: "3 · NudoCero",
    label: "Solución NudoCero + Plan de Refuerzo en Obra",
    expect: "Cero spillback, payback mínimo",
  },
];

export const mockUrl = (k: PresetKey) => `/mock/${k}.json`;

/** Preset más parecido (Hamming sobre intervención + obra), igual que backend closest_preset. */
export function closestPreset(req: SimulationRequest, requests: Record<PresetKey, SimulationRequest>): PresetKey {
  const vec = (r: SimulationRequest) => {
    const i = r.intervention, c = r.construction;
    return [i.directAccessRamp, i.decelerationLane, i.adaptiveSignals, i.dedicatedTruckBay,
      c.closedLanes === 2, c.nightWorkOnly, c.truckOffPeakShiftPct >= 15, c.tempDetourActive, c.tempSignalsActive];
  };
  const v = vec(req);
  let best: PresetKey = PRESETS[2].key, bestD = Infinity;
  for (const p of PRESETS) {
    const r = requests[p.key];
    if (!r) continue;
    const d = vec(r).reduce((s, x, j) => s + (x !== v[j] ? 1 : 0), 0);
    if (d < bestD) { bestD = d; best = p.key; }
  }
  return best;
}
