# nud0

**No elijas una obra, elige una secuencia.**

nud0 es un gemelo digital que prueba obras viales antes de construirlas, para cualquier nudo con congestión.
- **Caso piloto:** El Cortijo / Vespucio Norte (Conchalí, Santiago).
- **Evento:** Hack Infra Futuro 2026, track 02, Digital Twins para la movilidad urbana (Patagónica).
- **Equipo:** Nahum Díaz, Matías Ugarte y Sebastián Vargas.

| | |
| --- | --- |
| Demo (el gemelo, actos A · B · C) | https://nudocero.vercel.app |
| El juez decide desde su celular (QR) | https://nudocero.vercel.app/juez |
| Otros nudos de Santiago | https://nudocero.vercel.app/santiago |
| Velum, el agente ingeniero | https://nudocero.vercel.app/agente |
| Presentación (modo escenario, ~3 min) | https://nudocero.vercel.app/nud0/presentacion · [`?escenario`](https://nudocero.vercel.app/nud0/presentacion?escenario) |
| API | https://nudocero-api.vercel.app/api/health |
| Video de respaldo (1:47, sin audio) | [`demo/screenshots/tour.mp4`](demo/screenshots/tour.mp4) |
| Ficha breve (1 página) | [`docs/FICHA_BREVE.pdf`](docs/FICHA_BREVE.pdf) |

## Qué responde

Compara alternativas con **la misma demanda** en 4 fases: hoy, obra sin plan, obra con plan de refuerzo y obra terminada. Con eso responde tres preguntas:

1. **¿Mueve el taco a otra calle?** Una auditoría anti-traslado revisa cada arco de la red, no solo el cruce.
2. **¿Cuánto le cuesta a la gente mientras se construye?** Las horas-persona perdidas durante la obra y el mes en que se recuperan.
3. **¿En qué orden conviene construir?** Las curvas acumuladas de distintas secuencias.

**Cifras clave del caso piloto, según el gemelo** (semilla 42, misma demanda):

| | |
| --- | --- |
| Hoy | Fila de **1,1 km** (1.121 m) y **3 min 53 s** de demora en la caletera |
| La trampa | Un acceso directo sin pista de desaceleración libera la caletera, pero la troncal de Vespucio pasa de **25 a 290 s** |
| La obra con plan | Las horas-persona perdidas durante la obra bajan **−97 %** (481.796 → 12.096), con faena nocturna, camiones fuera de punta y desvío |
| La sorpresa | Una **bahía interna de camiones**, sin obra vial (~260 MM CLP), baja **−69 %** la demora de la red |
| Con acceso directo | «Menos molestia» da **+18 %** de demora durante la obra (≈ 2.687 MM con el techo del rango de costos, por validar); «menos plata» da **+271 %** (≈ 2.530 MM, por validar). Ambas terminan en −60 % |
| Para la gente | **14.600 horas-persona ahorradas al mes**; la demora media baja de **49 a 20 s** por vehículo |

Todas salen de `POST /api/simulate/compare` y de la tabla del optimizador (`backend/data/cache/optimize_table.json`). El hash reproducible del preset nud0 es `0dfe08c46a7d3579fb47beff6048a7b4ced814bb46ae47299e939f31dfd866cf`.

## Arquitectura

