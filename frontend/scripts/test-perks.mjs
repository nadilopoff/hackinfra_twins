#!/usr/bin/env node
/**
 * NudoCero — Diagnóstico real de las 5 Perks (LIVE vs FALLBACK/CACHÉ).
 * Prueba:
 *  - frontend/.env.local (ELEVENLABS_API_KEY) sin exponer secretos
 *  - GET  http://localhost:3000/api/health-perks
 *  - POST http://localhost:3000/api/voice-brief
 *  - GET  http://localhost:8000/api/health (keys de las 5 perks + engine)
 *  - POST http://localhost:8000/api/optimize   (Velum Labs)
 *  - POST http://localhost:8000/api/what-if    (Mistral AI)
 *  - POST http://localhost:8000/api/ficha      (Mistral AI)
 *  - GET  http://localhost:8000/api/ground-truth (Firecrawl + Croma)
 *
 * Uso:
 *   node scripts/test-perks.mjs
 *   API_URL=http://192.168.x.x:8000 FRONTEND_URL=http://localhost:3000 node scripts/test-perks.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const ENV_LOCAL_PATH = path.join(FRONTEND_DIR, ".env.local");

const API_URL = (process.env.API_URL || "http://localhost:8000").replace(/\/+$/, "");
const FRONTEND_URL = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");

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

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, vars: {} };
  }
  const vars = {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    vars[key] = val;
  }
  return { exists: true, vars };
}

async function fetchSafe(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const elapsedMs = Math.round(performance.now() - t0);
    return { ok: true, res, elapsedMs };
  } catch (err) {
    const elapsedMs = Math.round(performance.now() - t0);
    return {
      ok: false,
      elapsedMs,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function allKeysPresent(keyMap) {
  if (!keyMap || typeof keyMap !== "object") return false;
  const vals = Object.values(keyMap);
  return vals.length > 0 && vals.every((v) => String(v).toLowerCase() === "presente");
}

async function main() {
  console.log(`\n=== NudoCero Perks Diagnostic (LIVE vs FALLBACK) ===`);
  console.log(`Frontend: ${FRONTEND_URL} · FastAPI: ${API_URL}\n`);

  let unexpectedErrors = 0;

  // 1. Inspect frontend/.env.local (never print raw key values)
  const envLocal = parseEnvFile(ENV_LOCAL_PATH);
  const envElevenKeySet = Boolean(envLocal.vars.ELEVENLABS_API_KEY);
  const envElevenVoiceSet = Boolean(envLocal.vars.ELEVENLABS_VOICE_ID);
  console.log("1) Configuración local (frontend/.env.local):");
  if (!envLocal.exists) {
    console.log("   - frontend/.env.local: NO EXISTE (ElevenLabs usará fallback Web Speech)");
  } else {
    console.log(
      `   - ELEVENLABS_API_KEY:   ${envElevenKeySet ? "CONFIGURADA (presente)" : "VACÍA (ausente)"}`
    );
    console.log(
      `   - ELEVENLABS_VOICE_ID:  ${envElevenVoiceSet ? "CONFIGURADA" : "por defecto"}`
    );
  }

  // 2. GET FastAPI /api/health (5 keys + engine)
  console.log("\n2) FastAPI /api/health (5 perks + motor):");
  const healthProbe = await fetchSafe(`${API_URL}/api/health`, { method: "GET" }, 4000);
  let backendKeys = {};
  let backendOnline = false;

  if (!healthProbe.ok) {
    console.log(`   - [OFFLINE] FastAPI no responde en ${API_URL} (${healthProbe.error})`);
  } else if (!healthProbe.res.ok) {
    unexpectedErrors++;
    console.log(`   - [ERROR] HTTP ${healthProbe.res.status} en /api/health`);
  } else {
    backendOnline = true;
    const health = await healthProbe.res.json();
    backendKeys = health.keys || {};
    console.log(
      `   - FastAPI ONLINE (${healthProbe.elapsedMs}ms) · engine=${health.engine?.compare || "?"} (${(health.engine?.simulatePhasesCtm || []).length}/4 CTM) · v${health.engineVersion || "?"}`
    );
    for (const perkName of ["velum", "croma", "firecrawl", "mistral", "elevenlabs"]) {
      const kmap = backendKeys[perkName] || {};
      const active = allKeysPresent(kmap);
      const summary = Object.entries(kmap)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      console.log(`   - key.${perkName.padEnd(10)} => ${active ? "ACTIVA  " : "AUSENTE "} (${summary || "sin info"})`);
    }
  }

  // 3. Frontend /api/health-perks + POST /api/voice-brief
  console.log("\n3) Pruebas reales de endpoints (LIVE vs FALLBACK):");
  const report = [];

  // 3a. Next.js /api/health-perks
  const feHealthProbe = await fetchSafe(`${FRONTEND_URL}/api/health-perks`, { method: "GET" }, 4000);
  let feElevenConfigured = null;
  if (feHealthProbe.ok && feHealthProbe.res.ok) {
    const feHealth = await feHealthProbe.res.json();
    feElevenConfigured = Boolean(feHealth.elevenlabsConfigured);
    console.log(
      `   - GET  ${FRONTEND_URL}/api/health-perks (${feHealthProbe.elapsedMs}ms) => elevenlabsConfigured=${feElevenConfigured}`
    );
  } else {
    console.log(
      `   - GET  ${FRONTEND_URL}/api/health-perks => OFFLINE (${feHealthProbe.ok ? `HTTP ${feHealthProbe.res.status}` : feHealthProbe.error})`
    );
  }

  // 3b. POST /api/voice-brief (ElevenLabs)
  const voiceProbe = await fetchSafe(
    `${FRONTEND_URL}/api/voice-brief`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "NudoCero: la solución con acceso directo, pista de desaceleración y plan de refuerzo evita el traslado de taco y logra payback vial en 4,6 meses.",
      }),
    },
    12000
  );

  if (!voiceProbe.ok) {
    report.push({
      perk: "ElevenLabs",
      endpoint: "POST :3000/api/voice-brief",
      mode: "OFFLINE",
      ms: voiceProbe.elapsedMs,
      detail: `Frontend no disponible (${voiceProbe.error})`,
    });
  } else {
    const ct = voiceProbe.res.headers.get("content-type") || "";
    if (voiceProbe.res.ok && ct.includes("audio")) {
      const buf = await voiceProbe.res.arrayBuffer();
      const kb = (buf.byteLength / 1024).toFixed(1);
      report.push({
        perk: "ElevenLabs",
        endpoint: "POST :3000/api/voice-brief",
        mode: "LIVE",
        ms: voiceProbe.elapsedMs,
        detail: `Audio MP3 real (${kb} KB, ${ct})`,
      });
    } else if (voiceProbe.res.ok) {
      const body = await voiceProbe.res.json().catch(() => ({}));
      report.push({
        perk: "ElevenLabs",
        endpoint: "POST :3000/api/voice-brief",
        mode: "FALLBACK",
        ms: voiceProbe.elapsedMs,
        detail: `Web Speech fallback (${body.reason || "sin audio MP3"})`,
      });
    } else {
      unexpectedErrors++;
      report.push({
        perk: "ElevenLabs",
        endpoint: "POST :3000/api/voice-brief",
        mode: "ERROR",
        ms: voiceProbe.elapsedMs,
        detail: `HTTP ${voiceProbe.res.status}`,
      });
    }
  }

  // 3c. POST /api/optimize (Velum Labs)
  const optProbe = await fetchSafe(
    `${API_URL}/api/optimize`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demandProfile: PRESET_3_REQUEST.demandProfile }),
    },
    12000
  );
  if (!optProbe.ok) {
    report.push({
      perk: "Velum Labs",
      endpoint: "POST :8000/api/optimize",
      mode: "OFFLINE",
      ms: optProbe.elapsedMs,
      detail: optProbe.error,
    });
  } else if (!optProbe.res.ok) {
    unexpectedErrors++;
    report.push({
      perk: "Velum Labs",
      endpoint: "POST :8000/api/optimize",
      mode: "ERROR",
      ms: optProbe.elapsedMs,
      detail: `HTTP ${optProbe.res.status}`,
    });
  } else {
    const body = await optProbe.res.json();
    const velumLive = allKeysPresent(backendKeys.velum) && !/fallback|sin velum/i.test(body.reasoning || "");
    report.push({
      perk: "Velum Labs",
      endpoint: "POST :8000/api/optimize",
      mode: velumLive ? "LIVE" : "FALLBACK",
      ms: optProbe.elapsedMs,
      detail: `${body.evaluatedCount} evaluados, ${(body.paretoCandidates || []).length} Pareto · ${(body.reasoning || "").slice(0, 72)}`,
    });
  }

  // 3d. POST /api/what-if (Mistral AI)
  const whatIfProbe = await fetchSafe(
    `${API_URL}/api/what-if`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Obra 6 meses de noche con 45% camiones fuera de punta y 25% más demanda por mall" }),
    },
    12000
  );
  if (!whatIfProbe.ok) {
    report.push({
      perk: "Mistral AI (What-If)",
      endpoint: "POST :8000/api/what-if",
      mode: "OFFLINE",
      ms: whatIfProbe.elapsedMs,
      detail: whatIfProbe.error,
    });
  } else if (!whatIfProbe.res.ok) {
    unexpectedErrors++;
    report.push({
      perk: "Mistral AI (What-If)",
      endpoint: "POST :8000/api/what-if",
      mode: "ERROR",
      ms: whatIfProbe.elapsedMs,
      detail: `HTTP ${whatIfProbe.res.status}`,
    });
  } else {
    const body = await whatIfProbe.res.json();
    const mode = body.source === "live" ? "LIVE" : body.source === "cached_snapshot" ? "CACHÉ" : "FALLBACK";
    report.push({
      perk: "Mistral AI (What-If)",
      endpoint: "POST :8000/api/what-if",
      mode,
      ms: whatIfProbe.elapsedMs,
      detail: `source=${body.source} · ${body.explanation || ""}`,
    });
  }

  // 3e. POST /api/ficha (Mistral AI)
  const fichaProbe = await fetchSafe(
    `${API_URL}/api/ficha`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(PRESET_3_REQUEST),
    },
    12000
  );
  if (!fichaProbe.ok) {
    report.push({
      perk: "Mistral AI (Ficha)",
      endpoint: "POST :8000/api/ficha",
      mode: "OFFLINE",
      ms: fichaProbe.elapsedMs,
      detail: fichaProbe.error,
    });
  } else if (!fichaProbe.res.ok) {
    unexpectedErrors++;
    report.push({
      perk: "Mistral AI (Ficha)",
      endpoint: "POST :8000/api/ficha",
      mode: "ERROR",
      ms: fichaProbe.elapsedMs,
      detail: `HTTP ${fichaProbe.res.status}`,
    });
  } else {
    const body = await fichaProbe.res.json();
    const mode = body.source === "live" ? "LIVE" : "FALLBACK";
    report.push({
      perk: "Mistral AI (Ficha)",
      endpoint: "POST :8000/api/ficha",
      mode,
      ms: fichaProbe.elapsedMs,
      detail: `source=${body.source} · ${(body.sections || []).length} secciones`,
    });
  }

  // 3f. GET /api/ground-truth (Firecrawl + Croma)
  const gtProbe = await fetchSafe(`${API_URL}/api/ground-truth`, { method: "GET" }, 6000);
  if (!gtProbe.ok) {
    report.push({
      perk: "Firecrawl + Croma",
      endpoint: "GET  :8000/api/ground-truth",
      mode: "OFFLINE",
      ms: gtProbe.elapsedMs,
      detail: gtProbe.error,
    });
  } else if (!gtProbe.res.ok) {
    unexpectedErrors++;
    report.push({
      perk: "Firecrawl + Croma",
      endpoint: "GET  :8000/api/ground-truth",
      mode: "ERROR",
      ms: gtProbe.elapsedMs,
      detail: `HTTP ${gtProbe.res.status}`,
    });
  } else {
    const body = await gtProbe.res.json();
    const mode = body.source === "live" ? "LIVE" : "CACHÉ";
    report.push({
      perk: "Firecrawl + Croma",
      endpoint: "GET  :8000/api/ground-truth",
      mode,
      ms: gtProbe.elapsedMs,
      detail: `source=${body.source} · ${(body.activeRoadworks || []).length} obras, ${(body.tagTariffs || []).length} TAG, ${(body.permits || []).length} permisos`,
    });
  }

  for (const row of report) {
    console.log(
      `   [${row.mode.padEnd(8)}] ${row.perk.padEnd(20)} | ${row.endpoint.padEnd(27)} | ${String(row.ms).padStart(4)}ms | ${row.detail}`
    );
  }

  const liveCount = report.filter((r) => r.mode === "LIVE").length;
  const fallbackCount = report.filter((r) => r.mode === "FALLBACK" || r.mode === "CACHÉ").length;
  const offlineCount = report.filter((r) => r.mode === "OFFLINE").length;

  console.log(
    `\n=== Resumen Perks: ${liveCount} LIVE · ${fallbackCount} FALLBACK/CACHÉ · ${offlineCount} OFFLINE · ${unexpectedErrors} ERRORES ===\n`
  );

  if (!backendOnline) {
    console.log("Nota: FastAPI no estaba accesible en " + API_URL);
  }
  if (unexpectedErrors > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\n[ERROR FATAL] test-perks.mjs:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
