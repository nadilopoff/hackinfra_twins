#!/usr/bin/env node
/**
 * NudoCero — Verificación E2E real contra el backend FastAPI de Seba (Node 20+ nativo).
 * Uso:
 *   node scripts/verify-e2e.mjs
 *   node scripts/verify-e2e.mjs http://192.168.1.50:8000
 *   API_URL=http://localhost:8000 node scripts/verify-e2e.mjs
 */

import assert from "node:assert/strict";

const BASE_URL = (process.argv[2] || process.env.API_URL || "http://localhost:8000").replace(/\/+$/, "");

const DEMAND_BASE = {
  carsPerHour: 2400,
  trucksPerHour: 380,
  horizonSec: 3600,
};

const PRESETS = {
  preset1: {
    label: "Preset 1 · Acceso directo simple (Trampa Spillback)",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: DEMAND_BASE,
      intervention: {
        directAccessRamp: true,
        decelerationLane: false,
        adaptiveSignals: false,
        dedicatedTruckBay: false,
      },
      construction: {
        durationMonths: 6,
        closedLanes: 1,
        nightWorkOnly: true,
        truckOffPeakShiftPct: 20,
        tempDetourActive: true,
        tempSignalsActive: false,
      },
    },
  },
  preset2: {
    label: "Preset 2 · Obra diurna sin refuerzo (Valle de la Muerte)",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: DEMAND_BASE,
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 8,
        closedLanes: 2,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 0,
        tempDetourActive: false,
        tempSignalsActive: false,
      },
    },
  },
  preset3: {
    label: "Preset 3 · Solución NudoCero + Plan de Refuerzo",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: DEMAND_BASE,
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 8,
        closedLanes: 1,
        nightWorkOnly: true,
        truckOffPeakShiftPct: 35,
        tempDetourActive: true,
        tempSignalsActive: true,
      },
    },
  },
};

const REQUIRED_PHASES = ["base", "construction_raw", "construction_reinforced", "post_construction"];
const REQUIRED_CORRIDORS = ["vespucio_troncal", "caletera", "acceso_cortijo", "enlace_ruta5"];
const REQUIRED_PERKS = ["velum", "croma", "firecrawl", "mistral", "elevenlabs"];

async function requestJson(path, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const elapsedMs = Math.round(performance.now() - t0);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} en ${options.method || "GET"} ${path}: ${text.slice(0, 300)}`);
    }
    assert.ok(json !== null, `Respuesta vacía o no-JSON en ${path}`);
    return { json, elapsedMs };
  } finally {
    clearTimeout(timer);
  }
}

const results = [];

async function runCheck(name, fn) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    const ms = Math.round(performance.now() - t0);
    results.push({ name, ok: true, ms, detail });
    console.log(`  [PASS] ${name} (${ms}ms)${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    const ms = Math.round(performance.now() - t0);
    const message = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, ms, detail: message });
    console.error(`  [FAIL] ${name} (${ms}ms) — ${message}`);
  }
}

function assertFiniteKpis(kpis, label) {
  for (const field of [
    "avgDelaySec",
    "maxQueueMeters",
    "completedTrips",
    "pendingTrips",
    "avgSpeedKmh",
    "totalHoursLostPeak",
  ]) {
    assert.equal(typeof kpis[field], "number", `${label}: kpis.${field} debe ser número`);
    assert.ok(Number.isFinite(kpis[field]), `${label}: kpis.${field} debe ser finito`);
  }
}