```mermaid
flowchart LR
  subgraph Front["frontend/ · Next.js 15 + MapLibre"]
    W["Gemelo A·B·C<br/>mapas lado a lado"]
    J["/juez (celular)"]
    P["/nud0/presentacion"]
    S["/santiago · /agente"]
  end
  subgraph API["backend/ · FastAPI (Vercel Python)"]
    CTM["Motor CTM propio<br/>23 arcos OSM · 4 fases<br/>determinista"]
    AUD["Auditoría anti-traslado<br/>(spillback por arco)"]
    OPT["Optimizador<br/>192 combinaciones"]
    SEQ["Secuencia y payback<br/>valor social del tiempo"]
    LLM["Capa LLM con controles<br/>Pydantic + chequeo de cifras<br/>+ respaldo determinista"]
    RQ["Sesiones QR<br/>(Redis REST / memoria)"]
  end
  Velum[(Velum<br/>agente ingeniero)]
  Mistral[(Mistral)]
  Eleven[(ElevenLabs<br/>voz)]
  Kapso[(Kapso<br/>WhatsApp)]
  Croma[(Croma<br/>datos públicos CL)]
  W -->|compare / optimize| CTM
  CTM --> AUD --> OPT --> SEQ
  J <-->|elige prioridad| RQ --> OPT
  LLM --- Velum
  LLM --- Mistral
  OPT -->|narrativa| LLM
  W -->|veredicto| Eleven
  Kapso -->|webhook HMAC| API
  Croma -->|caché versionado| API
```

**Regla de oro:** el LLM interpreta y redacta, pero **nunca produce cifras**. Toda salida se valida, y si cita un número que el gemelo no calculó, se descarta y se usa el texto determinista.

## Uso de sponsors

| Sponsor | Para qué se usa | Dónde |
| --- | --- | --- |
| **Velum** | **Agente ingeniero:** propone planes de obra por rondas y el gemelo evalúa cada uno (ninguna cifra viene del LLM). También redacta la narrativa del ganador y responde por WhatsApp | `backend/app/agent.py`, `/agente`, `backend/app/ai.py` |
| **Mistral** | Interpreta preguntas «¿qué pasa si…?» como un request del motor y redacta la Ficha (sin poder cambiar cifras) | `backend/app/ai.py`, `POST /api/what-if`, `POST /api/ficha` |
| **ElevenLabs** | Voz del veredicto en la mesa, con caché; cae a la voz del navegador `es-CL` si falla | `backend/app/integrations/elevenlabs.py`, `frontend/src/app/api/voice-brief` |
| **Kapso** | WhatsApp: el juez o el encargado de obra escribe «nud0 CÓDIGO» y recibe la decisión. Webhook firmado con HMAC-SHA256 | `backend/app/whatsapp.py` |
| **Croma** | Datos públicos de Chile con caché versionado: tarifas TAG (MOP), concesión, permisos (Ley Chile), buses (Red Movilidad), precios sociales (MDSF), costos de obras parecidas y calibración | `backend/app/integrations/croma.py`, `backend/scripts/harvest_*.py` |

Firecrawl tiene un cliente listo (`backend/app/integrations/firecrawl.py`) y aparece en `/api/health`, pero **no se usó para datos**: todo vino de Croma.

## Honestidad y calibración

Resumen de [`docs/CALIBRACION.md`](docs/CALIBRACION.md):

- **Troncal de Vespucio Norte contrastada con el MOP.**
  - Pórticos P10 y P11, frente a El Cortijo: 61.799 y 55.740 veh/día (agosto 2026).
  - El MOP cobra **tarifa de saturación de 8 a 9 solo hacia el oriente**, justo donde el gemelo forma la fila.
  - El gemelo usa **12 % de pesados**; la concesionaria reporta entre 12,0 y 13,1 %.
- **Límite conocido:** el modelo subcarga la Ruta 5 / Autopista Central frente a ESTRAUS (SECTRA). Eso lo hace conservador respecto del efecto en la troncal.
- **Sin dato público:** los camiones que llegan a El Cortijo, la caletera y la capacidad de la portería. Son supuestos marcados con `verified: false` en [`backend/data/assumptions.yaml`](backend/data/assumptions.yaml). El primer dato a pedirle a Patagónica es el registro horario de portería.
- Los costos son **rangos con fuente, no un presupuesto** ([`docs/COSTOS_REFERENCIA.md`](docs/COSTOS_REFERENCIA.md)).
- nud0 llega antes del estudio: no reemplaza el IMIV ni acorta el trámite.

## Correr en local

