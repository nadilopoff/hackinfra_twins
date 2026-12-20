"""Multi-knot REST API router (/api/knots/*) for simulation, GEH calibration, optimization, and sequencing."""
from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..cases.explore import fetch_osm
from ..knots import (
    KnotSpec,
    TrafficCountObservation,
    build_imiv_ficha,
    build_knot_network,
    calibrate_knot,
    compute_bus_person_hours_delta,
    legacy_case_to_knot_spec,
    match_transit_to_corridors,
    optimize_knot,
    parse_aforos_csv,
    parse_gtfs_stop_frequencies_csv,
    run_knot_scenario,
    sensitivity_knot,
    sequence_knot,
)
from ..security import rate_limit

router = APIRouter(prefix="/api/knots", tags=["knots"])

REPO_ROOT = Path(__file__).resolve().parents[3]
ALLOWED_OSM_DIRS = (
    (REPO_ROOT / "backend" / "data" / "cache").resolve(),
    (REPO_ROOT / "backend" / "tests" / "fixtures").resolve(),
)
TEMPLATE_FILES = (
    REPO_ROOT / "backend" / "data" / "cases" / "cruce-chicureo.spec.yaml",
    REPO_ROOT / "backend" / "data" / "cases" / "cd-lo-aguirre.spec.yaml",
)

RL_KNOTS = Depends(rate_limit("knots", 30, 60))


def _resolve_safe_osm_path(spec: KnotSpec) -> Path:
    """Resolve and sandbox spec.osmPath to allowed cache/fixtures directories, or fetch by bbox."""
    if spec.osmPath:
        raw_p = Path(spec.osmPath)
        resolved = (raw_p if raw_p.is_absolute() else (REPO_ROOT / raw_p)).resolve()
        if resolved.suffix.lower() != ".osm" or not resolved.is_file():
            raise HTTPException(status_code=400, detail="osmPath fuera de directorios permitidos o inexistente")
        if not any(resolved.is_relative_to(allowed) for allowed in ALLOWED_OSM_DIRS):
            raise HTTPException(status_code=400, detail="osmPath fuera de directorios permitidos o inexistente")
        return resolved

    if spec.bbox and len(spec.bbox) == 4:
        return Path(fetch_osm(spec.bbox))

    raise HTTPException(status_code=422, detail="Debe especificar osmPath o bbox válido (4 coordenadas)")


def _load_net_and_validate(spec: KnotSpec) -> dict[str, Any]:
    """Validate anti-DoS horizon bounds and build restriction-aware CTM network."""
    if spec.horizonSec > 7200.0:
        raise HTTPException(status_code=422, detail="horizonSec debe ser <= 7200 segundos")
    osm_path = _resolve_safe_osm_path(spec)
    return build_knot_network(osm_path, spec)


class KnotSimulateRequest(BaseModel):
    spec: KnotSpec
    selectedInterventions: list[str] | None = None
    useReinforcement: bool = True


class KnotCalibrateRequest(BaseModel):
    spec: KnotSpec
    csvText: str | None = None
    observations: list[TrafficCountObservation] | None = None
    maxEvals: int = Field(default=25, ge=1, le=50)
    horizonSec: float | None = Field(default=None, gt=0.0, le=7200.0)


class KnotOptimizeRequest(BaseModel):
    spec: KnotSpec
    maxBudgetMClp: float | None = Field(default=None, ge=0.0)
    maxConstructionDelayPct: float | None = None


class KnotSequenceRequest(BaseModel):
    spec: KnotSpec
    useReinforcement: bool = True


class KnotSensitivityRequest(BaseModel):
    spec: KnotSpec
    selectedInterventions: list[str] | None = None
    seeds: list[int] | None = Field(default=None, max_length=10)
    demandMultipliers: list[float] | None = Field(default=None, max_length=10)
    useReinforcement: bool = True


class KnotFichaRequest(BaseModel):
    spec: KnotSpec
    selectedInterventions: list[str] | None = None
    useReinforcement: bool = True
    includeOptimization: bool = True
    includeSequence: bool = True
    gtfsCsvText: str | None = None
    aforosCsvText: str | None = None
    maxCalEvals: int = Field(default=15, ge=1, le=50)


@router.get("/templates")
def get_knot_templates() -> dict[str, Any]:
    """Return real Chilean road-knot templates compiled to KnotSpec v2."""
    templates: list[dict[str, Any]] = []
    for path in TEMPLATE_FILES:
        if path.is_file():
            spec = legacy_case_to_knot_spec(path)
            templates.append({"id": spec.id, "name": spec.name, "spec": spec.model_dump()})
    return {"templates": templates}


@router.post("/simulate", dependencies=[RL_KNOTS])
def simulate_knot_endpoint(body: KnotSimulateRequest) -> dict[str, Any]:
    """Run base, construction stages, and post-construction CTM simulation for any KnotSpec."""
    net = _load_net_and_validate(body.spec)
    scenario = run_knot_scenario(
        net,
        body.spec,
        selected_interventions=body.selectedInterventions,
        use_reinforcement=body.useReinforcement,
    )
    return {
        "scenario": scenario,
        "networkSummary": {
            "edgeCount": len(net.get("edges") or []),
            "corridorCount": len(net.get("corridors") or []),
            "osmRestrictionsCount": len(net.get("osmRestrictions") or []),
            "nodeCount": int(net.get("nodeCount", 0)),
        },
    }


