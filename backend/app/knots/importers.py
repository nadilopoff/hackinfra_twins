"""Traffic count CSV importer and geographic map-matcher for SECTRA/IMIV/UOCT aforos."""
from __future__ import annotations

import csv
from typing import Any

from pydantic import BaseModel, Field

from ..cases.explore import _bearing, _point_seg_dist


class TrafficCountObservation(BaseModel):
    """Single field traffic count observation (veh/h) for GEH calibration."""

    edgeId: str | None = None
    lon: float | None = None
    lat: float | None = None
    bearingDeg: float | None = None
    observedVehPerHour: float = Field(ge=0.0)
    observedSpeedKmh: float | None = Field(default=None, gt=0.0)
    truckShare: float | None = Field(default=None, ge=0.0, le=1.0)
    period: str = "am_peak"
    source: str = "aforo_csv"


_COLUMN_ALIASES: dict[str, tuple[str, ...]] = {
    "edgeId": ("edgeid", "edge_id", "arco", "id_arco"),
    "observedVehPerHour": ("observedvehperhour", "veh_h", "vehperhour", "flujo_veh_h", "count", "aforo"),
    "observedSpeedKmh": ("observedspeedkmh", "speed_kmh", "velocidad_kmh"),
    "truckShare": ("truckshare", "truck_share", "pct_pesados"),
    "lon": ("lon", "lng", "longitud"),
    "lat": ("lat", "latitud"),
    "bearingDeg": ("bearingdeg", "bearing_deg", "rumbo"),
    "period": ("period", "periodo"),
    "source": ("source", "fuente"),
}


def parse_aforos_csv(csv_text: str) -> list[TrafficCountObservation]:
    """Parse comma- or semicolon-delimited Chilean IMIV/SECTRA/UOCT traffic count CSV."""
    cleaned = csv_text.lstrip("\ufeff")
    lines = [line.strip() for line in cleaned.splitlines() if line.strip()]
    if len(lines) < 2:
        raise ValueError("CSV must contain a header row and at least one data row")

    header = lines[0]
    delimiter = ";" if header.count(";") > header.count(",") else ","
    reader = csv.DictReader(lines, delimiter=delimiter)
    fieldnames = [f.strip() for f in (reader.fieldnames or []) if f]
    if not fieldnames:
        raise ValueError("CSV header is empty")

    # Map canonical field -> original CSV column name
    lower_to_orig = {f.lower(): f for f in fieldnames}
    col_map: dict[str, str] = {}
    for canonical, aliases in _COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in lower_to_orig:
                col_map[canonical] = lower_to_orig[alias]
                break

    if "observedVehPerHour" not in col_map:
        raise ValueError("CSV must contain an observed traffic count column (e.g. veh_h, flujo_veh_h, aforo)")

    observations: list[TrafficCountObservation] = []
    for row_idx, raw_row in enumerate(reader, start=2):
        # Strip whitespace from keys and values
        row = {(k.strip() if k else ""): (v.strip() if v is not None else "") for k, v in raw_row.items()}

        raw_count = row.get(col_map["observedVehPerHour"], "")
        if not raw_count:
            raise ValueError(f"Row {row_idx}: missing traffic count value")
        try:
            count_val = float(raw_count.replace(",", "."))
        except ValueError as exc:
            raise ValueError(f"Row {row_idx}: invalid traffic count '{raw_count}'") from exc
        if count_val < 0.0:
            raise ValueError(f"Row {row_idx}: traffic count cannot be negative ({count_val})")

        data: dict[str, Any] = {"observedVehPerHour": count_val}

        if "edgeId" in col_map and row.get(col_map["edgeId"]):
            data["edgeId"] = row[col_map["edgeId"]]

        for fkey in ("lon", "lat", "bearingDeg", "observedSpeedKmh"):
            if fkey in col_map and row.get(col_map[fkey]):
                data[fkey] = float(row[col_map[fkey]].replace(",", "."))

        if "truckShare" in col_map and row.get(col_map["truckShare"]):
            ts_val = float(row[col_map["truckShare"]].replace(",", "."))
            if col_map["truckShare"].lower() == "pct_pesados" and ts_val > 1.0:
                ts_val /= 100.0
            data["truckShare"] = ts_val

        if "period" in col_map and row.get(col_map["period"]):
            data["period"] = row[col_map["period"]]
        if "source" in col_map and row.get(col_map["source"]):
            data["source"] = row[col_map["source"]]

        observations.append(TrafficCountObservation(**data))

    if not observations:
        raise ValueError("CSV contains zero valid observations")
    return observations


def _edge_min_dist_m(lon: float, lat: float, coords: list[list[float]]) -> float:
    if len(coords) < 2:
        return float("inf")
    pt = (lon, lat)
    return min(_point_seg_dist(pt, a, b) for a, b in zip(coords, coords[1:]))


def match_observations_to_network(
    net: dict[str, Any],
    observations: list[TrafficCountObservation],
    max_radius_m: float = 120.0,
) -> list[TrafficCountObservation]:
    """Resolve observations to valid edgeIds via direct match or geographic/bearing proximity."""
    edges = net.get("edges") or []
    valid_ids = {str(e["id"]) for e in edges}
    candidates = [e for e in edges if e.get("role") in ("road", "source") and len(e.get("coordinates") or []) >= 2]

    matched: list[TrafficCountObservation] = []
    for obs in observations:
        if obs.edgeId and obs.edgeId in valid_ids:
            matched.append(obs)
            continue

        if obs.lon is None or obs.lat is None:
            continue

        best_edge: dict[str, Any] | None = None
        best_score = float("inf")
        best_dist = float("inf")

        for e in candidates:
            coords = e["coordinates"]
            dist = _edge_min_dist_m(obs.lon, obs.lat, coords)
            if dist > max_radius_m:
                continue

            score = dist
            if obs.bearingDeg is not None:
                eb = _bearing(coords[0], coords[-1])
                ang = abs((eb - obs.bearingDeg + 180.0) % 360.0 - 180.0)
                # Penalize wrong-direction edges strongly so one-way/divided corridors match the right carriageway
                if ang > 60.0:
                    score += 100.0 + ang

            if score < best_score:
                best_score = score
                best_dist = dist
                best_edge = e

        if best_edge is not None and best_dist <= max_radius_m:
            matched.append(obs.model_copy(update={"edgeId": str(best_edge["id"])}))

    return matched
