export type SimulationPhase =
  | "base"
  | "construction_raw"
  | "construction_reinforced"
  | "post_construction";

export type CorridorId =
  | "vespucio_troncal"
  | "caletera"
  | "acceso_cortijo"
  | "enlace_ruta5";

export interface DemandProfile {
  carsPerHour: number;
  trucksPerHour: number;
  horizonSec: number;
  peakMultiplier?: number;
}

export interface InterventionConfig {
  directAccessRamp: boolean;
  decelerationLane: boolean;
  adaptiveSignals: boolean;
  dedicatedTruckBay: boolean;
}

export interface ConstructionConfig {
  durationMonths: number;
  closedLanes: 1 | 2;
  nightWorkOnly: boolean;
  truckOffPeakShiftPct: number;
  tempDetourActive: boolean;
  tempSignalsActive: boolean;
}

export interface SimulationRequest {
  seed: number;
  scenarioId: "el_cortijo_vespucio";
  phase?: SimulationPhase;
  demandProfile: DemandProfile;
  intervention: InterventionConfig;
  construction: ConstructionConfig;
  includeNearbyRoadworks?: boolean;
}

export interface BriefKPIs {
  avgDelaySec: number;
  maxQueueMeters: number;
  completedTrips: number;
  pendingTrips: number;
  avgSpeedKmh: number;
  totalHoursLostPeak: number;
}

export interface CorridorSpillback {
  id: CorridorId;
  name: string;
  baseDelaySec: number;
  phaseDelaySec: number;
  deltaDelayPct: number;
  maxQueueM: number;
  status: "improved" | "neutral" | "spillback_risk";
}

export interface EdgeFrameState {
  edgeId: string;
  occupancy: number; // 0.0 - 1.0
  queueMeters: number;
  speedKmh: number;
  carsCount: number;
  trucksCount: number;
  underConstruction: boolean;
}

export interface SimulationFrame {
  tSec: number;
  edges: EdgeFrameState[];
}

export interface SinglePhaseResult {
  phase: SimulationPhase;
  kpis: BriefKPIs;
  spillback: {
    movedCongestion: boolean;
    spillbackScore: number;
    verdict: string;
    byCorridor: CorridorSpillback[];
  };
  frames: SimulationFrame[];
}

export interface PaybackAnalysis {
  capexMClp: number;
  reinforcementCostMClp: number;
  constructionLostHoursRaw: number;
  constructionLostHoursReinforced: number;
  monthlySavedHoursPost: number;
  paybackMonthsRaw: number;
  paybackMonthsReinforced: number;
  socialBenefitAnnualMClp: number;
  concessionImpact: {
    tagRevenueDeltaAnnualMClp: number;
    recommendedCoFunding: {
      patagonicaPct: number;
      concessionairePct: number;
      publicImivPct: number;
    };
    incentiveSummary: string;
  };
  monthlyCurve: Array<{
    month: number;
    netHoursRaw: number;
    netHoursReinforced: number;
  }>;
}

export interface CompareSimulationResponse {
  reproducibleHash: string;
  request: SimulationRequest;
  phases: Record<SimulationPhase, SinglePhaseResult>;
  payback: PaybackAnalysis;
  computeTimeMs: number;
}

export interface NetworkEdge {
  id: string;
  name: string;
  corridor: CorridorId;
  lanes: number;
  lengthM: number;
  freeFlowKmh: number;
  isConstructionZone?: boolean;
  isProposedRamp?: boolean;
  isDetour?: boolean;
  coordinates: [number, number][]; // [lon, lat]
}

export interface NetworkLandmark {
  id: string;
  label: string;
  sublabel: string;
  kind: "hub" | "gantry" | "metro" | "workzone" | "junction";
  coordinates: [number, number];
}

export interface NetworkGraph {
  scenarioId: "el_cortijo_vespucio";
  center: [number, number];
  zoom: number;
  edges: NetworkEdge[];
  landmarks: NetworkLandmark[];
}

export interface ParetoCandidate {
  id: string;
  label: string;
  config: SimulationRequest;
  delayDeltaPct: number;
  /** null cuando la API no lo entrega (no se estima en el front). */
  constructionPeakDeltaPct: number | null;
  movedCongestion: boolean;
  paybackMonths: number;
  capexMClp: number;
}

export interface OptimizeResponse {
  source: "velum_live" | "local_pareto";
  evaluatedCount: number;
  bestConfig: SimulationRequest;
  paretoCandidates: ParetoCandidate[];
  reasoning: string;
}

export interface GroundTruthResponse {
  source: "live" | "cached_snapshot";
  fetchedAt: string;
  activeRoadworks: Array<{
    title: string;
    location: string;
    impact: string;
    url: string;
  }>;
  tagTariffs: Array<{
    gantry: string;
    offPeakClp: number;
    peakClp: number;
    saturationClp: number;
    url: string;
  }>;
  permits: Array<{
    stage: "construction" | "operation";
    name: string;
    authority: string;
    legalCitation: string;
    estimatedMonths: string;
    riskLevel: "low" | "medium" | "high";
  }>;
}

export interface FichaResponse {
  source: "mistral_live" | "local_structured";
  title: string;
  executiveSummary: string;
  antiSpillbackVerdict: string;
  constructionPlanSummary: string;
  concessionRecommendation: string;
  voiceScript15s: string;
  reproducibleHash: string;
  /** Solo front: subtítulo del backend (p. ej. "cifras de costos y tarifas no verificadas"). */
  subtitle?: string;
  /** Solo front: sección "Personas afectadas (datos verificados)" de /api/ficha. */
  affectedPeople?: string;
  /** Solo front: supuestos sin verificar que declara el backend. */
  unverifiedAssumptions?: string[];
  /** Solo front: "api" si vino de POST /api/ficha, "local" si es el respaldo sin backend. */
  origin?: "api" | "local";
}

export interface DemoPreset {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  recommendedPhase: SimulationPhase;
  accent: "red" | "amber" | "emerald";
  request: SimulationRequest;
}
