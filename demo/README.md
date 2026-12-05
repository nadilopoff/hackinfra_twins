# NudoCero · frontend de respaldo (`demo/`)

App Next.js independiente (plan B de la demo de mesa). Funciona **con o sin backend y sin internet**.

```bash
cd demo
npm install
npm run build && npx next start -p 3100     # demo de mesa (recomendado: build de producción)
# o: npx next dev -p 3100
```

Abrir http://localhost:3100. Backend opcional (desde la raíz del repo):
`.venv/bin/uvicorn backend.app.main:app --port 8000`.

## Cómo obtiene los datos

- El navegador llama a `/nc-api/*` y Next lo reenvía a `http://localhost:8000/api/*` (rewrite en
  `next.config.ts`, sin CORS, cualquier puerto). Otra URL: `NUDOCERO_API=http://host:8000/api npm run build`.
- Al cargar se consulta `GET /api/health` (1,5 s). Si no responde, todo cae a `public/mock/` sin esperar
  timeouts (se reintenta cada 15 s). El encabezado muestra **"Motor CTM en vivo · N ms"** o **"Sin backend"**.
- Sin backend: los 3 presets muestran su resultado precalculado exacto; si se mueven los controles se muestra el
  preset más parecido (misma regla Hamming que `closest_preset` del backend) con un aviso.
- Ficha Breve: `POST /api/ficha` si hay backend; si no, se arma en el navegador con la misma plantilla
  (`lib/ficha.ts`) y los supuestos `verified: false` de `ficha_fallback.json`.
- Mapa base: Carto dark-matter si hay internet; si no, fondo liso (los arcos vienen del GeoJSON local).

| Archivo en `public/mock/` | Origen |
|---|---|
| `preset{1,2,3}_*.json`, `network.geojson` | copia de `/public/mock` (salida del CTM real) |
| `ground_truth.json`, `ficha_fallback.json` | copia de `backend/data/cache/` |

Si el backend regenera mocks: `cp ../public/mock/* public/mock/`.

## Piezas (para copiar al front oficial)

| Componente | Qué hace |
|---|---|
| `components/SplitMap.tsx` | 2 mapas MapLibre sincronizados, selector de fase por lado, color = occupancy, grosor = queueMeters, punteado = underConstruction, 61 frames interpolados con play/pausa/slider, popup por arco |
| `components/KpiGrid.tsx` | KPIs × 4 fases con delta vs Hoy (verde si mejora según el sentido del indicador) |
| `components/SpillbackPanel.tsx` | "¿Movió el taco?", spillbackScore y tabla de los 4 corredores |
| `components/PaybackChart.tsx` | Valle de la Muerte (Recharts): sin/con refuerzo, línea 0, fin de obra, meses de recuperación, 999 = "no se recupera" |
| `components/CostPanel.tsx` | CAPEX, refuerzo, beneficio social, Δ TAG, torta de co-financiamiento, incentivos, permisos y tarifas TAG |
| `components/FichaView.tsx` | Ficha imprimible (`@media print` → A4 blanco), supuestos no verificados marcados |
| `lib/api.ts` | capa de datos con fallback | 
| `lib/contract.ts` | copia sin cambios de `src/types/contract.ts` |

21st.dev: el MCP no autenticó en esta sesión, así que los componentes son propios (Tailwind, estilo shadcn).
