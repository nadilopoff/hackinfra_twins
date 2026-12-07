"""Espejo Pydantic de src/types/contract.ts (fuente de verdad, brief sección 6.2) + esquemas de la 6.3.

Los nombres de campo son EXACTAMENTE los del .ts (camelCase). Si cambias algo aquí, cámbialo primero en
contract.ts y avisa en #dev-contrato. Ningún float admite NaN ni Infinity (allow_inf_nan=False).

Definiciones (aclaraciones al brief acordadas con el equipo):
- deltaDelayPct: cambio % de la demora media del corredor vs. la fase `base`, con la misma demanda y semilla.
  Negativo = mejora.
- status: "spillback_risk" si (deltaDelayPct > +12 y la demora sube > 10 s) o la cola supera el umbral del corredor
  y creció > 10% vs base; "improved" si deltaDelayPct <= -5; "neutral" en otro caso (umbrales en assumptions.yaml).
  deltaDelayPct usa un piso de 5 s en la demora base.
- movedCongestion: solo en post_construction (efecto de la intervención): true si un corredor mejora > 10% y otro
  queda en spillback_risk. En las fases de obra es false y el `verdict` describe el derrame de la obra (el score
  sí puede ser > 0 en obra: mide el derrame, no el traslado). El `verdict` dice si el riesgo es por demora o por fila.
- spillbackScore: 0..1 = de la fila máxima total (suma de los 4 corredores), fracción que es fila NUEVA vs base en
  corredores en spillback_risk que no mejoraron. 0 = no se trasladó ni se derramó fila. Consistente con `status`.
- Horas-persona: vehículos × ocupación (occupancyPersonsPerCar / occupancyPersonsPerTruck).
- monthlyCurve: curvas ACUMULADAS de horas-persona netas vs. no hacer nada, desde el mes 0 hasta el primer
  mes en que ambas (raw y reinforced) son >= 0; mínimo 24, máximo 60 meses.
- paybackMonths*: meses contados desde el fin de la obra hasta que la curva acumulada cruza 0.
  999 = no se recupera en 60 meses (el contrato no admite null; ver `verdict`).
- frames: estado por arco (EdgeFrameState) cada 60 s, tSec 0..3600 → 61 frames. edgeId calza con /api/network.
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

SimulationPhase = Literal["base", "construction_raw", "construction_reinforced", "post_construction"]
PHASES: tuple[str, ...] = ("base", "construction_raw", "construction_reinforced", "post_construction")
CorridorId = Literal["vespucio_troncal", "caletera", "acceso_cortijo", "enlace_ruta5"]


class Model(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")


class DemandProfile(Model):
    carsPerHour: float = Field(default=2400, ge=0, le=12000)
    trucksPerHour: float = Field(default=380, ge=0, le=4000)
    horizonSec: float = Field(default=3600, ge=300, le=14400)
    peakMultiplier: Optional[float] = Field(default=None, ge=0.2, le=3.0)


class InterventionConfig(Model):
    directAccessRamp: bool
    decelerationLane: bool
    adaptiveSignals: bool
    dedicatedTruckBay: bool


class ConstructionConfig(Model):
    durationMonths: float = Field(ge=1, le=60)
    closedLanes: Literal[1, 2]
    nightWorkOnly: bool
    truckOffPeakShiftPct: float = Field(ge=0, le=60)
    tempDetourActive: bool
    tempSignalsActive: bool


class SimulationRequest(Model):
    seed: int = Field(default=42, ge=0, le=2_147_483_647)
    scenarioId: Literal["el_cortijo_vespucio"] = "el_cortijo_vespucio"
    phase: Optional[SimulationPhase] = None
    demandProfile: DemandProfile
    intervention: InterventionConfig
    construction: ConstructionConfig
    includeNearbyRoadworks: Optional[bool] = None


class BriefKPIs(Model):
    avgDelaySec: float
    maxQueueMeters: float
    completedTrips: float
    pendingTrips: float
    avgSpeedKmh: float
    totalHoursLostPeak: float


class CorridorSpillback(Model):
    id: CorridorId
    name: str
    baseDelaySec: float
    phaseDelaySec: float
    deltaDelayPct: float
    maxQueueM: float
    status: Literal["improved", "neutral", "spillback_risk"]


class EdgeFrameState(Model):
    edgeId: str
    occupancy: float = Field(ge=0, le=1)
    queueMeters: float
    speedKmh: float
    carsCount: float
    trucksCount: float
    underConstruction: bool


class SimulationFrame(Model):
    tSec: float
    edges: list[EdgeFrameState]


class SpillbackSummary(Model):
    movedCongestion: bool
    spillbackScore: float = Field(ge=0, le=1)
    verdict: str
    byCorridor: list[CorridorSpillback]


class SinglePhaseResult(Model):
    phase: SimulationPhase
    kpis: BriefKPIs
    spillback: SpillbackSummary
    frames: list[SimulationFrame]


class CoFunding(Model):
    patagonicaPct: float
    concessionairePct: float
    publicImivPct: float


class ConcessionImpact(Model):
    tagRevenueDeltaAnnualMClp: float
    recommendedCoFunding: CoFunding
    incentiveSummary: str


class MonthlyPoint(Model):
    month: int
    netHoursRaw: float
    netHoursReinforced: float


class PaybackAnalysis(Model):
    capexMClp: float
    reinforcementCostMClp: float
    constructionLostHoursRaw: float
    constructionLostHoursReinforced: float
    monthlySavedHoursPost: float
    paybackMonthsRaw: float
    paybackMonthsReinforced: float
    socialBenefitAnnualMClp: float
    concessionImpact: ConcessionImpact
    monthlyCurve: list[MonthlyPoint]


class PhaseResults(Model):
    """Record<SimulationPhase, SinglePhaseResult>."""

    base: SinglePhaseResult
    construction_raw: SinglePhaseResult
    construction_reinforced: SinglePhaseResult
    post_construction: SinglePhaseResult


class CompareSimulationResponse(Model):
    reproducibleHash: str
    request: SimulationRequest
    phases: PhaseResults
    payback: PaybackAnalysis
    computeTimeMs: float


# ---------- 6.3: /api/optimize ----------
class OptimizeRequest(Model):
    demandProfile: DemandProfile
    maxBudgetMClp: Optional[float] = Field(default=None, ge=0, le=500_000)
    maxConstructionDelayPct: Optional[float] = Field(default=None, ge=-100, le=1000)


class ParetoCandidate(Model):
    label: str
    config: SimulationRequest
    delayDeltaPct: float
    movedCongestion: bool
    paybackMonths: float
    capexMClp: float


class OptimizeResponse(Model):
    evaluatedCount: int
    bestConfig: SimulationRequest
    paretoCandidates: list[ParetoCandidate]
    reasoning: str


# ---------- 6.3: /api/ground-truth ----------
class Roadwork(Model):
    title: str
    location: str
    impact: str
    url: str


class TagTariff(Model):
    gantry: str
    offPeakClp: float
    peakClp: float
    saturationClp: float
    url: str


class Permit(Model):
    stage: Literal["construction", "operation"]
    name: str
    authority: str
    legalCitation: str
    estimatedMonths: str
    riskLevel: Literal["low", "medium", "high"]


class GroundTruthResponse(Model):
    source: Literal["live", "cached_snapshot"]
    fetchedAt: str
    activeRoadworks: list[Roadwork]
    tagTariffs: list[TagTariff]
    permits: list[Permit]
    # Extras opcionales (aditivos, no rompen la forma 6.3): hechos verificados vía Croma con su fuente.
    concession: Optional[dict] = None
    transit: Optional[dict] = None
    socialPrices: Optional[dict] = None
    sponsor: Optional[dict] = None
    legal: Optional[dict] = None


# ---------- extras no tipados en el brief (forma provisoria, avisar en #dev-contrato) ----------
class WhatIfRequest(Model):
    text: str = Field(min_length=1, max_length=500)


class RemoteActionRequest(Model):
    type: Literal["goto", "choose", "optimize", "stage", "ask"]
    step: Optional[Literal["A", "B", "C"]] = None
    choice: Optional[Literal["hoy", "obra_sin_plan", "obra_con_plan", "sin_pista", "nudocero", "mall25"]] = None
    objective: Optional[Literal["taco", "plata", "obra"]] = None
    needAccess: Optional[bool] = None
    mall: Optional[bool] = None
    stage: Optional[Literal["hoy", "ingenieria", "social"]] = None
    text: Optional[str] = Field(default=None, min_length=1, max_length=300)


class AgentEngineerRequest(Model):
    objective: Literal["taco", "plata", "obra"] = "taco"
    needAccess: bool = False
    mall: bool = False


class WhatIfResponse(Model):
    request: SimulationRequest
    explanation: str
    source: Literal["live", "cached_snapshot", "rule_based"]


class FichaSection(Model):
    title: str
    body: str


class FichaResponse(Model):
    title: str
    subtitle: str
    sections: list[FichaSection]
    unverifiedAssumptions: list[str]
    source: Literal["live", "template"]


def dump(model: BaseModel) -> dict:
    """Serializa como lo espera el .ts: campos opcionales ausentes se omiten (no null)."""
    return model.model_dump(mode="json", exclude_none=True)
