/** TypeScript contracts matching backend/app/knots/* and /api/knots/* endpoints. */

export interface DemandPeriodSpec {
  id: string;
  hoursPerDay: number;
  workingDaysPerMonth: number;
  sourceVc: number;
  truckShare: number;
  maxInternalVc: number | null;
  sourceOverrides: Array<Record<string, unknown>>;
  sourceVcByClass?: Record<string, number>;
}

export interface ReinforcementSpec {
  nightWorkOnly: boolean;
  truckOffPeakShiftPct: number;
  tempSignalsActive: boolean;
  extraCapacity: Array<Record<string, unknown>>;
}

export interface WorkzoneSpec {
  edges: Record<string, unknown>;
  closedLanes: number;
  capFactor?: number | null;
  freeFlowKmh?: number | null;
}

export interface ConstructionStageSpec {
  id: string;
  name: string;
  startMonth: number;
  durationMonths: number;
  works: WorkzoneSpec[];
  reinforcement: ReinforcementSpec;
  activeInterventions: string[];
}

export interface InterventionOptionSpec {
  id: string;
  name: string;
  actions: Array<Record<string, unknown>>;
  requiresRoadWorks: boolean;
  implementationMonths: number;
  capexRangeMClp?: [number, number] | null;
  dependencies: string[];
  conflictsWith: string[];
}

export interface KnotSpec {
  schemaVersion: string;
  id: string;
  name: string;
  bbox?: [number, number, number, number] | number[] | null;
  osmPath?: string | null;
  dtSec: number;
  seed: number;
  horizonSec: number;
  horizonMonths: number;
  calibrationLevel: string;
  network: Record<string, unknown>;
  demandPeriods: DemandPeriodSpec[];
  pole?: Record<string, unknown> | null;
  audit: Record<string, unknown>;
  constructionStages: ConstructionStageSpec[];
  interventions: InterventionOptionSpec[];
  signalPlans: Array<Record<string, unknown>>;
}

export interface KnotTemplate {
  id: string;
  name: string;
  spec: KnotSpec;
}

export interface CorridorSpillbackRow {
  id: string;
  name: string;
  targeted: boolean;
  baseDelaySec: number;
  phaseDelaySec: number;
  deltaDelayPct: number;
  maxQueueM: number;
  baseMaxQueueM: number;
  queueThresholdM: number;
  status: "improved" | "neutral" | "spillback_risk";
}

export interface KnotSpillback {
  movedCongestion: boolean;
  spillbackScore: number;
  verdict: string;
  targetsImproved: boolean;
  byCorridor: CorridorSpillbackRow[];
}

export interface CapexBand {
  lowMClp: number;
  midMClp: number;
  highMClp: number;
}

export interface MonthlyNetPoint {
  month: number;
  netHours: number;
}

export interface KnotScenarioResult {
  selectedInterventions: string[];
  useReinforcement: boolean;
  kpis: {
    base: { avgDelaySec: number; maxQueueM: number; throughputVehH: number };
    stages: Record<string, { name: string; durationMonths: number; kpis: { avgDelaySec: number } }>;
    post_construction: { avgDelaySec: number; maxQueueM: number; throughputVehH: number };
  };
  spillback: KnotSpillback;
  movedCongestion: boolean;
  postAvgDelaySec: number;
  postDelayDeltaPct: number;
  worksDelayDeltaPct: number;
  capexRangeMClp: CapexBand;
  reinforcementCostMClp: number;
  costMClp: number;
  paybackMonths: number;
  socialBenefitAnnualMClp: number;
  personHours: {
    personTripsPeakHour: number;
    durationMonths: number;
    constructionLostHours: number;
    monthlySavedHoursPost: number;
    paybackMonths: number;
    monthlyCurve: MonthlyNetPoint[];
  };
}

export interface KnotSimulateResponse {
  scenario: KnotScenarioResult;
  networkSummary: {
    edgeCount: number;
    corridorCount: number;
    osmRestrictionsCount: number;
    nodeCount: number;
  };
}

export interface CalibrationFitMetrics {
  matchedCount: number;
  gehPassRatePct: number;
  gehMean: number;
  gehMax: number;
  rmseVehH: number;
  maeVehH: number;
  r2: number;
  meetsSectraStandard: boolean;
  rows: Array<{
    edgeId: string;
    observedVehPerHour: number;
    modeledVehPerHour: number;
    errorVehH: number;
    geh: number;
    passesGeh5: boolean;
  }>;
}

export interface KnotCalibrateResponse {
  before: CalibrationFitMetrics;
  after: CalibrationFitMetrics;
  calibratedSpec: KnotSpec;
  evalsUsed: number;
  calibrationLevel: string;
  calibrationHash: string;
}

export interface KnotParetoCandidate {
  selectedInterventions: string[];
  useReinforcement: boolean;
  capexRangeMClp: CapexBand;
  reinforcementCostMClp: number;
  totalCostMClp: number;
  paybackMonths: number;
  postAvgDelaySec: number;
  postDelayDeltaPct: number;
  worksDelayDeltaPct: number;
  socialBenefitAnnualMClp: number;
  movedCongestion: boolean;
}

export interface KnotOptimizeResponse {
  evaluatedCount: number;
  ctmRunsCount: number;
  feasibleCount: number;
  discardedMovedCount: number;
  paretoCandidates: KnotParetoCandidate[];
  best: KnotParetoCandidate | null;
}

export interface KnotSequencePath {
  pathId: string;
  name: string;
  postInterventions: string[];
  delaysSec: {
    base: number;
    preWorks: number;
    works: number[];
    post: number;
  };
  monthlyCurve: MonthlyNetPoint[];
  firstPositiveMonth: number | null;
  cumulativeHoursEnd: number;
}

export interface KnotSequenceResponse {
  ctmRunsCount: number;
  horizonMonths: number;
  paths: KnotSequencePath[];
  bestPath: KnotSequencePath | null;
}

export interface KnotSensitivityResponse {
  baselineVerdict: {
    improves: boolean;
    movedCongestion: boolean;
    postDelayDeltaPct: number;
  };
  verdictStabilityPct: number;
  movedCongestionRatePct: number;
  delayDeltaRangePct: [number, number];
  runCount: number;
  runs: Array<{
    sweep: string;
    seed: number;
    demandMultiplier: number;
    baseAvgDelaySec: number;
    postAvgDelaySec: number;
    postDelayDeltaPct: number;
    movedCongestion: boolean;
    paybackMonths: number;
    matchesBaselineVerdict: boolean;
  }>;
}

export interface KnotFichaResponse {
  title: string;
  knotId: string;
  calibrationBadge: string;
  reproducibleHash: string;
  executiveSummary: string;
  sections: Array<{
    id: string;
    heading: string;
    metrics: Record<string, unknown>;
    notes: string[];
  }>;
  markdown: string;
}

export interface KnotNetworkGeoJson {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id: string;
    geometry:
      | { type: "LineString"; coordinates: Array<[number, number]> }
      | { type: "Point"; coordinates: [number, number] };
    properties: Record<string, unknown>;
  }>;
  properties: {
    knotId: string;
    bbox: [number, number, number, number] | number[] | null;
    corridors: Array<{ id: string; name: string }>;
    edgeCount: number;
    osmRestrictionsCount: number;
  };
}
