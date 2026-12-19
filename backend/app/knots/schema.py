"""Unified KnotSpec v2 Pydantic models for multi-knot road planning."""
from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class SignalPhaseSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    edges: list[str]
    greenShare: float = Field(gt=0.0, le=1.0)
    minGreen: float = Field(default=0.2, ge=0.05, le=0.95)
    maxGreen: float = Field(default=0.7, ge=0.1, le=1.0)


class NodeSignalSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    nodeId: str
    cycleSec: float = Field(default=90.0, gt=10.0, le=300.0)
    intergreenSec: float = Field(default=6.0, ge=0.0, le=30.0)
    phases: list[SignalPhaseSpec] = Field(default_factory=list)


class WorkzoneSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    edges: dict[str, Any] = Field(default_factory=dict)
    closedLanes: int = Field(default=1, ge=0, le=6)
    capFactor: float | None = Field(default=None, gt=0.0, le=1.0)
    freeFlowKmh: float | None = Field(default=None, gt=0.0, le=130.0)


class ReinforcementSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    nightWorkOnly: bool = False
    truckOffPeakShiftPct: float = Field(default=0.0, ge=0.0, le=100.0)
    tempSignalsActive: bool = False
    extraCapacity: list[dict[str, Any]] = Field(default_factory=list)


class ConstructionStageSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    name: str
    startMonth: float = Field(default=0.0, ge=0.0)
    durationMonths: float = Field(default=6.0, ge=0.0)
    works: list[WorkzoneSpec] = Field(default_factory=list)
    reinforcement: ReinforcementSpec = Field(default_factory=ReinforcementSpec)
    activeInterventions: list[str] = Field(default_factory=list)


class InterventionOptionSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    name: str
    actions: list[dict[str, Any]] = Field(default_factory=list)
    requiresRoadWorks: bool = True
    implementationMonths: float = Field(default=2.0, ge=0.0)
    capexRangeMClp: tuple[float, float] | None = None
    dependencies: list[str] = Field(default_factory=list)
    conflictsWith: list[str] = Field(default_factory=list)


class DemandPeriodSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = "am_peak"
    hoursPerDay: float = Field(default=3.0, gt=0.0, le=24.0)
    workingDaysPerMonth: int = Field(default=22, ge=1, le=31)
    sourceVc: float = Field(default=0.9, ge=0.0, le=2.0)
    truckShare: float = Field(default=0.08, ge=0.0, le=1.0)
    maxInternalVc: float | None = 1.0
    sourceOverrides: list[dict[str, Any]] = Field(default_factory=list)
    sourceVcByClass: dict[str, float] = Field(default_factory=dict)


class KnotSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")

    schemaVersion: str = "2.0"
    id: str
    name: str
    bbox: list[float] | None = None
    osmPath: str | None = None
    dtSec: float = Field(default=5.0, gt=0.0, le=10.0)
    seed: int = 42
    horizonSec: float = Field(default=3600.0, gt=0.0)
    horizonMonths: int = Field(default=24, ge=1, le=120)
    calibrationLevel: str = "exploratory"
    network: dict[str, Any] = Field(default_factory=dict)
    demandPeriods: list[DemandPeriodSpec] = Field(default_factory=lambda: [DemandPeriodSpec()])
    pole: dict[str, Any] | None = None
    audit: dict[str, Any] = Field(default_factory=dict)
    constructionStages: list[ConstructionStageSpec] = Field(default_factory=list)
    interventions: list[InterventionOptionSpec] = Field(default_factory=list)
    signalPlans: list[NodeSignalSpec] = Field(default_factory=list)
