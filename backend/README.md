# NudoCero · backend

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn backend.app.main:app --reload --port 8000   # desde la raíz del repo
.venv/bin/python -m pytest -q backend/tests
```

| Endpoint | Estado |
|---|---|
| `GET /api/health` | estado, keys presente/ausente, cachés |
| `GET /api/network` | GeoJSON real (OSM): 23 arcos + semáforos. Offline: `public/mock/network.geojson` |
| `GET /api/presets` | los 3 presets de la demo |
| `POST /api/simulate` | **CTM real**, una fase |
| `POST /api/simulate/compare` | **CTM real**, 4 fases + spillback + payback (~20 ms en caliente, ~250 ms en frío) |
| `POST /api/optimize` | **barrido real** de 192 combinaciones contra el CTM (~3,5 s, después queda en caché); Velum redacta si hay key |
| `POST /api/sequence` | "elige una secuencia": curvas acumuladas todo junto / bahía primero + acceso / solo bahía (extra, fuera del contrato) |
| `GET /api/sensitivity` | 3 presets × 5 semillas × 5 niveles de demanda (extra, fuera del contrato) |
| `GET /api/ground-truth` | **datos reales vía Croma** (tarifas MOP 2026, permisos con citas de bcn.cl, buses Red Movilidad, concesión) |
| `POST /api/what-if` | Mistral (con key) o intérprete por reglas |
| `POST /api/ficha` | plantilla con KPIs reales + datos verificados; Mistral la redacta (sin poder cambiar cifras) |

Datos verificados con fuente: `docs/DATOS_VERIFICADOS.md`. Cosecha: `python -m backend.scripts.harvest_croma` (usa caché; `--refresh` vuelve a consultar).
Todo de una vez: `bash backend/scripts/regenerate_all.sh`.

Mocks: `public/mock/preset{1,2,3}_*.json` = salida precalculada del CTM real (CompareSimulationResponse, 61 frames c/u).

Nota frontend: el arco `acc_direct_ramp` solo aparece en los frames de `post_construction` cuando `directAccessRamp=true`.

Regenerar: `python -m backend.scripts.build_network` (red) · `make_mocks` · `make_fallbacks` · `probe` (diagnóstico CTM).
Supuestos: `backend/data/assumptions.yaml` (`verified: false` = no presentar como dato duro).
