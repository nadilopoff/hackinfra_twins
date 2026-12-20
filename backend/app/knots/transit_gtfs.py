"""GTFS bus transit frequency parser, corridor map-matcher, and bus person-hours calculator."""
from __future__ import annotations

import csv
from typing import Any

from pydantic import BaseModel, Field

from ..cases.explore import _point_seg_dist
from ..config import A


class TransitStopFrequency(BaseModel):
    """Peak-hour bus stop frequency observation for GTFS / Red Movilidad coupling."""

    stopId: str
    stopName: str = ""
    lon: float
    lat: float
    busesPerHour: float = Field(ge=0.0)
    routes: list[str] = Field(default_factory=list)


_GTFS_ALIASES: dict[str, tuple[str, ...]] = {
    "stopId": ("stop_id", "stopid", "paradero", "id_paradero"),
    "stopName": ("stop_name", "stopname", "nombre"),
    "lon": ("lon", "stop_lon", "lng", "longitud"),
    "lat": ("lat", "stop_lat", "latitud"),
    "busesPerHour": ("buses_per_hour", "busesperhour", "buses_h", "frecuencia"),
    "routes": ("routes", "recorridos", "servicios"),
}


def parse_gtfs_stop_frequencies_csv(csv_text: str) -> list[TransitStopFrequency]:
    """Parse comma- or semicolon-delimited GTFS / Red Movilidad stop frequency CSV."""
    cleaned = csv_text.lstrip("\ufeff")
    lines = [line.strip() for line in cleaned.splitlines() if line.strip()]
    if len(lines) < 2:
        raise ValueError("GTFS CSV must contain a header row and at least one stop row")

    header = lines[0]
    delimiter = ";" if header.count(";") > header.count(",") else ","
    reader = csv.DictReader(lines, delimiter=delimiter)
    fieldnames = [f.strip() for f in (reader.fieldnames or []) if f]
    lower_to_orig = {f.lower(): f for f in fieldnames}

    col_map: dict[str, str] = {}
    for canonical, aliases in _GTFS_ALIASES.items():
        for alias in aliases:
            if alias in lower_to_orig:
                col_map[canonical] = lower_to_orig[alias]
                break

    for req in ("stopId", "lon", "lat", "busesPerHour"):
        if req not in col_map:
            raise ValueError(f"GTFS CSV missing required column for '{req}'")

    stops: list[TransitStopFrequency] = []
    for idx, raw_row in enumerate(reader, start=2):
        row = {(k.strip() if k else ""): (v.strip() if v is not None else "") for k, v in raw_row.items()}
        stop_id = row.get(col_map["stopId"], "")
        if not stop_id:
            raise ValueError(f"Row {idx}: missing stop_id")
        try:
            lon = float(row[col_map["lon"]].replace(",", "."))
            lat = float(row[col_map["lat"]].replace(",", "."))
            bph = float(row[col_map["busesPerHour"]].replace(",", "."))
        except (KeyError, ValueError) as exc:
            raise ValueError(f"Row {idx}: invalid numeric value in GTFS CSV") from exc
        if bph < 0.0:
            raise ValueError(f"Row {idx}: buses_per_hour cannot be negative ({bph})")

        routes_raw = row.get(col_map["routes"], "") if "routes" in col_map else ""
        routes = [r for r in routes_raw.replace("|", " ").split() if r]
        stop_name = row.get(col_map["stopName"], "") if "stopName" in col_map else ""
        stops.append(
            TransitStopFrequency(
                stopId=stop_id,
                stopName=stop_name,
                lon=lon,
                lat=lat,
                busesPerHour=bph,
                routes=routes,
            )
        )

    if not stops:
        raise ValueError("GTFS CSV contains zero valid stops")
    return stops


def _edge_min_dist_m(lon: float, lat: float, coords: list[list[float]]) -> float:
    if len(coords) < 2:
        return float("inf")
    pt = (lon, lat)
    return min(_point_seg_dist(pt, a, b) for a, b in zip(coords, coords[1:]))


def match_transit_to_corridors(
    net: dict[str, Any],
    stops: list[TransitStopFrequency],
    max_radius_m: float = 120.0,
) -> dict[str, Any]:
    """Map-match GTFS stops to nearest road edges and aggregate max buses/h per corridor without double-counting."""
    roads = [
        e
        for e in (net.get("edges") or [])
        if e.get("role") == "road" and len(e.get("coordinates") or []) >= 2
    ]

    by_corridor: dict[str, float] = {}
    matches: list[dict[str, Any]] = []

    for stop in stops:
        best_edge: dict[str, Any] | None = None
        best_dist = float("inf")
        for e in roads:
            d = _edge_min_dist_m(stop.lon, stop.lat, e["coordinates"])
            if d < best_dist:
                best_dist = d
                best_edge = e

        if best_edge is not None and best_dist <= max_radius_m:
            cid = str(best_edge["corridor"])
            # Take max across consecutive stops on the same corridor to avoid double-counting the same bus stream
            by_corridor[cid] = max(by_corridor.get(cid, 0.0), float(stop.busesPerHour))
            matches.append({
                "stopId": stop.stopId,
                "stopName": stop.stopName,
                "edgeId": str(best_edge["id"]),
                "corridor": cid,
                "distanceM": round(best_dist, 1),
                "busesPerHour": round(float(stop.busesPerHour), 2),
                "routes": list(stop.routes),
            })

    rounded_corridors = {cid: round(v, 2) for cid, v in sorted(by_corridor.items())}
    return {
        "matchedStopsCount": len(matches),
        "totalBusesPerHour": round(sum(rounded_corridors.values()), 2),
        "byCorridor": rounded_corridors,
        "matches": matches,
    }


def compute_bus_person_hours_delta(
    bus_by_corridor: dict[str, float],
    base_corridor_delay_sec: dict[str, float],
    phase_corridor_delay_sec: dict[str, float],
    hours_per_day: float | None = None,
    working_days_per_month: int | None = None,
) -> dict[str, Any]:
    """Compute monthly bus-passenger person-hours saved (>0) or lost (<0) from corridor delay deltas."""
    dm = A().demand
    bus_occ = float(dm.busOccupancyPax)
    h_day = float(hours_per_day if hours_per_day is not None else dm.peakHoursPerDay)
    w_days = int(working_days_per_month if working_days_per_month is not None else dm.workingDaysPerMonth)

    by_corridor: dict[str, float] = {}
    total_saved = 0.0
    for cid, bph in sorted(bus_by_corridor.items()):
        delta_s = float(base_corridor_delay_sec.get(cid, 0.0)) - float(phase_corridor_delay_sec.get(cid, 0.0))
        saved_h = float(bph) * bus_occ * h_day * w_days / 3600.0 * delta_s
        by_corridor[cid] = round(saved_h, 1)
        total_saved += saved_h

    return {
        "busOccupancyPax": bus_occ,
        "monthlySavedBusPersonHours": round(total_saved, 1),
        "byCorridor": by_corridor,
    }
