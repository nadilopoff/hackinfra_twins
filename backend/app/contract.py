"""Espejo Pydantic de src/types/contract.ts (fuente de verdad, brief sección 6.2) + esquemas de la 6.3.

Los nombres de campo son EXACTAMENTE los del .ts (camelCase). Si cambias algo aquí, cámbialo primero en
contract.ts y avisa en #dev-contrato. Ningún float admite NaN ni Infinity (allow_inf_nan=False).

Definiciones (aclaraciones al brief acordadas con el equipo):
- deltaDelayPct: cambio % de la demora media del corredor vs. la fase `base`, con la misma demanda y semilla.
  Negativo = mejora.
- status: "improved" si deltaDelayPct <= -5; "spillback_risk" si deltaDelayPct > +12 o la cola del corredor
  supera su umbral de derrame; "neutral" en otro caso (umbrales en assumptions.yaml).
- movedCongestion: true si algún corredor queda en spillback_risk mientras otro mejora (traslado de fila).
- spillbackScore: 0..1 = veh·m de cola fuera del nudo (inNudo=false) / veh·m de cola totales.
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
    carsPerHour: float = 2400
    trucksPerHour: float = 380
    horizonSec: float = 3600
    peakMultiplier: Optional[float] = None


class InterventionConfig(Model):
    directAccessRamp: bool
    decelerationLane: bool
    adaptiveSignals: bool
    dedicatedTruckBay: bool


class ConstructionConfig(Model):
    durationMonths: float
    closedLanes: Literal[1, 2]
    nightWorkOnly: bool
    truckOffPeakShiftPct: float = Field(ge=0, le=60)
    tempDetourActive: bool
    tempSignalsActive: bool


class SimulationRequest(Model):
    seed: int = 42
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
    maxBudgetMClp: Optional[float] = None
    maxConstructionDelayPct: Optional[float] = None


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


# ---------- extras no tipados en el brief (forma provisoria, avisar en #dev-contrato) ----------
class WhatIfRequest(Model):
    text: str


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
