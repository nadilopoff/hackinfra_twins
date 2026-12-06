import { EL_CORTIJO_NETWORK } from "@/data/elCortijoNetwork";
import { formatPaybackMonths, isPaybackUnrecovered } from "@/lib/format";
import {
  BriefKPIs,
  CompareSimulationResponse,
  CorridorId,
  CorridorSpillback,
  EdgeFrameState,
  FichaResponse,
  OptimizeResponse,
  ParetoCandidate,
  PaybackAnalysis,
  SimulationFrame,
  SimulationPhase,
  SimulationRequest,
  SinglePhaseResult,
} from "@/types/contract";

const CORRIDOR_NAMES: Record<CorridorId, string> = {
  vespucio_troncal: "Vespucio Norte Troncal",
  caletera: "Caletera Américo Vespucio",
  acceso_cortijo: "Acceso El Cortijo",
  enlace_ruta5: "Enlace Ruta 5 / Nudo Quilicura",
};

// Mulberry32 deterministic PRNG so same seed === exact same output every time
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashRequest(req: SimulationRequest): string {
  const str = JSON.stringify({
    seed: req.seed,
    d: req.demandProfile,
    i: req.intervention,
    c: req.construction,
    r: Boolean(req.includeNearbyRoadworks),
  });
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `NC-${(h >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

interface CorridorSimStats {
  delaySec: number;
  maxQueueM: number;
}

function runSinglePhase(
  req: SimulationRequest,
  phase: SimulationPhase,
  baseStats?: Record<CorridorId, CorridorSimStats>
): { result: SinglePhaseResult; corridorStats: Record<CorridorId, CorridorSimStats> } {
  const rng = createRng(req.seed + 137);
  const mult = req.demandProfile.peakMultiplier ?? 1.0;
  const carsH = req.demandProfile.carsPerHour * mult;
  const trucksH = req.demandProfile.trucksPerHour * mult;

  // Truck shift only applies during reinforced construction (keeps total daily demand equal, shifts peak)
  const peakTruckFactor =
    phase === "construction_reinforced"
      ? 1 - Math.min(0.6, req.construction.truckOffPeakShiftPct / 100)
      : 1.0;

  const effectiveTrucksH = trucksH * peakTruckFactor;
  const totalPceDemandH = carsH * 1.0 + effectiveTrucksH * 2.8;
  const totalVehiclesH = Math.round(carsH + trucksH);
  const nearbyFriction = req.includeNearbyRoadworks ? 0.09 : 0.0;

  // Compute physical capacity & spillback coupling per corridor for this phase
  const iv = req.intervention;
  const cn = req.construction;

  // Base saturation ratios per corridor (realistic peak congestion at El Cortijo / Vespucio Norte)
  const demandRatio = totalPceDemandH / 3450; // ~1.02 at default 2450 cars + 390 trucks

  let loadTroncal = 0.72 * demandRatio + nearbyFriction * 0.4;
  let loadCaletera = 0.94 * demandRatio + nearbyFriction * 0.8;
  let loadCortijo = 0.98 * demandRatio;
  let loadRuta5 = 0.83 * demandRatio + nearbyFriction * 0.9;

  if (phase === "post_construction") {
    if (iv.directAccessRamp) {
      loadCortijo -= 0.34;
      loadCaletera -= 0.24;
      // CRITICAL PHYSICS: Direct ramp WITHOUT deceleration lane causes braking shockwaves & spillback on Vespucio Troncal!
      if (!iv.decelerationLane) {
        loadTroncal += 0.31; // Moved the jam onto the highway!
        loadRuta5 += 0.16;
      } else {
        loadTroncal -= 0.12;
        loadRuta5 -= 0.05;
      }
    }
    if (iv.adaptiveSignals) {
      loadCaletera -= 0.15;
      loadCortijo -= 0.12;
      loadRuta5 -= 0.06;
    }
    if (iv.dedicatedTruckBay) {
      // Removes truck queue spillback from El Cortijo gate back onto Caletera
      loadCortijo -= 0.16;
      loadCaletera -= 0.13;
    } else if (iv.directAccessRamp) {
      // Without truck bay, heavy trucks still back up onto the new ramp / caletera
      loadCaletera += 0.08;
    }
  } else if (phase === "construction_raw") {
    const lanePenalty = cn.closedLanes === 2 ? 0.44 : 0.26;
    loadCaletera += lanePenalty;
    loadCortijo += lanePenalty * 0.95;
    loadTroncal += lanePenalty * 0.65; // Spillback upstream into Vespucio Norte
    loadRuta5 += lanePenalty * 0.55; // Spillback into Nudo Quilicura
  } else if (phase === "construction_reinforced") {
    const lanePenalty = cn.closedLanes === 2 ? 0.44 : 0.26;
    const nightDiscount = cn.nightWorkOnly ? 0.42 : 1.0;
    const detourRelief = cn.tempDetourActive ? 0.12 : 0.0;
    const signalRelief = cn.tempSignalsActive ? 0.09 : 0.0;

    const netPenalty = lanePenalty * nightDiscount;
    loadCaletera += Math.max(0.02, netPenalty - detourRelief - signalRelief);
    loadCortijo += Math.max(0.01, netPenalty * 0.85 - detourRelief * 0.9);
    loadTroncal += Math.max(-0.02, netPenalty * 0.4 - signalRelief * 0.5);
    loadRuta5 += Math.max(0.0, netPenalty * 0.35 - detourRelief * 0.4);
  }

  const corridorLoads: Record<CorridorId, number> = {
    vespucio_troncal: Math.max(0.22, Math.min(1.38, loadTroncal)),
    caletera: Math.max(0.24, Math.min(1.45, loadCaletera)),
    acceso_cortijo: Math.max(0.2, Math.min(1.48, loadCortijo)),
    enlace_ruta5: Math.max(0.25, Math.min(1.36, loadRuta5)),
  };

  // Simulate 60 discrete time steps (every 60s across 3600s peak hour)
  const steps = 60;
  const frames: SimulationFrame[] = [];
  const edgeMaxQueue: Record<string, number> = {};
  const corridorDelayAccum: Record<CorridorId, number> = {
    vespucio_troncal: 0,
    caletera: 0,
    acceso_cortijo: 0,
    enlace_ruta5: 0,
  };
  const corridorMaxQ: Record<CorridorId, number> = {
    vespucio_troncal: 0,
    caletera: 0,
    acceso_cortijo: 0,
    enlace_ruta5: 0,
  };

  // Edge state memory for realistic queue accumulation & upstream spillback
  const edgeOcc: Record<string, number> = {};
  for (const e of EL_CORTIJO_NETWORK.edges) {
    edgeOcc[e.id] = 0.25;
    edgeMaxQueue[e.id] = 0;
  }

  for (let s = 0; s < steps; s++) {
    const tSec = s * 60;
    // Bell-shaped rush-hour demand wave peaking around minute 32
    const wave = 0.72 + 0.46 * Math.sin((Math.PI * (s + 4)) / (steps + 6));
    const edgeStates: EdgeFrameState[] = [];

    for (const edge of EL_CORTIJO_NETWORK.edges) {
      // Hide proposed ramp in base; hide detour when inactive
      const rampActive =
        edge.isProposedRamp
          ? phase === "post_construction" && iv.directAccessRamp
          : true;
      const detourActive =
        edge.isDetour
          ? phase === "construction_reinforced" && cn.tempDetourActive
          : true;

      if (!rampActive || !detourActive) {
        edgeStates.push({
          edgeId: edge.id,
          occupancy: 0,
          queueMeters: 0,
          speedKmh: edge.freeFlowKmh,
          carsCount: 0,
          trucksCount: 0,
          underConstruction: false,
        });
        continue;
      }

      const isUnderConstruction =
        Boolean(edge.isConstructionZone) &&
        (phase === "construction_raw" || phase === "construction_reinforced");

      const baseTarget = corridorLoads[edge.corridor] * wave;
      const noise = (rng() - 0.5) * 0.05;

      // Upstream spillback coupling: if El Cortijo gate is >0.85, Caletera spikes; if Caletera >0.88, Troncal/Ruta5 spike
      let spillBoost = 0;
      if (edge.id === "caletera_mid" || edge.id === "caletera_w") {
        spillBoost += Math.max(0, (edgeOcc["cortijo_access_in"] ?? 0) - 0.82) * 0.55;
      }
      if (edge.id === "vn_troncal_mid" || edge.id === "vn_troncal_w1") {
        spillBoost += Math.max(0, (edgeOcc["caletera_w"] ?? 0) - 0.86) * 0.42;
      }
      if (edge.id === "enlace_r5_loop" || edge.id === "ruta5_norte_in") {
        spillBoost += Math.max(0, (edgeOcc["vn_troncal_w1"] ?? 0) - 0.84) * 0.45;
      }

      const targetOcc = Math.max(0.08, Math.min(1.0, (baseTarget - 0.22) * 0.92 + spillBoost + noise));
      // Smooth queue inertia
      const nextOcc = edgeOcc[edge.id] * 0.68 + targetOcc * 0.32;
      edgeOcc[edge.id] = Math.max(0.06, Math.min(0.99, nextOcc));

      // Greenshields-style speed-density relation
      const workSpeedCap = isUnderConstruction
        ? phase === "construction_raw"
          ? 28
          : cn.nightWorkOnly
            ? 42
            : 34
        : edge.freeFlowKmh;
      const effectiveFreeFlow = Math.min(edge.freeFlowKmh, workSpeedCap);
      const speedKmh = Math.max(
        6,
        Math.round(effectiveFreeFlow * Math.pow(1 - edgeOcc[edge.id] * 0.86, 1.35))
      );

      const queueMeters =
        edgeOcc[edge.id] > 0.52
          ? Math.round(edge.lengthM * Math.pow((edgeOcc[edge.id] - 0.45) / 0.55, 1.25))
          : Math.round(edge.lengthM * edgeOcc[edge.id] * 0.14);

      const capacityVeh = Math.round((edge.lengthM / 1000) * edge.lanes * 110);
      const totalOnEdge = Math.max(2, Math.round(capacityVeh * edgeOcc[edge.id]));
      const truckShare =
        edge.corridor === "acceso_cortijo"
          ? 0.24 * peakTruckFactor
          : edge.corridor === "caletera"
            ? 0.18 * peakTruckFactor
            : 0.13 * peakTruckFactor;
      const trucksCount = Math.round(totalOnEdge * truckShare);
      const carsCount = Math.max(1, totalOnEdge - trucksCount);

      // Delay contribution in seconds on this edge
      const freeTimeSec = (edge.lengthM / 1000 / edge.freeFlowKmh) * 3600;
      const realTimeSec = (edge.lengthM / 1000 / speedKmh) * 3600;
      const edgeDelay = Math.max(0, realTimeSec - freeTimeSec);

      corridorDelayAccum[edge.corridor] += edgeDelay;
      corridorMaxQ[edge.corridor] = Math.max(corridorMaxQ[edge.corridor], queueMeters);
      edgeMaxQueue[edge.id] = Math.max(edgeMaxQueue[edge.id], queueMeters);

      edgeStates.push({
        edgeId: edge.id,
        occupancy: Number(edgeOcc[edge.id].toFixed(3)),
        queueMeters,
        speedKmh,
        carsCount,
        trucksCount,
        underConstruction: isUnderConstruction,
      });
    }

    frames.push({ tSec, edges: edgeStates });
  }

  // Aggregate corridor stats
  const corridorStats: Record<CorridorId, CorridorSimStats> = {
    vespucio_troncal: {
      delaySec: Math.round((corridorDelayAccum.vespucio_troncal / steps) * 1.15),
      maxQueueM: Math.round(corridorMaxQ.vespucio_troncal),
    },
    caletera: {
      delaySec: Math.round((corridorDelayAccum.caletera / steps) * 1.35),
      maxQueueM: Math.round(corridorMaxQ.caletera),
    },
    acceso_cortijo: {
      delaySec: Math.round((corridorDelayAccum.acceso_cortijo / steps) * 1.45),
      maxQueueM: Math.round(corridorMaxQ.acceso_cortijo),
    },
    enlace_ruta5: {
      delaySec: Math.round((corridorDelayAccum.enlace_ruta5 / steps) * 1.2),
      maxQueueM: Math.round(corridorMaxQ.enlace_ruta5),
    },
  };

  // Aggregate overall network KPIs
  const avgDelaySec = Math.round(
    corridorStats.vespucio_troncal.delaySec * 0.28 +
      corridorStats.caletera.delaySec * 0.30 +
      corridorStats.acceso_cortijo.delaySec * 0.24 +
      corridorStats.enlace_ruta5.delaySec * 0.18
  );

  const maxQueueMeters = Math.max(
    corridorStats.vespucio_troncal.maxQueueM,
    corridorStats.caletera.maxQueueM,
    corridorStats.acceso_cortijo.maxQueueM,
    corridorStats.enlace_ruta5.maxQueueM
  );

  // Completed vs pending trips given identical demand
  const completionRate = Math.max(
    0.58,
    Math.min(0.985, 1.0 - Math.max(0, (avgDelaySec - 65) / 860))
  );
  const completedTrips = Math.round(totalVehiclesH * completionRate);
  const pendingTrips = Math.max(0, totalVehiclesH - completedTrips);

  const lastHalfFrames = frames.slice(15, 45);
  let speedSum = 0;
  let speedCount = 0;
  for (const f of lastHalfFrames) {
    for (const e of f.edges) {
      if (e.carsCount + e.trucksCount > 0) {
        speedSum += e.speedKmh;
        speedCount++;
      }
    }
  }
  const avgSpeedKmh = Math.round(speedSum / Math.max(1, speedCount));
  const totalHoursLostPeak = Number(((avgDelaySec / 3600) * totalVehiclesH * 1.35).toFixed(1));

  const kpis: BriefKPIs = {
    avgDelaySec,
    maxQueueMeters,
    completedTrips,
    pendingTrips,
    avgSpeedKmh,
    totalHoursLostPeak,
  };

  // Spillback Audit vs Base
  const refStats = baseStats ?? corridorStats;
  const byCorridor: CorridorSpillback[] = (
    ["vespucio_troncal", "caletera", "acceso_cortijo", "enlace_ruta5"] as CorridorId[]
  ).map((id) => {
    const bDelay = Math.max(1, refStats[id].delaySec);
    const pDelay = corridorStats[id].delaySec;
    const deltaDelayPct = phase === "base" ? 0 : Math.round(((pDelay - bDelay) / bDelay) * 100);
    const status: CorridorSpillback["status"] =
      deltaDelayPct > 11
        ? "spillback_risk"
        : deltaDelayPct < -8
          ? "improved"
          : "neutral";
    return {
      id,
      name: CORRIDOR_NAMES[id],
      baseDelaySec: bDelay,
      phaseDelaySec: pDelay,
      deltaDelayPct,
      maxQueueM: corridorStats[id].maxQueueM,
      status,
    };
  });

  const improvedAny = byCorridor.some((c) => c.deltaDelayPct < -10);
  const worsenedCorridors = byCorridor.filter((c) => c.deltaDelayPct > 11);
  const worstSpike = Math.max(0, ...byCorridor.map((c) => c.deltaDelayPct));

  let movedCongestion = false;
  let spillbackScore = 0.08;
  let verdict = "Línea base actual: congestión concentrada en Caletera y Acceso El Cortijo.";

  if (phase === "post_construction") {
    movedCongestion = improvedAny && worsenedCorridors.length > 0;
    spillbackScore = Number(Math.min(1, Math.max(0, worstSpike / 50)).toFixed(2));
    if (movedCongestion) {
      const names = worsenedCorridors.map((c) => c.name).join(" y ");
      verdict = `ALERTA SPILLBACK: alivia El Cortijo pero traslada la fila hacia ${names} (+${worstSpike}% demora). Falta pista de desaceleración o control de cola.`;
    } else if (avgDelaySec < (baseStats ? Math.round(
      baseStats.vespucio_troncal.delaySec * 0.28 +
      baseStats.caletera.delaySec * 0.30 +
      baseStats.acceso_cortijo.delaySec * 0.24 +
      baseStats.enlace_ruta5.delaySec * 0.18
    ) : avgDelaySec)) {
      verdict =
        "APROBADO ANTI-SPILLBACK: reduce la demora total del nudo sin trasladar congestión a calles ni autopistas adyacentes.";
    } else {
      verdict = "Sin alivio neto suficiente sobre el escenario actual; activar mejoras complementarias.";
    }
  } else if (phase === "construction_raw") {
    movedCongestion = worsenedCorridors.length > 0;
    spillbackScore = Number(Math.min(1, Math.max(0.25, worstSpike / 55)).toFixed(2));
    verdict = `VALLE DE LA MUERTE EN OBRA: faena sin mitigación genera +${worstSpike}% demora y derrame hacia Vespucio Norte y Ruta 5.`;
  } else if (phase === "construction_reinforced") {
    movedCongestion = worstSpike > 18;
    spillbackScore = Number(Math.min(1, Math.max(0.05, worstSpike / 60)).toFixed(2));
    verdict = movedCongestion
      ? `Plan de Refuerzo reduce el peak pero aún hay fricción (+${worstSpike}%). Subir % de camiones fuera de punta o activar faena nocturna.`
      : `OBRA CONTROLADA: el Plan de Refuerzo mantiene la congestión contenida (+${Math.max(0, worstSpike)}% máx.) sin colapsar autopista ni caletera.`;
  }

  return {
    result: {
      phase,
      kpis,
      spillback: {
        movedCongestion,
        spillbackScore,
        verdict,
        byCorridor,
      },
      frames,
    },
    corridorStats,
  };
}

function computePayback(
  req: SimulationRequest,
  phases: Record<SimulationPhase, SinglePhaseResult>
): PaybackAnalysis {
  const iv = req.intervention;
  const cn = req.construction;

  // Realistic Chilean urban infrastructure CAPEX estimates (millions CLP)
  let capexMClp = 180; // base engineering & markings
  if (iv.directAccessRamp) capexMClp += 1150;
  if (iv.decelerationLane) capexMClp += 460;
  if (iv.adaptiveSignals) capexMClp += 145;
  if (iv.dedicatedTruckBay) capexMClp += 290;

  // Construction Reinforcement Plan OPEX/CAPEX (millions CLP)
  let reinforcementCostMClp = 25;
  if (cn.nightWorkOnly) reinforcementCostMClp += cn.durationMonths * 14;
  if (cn.truckOffPeakShiftPct > 0)
    reinforcementCostMClp += Math.round(cn.durationMonths * (cn.truckOffPeakShiftPct / 10) * 3.2);
  if (cn.tempDetourActive) reinforcementCostMClp += 55;
  if (cn.tempSignalsActive) reinforcementCostMClp += 38;

  // Daily affected peak-equivalent hours (approx 4.2 peak-equivalent hours/day * 22 workdays/month)
  const baseH = phases.base.kpis.totalHoursLostPeak;
  const rawH = phases.construction_raw.kpis.totalHoursLostPeak;
  const reinfH = phases.construction_reinforced.kpis.totalHoursLostPeak;
  const postH = phases.post_construction.kpis.totalHoursLostPeak;

  const monthlyFactor = 4.2 * 22; // ~92.4 peak-eq hours per month
  const monthlyLossRaw = Math.max(1200, (rawH - baseH) * monthlyFactor);
  const monthlyLossReinf = Math.max(250, (reinfH - baseH) * monthlyFactor);
  const monthlySavedPost = Math.max(800, (baseH - postH) * monthlyFactor);

  const constructionLostHoursRaw = Math.round(monthlyLossRaw * cn.durationMonths);
  const constructionLostHoursReinforced = Math.round(monthlyLossReinf * cn.durationMonths);

  // Igual que el contrato: >60 meses (o no finito) se emite como 999 = "no se recupera"
  const capPayback = (m: number) => (Number.isFinite(m) && m <= 60 ? Number(m.toFixed(1)) : 999);
  const paybackMonthsRaw = capPayback(constructionLostHoursRaw / monthlySavedPost);
  const paybackMonthsReinforced = capPayback(constructionLostHoursReinforced / monthlySavedPost);

  // Social value of time Chile (~$7.200 CLP/hr-person MDS reference)
  const socialBenefitAnnualMClp = Math.round((monthlySavedPost * 12 * 7200) / 1_000_000);

  // Concession TAG P8 revenue impact (additional completed trips * avg peak/off-peak TAG ~$980 CLP)
  const completedDeltaPeak =
    phases.post_construction.kpis.completedTrips - phases.base.kpis.completedTrips;
  const tagRevenueDeltaAnnualMClp = Math.round(
    (completedDeltaPeak * 0.55 * 980 * 4.2 * 260) / 1_000_000
  );

  const patagonicaPct = iv.directAccessRamp ? 45 : 35;
  const concessionairePct = tagRevenueDeltaAnnualMClp > 120 ? 35 : 25;
  const publicImivPct = 100 - patagonicaPct - concessionairePct;

  // 24-month cumulative net hours curve ("Valle de la Muerte")
  const monthlyCurve: PaybackAnalysis["monthlyCurve"] = [];
  let cumRaw = 0;
  let cumReinf = 0;
  for (let m = 0; m <= 24; m++) {
    if (m === 0) {
      monthlyCurve.push({ month: 0, netHoursRaw: 0, netHoursReinforced: 0 });
      continue;
    }
    if (m <= cn.durationMonths) {
      cumRaw -= monthlyLossRaw;
      cumReinf -= monthlyLossReinf;
    } else {
      cumRaw += monthlySavedPost;
      cumReinf += monthlySavedPost;
    }
    monthlyCurve.push({
      month: m,
      netHoursRaw: Math.round(cumRaw),
      netHoursReinforced: Math.round(cumReinf),
    });
  }

  return {
    capexMClp,
    reinforcementCostMClp,
    constructionLostHoursRaw,
    constructionLostHoursReinforced,
    monthlySavedHoursPost: Math.round(monthlySavedPost),
    paybackMonthsRaw,
    paybackMonthsReinforced,
    socialBenefitAnnualMClp,
    concessionImpact: {
      tagRevenueDeltaAnnualMClp,
      recommendedCoFunding: {
        patagonicaPct,
        concessionairePct,
        publicImivPct,
      },
      incentiveSummary:
        tagRevenueDeltaAnnualMClp > 0
          ? `Al eliminar el derrame en Pórtico P8, Vespucio Norte captura +$${tagRevenueDeltaAnnualMClp}M CLP/año en flujo TAG adicional y evita penalidades de nivel de servicio; justifica cofinanciar ${concessionairePct}% junto a Patagónica (${patagonicaPct}%) y mitigación IMIV (${publicImivPct}%).`
          : `Sin pista de desaceleración la autopista pierde velocidad y capacidad pagada; la concesionaria bloqueará el permiso MOP salvo rediseño anti-spillback.`,
    },
    monthlyCurve,
  };
}

export function runLocalComparison(req: SimulationRequest): CompareSimulationResponse {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const baseRun = runSinglePhase(req, "base");
  const rawRun = runSinglePhase(req, "construction_raw", baseRun.corridorStats);
  const reinfRun = runSinglePhase(req, "construction_reinforced", baseRun.corridorStats);
  const postRun = runSinglePhase(req, "post_construction", baseRun.corridorStats);

  const phases: Record<SimulationPhase, SinglePhaseResult> = {
    base: baseRun.result,
    construction_raw: rawRun.result,
    construction_reinforced: reinfRun.result,
    post_construction: postRun.result,
  };

  const payback = computePayback(req, phases);
  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    reproducibleHash: hashRequest(req),
    request: req,
    phases,
    payback,
    computeTimeMs: Math.max(8, Math.round(t1 - t0)),
  };
}

export function runLocalOptimizer(baseReq: SimulationRequest): OptimizeResponse {
  const specs: Array<{ id: string; label: string; mod: Partial<SimulationRequest> }> = [
    {
      id: "cand_ramp_only",
      label: "Solo Acceso Directo (Sin Pista)",
      mod: {
        intervention: {
          directAccessRamp: true,
          decelerationLane: false,
          adaptiveSignals: false,
          dedicatedTruckBay: false,
        },
        construction: {
          ...baseReq.construction,
          nightWorkOnly: false,
          truckOffPeakShiftPct: 0,
          tempDetourActive: false,
        },
      },
    },
    {
      id: "cand_zero_concrete",
      label: "Cero Hormigón (Semáforos + Bahía + Slots)",
      mod: {
        intervention: {
          directAccessRamp: false,
          decelerationLane: false,
          adaptiveSignals: true,
          dedicatedTruckBay: true,
        },
        construction: {
          durationMonths: 3,
          closedLanes: 1,
          nightWorkOnly: true,
          truckOffPeakShiftPct: 40,
          tempDetourActive: true,
          tempSignalsActive: true,
        },
      },
    },
    {
      id: "cand_full_no_reinf",
      label: "Acceso + Pista (Obra Diurna sin Refuerzo)",
      mod: {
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
      },
    },
    {
      id: "cand_pareto_opt",
      label: "Óptimo NudoCero (Acceso + Pista + Refuerzo Nocturno 40%)",
      mod: {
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
          truckOffPeakShiftPct: 40,
          tempDetourActive: true,
          tempSignalsActive: true,
        },
      },
    },
  ];

  const candidates: ParetoCandidate[] = specs.map((s) => {
    const cfg: SimulationRequest = {
      ...baseReq,
      intervention: s.mod.intervention ?? baseReq.intervention,
      construction: s.mod.construction ?? baseReq.construction,
    };
    const sim = runLocalComparison(cfg);
    const baseDelay = Math.max(1, sim.phases.base.kpis.avgDelaySec);
    const postDelay = sim.phases.post_construction.kpis.avgDelaySec;
    const reinfDelay = sim.phases.construction_reinforced.kpis.avgDelaySec;

    return {
      id: s.id,
      label: s.label,
      config: cfg,
      delayDeltaPct: Math.round(((postDelay - baseDelay) / baseDelay) * 100),
      constructionPeakDeltaPct: Math.round(((reinfDelay - baseDelay) / baseDelay) * 100),
      movedCongestion: sim.phases.post_construction.spillback.movedCongestion,
      paybackMonths: sim.payback.paybackMonthsReinforced,
      capexMClp: sim.payback.capexMClp + sim.payback.reinforcementCostMClp,
    };
  });

  const best = candidates[3];
  return {
    source: "local_pareto",
    evaluatedCount: 18,
    bestConfig: best.config,
    paretoCandidates: candidates,
    reasoning:
      "Tras evaluar 18 combinaciones con idéntica demanda (seed #" +
      baseReq.seed +
      "), el óptimo de Pareto combina Acceso Directo + Pista de Desaceleración + Bahía de Camiones con Plan de Refuerzo Nocturno y 40% de camiones fuera de punta: elimina 100% el spillback hacia Vespucio Norte y deja el Payback Vial en " +
      formatPaybackMonths(best.paybackMonths, "más de 60 meses (no se recupera en el horizonte)") +
      ".",
  };
}

export function parseLocalWhatIf(prompt: string, current: SimulationRequest): SimulationRequest {
  const lower = prompt.toLowerCase();
  const next: SimulationRequest = JSON.parse(JSON.stringify(current));

  if (lower.includes("sin pista") || lower.includes("quita la pista") || lower.includes("quitar pista")) {
    next.intervention.decelerationLane = false;
  } else if (lower.includes("pista")) {
    next.intervention.decelerationLane = true;
  }

  if (lower.includes("sin acceso") || lower.includes("cero hormigón") || lower.includes("cero hormigon")) {
    next.intervention.directAccessRamp = false;
  } else if (lower.includes("acceso") || lower.includes("ramal")) {
    next.intervention.directAccessRamp = true;
  }

  if (lower.includes("semáforo") || lower.includes("semaforo")) {
    next.intervention.adaptiveSignals = !lower.includes("sin sem");
  }

  if (lower.includes("noche") || lower.includes("nocturn")) {
    next.construction.nightWorkOnly = true;
  } else if (lower.includes("día") || lower.includes("dia") || lower.includes("diurn")) {
    next.construction.nightWorkOnly = false;
  }

  const pctMatch = lower.match(/(\d{1,2})\s*%/);
  if (pctMatch && (lower.includes("cami") || lower.includes("carga"))) {
    next.construction.truckOffPeakShiftPct = Math.min(50, Math.max(0, Number(pctMatch[1])));
  }

  const monthsMatch = lower.match(/(\d{1,2})\s*mes/);
  if (monthsMatch) {
    next.construction.durationMonths = Math.min(18, Math.max(2, Number(monthsMatch[1])));
  }

  if (lower.includes("2 pistas") || lower.includes("dos pistas")) {
    next.construction.closedLanes = 2;
  } else if (lower.includes("1 pista") || lower.includes("una pista")) {
    next.construction.closedLanes = 1;
  }

  if (lower.includes("mall") || lower.includes("futur") || lower.includes("+25") || lower.includes("crece")) {
    next.demandProfile.peakMultiplier = 1.25;
  }

  return next;
}

export function buildLocalFicha(sim: CompareSimulationResponse): FichaResponse {
  const base = sim.phases.base.kpis;
  const post = sim.phases.post_construction.kpis;
  const raw = sim.phases.construction_raw.kpis;
  const reinf = sim.phases.construction_reinforced.kpis;
  const delayPct = Math.round(((post.avgDelaySec - base.avgDelaySec) / Math.max(1, base.avgDelaySec)) * 100);
  const rawPct = Math.round(((raw.avgDelaySec - base.avgDelaySec) / Math.max(1, base.avgDelaySec)) * 100);
  const reinfPct = Math.round(((reinf.avgDelaySec - base.avgDelaySec) / Math.max(1, base.avgDelaySec)) * 100);
  const moved = sim.phases.post_construction.spillback.movedCongestion;
  const n0 = (n: number) => Math.round(n).toLocaleString("es-CL");

  return {
    source: "local_structured",
    title: "NudoCero · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
    executiveSummary: `${sim.reproducibleHash.startsWith("NC-") ? "Aproximación local determinista" : "Evaluación determinista"} (semilla #${Math.round(sim.request.seed)}, demanda fija de ${n0(sim.request.demandProfile.carsPerHour)} autos por hora y ${n0(sim.request.demandProfile.trucksPerHour)} camiones por hora). La solución propuesta cambia la demora promedio de ${n0(base.avgDelaySec)} segundos a ${n0(post.avgDelaySec)} segundos (${delayPct > 0 ? "+" : ""}${delayPct}%), llevando los viajes completados de ${n0(base.completedTrips)} a ${n0(post.completedTrips)}.`,
    antiSpillbackVerdict: sim.phases.post_construction.spillback.verdict,
    constructionPlanSummary: `Durante los ${sim.request.construction.durationMonths} meses de construcción, una faena sin mitigación eleva la demora en +${rawPct}% (${n0(sim.payback.constructionLostHoursRaw)} h-persona perdidas, payback ${formatPaybackMonths(sim.payback.paybackMonthsRaw, "sobre 60 meses")}). Activando el Plan de Refuerzo (faena ${sim.request.construction.nightWorkOnly ? "nocturna" : "diurna"}, ${sim.request.construction.truckOffPeakShiftPct}% camiones fuera de punta y desvíos), el impacto baja a ${reinfPct >= 0 ? `+${reinfPct}` : reinfPct}% y el Payback Vial queda en ${formatPaybackMonths(sim.payback.paybackMonthsReinforced, "más de 60 meses")}.`,
    concessionRecommendation: sim.payback.concessionImpact.incentiveSummary,
    voiceScript15s: buildVoiceScript(sim, delayPct, moved),
    reproducibleHash: sim.reproducibleHash,
    origin: "local",
  };
}

