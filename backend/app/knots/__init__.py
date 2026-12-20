"""Unified multi-knot domain package (KnotSpec v2 + OSM builder + generic KnotEngine)."""

from .adapters import legacy_case_to_knot_spec, sensitivity_knot
from .calibration import calibrate_knot, evaluate_calibration_fit, geh_statistic
from .cost_estimator import estimate_intervention_cost, estimate_reinforcement_cost
from .engine import optimize_knot, run_knot_scenario, sequence_knot
from .ficha import build_imiv_ficha
from .importers import TrafficCountObservation, match_observations_to_network, parse_aforos_csv
from .osm_builder import build_knot_network, build_knot_phase_params, parse_osm_restrictions
from .transit_gtfs import (
    TransitStopFrequency,
    compute_bus_person_hours_delta,
    match_transit_to_corridors,
    parse_gtfs_stop_frequencies_csv,
)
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
    "TrafficCountObservation",
    "parse_aforos_csv",
    "match_observations_to_network",
    "geh_statistic",
    "evaluate_calibration_fit",
    "calibrate_knot",
    "TransitStopFrequency",
    "parse_gtfs_stop_frequencies_csv",
    "match_transit_to_corridors",
    "compute_bus_person_hours_delta",
    "build_imiv_ficha",
]
