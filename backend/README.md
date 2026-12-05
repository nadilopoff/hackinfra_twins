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
| `POST /api/simulate` | **CTM real**, las 4 fases |
| `POST /api/simulate/compare` | **CTM real** (~260 ms). Interruptor de emergencia: `CTM_COMPARE=False` en `main.py` → mock del preset más cercano |
| `POST /api/optimize` · `/api/what-if` · `GET /api/ground-truth` · `POST /api/ficha` | fallbacks deterministas desde `backend/data/cache/*.json` |

Mocks: `public/mock/preset{1,2,3}_*.json` = salida precalculada del CTM real (CompareSimulationResponse, 61 frames c/u).

Nota frontend: el arco `acc_direct_ramp` solo aparece en los frames de `post_construction` cuando `directAccessRamp=true`.

Regenerar: `python -m backend.scripts.build_network` (red) · `make_mocks` · `make_fallbacks` · `probe` (diagnóstico CTM).
Supuestos: `backend/data/assumptions.yaml` (`verified: false` = no presentar como dato duro).