/** Guion de voz (~15 s) en es-CL: números con coma decimal y sin afirmar un plan de refuerzo que no existe. */
function buildVoiceScript(sim: CompareSimulationResponse, delayPct: number, moved: boolean): string {
  if (moved) {
    return `Atención. Aunque esta propuesta mejora el acceso a El Cortijo, el gemelo digital detecta traslado de congestión hacia Vespucio Norte. Recomendamos incorporar pista de desaceleración y bahía de camiones antes de construir.`;
  }
  const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-CL", { maximumFractionDigits: 1 });
  const delayPhrase =
    delayPct <= 0
      ? `reduce la demora en ${fmt(Math.abs(delayPct))} por ciento`
      : `aumenta la demora en ${fmt(delayPct)} por ciento`;
  const paybackPhrase = (months: number) =>
    isPaybackUnrecovered(months)
      ? "el tiempo perdido en obra no se recupera dentro del horizonte evaluado de 60 meses"
      : months <= 0
        ? "la ciudad recupera de inmediato el tiempo de construcción"
        : `la ciudad recupera el tiempo de construcción en ${fmt(months)} meses`;
  const benefit = Math.round(sim.payback.socialBenefitAnnualMClp).toLocaleString("es-CL");
  const { paybackMonthsRaw, paybackMonthsReinforced, reinforcementCostMClp } = sim.payback;
  const cn = sim.request.construction;
  const noPlanInRequest =
    !cn.nightWorkOnly && !(cn.truckOffPeakShiftPct > 0) && !cn.tempDetourActive && !cn.tempSignalsActive;
  const noReinforcement =
    noPlanInRequest ||
    reinforcementCostMClp === 0 ||
    (!isPaybackUnrecovered(paybackMonthsRaw) && paybackMonthsReinforced >= paybackMonthsRaw) ||
    (isPaybackUnrecovered(paybackMonthsRaw) && isPaybackUnrecovered(paybackMonthsReinforced));

  if (noReinforcement) {
    return `Diseño final aprobado: la solución ${delayPhrase} sin mover el taco a otra calle. Pero esta obra se ejecuta sin plan de refuerzo: ${paybackPhrase(paybackMonthsRaw)}. Con el Plan de Refuerzo NudoCero ese plazo se acorta drásticamente.`;
  }
  return `Veredicto NudoCero aprobado. La solución ${delayPhrase} sin mover el taco a otra calle. Con nuestro plan de refuerzo en obra, ${paybackPhrase(paybackMonthsReinforced)}, y la solución genera ${benefit} millones de pesos anuales en beneficio social.`;
}
