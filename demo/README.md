# nud0 · frontend de respaldo (`demo/`)

App Next.js independiente (plan B de la demo de mesa). Funciona **con o sin backend y sin internet**.

```bash
cd demo
npm install
npm run build && npx next start -p 3100     # demo de mesa (recomendado: build de producción)
# o: npx next dev -p 3100
```

Abrir http://localhost:3100. Backend opcional (desde la raíz del repo):
`.venv/bin/uvicorn backend.app.main:app --port 8000`.

## Checklist de mesa

1. **Backend** (desde la raíz del repo): `.venv/bin/uvicorn backend.app.main:app --port 8000`.
   Comprobar: `curl localhost:8000/api/health` → `"status":"ok"`.
2. **Front** (en `demo/`): `npm run build && npx next start -p 3100` (el build se hace antes, con internet).
   Abrir http://localhost:3100. Arriba a la derecha debe decir **"Motor CTM en vivo"**.
3. **Proyector**: botón "Proyector" (y "Alto contraste" si hay mucha luz). También `?proyector=1&contraste=1`.
   Se recuerda entre recargas.
4. **Tour**: botón "▶ Demo de mesa" o http://localhost:3100/?tour=1. Avanza solo cada 30 s (unos 3 min).
   ← → para mover, espacio para pausar, Esc para salir. Para preguntas del jurado: Esc y usar los controles.
5. **Si se cae el wifi**: no hay que hacer nada. Los arcos, paraderos y datos son locales y el mapa pasa a fondo liso.
   El tour completo funciona igual (probado bloqueando todo dominio externo).
6. **Si se cae el backend**: el encabezado cambia a "Sin backend". Presets, tour, optimizador, robustez,
   secuencia y ficha siguen funcionando con resultados precalculados del mismo motor. Solo "¿Qué pasa si…?" queda
   deshabilitado. Reiniciar uvicorn: el front lo detecta solo en ≤15 s.
7. **Plan C**: video de respaldo del flujo completo en producción: `screenshots/tour.mp4` (1 min 47 s, 1600×900, sin audio): actos A·B·C, QR, celular del juez («Menos molestia en la obra» + acceso directo), suspenso con las 192, resultado con la frase de Velum, «¿Y para la gente?» (panel nuevo, sin fondo rojo) y cierre en la portada de `/nud0/presentacion` con el logo en mosaico armado. Se regraba con `node scripts/record-video.js <playwright-core> <dir>` y se compone con ffmpeg (celular superpuesto).

Prueba automatizada sin internet + grabación: `node scripts/offline-tour.js <ruta a playwright-core> <carpeta de salida>`
(con el front corriendo en :3100; usa Chrome del sistema).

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
| `index.json`, `scenario_*.json` | copia de `/public/mock` (escenarios del optimizador) |
| `ground_truth.json` (= `ground_truth_snapshot.json`), `ficha_fallback.json`, `optimize.json` (= `optimize_fallback.json`), `sensitivity.json`, `sequence.json` | copia de `backend/data/cache/` |

Si el backend regenera mocks:
```bash
cp ../public/mock/* public/mock/
cp ../backend/data/cache/{sensitivity,sequence,ficha_fallback}.json public/mock/
cp ../backend/data/cache/optimize_fallback.json public/mock/optimize.json
cp ../backend/data/cache/ground_truth_snapshot.json public/mock/ground_truth.json
```

## Tanda 2 (con backend en vivo / sin backend)

| Función | Con backend | Sin backend |
|---|---|---|
| Optimizador (`POST /api/optimize`) | barre 192 combinaciones (~3,5 s la 1ª vez, luego caché); "Aplicar" carga el config y re-simula | `public/mock/optimize.json` con aviso; "Aplicar" muestra el preset más parecido |
| ¿Qué pasa si…? (`POST /api/what-if`) | texto → request en los controles + explicación | deshabilitado con aviso |
| Datos verificados (Croma, `GET /api/ground-truth`) | concesión MOP, precios sociales MDSF, Ley Chile con links, tarifas TAG, obras activas | snapshot `public/mock/ground_truth.json` |
| Paraderos y Metro en el mapa | `transit.frontStops` + `transit.metro` (andén de buses Los Libertadores) con popup | snapshot |
| Chip de buses en obra | `transit.busesPerHourCaleteraEb` (se muestra en los mapas de las fases de obra) | snapshot |
| Anti-Spillback | post-obra: "¿Movió el taco? SÍ/NO"; en obra: "Derrame de la obra" con su score | igual con los mocks |
| Precedente Walmart – Autopista Central (DS MOP 133) | destacado en costos e incentivos | snapshot |
| Copiar enlace del escenario | `?s=<base64url(request)>` → el mismo request da el mismo `reproducibleHash` (probado: 36702aeb87 al reabrir) | abre el preset más parecido |