```bash
# 1) Backend (desde la raíz)
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env            # opcional: sin keys todo funciona con respaldos deterministas y caché
.venv/bin/uvicorn backend.app.main:app --port 8000

# 2) Frontend
cd frontend && npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev      # http://localhost:3000

# Todo de una vez (plan B de la mesa): REBUILD=1 bash scripts/mesa_local.sh  (una vez, tras el congelamiento y con internet)
# En la mesa, si cae todo: bash scripts/mesa_local.sh  (reutiliza ese build)
```

- **Tests:** `.venv/bin/python -m pytest -q backend/tests` da **59 tests en verde**.
- **Regenerar** red, mocks, optimizador y cachés: `bash backend/scripts/regenerate_all.sh`.
- **Ficha PDF:** `node docs/ficha/make_pdf.cjs <ruta a playwright-core>`.
- **Sin keys:** `/api/health` solo informa si cada key está presente o ausente, nunca su valor. Sin keys, las capas de IA caen a reglas y plantillas, y los datos de Croma salen del caché.

## Estructura

```
backend/          FastAPI + motor
  app/engine/     CTM (ctm.py), fases, KPIs y spillback, optimizador, secuencia, payback, sensibilidad
  app/            contrato Pydantic, IA con controles (ai.py), agente Velum, QR remoto, WhatsApp, casos
  app/integrations/  clientes delgados: Croma, Velum, Mistral, ElevenLabs, Firecrawl
  data/           assumptions.yaml (supuestos con fuente), red OSM, costos, calibración, cachés
  scripts/        cosecha Croma, costos, calibración, red, mocks, regenerate_all.sh
  tests/          59 tests
api/index.py      entrada serverless de la API en Vercel
frontend/         Next.js 15: gemelo, /juez, /santiago, /agente, /nud0/presentacion
demo/             front de respaldo sin backend ni internet + video tour.mp4
docs/             guion, checklist, calibración, costos, ficha (ver abajo)
scripts/          mesa_local.sh
```

## Documentos

**Vigentes:**
- [`docs/GUION_DEMO_JUEZ.md`](docs/GUION_DEMO_JUEZ.md): guion de 3 minutos, preguntas difíciles y planes B y C.
- [`docs/CHECKLIST_MESA.md`](docs/CHECKLIST_MESA.md): qué abrir, cómo partir el QR, qué hacer si algo falla.
- [`docs/CALIBRACION.md`](docs/CALIBRACION.md): contraste con datos públicos reales.
- [`docs/COSTOS_REFERENCIA.md`](docs/COSTOS_REFERENCIA.md): 16 referencias de costo con link.
- [`docs/DATOS_VERIFICADOS.md`](docs/DATOS_VERIFICADOS.md): datos con fuente versus supuestos.
- [`docs/OTROS_NUDOS.md`](docs/OTROS_NUDOS.md) y [`docs/SANTIAGO_CONGESTION.md`](docs/SANTIAGO_CONGESTION.md): dónde más sirve.
- [`docs/REPLICAR_EN_OTRO_NUDO.md`](docs/REPLICAR_EN_OTRO_NUDO.md): cómo llevarlo a otro nudo.
- [`docs/FICHA_BREVE.pdf`](docs/FICHA_BREVE.pdf) (fuente en `docs/ficha/ficha.html`).

**Obsoletos:** tienen cifras o nombres antiguos (NudoCero, 51 s, 1.196 m) y se dejan como historia. No citarlos:
- `docs/QA_CHECKLIST_MESA.md`, `docs/PITCH_TORNEO_MESAS.md` y `docs/SLIDES_FINAL_ESCENARIO.md` ya están marcados como obsoletos.
- `docs/BRIEF.md` y `docs/BRIEF_SEBA_NUDOCERO.md` son el brief técnico del sábado; su contrato (`src/types/contract.ts`) sigue vigente.
- `docs/BENCHMARK_MERCADO_Y_UX.md` y `docs/GUIA_INTEGRANTE_3.md` son de planificación.

Licencia de datos de mapa: © colaboradores de OpenStreetMap (ODbL).
