"""Tests unitarios compactos para invariantes de presets y canonical_hash (Spark c9d0af6cb1, 92/100)."""
from __future__ import annotations

from backend.app.main import canonical_hash
from backend.app.presets import PRESETS, closest_preset, preset_request


def test_all_presets_validate_and_map_to_themselves():
    for k in PRESETS:
        req = preset_request(k)
        assert req.scenarioId == "el_cortijo_vespucio"
        assert PRESETS[k]["label"]
        assert PRESETS[k]["expect"]
        assert closest_preset(req) == k


def test_closest_preset_routes_perturbed_requests():
    r2 = preset_request("preset2_obra_diurna_sin_refuerzo")
    r2_pert = r2.model_copy(update={"construction": r2.construction.model_copy(update={"durationMonths": 10})})
    assert closest_preset(r2_pert) == "preset2_obra_diurna_sin_refuerzo"

    r3 = preset_request("preset3_nudocero_refuerzo")
    r3_pert = r3.model_copy(update={"construction": r3.construction.model_copy(update={"truckOffPeakShiftPct": 50})})
    assert closest_preset(r3_pert) == "preset3_nudocero_refuerzo"


def test_canonical_hash_is_deterministic_and_seed_sensitive():
    r1 = preset_request("preset3_nudocero_refuerzo")
    r2 = preset_request("preset3_nudocero_refuerzo")
    r3 = r1.model_copy(update={"seed": 99})

    assert canonical_hash(r1) == canonical_hash(r2)
    assert len(canonical_hash(r1)) == 64
    assert canonical_hash(r1) != canonical_hash(r3)
