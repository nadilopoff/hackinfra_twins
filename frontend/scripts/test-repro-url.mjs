#!/usr/bin/env node
/**
 * NudoCero — Pruebas unitarias de round-trip para frontend/src/lib/reproUrl.ts.
 * Transpila reproUrl.ts en memoria usando TypeScript del workspace (sin dependencias extra)
 * y verifica encodeScenarioToSearchParams / decodeScenarioFromSearchParams / buildShareableScenarioUrl
 * con los 3 presets + escenarios custom + edge cases.
 *
 * Uso:
 *   node scripts/test-repro-url.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const REPRO_URL_TS_PATH = path.join(FRONTEND_DIR, "src", "lib", "reproUrl.ts");

const require = createRequire(import.meta.url);
const ts = require(path.join(FRONTEND_DIR, "node_modules", "typescript"));

async function loadReproUrlModule() {
  const source = fs.readFileSync(REPRO_URL_TS_PATH, "utf8");
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: REPRO_URL_TS_PATH,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      strict: true,
      esModuleInterop: true,
    },
  });
  if (diagnostics && diagnostics.length > 0) {
    const msg = diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n")).join("\n");
    throw new Error(`Error transpilando reproUrl.ts:\n${msg}`);
  }
  const dataUrl = `data:text/javascript;base64,${Buffer.from(outputText, "utf8").toString("base64")}`;
  return await import(dataUrl);
}

const PRESETS = [
  {
    name: "Preset 1 · Trampa Spillback",
    phase: "post_construction",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: false,
        adaptiveSignals: false,
        dedicatedTruckBay: false,
      },
      construction: {
        durationMonths: 9,
        closedLanes: 2,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 0,
        tempDetourActive: false,
        tempSignalsActive: false,
      },
      includeNearbyRoadworks: true,
    },
  },
  {
    name: "Preset 2 · Valle de la Muerte",
    phase: "construction_raw",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 9,
        closedLanes: 2,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 0,
        tempDetourActive: false,
        tempSignalsActive: false,
      },
      includeNearbyRoadworks: true,
    },
  },
  {
    name: "Preset 3 · Óptimo NudoCero",
    phase: "construction_reinforced",
    request: {
      seed: 42,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 2450,
        trucksPerHour: 390,
        horizonSec: 3600,
        peakMultiplier: 1,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 7,
        closedLanes: 1,
        nightWorkOnly: true,
        truckOffPeakShiftPct: 35,
        tempDetourActive: true,
        tempSignalsActive: true,
      },
      includeNearbyRoadworks: true,
    },
  },
];

const CUSTOM_SCENARIOS = [
  {
    name: "Custom 1 · Mall Abierto +35% y faena extendida",
    phase: "base",
    request: {
      seed: 777,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 3250,
        trucksPerHour: 540,
        horizonSec: 5400,
        peakMultiplier: 1.35,
      },
      intervention: {
        directAccessRamp: false,
        decelerationLane: true,
        adaptiveSignals: true,
        dedicatedTruckBay: false,
      },
      construction: {
        durationMonths: 11.5,
        closedLanes: 2,
        nightWorkOnly: true,
        truckOffPeakShiftPct: 47.5,
        tempDetourActive: false,
        tempSignalsActive: true,
      },
      includeNearbyRoadworks: false,
    },
  },
  {
    name: "Custom 2 · Sin opcionales (peakMultiplier / includeNearbyRoadworks omitidos)",
    phase: "post_construction",
    request: {
      seed: 101,
      scenarioId: "el_cortijo_vespucio",
      demandProfile: {
        carsPerHour: 1800,
        trucksPerHour: 210,
        horizonSec: 3600,
      },
      intervention: {
        directAccessRamp: true,
        decelerationLane: true,
        adaptiveSignals: false,
        dedicatedTruckBay: true,
      },
      construction: {
        durationMonths: 5,
        closedLanes: 1,
        nightWorkOnly: false,
        truckOffPeakShiftPct: 15,
        tempDetourActive: true,
        tempSignalsActive: false,
      },
    },
  },
];

async function main() {
  console.log("\n=== NudoCero reproUrl.ts Round-Trip Verification ===\n");

  const {
    encodeScenarioToSearchParams,
    decodeScenarioFromSearchParams,
    buildShareableScenarioUrl,
  } = await loadReproUrlModule();

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      const detail = fn();
      passed++;
      console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ""}`);
    } catch (err) {
      failed++;
      console.error(`  [FAIL] ${name} — ${err instanceof Error ? err.message : err}`);
    }
  }

  // Fallback deliberadamente distinto para garantizar que TODOS los campos vienen de la URL
  const oppositeFallback = {
    seed: 1,
    scenarioId: "el_cortijo_vespucio",
    demandProfile: {
      carsPerHour: 999,
      trucksPerHour: 99,
      horizonSec: 1200,
    },
    intervention: {
      directAccessRamp: false,
      decelerationLane: false,
      adaptiveSignals: false,
      dedicatedTruckBay: false,
    },
    construction: {
      durationMonths: 1,
      closedLanes: 1,
      nightWorkOnly: false,
      truckOffPeakShiftPct: 0,
      tempDetourActive: false,
      tempSignalsActive: false,
    },
  };

  // 1. Round-trip para los 3 presets
  for (const preset of PRESETS) {
    test(`Round-trip ${preset.name}`, () => {
      const params = encodeScenarioToSearchParams(preset.request, preset.phase);
      const qs = params.toString();

      // Decodificar desde string con "?", sin "?", y URLSearchParams
      for (const input of [qs, `?${qs}`, params]) {
        const decoded = decodeScenarioFromSearchParams(input, oppositeFallback);
        assert.equal(decoded.hasScenarioParams, true, "hasScenarioParams debe ser true");
        assert.equal(decoded.phase, preset.phase, "phase no coincide");
        assert.deepEqual(decoded.request, preset.request, "request decodificado difiere del original");
      }

      // Idempotencia: re-encode produce exactamente la misma query string
      const reencoded = encodeScenarioToSearchParams(
        decodeScenarioFromSearchParams(qs, oppositeFallback).request,
        preset.phase
      ).toString();
      assert.equal(reencoded, qs, "re-encoding no es idempotente");

      return `qs(${qs.length} chars) idempotente`;
    });
  }

  // 2. Round-trip para escenarios custom + buildShareableScenarioUrl
  for (const scenario of CUSTOM_SCENARIOS) {
    test(`Round-trip ${scenario.name}`, () => {
      const fullUrl = buildShareableScenarioUrl(
        "https://nudocero.vercel.app/?old=1",
        scenario.request,
        scenario.phase
      );
      assert.ok(fullUrl.startsWith("https://nudocero.vercel.app/?"), "URL base mal formada");
      assert.ok(!fullUrl.includes("old=1"), "query anterior no fue limpiada");

      const decoded = decodeScenarioFromSearchParams(fullUrl, oppositeFallback);
      assert.equal(decoded.hasScenarioParams, true);
      assert.equal(decoded.phase, scenario.phase);
      assert.deepEqual(decoded.request, scenario.request);
      return `${fullUrl.length} chars`;
    });
  }

  // 3. URL vacía o sin params de escenario
  test("URL vacía / params ajenos => mantiene fallback y hasScenarioParams=false", () => {
    for (const emptyInput of ["", "?", "utm_source=hackinfra&ref=mesa2"]) {
      const decoded = decodeScenarioFromSearchParams(emptyInput, PRESETS[2].request, "post_construction");
      assert.equal(decoded.hasScenarioParams, false);
      assert.deepEqual(decoded.request, PRESETS[2].request);
      assert.equal(decoded.phase, "post_construction");
    }
    return "fallback intacto";
  });

  // 4. Parámetros corruptos / fuera de rango (seguridad contra NaN / Pydantic 422)
  test("Params corruptos y fuera de rango => clamp seguro sin NaN", () => {
    const dirty = "?seed=NaN&cars=999999&trucks=-50&hor=50&peak=99&dur=100&lanes=9&shift=250&night=maybe&ph=fase_inventada";
    const decoded = decodeScenarioFromSearchParams(dirty, PRESETS[2].request, "construction_reinforced");
    assert.equal(decoded.hasScenarioParams, true);
    assert.equal(decoded.request.seed, PRESETS[2].request.seed, "seed NaN debe usar fallback");
    assert.equal(decoded.request.demandProfile.carsPerHour, 20000, "cars debe acotarse a 20000");
    assert.equal(decoded.request.demandProfile.trucksPerHour, 0, "trucks debe acotarse a 0");
    assert.equal(decoded.request.demandProfile.horizonSec, 300, "horizonSec debe acotarse a 300");
    assert.equal(decoded.request.demandProfile.peakMultiplier, 3, "peakMultiplier debe acotarse a 3");
    assert.equal(decoded.request.construction.durationMonths, 48, "durationMonths debe acotarse a 48");
    assert.equal(decoded.request.construction.closedLanes, 1, "closedLanes inválido debe usar fallback (1)");
    assert.equal(decoded.request.construction.truckOffPeakShiftPct, 60, "shift debe acotarse a 60 (límite Pydantic)");
    assert.equal(decoded.request.construction.nightWorkOnly, PRESETS[2].request.construction.nightWorkOnly);
    assert.equal(decoded.phase, "construction_reinforced", "phase inválida debe usar fallbackPhase");
    return "rangos Pydantic respetados";
  });

  console.log(`\n=== Resumen reproUrl: ${passed}/${passed + failed} PASS${failed ? ` · ${failed} FAIL` : ""} ===\n`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("\n[ERROR FATAL] test-repro-url.mjs:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
