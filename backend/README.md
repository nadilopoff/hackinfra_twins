# NudoCero · backend

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn backend.app.main:app --reload --port 8000   # desde la raíz del repo
.venv/bin/python -m pytest -q backend/tests
```

| Endpoint | Estado |
|---|---|
| `GET /api/health` | ok (keys presente/ausente, cachés) |
| `GET /api/network` | GeoJSON real (OSM) — 23 arcos + semáforos. Copia offline: `public/mock/network.geojson` |
| `GET /api/presets` | los 3 presets de la demo (request listo para POST) |
| `POST /api/simulate` | `phase=base` sale del **CTM real**; otras fases: mock del preset más cercano |
| `POST /api/simulate/compare` | mock del preset más cercano (contrato exacto, hash real) hasta calibrar el CTM (01:00) |
| `POST /api/optimize` · `/api/what-if` · `GET /api/ground-truth` · `POST /api/ficha` | fallbacks deterministas desde `backend/data/cache/*.json` |

Mocks: `public/mock/preset{1,2,3}_*.json` (CompareSimulationResponse, 61 frames c/u).

Regenerar: `python -m backend.scripts.build_network` (red) · `make_mocks` · `make_fallbacks` · `probe` (diagnóstico CTM).
Supuestos: `backend/data/assumptions.yaml` (`verified: false` = no presentar como dato duro).
