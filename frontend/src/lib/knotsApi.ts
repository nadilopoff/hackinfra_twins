/** Typed API client for /api/knots/* endpoints (Knot Studio). */

import { getApiBaseUrl } from "@/lib/api";
import type {
  KnotCalibrateResponse,
  KnotFichaResponse,
  KnotNetworkGeoJson,
  KnotOptimizeResponse,
  KnotSensitivityResponse,
  KnotSequenceResponse,
  KnotSimulateResponse,
  KnotSpec,
  KnotTemplate,
} from "@/types/knots";

const KNOTS_TIMEOUT_MS = 55_000;

async function knotsFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), KNOTS_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      let detail = `Error HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { detail?: string };
        if (errBody?.detail) detail = errBody.detail;
      } catch {
        // ignore non-json error body
      }
      throw new Error(detail);
    }
    return (await res.json()) as T;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Tiempo de espera agotado (55 s). Reduce el horizonte o el tamaño del área OSM e intenta nuevamente.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchKnotTemplates(): Promise<KnotTemplate[]> {
  const data = await knotsFetch<{ templates: KnotTemplate[] }>("/api/knots/templates", {
    method: "GET",
  });
  return data.templates;
}

export async function fetchKnotNetworkGeoJson(spec: KnotSpec): Promise<KnotNetworkGeoJson> {
  return knotsFetch<KnotNetworkGeoJson>("/api/knots/network", {
    method: "POST",
    body: JSON.stringify({ spec }),
  });
}

export async function simulateKnotApi(
  spec: KnotSpec,
  selectedInterventions: string[] | null,
  useReinforcement = true,
): Promise<KnotSimulateResponse> {
  return knotsFetch<KnotSimulateResponse>("/api/knots/simulate", {
    method: "POST",
    body: JSON.stringify({ spec, selectedInterventions, useReinforcement }),
  });
}

export async function calibrateKnotApi(
  spec: KnotSpec,
  csvText: string,
  maxEvals = 25,
): Promise<KnotCalibrateResponse> {
  return knotsFetch<KnotCalibrateResponse>("/api/knots/calibrate", {
    method: "POST",
    body: JSON.stringify({ spec, csvText, maxEvals }),
  });
}

export async function optimizeKnotApi(
  spec: KnotSpec,
  maxBudgetMClp?: number | null,
): Promise<KnotOptimizeResponse> {
  return knotsFetch<KnotOptimizeResponse>("/api/knots/optimize", {
    method: "POST",
    body: JSON.stringify({
      spec,
      maxBudgetMClp: maxBudgetMClp ?? null,
    }),
  });
}

export async function sequenceKnotApi(
  spec: KnotSpec,
  useReinforcement = true,
): Promise<KnotSequenceResponse> {
  return knotsFetch<KnotSequenceResponse>("/api/knots/sequence", {
    method: "POST",
    body: JSON.stringify({ spec, useReinforcement }),
  });
}

export async function sensitivityKnotApi(
  spec: KnotSpec,
  selectedInterventions: string[] | null,
  seeds = [7, 42, 99],
  demandMultipliers = [0.85, 1.0, 1.15],
): Promise<KnotSensitivityResponse> {
  return knotsFetch<KnotSensitivityResponse>("/api/knots/sensitivity", {
    method: "POST",
    body: JSON.stringify({
      spec,
      selectedInterventions,
      seeds,
      demandMultipliers,
      useReinforcement: true,
    }),
  });
}

export async function generateKnotFichaApi(params: {
  spec: KnotSpec;
  selectedInterventions: string[] | null;
  useReinforcement: boolean;
  includeOptimization: boolean;
  includeSequence: boolean;
  gtfsCsvText?: string;
  aforosCsvText?: string;
}): Promise<KnotFichaResponse> {
  return knotsFetch<KnotFichaResponse>("/api/knots/ficha", {
    method: "POST",
    body: JSON.stringify({
      spec: params.spec,
      selectedInterventions: params.selectedInterventions,
      useReinforcement: params.useReinforcement,
      includeOptimization: params.includeOptimization,
      includeSequence: params.includeSequence,
      gtfsCsvText: params.gtfsCsvText?.trim() ? params.gtfsCsvText : null,
      aforosCsvText: params.aforosCsvText?.trim() ? params.aforosCsvText : null,
    }),
  });
}
