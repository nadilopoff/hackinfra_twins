export type SimulationPhase =
  | "base"
  | "construction_raw"
  | "construction_reinforced"
  | "post_construction";

export interface DemandProfile {
  carsPerHour: number;       // default: 2400
  trucksPerHour: number;     // default: 380
  horizonSec: number;        // default: 3600 (1h punta)
  peakMultiplier?: number;   // ej. 1.0 normal, 1.25 demanda futura con mall abierto
}

export interface InterventionConfig {
  directAccessRamp: boolean;     // nuevo acceso directo desde Vespucio Norte a El Cortijo
  decelerationLane: boolean;     // pista de desaceleración dedicada (evita frenazo en troncal)
  adaptiveSignals: boolean;      // semáforos adaptativos por largo de cola en caletera/acceso
  dedicatedTruckBay: boolean;    // bahía/pre-acumulación interna de camiones en El Cortijo
}

export interface ConstructionConfig {
  durationMonths: number;        // ej. 8 meses
  closedLanes: 1 | 2;            // pistas intervenidas durante faena
  nightWorkOnly: boolean;        // refuerzo 1: faena pesada nocturna
  truckOffPeakShiftPct: number;  // refuerzo 2: 0..50 (% camiones movidos fuera de punta)
  tempDetourActive: boolean;     // refuerzo 3: desvío temporal señalizado
  tempSignalsActive: boolean;    // refuerzo 4: ajuste semafórico de contingencia
}

export interface SimulationRequest {
  seed: number;                  // default: 42 (garantiza reproducibilidad)
  scenarioId: "el_cortijo_vespucio";
  phase?: SimulationPhase;       // requerido en /simulate; omitido en /simulate/compare
  demandProfile: DemandProfile;
  intervention: InterventionConfig;
  construction: ConstructionConfig;
  includeNearbyRoadworks?: boolean; // inyecta fricción real detectada por Firecrawl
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
  id: "vespucio_troncal" | "caletera" | "acceso_cortijo" | "enlace_ruta5";
  name: string;
  baseDelaySec: number;
  phaseDelaySec: number;
  deltaDelayPct: number;         // negativo = mejora, positivo = empeora
  maxQueueM: number;
  status: "improved" | "neutral" | "spillback_risk";
}

export interface EdgeFrameState {
  edgeId: string;
  occupancy: number;             // 0.0 a 1.0 (Nahum colorea verde -> amarillo -> rojo)
  queueMeters: number;
  speedKmh: number;
  carsCount: number;
  trucksCount: number;
  underConstruction: boolean;
}

export interface SimulationFrame {
  tSec: number;                  // 0, 60, 120 ... 3600 (ej. 60 frames ligeros para 60fps interpolados)
  edges: EdgeFrameState[];
}

export interface SinglePhaseResult {
  phase: SimulationPhase;
  kpis: BriefKPIs;
  spillback: {
    movedCongestion: boolean;
    spillbackScore: number;      // 0 = cero traslado, 1 = traslado severo
    verdict: string;
    byCorridor: CorridorSpillback[];
  };
  frames: SimulationFrame[];
}

export interface PaybackAnalysis {
  capexMClp: number;                    // costo obra civil (millones CLP)
  reinforcementCostMClp: number;        // costo Plan de Refuerzo en obra (millones CLP)
  constructionLostHoursRaw: number;     // horas-persona perdidas en obra SIN refuerzo
  constructionLostHoursReinforced: number; // horas-persona perdidas CON refuerzo
  monthlySavedHoursPost: number;        // horas-persona ahorradas/mes post-obra
  paybackMonthsRaw: number;
  paybackMonthsReinforced: number;
  socialBenefitAnnualMClp: number;      // ahorro anual monetizado (valor tiempo + combustible)
  concessionImpact: {
    tagRevenueDeltaAnnualMClp: number;  // efecto en flujo pagado Vespucio Norte
    recommendedCoFunding: {
      patagonicaPct: number;
      concessionairePct: number;
      publicImivPct: number;
    };
    incentiveSummary: string;
  };
  monthlyCurve: Array<{
    month: number;                      // 0..24
    netHoursRaw: number;                // curva Valle de la Muerte sin refuerzo
    netHoursReinforced: number;         // curva Valle de la Muerte con refuerzo
  }>;
}

export interface CompareSimulationResponse {
  reproducibleHash: string;             // hash determinista del request para auditoría
  request: SimulationRequest;
  phases: Record<SimulationPhase, SinglePhaseResult>;
  payback: PaybackAnalysis;
  computeTimeMs: number;
}
