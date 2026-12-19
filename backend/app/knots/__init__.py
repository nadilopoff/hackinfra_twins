"""Unified multi-knot domain package (KnotSpec v2 + OSM builder + generic KnotEngine)."""

from .adapters import legacy_case_to_knot_spec, sensitivity_knot
from .cost_estimator import estimate_intervention_cost, estimate_reinforcement_cost
from .engine import optimize_knot, run_knot_scenario, sequence_knot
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
    "SignalPhaseSpec",
    "NodeSignalSpec",
    "WorkzoneSpec",
    "ReinforcementSpec",
    "ConstructionStageSpec",
    "InterventionOptionSpec",
    "DemandPeriodSpec",
    "KnotSpec",
    "build_knot_network",
    "build_knot_phase_params",
    "parse_osm_restrictions",
    "estimate_intervention_cost",
    "estimate_reinforcement_cost",
    "run_knot_scenario",
    "optimize_knot",
    "sequence_knot",
    "legacy_case_to_knot_spec",
    "sensitivity_knot",
]