@router.post("/calibrate", dependencies=[RL_KNOTS])
def calibrate_knot_endpoint(body: KnotCalibrateRequest) -> dict[str, Any]:
    """Calibrate baseline KnotSpec flows against CSV or structured field counts using GEH."""
    if not body.csvText and not body.observations:
        raise HTTPException(status_code=422, detail="Debe proporcionar csvText o observations")

    net = _load_net_and_validate(body.spec)
    try:
        observations = parse_aforos_csv(body.csvText) if body.csvText else list(body.observations or [])
        if not observations:
            raise ValueError("La lista de observaciones no puede estar vacía")
        res = calibrate_knot(
            net,
            body.spec,
            observations,
            max_evals=body.maxEvals,
            horizon_sec=body.horizonSec,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    cal_spec = res["calibratedSpec"]
    return {
        "before": res["before"],
        "after": res["after"],
        "calibratedSpec": cal_spec.model_dump() if hasattr(cal_spec, "model_dump") else cal_spec,
        "evalsUsed": res["evalsUsed"],
        "calibrationLevel": res["calibrationLevel"],
        "calibrationHash": res["calibrationHash"],
    }


@router.post("/optimize", dependencies=[RL_KNOTS])
def optimize_knot_endpoint(body: KnotOptimizeRequest) -> dict[str, Any]:
    """Evaluate feasible intervention combinations with anti-spillback Pareto filtering."""
    if len(body.spec.interventions) > 8:
        raise HTTPException(status_code=422, detail="Número máximo de intervenciones por optimización es 8")
    net = _load_net_and_validate(body.spec)
    return optimize_knot(
        net,
        body.spec,
        max_budget_mclp=body.maxBudgetMClp,
        max_construction_delay_pct=body.maxConstructionDelayPct,
    )


@router.post("/sequence", dependencies=[RL_KNOTS])
def sequence_knot_endpoint(body: KnotSequenceRequest) -> dict[str, Any]:
    """Compare canonical construction sequences over the planning horizon."""
    net = _load_net_and_validate(body.spec)
    return sequence_knot(net, body.spec, use_reinforcement=body.useReinforcement)


@router.post("/sensitivity", dependencies=[RL_KNOTS])
def sensitivity_knot_endpoint(body: KnotSensitivityRequest) -> dict[str, Any]:
    """Run multi-seed and demand-multiplier verdict stability sweeps."""
    net = _load_net_and_validate(body.spec)
    return sensitivity_knot(
        net,
        body.spec,
        selected_interventions=body.selectedInterventions,
        seeds=body.seeds,
        demand_multipliers=body.demandMultipliers,
        use_reinforcement=body.useReinforcement,
    )


@router.post("/ficha", dependencies=[RL_KNOTS])
def ficha_knot_endpoint(body: KnotFichaRequest) -> dict[str, Any]:
    """Generate a deterministic IMIV/SECTRA technical ficha (JSON + Markdown) for any KnotSpec."""
    if body.includeOptimization and len(body.spec.interventions) > 8:
        raise HTTPException(status_code=422, detail="Número máximo de intervenciones por optimización es 8")

    net = _load_net_and_validate(body.spec)
    spec = body.spec

    calibration_res: dict[str, Any] | None = None
    if body.aforosCsvText:
        try:
            obs = parse_aforos_csv(body.aforosCsvText)
            calibration_res = calibrate_knot(net, spec, obs, max_evals=body.maxCalEvals)
            spec = calibration_res["calibratedSpec"]
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    scenario = run_knot_scenario(
        net,
        spec,
        selected_interventions=body.selectedInterventions,
        use_reinforcement=body.useReinforcement,
    )
    optimization = optimize_knot(net, spec) if body.includeOptimization else None
    sequence = sequence_knot(net, spec, use_reinforcement=body.useReinforcement) if body.includeSequence else None

    transit_summary: dict[str, Any] | None = None
    if body.gtfsCsvText:
        try:
            stops = parse_gtfs_stop_frequencies_csv(body.gtfsCsvText)
            matched = match_transit_to_corridors(net, stops)
            p0 = spec.demandPeriods[0] if spec.demandPeriods else None
            bus_delta = compute_bus_person_hours_delta(
                matched["byCorridor"],
                scenario["corridorDelaySec"]["base"],
                scenario["corridorDelaySec"]["post_construction"],
                hours_per_day=p0.hoursPerDay if p0 else None,
                working_days_per_month=p0.workingDaysPerMonth if p0 else None,
            )
            transit_summary = {**matched, **bus_delta}
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    return build_imiv_ficha(
        spec=spec,
        scenario=scenario,
        optimization=optimization,
        sequence=sequence,
        calibration=calibration_res,
        transit=transit_summary,
    )