async function main() {
  console.log(`\n=== NudoCero E2E Verification · Target: ${BASE_URL} ===\n`);

  let networkEdgeIds = new Set();
  const compareOutputs = {};

  // 1. GET /api/health
  await runCheck("GET /api/health", async () => {
    const { json } = await requestJson("/api/health", { method: "GET" }, 4000);
    assert.equal(json.status, "ok", "health.status debe ser 'ok'");
    assert.ok(json.engine && typeof json.engine === "object", "health.engine faltante");
    assert.ok(Array.isArray(json.engine.simulatePhasesCtm), "health.engine.simulatePhasesCtm debe ser arreglo");
    assert.ok(json.keys && typeof json.keys === "object", "health.keys faltante");
    for (const perk of REQUIRED_PERKS) {
      assert.ok(perk in json.keys, `health.keys.${perk} faltante`);
    }
    return `engine=${json.engine.compare} (${json.engine.simulatePhasesCtm.length}/4 CTM), v${json.engineVersion || "?"}`;
  });

  // 2. GET /api/network (GeoJSON + OSM edges)
  await runCheck("GET /api/network (GeoJSON OSM)", async () => {
    const { json } = await requestJson("/api/network", { method: "GET" });
    assert.equal(json.type, "FeatureCollection", "network.type debe ser FeatureCollection");
    assert.ok(Array.isArray(json.features) && json.features.length > 0, "network.features vacío");
    assert.equal(json.properties?.scenarioId, "el_cortijo_vespucio", "scenarioId inesperado");
    assert.ok(json.properties?.bbox, "network.properties.bbox faltante");

    const lineEdges = json.features.filter((f) => f.geometry?.type === "LineString");
    assert.ok(lineEdges.length >= 15, `Se esperaban >=15 edges LineString, llegaron ${lineEdges.length}`);

    const osmEdges = lineEdges.filter((f) => f.properties?.geometrySource === "osm");
    assert.ok(osmEdges.length >= 10, `Se esperaban >=10 edges OSM, llegaron ${osmEdges.length}`);

    const corridors = new Set(lineEdges.map((f) => f.properties?.corridorId));
    for (const cid of REQUIRED_CORRIDORS) {
      assert.ok(corridors.has(cid), `Falta corredor '${cid}' en /api/network`);
    }

    networkEdgeIds = new Set(lineEdges.map((f) => String(f.id ?? f.properties?.id)));
    assert.ok(networkEdgeIds.has("vt_eb_nudo"), "Falta edge OSM 'vt_eb_nudo'");
    assert.ok(networkEdgeIds.has("acc_in"), "Falta edge 'acc_in'");
    assert.ok(networkEdgeIds.has("acc_direct_ramp"), "Falta edge 'acc_direct_ramp'");

    return `${lineEdges.length} edges (${osmEdges.length} OSM), 4 corredores OK`;
  });

  // 3. POST /api/simulate/compare para los 3 presets
  for (const [key, preset] of Object.entries(PRESETS)) {
    await runCheck(`POST /api/simulate/compare · ${preset.label}`, async () => {
      const { json } = await requestJson("/api/simulate/compare", {
        method: "POST",
        body: JSON.stringify(preset.request),
      });
      assert.ok(typeof json.reproducibleHash === "string" && json.reproducibleHash.length >= 16, "reproducibleHash inválido");
      assert.ok(json.phases && typeof json.phases === "object", "phases faltante");
      assert.ok(json.payback && Array.isArray(json.payback.monthlyCurve), "payback.monthlyCurve faltante");
      assert.ok(json.payback.monthlyCurve.length >= 24, "monthlyCurve debe tener >= 24 puntos");

      for (const phase of REQUIRED_PHASES) {
        const phaseData = json.phases[phase];
        assert.ok(phaseData, `Falta fase '${phase}'`);
        assertFiniteKpis(phaseData.kpis, `${key}.${phase}`);
        assert.ok(Array.isArray(phaseData.frames) && phaseData.frames.length >= 10, `${key}.${phase}: frames insuficientes`);
        if (networkEdgeIds.size > 0) {
          const sampleEdgeId = phaseData.frames[0]?.edges?.[0]?.edgeId;
          assert.ok(sampleEdgeId && networkEdgeIds.has(sampleEdgeId), `${key}.${phase}: edgeId '${sampleEdgeId}' no calza con /api/network`);
        }
      }

      compareOutputs[key] = json;
      const post = json.phases.post_construction;
      return `hash=${json.reproducibleHash.slice(0, 10)}, moved=${post.spillback.movedCongestion}, pbRaw=${json.payback.paybackMonthsRaw}m, pbReinf=${json.payback.paybackMonthsReinforced}m`;
    });
  }

  // 4. Invariantes de dominio + Determinismo
  await runCheck("Invariantes Spillback & Payback (Preset 1 vs 2 vs 3)", async () => {
    const p1 = compareOutputs.preset1;
    const p2 = compareOutputs.preset2;
    const p3 = compareOutputs.preset3;
    assert.ok(p1 && p2 && p3, "Faltan resultados previos de /api/simulate/compare");

    assert.equal(
      p1.phases.post_construction.spillback.movedCongestion,
      true,
      "Preset 1 debe tener movedCongestion=true en post_construction"
    );
    assert.equal(
      p3.phases.post_construction.spillback.movedCongestion,
      false,
      "Preset 3 debe tener movedCongestion=false en post_construction"
    );
    assert.ok(
      p3.payback.paybackMonthsReinforced < p2.payback.paybackMonthsRaw,
      `Payback Preset 3 (${p3.payback.paybackMonthsReinforced}m) debe ser menor que Preset 2 raw (${p2.payback.paybackMonthsRaw}m)`
    );
    assert.ok(
      p3.payback.paybackMonthsReinforced < p2.payback.paybackMonthsReinforced,
      `Payback Preset 3 (${p3.payback.paybackMonthsReinforced}m) debe ser menor que Preset 2 reinforced (${p2.payback.paybackMonthsReinforced}m)`
    );

    return `P1 moved=true, P3 moved=false, Payback P3=${p3.payback.paybackMonthsReinforced}m < P2=${p2.payback.paybackMonthsRaw}m`;
  });

  await runCheck("Determinismo · 2 llamadas idénticas => mismo reproducibleHash y KPIs", async () => {
    const first = compareOutputs.preset3;
    assert.ok(first, "Falta resultado previo de Preset 3");
    const { json: second } = await requestJson("/api/simulate/compare", {
      method: "POST",
      body: JSON.stringify(PRESETS.preset3.request),
    });
    assert.equal(second.reproducibleHash, first.reproducibleHash, "reproducibleHash difiere entre 2 corridas idénticas");
    assert.deepEqual(
      second.phases.post_construction.kpis,
      first.phases.post_construction.kpis,
      "KPIs de post_construction difieren entre 2 corridas idénticas"
    );
    return `hash idéntico=${second.reproducibleHash.slice(0, 12)}`;
  });

  // 5. POST /api/optimize (strict extra='forbid': solo { demandProfile })
  await runCheck("POST /api/optimize", async () => {
    const { json } = await requestJson("/api/optimize", {
      method: "POST",
      body: JSON.stringify({ demandProfile: DEMAND_BASE }),
    });
    assert.ok(typeof json.evaluatedCount === "number" && json.evaluatedCount >= 1, "evaluatedCount inválido");
    assert.ok(json.bestConfig?.demandProfile && json.bestConfig?.intervention && json.bestConfig?.construction, "bestConfig incompleto");
    assert.ok(Array.isArray(json.paretoCandidates) && json.paretoCandidates.length >= 1, "paretoCandidates vacío");
    assert.ok(typeof json.reasoning === "string" && json.reasoning.length > 0, "reasoning vacío");
    return `${json.evaluatedCount} evaluados, ${json.paretoCandidates.length} candidatos Pareto`;
  });

  // 6. POST /api/what-if (strict extra='forbid': solo { text })
  await runCheck("POST /api/what-if", async () => {
    const { json } = await requestJson("/api/what-if", {
      method: "POST",
      body: JSON.stringify({ text: "Obra 6 meses de noche con 45% camiones fuera de punta y 25% más demanda por mall" }),
    });
    assert.ok(json.request?.demandProfile && json.request?.intervention && json.request?.construction, "what-if.request incompleto");
    assert.ok(typeof json.explanation === "string" && json.explanation.length > 0, "what-if.explanation vacío");
    assert.ok(["live", "cached_snapshot", "rule_based"].includes(json.source), `what-if.source inválido: ${json.source}`);
    return `source=${json.source}, dur=${json.request.construction.durationMonths}m, peak=${json.request.demandProfile.peakMultiplier ?? 1}`;
  });

  // 7. POST /api/ficha (strict extra='forbid': SimulationRequest sin phase)
  await runCheck("POST /api/ficha", async () => {
    const { json } = await requestJson("/api/ficha", {
      method: "POST",
      body: JSON.stringify(PRESETS.preset3.request),
    });
    assert.ok(typeof json.title === "string" && json.title.length > 0, "ficha.title vacío");
    assert.ok(typeof json.subtitle === "string" && json.subtitle.length > 0, "ficha.subtitle vacío");
    assert.ok(Array.isArray(json.sections) && json.sections.length >= 4, "ficha.sections insuficiente");
    assert.ok(Array.isArray(json.unverifiedAssumptions), "ficha.unverifiedAssumptions debe ser arreglo");
    assert.ok(["live", "template"].includes(json.source), `ficha.source inválido: ${json.source}`);
    return `source=${json.source}, ${json.sections.length} secciones, ${json.unverifiedAssumptions.length} supuestos`;
  });

  // 8. GET /api/ground-truth
  await runCheck("GET /api/ground-truth", async () => {
    const { json } = await requestJson("/api/ground-truth", { method: "GET" });
    assert.ok(["live", "cached_snapshot"].includes(json.source), `ground-truth.source inválido: ${json.source}`);
    assert.ok(typeof json.fetchedAt === "string" && json.fetchedAt.length > 0, "fetchedAt faltante");
    assert.ok(Array.isArray(json.activeRoadworks), "activeRoadworks debe ser arreglo");
    assert.ok(Array.isArray(json.tagTariffs) && json.tagTariffs.length >= 1, "tagTariffs vacío");
    assert.ok(Array.isArray(json.permits) && json.permits.length >= 1, "permits vacío");
    return `source=${json.source}, ${json.activeRoadworks.length} obras, ${json.tagTariffs.length} tarifas TAG, ${json.permits.length} permisos`;
  });

  // 9. Control remoto QR: POST /api/remote/session -> POST /api/remote/{sid}/action -> GET /api/remote/{sid}
  await runCheck("Remote QR · POST /api/remote/session -> /action", async () => {
    const { json: created } = await requestJson("/api/remote/session", { method: "POST" });
    assert.ok(typeof created.sessionId === "string" && created.sessionId.length === 6, "sessionId inválido");
    assert.equal(created.seq, 1, "seq inicial debe ser 1");
    assert.equal(created.step, "A", "step inicial debe ser 'A'");
    assert.ok(created.summary?.reproducibleHash, "summary.reproducibleHash faltante");

    const { json: acted } = await requestJson(`/api/remote/${created.sessionId}/action`, {
      method: "POST",
      body: JSON.stringify({ type: "choose", choice: "sin_pista" }),
    });
    assert.equal(acted.seq, 2, "seq tras action debe ser 2");
    assert.equal(acted.choice, "sin_pista", "choice tras action debe ser 'sin_pista'");
    assert.equal(acted.summary?.movedCongestion, true, "sin_pista debe marcar movedCongestion=true");

    const { json: fetched } = await requestJson(`/api/remote/${created.sessionId}`, { method: "GET" });
    assert.equal(fetched.seq, 2, "GET /api/remote/{sid} debe persistir seq=2");
    return `sid=${created.sessionId} (${created.store || "memory"}), seq 1→2, sin_pista moved=true`;
  });

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\n=== Resumen: ${passed}/${results.length} checks PASS${failed ? ` · ${failed} FAIL` : ""} ===\n`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\n[ERROR FATAL] verify-e2e.mjs:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
