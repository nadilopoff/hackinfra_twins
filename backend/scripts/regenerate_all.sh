#!/usr/bin/env bash
# Regenera TODO lo precalculado de la demo con un comando (reproducible: semillas fijas, caché de Croma versionado).
#   bash backend/scripts/regenerate_all.sh            # offline, usa cachés
#   REFRESH=1 bash backend/scripts/regenerate_all.sh  # vuelve a consultar Croma (gasta créditos)
set -euo pipefail
cd "$(dirname "$0")/../.."
PY=.venv/bin/python
[ -f backend/data/cache/osm_raw.json ] && $PY -m backend.scripts.build_network >/dev/null && echo "✓ red"
if [ "${REFRESH:-0}" = "1" ]; then $PY -m backend.scripts.harvest_croma --refresh; else $PY -m backend.scripts.harvest_croma >/dev/null; fi && echo "✓ croma"
$PY -m backend.scripts.make_fallbacks >/dev/null && echo "✓ fallbacks"
$PY -m backend.scripts.make_mocks && echo "✓ mocks (public/mock)"
$PY -m backend.scripts.make_evidence_doc >/dev/null && echo "✓ docs/DATOS_VERIFICADOS.md"
$PY -m pytest -q backend/tests | tail -1
