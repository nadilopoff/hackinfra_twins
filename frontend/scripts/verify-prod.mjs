#!/usr/bin/env node
/**
 * NudoCero — Verificación paralela de Producción (Vercel Backend) + Frontend Local (OG / Perks).
 * Node 20+ nativo (fetch + assert, cero dependencias externas).
 *
 * Uso:
 *   node frontend/scripts/verify-prod.mjs
 *   PROD_API_URL=https://nudocero-api.vercel.app FRONTEND_URL=http://localhost:3000 node frontend/scripts/verify-prod.mjs
 */

import assert from "node:assert/strict";

const PROD_API_URL = (process.argv[2] || process.env.PROD_API_URL || "https://nudocero-api.vercel.app").replace(
  /\/+$/,
  ""
);
const FRONTEND_URL = (process.argv[3] || process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");

const PRESET_3_REQUEST = {
  seed: 42,
  scenarioId: "el_cortijo_vespucio",
  demandProfile: {
    carsPerHour: 2400,
    trucksPerHour: 380,
    horizonSec: 3600,
  },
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
};

async function fetchTimed(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const elapsedMs = Math.round(performance.now() - t0);
    return { res, elapsedMs };
  } finally {
    clearTimeout(timer);
  }
}

async function runCheck(group, name, fn) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    return {
      group,
      name,
      ok: true,
      ms: Math.round(performance.now() - t0),
      detail: detail || "",
    };
  } catch (err) {
    return {
      group,
      name,
      ok: false,
      ms: Math.round(performance.now() - t0),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function summarizeKeys(keysObj) {
  if (!keysObj || typeof keysObj !== "object") return "sin datos";
  return Object.entries(keysObj)
    .map(([perk, vars]) => {
      const vals = vars && typeof vars === "object" ? Object.values(vars) : [];
      const active = vals.length > 0 && vals.every((v) => String(v).toLowerCase() === "presente");
      return `${perk}=${active ? "LIVE" : "ausente"}`;
    })
    .join(", ");
}

async function main() {
  console.log(`\n=== NudoCero Production + Frontend Verification (Parallel) ===`);
  console.log(`Backend Prod:   ${PROD_API_URL}`);
  console.log(`Frontend Local: ${FRONTEND_URL}\n`);

  const tWall0 = performance.now();

  const checks = await Promise.all([
    // --- 1) BACKEND PRODUCCION VERCEL ---
    runCheck("prod", "GET  /api/health", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/health`, { method: "GET" });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.equal(json.status, "ok", `status=${json.status}`);
      const engineCompare = json.engine?.compare || "?";
      const ctmPhases = (json.engine?.simulatePhasesCtm || []).length;
      const cacheFiles = (json.cache?.files || []).length;
      const cacheMocks = (json.cache?.mocks || []).length;
      const keysSummary = summarizeKeys(json.keys);
      return `engine=${engineCompare} (${ctmPhases}/4 CTM) v${json.engineVersion || "?"} | cache=${cacheFiles} files, ${cacheMocks} mocks | keys: ${keysSummary}`;
    }),

    runCheck("prod", "GET  /api/network", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/network`, { method: "GET" });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.equal(json.type, "FeatureCollection", `type=${json.type}`);
      const lines = (json.features || []).filter((f) => f.geometry?.type === "LineString");
      const osm = lines.filter((f) => f.properties?.geometrySource === "osm");
      assert.ok(lines.length >= 15, `edges=${lines.length}`);
      return `${lines.length} edges (${osm.length} OSM), scenarioId=${json.properties?.scenarioId}`;
    }),

    runCheck("prod", "POST /api/simulate/compare (Preset 3)", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/simulate/compare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(PRESET_3_REQUEST),
      });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.ok(json.phases?.post_construction, "falta post_construction");
      assert.equal(json.phases.post_construction.spillback.movedCongestion, false, "Preset 3 debe tener movedCongestion=false");
      assert.ok(typeof json.reproducibleHash === "string" && json.reproducibleHash.length >= 16, "hash inválido");
      return `hash=${json.reproducibleHash.slice(0, 12)}, moved=false, pbReinf=${json.payback.paybackMonthsReinforced}m, compute=${json.computeTimeMs}ms`;
    }),

    runCheck("prod", "POST /api/sequence (Preset 3)", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/sequence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(PRESET_3_REQUEST),
      });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.ok(json.paths?.allAtOnce && json.paths?.nudoceroSequence && json.paths?.truckBayOnly, "paths incompletos");
      assert.ok(typeof json.best === "string" && json.best.length > 0, "best faltante");
      return `best=${json.best}, 60m=${json.paths[json.best]?.cumulativeHours60}h, allAtOnce=${json.paths.allAtOnce.firstPositiveMonth}m vs seq=${json.paths.nudoceroSequence.firstPositiveMonth}m`;
    }),

    runCheck("prod", "GET  /api/sensitivity", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/sensitivity`, { method: "GET" });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.ok(Array.isArray(json.seeds) && json.seeds.length >= 3, "seeds faltantes");
      assert.ok(Array.isArray(json.demandMultipliers) && json.demandMultipliers.length >= 3, "demandMultipliers faltantes");
      assert.ok(Array.isArray(json.rows) && json.rows.length >= 15, "rows insuficientes");
      return `${json.seeds.length} seeds × ${json.demandMultipliers.length} demandas, ${json.rows.length} filas`;
    }),

    runCheck("prod", "GET  /api/ground-truth", async () => {
      const { res } = await fetchTimed(`${PROD_API_URL}/api/ground-truth`, { method: "GET" });
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.ok(["live", "cached_snapshot"].includes(json.source), `source=${json.source}`);
      const cromaBlocks = ["concession", "transit", "socialPrices", "sponsor", "legal"].filter((k) => Boolean(json[k]));
      return `source=${json.source}, ${json.activeRoadworks?.length ?? 0} obras, ${json.tagTariffs?.length ?? 0} TAG, ${json.permits?.length ?? 0} permisos, Croma=${cromaBlocks.length}/5`;
    }),

    // --- 2) FRONTEND LOCAL ---
    runCheck("local", "GET  /", async () => {
      const { res } = await fetchTimed(`${FRONTEND_URL}/`, { method: "GET" }, 10000);
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const html = await res.text();
      const ct = res.headers.get("content-type") || "";
      assert.ok(ct.includes("text/html"), `content-type=${ct}`);
      assert.ok(html.length > 500, `HTML demasiado corto (${html.length} bytes)`);
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      return `HTTP 200 (${(html.length / 1024).toFixed(1)} KB)${titleMatch ? ` · title="${titleMatch[1]}"` : ""}`;
    }),

    runCheck("local", "GET  /opengraph-image", async () => {
      const { res } = await fetchTimed(`${FRONTEND_URL}/opengraph-image`, { method: "GET" }, 15000);
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const ct = res.headers.get("content-type") || "";
      assert.ok(ct.includes("image/png"), `content-type inesperado: ${ct}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      assert.ok(buf.byteLength > 1000, `PNG demasiado pequeño (${buf.byteLength} bytes)`);
      const isPngMagic = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      assert.ok(isPngMagic, "Firma binaria PNG inválida");
      return `HTTP 200 · ${ct} · ${(buf.byteLength / 1024).toFixed(1)} KB (PNG válido)`;
    }),

    runCheck("local", "GET  /api/health-perks", async () => {
      const { res } = await fetchTimed(`${FRONTEND_URL}/api/health-perks`, { method: "GET" }, 10000);
      assert.equal(res.status, 200, `HTTP ${res.status}`);
      const json = await res.json();
      assert.equal(json.ok, true, "ok debe ser true");
      return `HTTP 200 · elevenlabsConfigured=${Boolean(json.elevenlabsConfigured)}, mode=${json.perks?.elevenlabs?.mode || "?"}`;
    }),
  ]);

  const wallMs = Math.round(performance.now() - tWall0);

  console.log("1) Backend Producción (Vercel):");
  for (const r of checks.filter((c) => c.group === "prod")) {
    const tag = r.ok ? "[PASS]" : "[FAIL]";
    console.log(`   ${tag} ${r.name.padEnd(38)} ${String(r.ms).padStart(5)}ms — ${r.detail}`);
  }

  console.log("\n2) Frontend Local (Next.js):");
  for (const r of checks.filter((c) => c.group === "local")) {
    const tag = r.ok ? "[PASS]" : "[FAIL]";
    console.log(`   ${tag} ${r.name.padEnd(38)} ${String(r.ms).padStart(5)}ms — ${r.detail}`);
  }

  const passed = checks.filter((c) => c.ok).length;
  const failed = checks.length - passed;
  console.log(
    `\n=== Resumen: ${passed}/${checks.length} PASS${failed ? ` · ${failed} FAIL` : ""} (wall time ${wallMs}ms) ===\n`
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\n[ERROR FATAL] verify-prod.mjs:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