Verificado = viene de una fuente con link (chip verde). Supuesto = `verified: false` o montos del modelo (chip amarillo).

Capturas: `screenshots/con-backend-pagina-completa.png`, `screenshots/sin-backend-obra.png`.

## Tanda 3: demo de mesa, robustez, secuencia y proyector

- **Modo demo de mesa**: botón "▶ Demo de mesa" o `?tour=1`. Son 6 pasos de ~30 s (unos 3 min) con avance automático.
  Teclas: ← → para navegar, espacio para pausar, Esc para salir. Cada paso carga un preset, fija la fase de cada mapa, reproduce la
  animación y resalta el panel que corresponde. Todas las cifras de los textos se leen del JSON (nada hardcodeado).
  Funciona sin backend. Pasos: (1) hoy · (2) acceso mal hecho mueve el taco · (3) Valle de la Muerte sin plan ·
  (4) Plan de Refuerzo · (5) curvas de secuencia + optimizador · (6) datos verificados + precedente Walmart.
- **Secuencia** (`POST /api/sequence`, respaldo `sequence.json`): 3 curvas acumuladas a 60 meses (todo junto,
  secuencia nud0, solo bahía de camiones), con el mes en que empieza a rendir cada una.
- **Robustez** (`GET /api/sensitivity`, respaldo `sensitivity.json`): mapa de calor preset × demanda (×0,8…×1,25)
  con traslado, payback y demora post-obra, más el chip "veredicto estable en 5 semillas".
- **Escenarios precalculados**: sin backend, `compare` busca primero en `public/mock/index.json` por igualdad del
  request (forma canónica en `lib/scenario.ts`) y solo cae al preset más parecido si no lo encuentra. Así "Aplicar"
  en el optimizador funciona offline para bestConfig y los candidatos del Pareto.
- **Proyector / Alto contraste**: botones en el encabezado, o `?proyector=1&contraste=1` (se recuerdan en
  localStorage). En modo proyector los KPIs y las cifras son más grandes y los paneles van en una sola columna.
  Revisado a 1366×768 (encabezado en una línea; en el tour se oculta la barra lateral) y a 1920×1080.

Capturas: `screenshots/tour/paso-{1..6}-1366x768-sin-backend.png`, `screenshots/proyector-alto-contraste-1080p.png`,
`screenshots/sin-internet-mapa-fondo-liso.png` (mapa con todos los dominios externos bloqueados). Video: `screenshots/tour.mp4`.

## Piezas (para copiar al front oficial)

| Componente | Qué hace |
|---|---|
| `components/SplitMap.tsx` | 2 mapas MapLibre sincronizados, selector de fase por lado, color = occupancy, grosor = queueMeters, punteado = underConstruction, 61 frames interpolados con play/pausa/slider, popup por arco |
| `components/KpiGrid.tsx` | KPIs × 4 fases con delta vs Hoy (verde si mejora según el sentido del indicador) |
| `components/SpillbackPanel.tsx` | "¿Movió el taco?", spillbackScore y tabla de los 4 corredores |
| `components/PaybackChart.tsx` | Valle de la Muerte (Recharts): sin/con refuerzo, línea 0, fin de obra, meses de recuperación, 999 = "no se recupera" |
| `components/CostPanel.tsx` | CAPEX, refuerzo, beneficio social, Δ TAG, torta de co-financiamiento, incentivos, permisos y tarifas TAG |
| `components/FichaView.tsx` | Ficha imprimible (`@media print` → A4 blanco), supuestos no verificados marcados |
| `components/OptimizerPanel.tsx` | Pareto + contraejemplo, chip de traslado, "Aplicar" |
| `components/WhatIfBox.tsx` | texto en español → SimulationRequest |
| `components/VerifiedPanel.tsx` | datos Croma verificados con fuente |
| `lib/api.ts` | capa de datos con fallback, sonda de salud y codificación del escenario en la URL |
| `components/Tour.tsx` | demo de mesa (pasos como datos en `TOUR_STEPS`) |
| `components/SequenceChart.tsx` | "elige una secuencia": 3 curvas acumuladas |
| `components/RobustnessPanel.tsx` | mapa de calor de sensibilidad |
| `lib/contract.ts` | copia sin cambios de `src/types/contract.ts` |

21st.dev: el MCP no autenticó en esta sesión, así que los componentes son propios (Tailwind, estilo shadcn).
