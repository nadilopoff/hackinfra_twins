"""Unified multi-knot domain package (KnotSpec v2 + restriction-aware OSM builder)."""

from .osm_builder import build_knot_network, build_knot_phase_params, parse_osm_restrictions
from .schema import (
    ConstructionStageSpec,
    DemandPeriodSpec,
    InterventionOptionSpec,
    KnotSpec,
    NodeSignalSpec,
    ReinforcementSpec,
    SignalPhaseSpec,
    WorkzoneSpec,
)

__all__ = [
    "ConstructionStageSpec",
    "DemandPeriodSpec",
    "InterventionOptionSpec",
    "KnotSpec",
    "NodeSignalSpec",
    "ReinforcementSpec",
    "SignalPhaseSpec",
    "WorkzoneSpec",
    "build_knot_network",
    "build_knot_phase_params",
    "parse_osm_restrictions",
]
