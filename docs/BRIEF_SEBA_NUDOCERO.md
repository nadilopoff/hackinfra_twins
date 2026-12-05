# NudoCero — Brief Técnico Completo para Seba Vargas (Hard Dev / Backend & Simulación)

**Evento:** Hack Infra Futuro 2026 (5–6 dic 2026 · 24h presenciales · UDD Las Condes, Santiago)  
**Track elegido:** `02 — Digital Twins para la movilidad urbana`  
**Sponsor del Track:** **PATAGÓNICA** (Patagónica Inmobiliaria, desarrolladora del **Centro de Empresas El Cortijo**, Conchalí)  
**Objetivo:** Tener un producto **100% funcional, determinista y reproducible** en **<24 horas**, con un **núcleo simple e inquebrantable** + **5 "tunes" potenciados con todas las perks** del evento.

---

## 1. Contexto Estratégico (por qué diseñamos esto así)

### 1.1 El Sponsor y el Problema Real
- **Patagónica** es dueña del **Centro de Empresas El Cortijo** (`Av. Américo Vespucio 2680, Conchalí`), en el nudo crítico **Autopista Vespucio Norte × Ruta 5 Norte (Nudo Quilicura)**, junto a Metro Los Libertadores.
- Es un polo logístico/industrial/corporativo con alta circulación de **camiones pesados + autos** y expansión comercial proyectada (mall abierto ~US$25M).
- El brief oficial dice *"El Cortijo es opcional: ¿El acceso desde Vespucio Norte alivia el nudo o traslada la fila?"* → **Usarlo como nuestro caso estrella precargado** nos conecta directo con el dolor real del sponsor.

### 1.2 Los 6 Mandatos Exactos del Brief del Track 02
Todo lo que construyamos debe responder explícitamente a estos 6 bloques:
1. **Elige tu caso:** Modela un cruce, un corredor o un acceso → *Acceso El Cortijo / Vespucio Norte – Caletera – Enlace Ruta 5*.
2. **Compara alternativas:** Escenario actual y propuesta, **con exactamente la misma demanda** (misma matriz Origen-Destino y misma semilla aleatoria).
3. **Mide el efecto:** **Demora, filas y viajes completados o pendientes** (4 KPIs obligatorios).
4. **Muestra la demo:** **Una demo reproducible y una ficha breve**.
5. **Piensa en terreno:** **Costos, permisos e incentivos de la concesión**.
6. **Pregunta central:** *"¿Cómo reducirías la congestión sin mover el taco a otra calle? Pruébalo con un gemelo digital."*

### 1.3 Rúbrica y Formato de Evaluación (Domingo)
| Criterio | Peso | Qué pregunta el jurado |
| :--- | :---: | :--- |
| **Impacto** | **35%** | ¿Cuánto mejoraría la vida de las personas si este proyecto prospera? |
| **Creatividad** | **25%** | ¿Es novedosa/mejor o una copia de herramientas existentes? |
| **Funcionalidad** | **25%** | ¿El flujo principal funciona de principio a fin o se queda en promesas? |
| **Complejidad técnica** | **15%** | ¿Es solo una capa superficial o implementa un sistema real? |

- **Fase 1 — Torneo por Mesas:** 1 o 2 jueces pasan por nuestra mesa y nos comparan **1 vs 1** contra el siguiente equipo. Gana la demo visual instantánea, reproducible, rápida y sin humo.
- **Fase 2 — Final en Escenario:** Pitch en vivo frente a toda la audiencia y panel completo de jueces.

---

## 2. El Producto: NudoCero (Core Simple + Diferenciador Ganador)

### 2.1 La Tesis Central (3 Fases + "El Valle de la Muerte de la Obra")
Todos los equipos compararán **Hoy vs. Obra Terminada**. Nosotros vamos un paso más allá modelando el **ciclo de vida completo en 4 estados con la misma demanda**:

1. **`base` (Hoy):** Estado actual del nudo El Cortijo / Vespucio Norte.
2. **`construction_raw` (Durante la Obra — sin plan):** Qué pasa durante los 6–12 meses en que se cierran pistas/caletera para construir el acceso → **la congestión sube temporalmente**.
3. **`construction_reinforced` (Durante la Obra — con Plan de Refuerzo):** Aplicando mitigación real en obra (faena nocturna, desplazamiento de ventanas horarias de camiones fuera de punta, desvío temporal controlado, semaforización de contingencia) → **frena el peak de congestión durante faenas**.
4. **`post_construction` (Obra Terminada):** El nuevo acceso / pista de desaceleración / semáforos adaptativos en régimen permanente.

### 2.2 Los 2 Diferenciadores Matemáticos que Nadie Más Tendrá
1. **Auditoría Anti-Spillback (*"¿Movió el taco?"*):**
   - Medimos demora y colas **no solo en el acceso intervenido**, sino en los 4 corredores conectados: `Vespucio Norte Troncal`, `Caletera Vespucio`, `Acceso El Cortijo` y `Enlace Ruta 5 Norte`.
   - Veredicto explícito (`movedCongestion: true | false`) basado en física real de propagación de colas aguas arriba (*spillback*).
2. **Traffic Payback Period (*Curva del Valle de la Muerte*):**
   - Calcula cuántas **horas-persona se pierden durante la construcción** (`constructionLostHours`) vs. cuántas **horas-persona/mes se ahorran post-obra** (`monthlySavedHoursPost`).
   - Entrega el **Payback Vial en meses** (`paybackMonths = constructionLostHours / monthlySavedHoursPost`), demostrando cuánto acorta ese retorno nuestro **Plan de Refuerzo en Obra** + el costo total (`CAPEX + Costo de Refuerzo`) e impacto en ingresos TAG de Vespucio Norte.

---

## 3. División de Roles del Equipo (3 Personas)

| Integrante | Rol | Qué posee (sin pisarse) |
| :--- | :--- | :--- |
| **Seba Vargas** | **Hard Dev (Backend & Core)** | Grafo OSM real, motor determinista de simulación (3 fases + spillback + payback), APIs (`/simulate`, `/compare`, `/optimize`, `/what-if`, `/ground-truth`, `/ficha`), cachés de respaldo. |
| **Nahum** | **Visual & Integraciones** | Frontend Next.js + MapLibre GL (split-screen animado a 60fps, mapa de calor de colas, zona en obra), dashboard KPIs, gráfico Valle de la Muerte (Recharts), vista Ficha Breve imprimible, integración de voz **ElevenLabs** y conexión a tus endpoints. |
| **Integrante 3** | **Terreno, Negocio, QA & Pitch** | Canje urgente de los 6 perks (keys en Slack), datos reales chilenos (costos obra, tarifas TAG, obras Zona Norte), entrevistas con mentores/Patagónica en el salón, redacción ejecutiva Plan de Refuerzo/Ficha, QA escéptico y guion de pitch (Fase 1 y 2). |

---

## 4. Arquitectura Técnica & Recomendación de Stack

### 4.1 Stack Backend (elige lo que te dé más velocidad hoy)
Tienes 2 caminos igual de válidos; confirma en `#dev-contrato` cuál eliges:
- **Opción A (Recomendada si te acomoda Python): FastAPI (Python 3.11+) + NumPy**
  - Ventaja: código numérico limpisimo para el motor CTM/IDM, SDKs oficiales excelentes para Velum/Mistral/Firecrawl/Croma, fácil de correr con `uvicorn` y exponer al frontend de Nahum vía CORS (`http://localhost:8000`) o proxy en Next.js.
- **Opción B: TypeScript puro dentro del mismo repo Next.js (`/src/sim/*` + `/src/app/api/*`)**
  - Ventaja: cero CORS, un solo despliegue en Vercel, tipos `contract.ts` compartidos directamente sin duplicar modelos Pydantic.

> **Importante:** Evitemos instalar **SUMO** en las primeras horas. Instala lento, se rompe con geometrías OSM reales y es lento para correr 20 iteraciones del optimizador. Un **motor determinista propio (Cell Transmission Model / Colas con Spillback)** en Python/NumPy o TS toma 2–3 horas, es **100% explicable ante un jurado técnico**, corre una hora punta en **<50ms** y demuestra **Complejidad Técnica real (15%)** (¡no es un wrapper ni números inventados por LLM!).

---

## 5. Diseño del Motor de Simulación Determinista (Física Real)

### 5.1 Zona Geográfica Real (OpenStreetMap)
- **Centro de Empresas El Cortijo:** `Lat -33.36665, Lon -70.69591` (Av. Américo Vespucio 2680, Conchalí).
- **Bounding Box sugerido para Overpass / OSM:**
  - `south: -33.376`, `west: -70.715`, `north: -33.356`, `east: -70.678`
- **Subgrafo limpio objetivo:** simplificar a **15–25 arcos dirigidos reales** (con sus polilíneas `[[lon, lat], ...]` exactas de OSM para que Nahum los dibuje directo en MapLibre) agrupados en los **4 corredores auditados**:
  1. `vespucio_troncal` (Autopista Vespucio Norte expreso)
  2. `caletera` (Caletera Américo Vespucio Norte)
  3. `acceso_cortijo` (Acceso/Egreso Centro de Empresas El Cortijo + vialidad interna)
  4. `enlace_ruta5` (Conexión hacia/desde Ruta 5 Norte / Nudo Quilicura)

### 5.2 Reglas Físicas del Motor (Simple, Real, Imbatible)
Usa paso de tiempo discreto (`dt = 5s` o `10s`) sobre un horizonte de hora punta (`T = 3600s` → 360–720 pasos; súper rápido):
1. **Propiedades por arco `e`:**
   - `lengthM`: largo real en metros
   - `lanes`: número de pistas activas (en obra baja: `max(1, lanes - closedLanes)` o reduce capacidad efectiva)
   - `freeFlowKmh`: velocidad libre (ej. 80–100 km/h troncal, 50 km/h caletera, 30 km/h acceso; en obra baja a 25–30 km/h)
   - `jamDensityPcePerKmPerLane`: densidad de atochamiento (~140 PCE/km/pista → `capacityPce = lengthM/1000 * lanes * 140`)
   - `dischargeRatePcePerSec`: tasa de descarga máxima (~0.50 PCE/s/pista = 1.800 veh/h/pista, modulada por ciclo semafórico si el nodo destino tiene semáforo)
2. **Dos clases de vehículos (PCE — Passenger Car Equivalents):**
   - Auto: `PCE = 1.0`
   - Camión (clave en El Cortijo): `PCE = 2.8` (ocupa casi 3× espacio y descarga más lento)
3. **Propagación de Spillback (EL CORAZÓN DEL BRIEF):**
   - En cada paso `t`, el flujo que sale de un arco `u` hacia un arco `v` está acotado por **ambos**:
     ```
     flow(u → v) = min(
       sendingFlow(u),              // cuánto quiere salir de u (limitado por semáforo/capacidad)
       receivingSpace(v)            // cuánto espacio libre queda en v: capacityPce(v) - currentPce(v)
     )
     ```
   - **Por qué esto es mágico:** si abres un acceso directo mal diseñado sin pista de desaceleración o saturas la salida hacia la caletera, `receivingSpace(v)` cae a `0`, la cola se devuelve automáticamente aguas arriba hacia `u`, y el sistema **detecta y demuestra físicamente que moviste el taco a otra calle**.
4. **Efecto de Construcción + Plan de Refuerzo:**
   - `construction_raw`: cierra `closedLanes` en los arcos marcados `underConstruction: true` y baja `freeFlowKmh` en obra a 25 km/h durante hora punta.
   - `construction_reinforced`:
     - `nightWorkOnly = true`: la reducción severa ocurre fuera de punta; en punta solo hay fricción menor (ej. -15% capacidad en vez de -50%).
     - `truckOffPeakShiftPct` (0–60%): desplaza ese % de camiones de la hora punta a ventana valle (ej. 05:30–07:00) manteniendo **la misma demanda total diaria** (¡importante para respetar *"con la misma demanda"*!).
     - `tempDetourActive = true`: habilita desvío secundario / pista auxiliar temporal.
     - `adaptiveSignals = true`: rebalancea el split de verde dinámicamente según largo de cola actual en los arcos entrantes.
5. **Determinismo y Reproducibilidad:**
   - Usar PRNG con semilla (`seed`, ej. `42`) para generar la llegada exacta de viajes OD (Poisson o uniforme con jitter determinista).
   - Misma `seed` + mismo `demandProfile` = exactamente los mismos vehículos y horarios de salida en todos los escenarios comparados.

### 5.3 Fórmulas de los KPIs
- **Los 4 KPIs del Brief:**
  - `avgDelaySec`: promedio de `(tiempoViajeReal - tiempoViajeFlujoLibre)` en segundos.
  - `maxQueueMeters`: máximo largo de fila alcanzado en la red (`(queuedPce / lanes) * 7.0 m`).
  - `completedTrips`: total de vehículos que llegaron a su destino dentro del horizonte `T`.
  - `pendingTrips`: vehículos aún en cola / en red o sin poder ingresar al final de `T`.
- **Índice Anti-Spillback:**
  - Para cada uno de los 4 corredores, calcula `deltaDelayPct` respecto a `base`.
  - Si el corredor intervenido mejora (`deltaDelayPct < -10%`) pero algún otro corredor empeora gravemente (`deltaDelayPct > +12%` o `queueM` supera umbral de derrame), entonces `movedCongestion = true`.
- **Payback Vial & Modelo Económico Concesionario:**
  - `constructionLostHours`: `(avgDelaySec_obra - avgDelaySec_base) / 3600 * viajesDiariosAfectados * 22 diasHabiles * durationMonths`.
  - `monthlySavedHoursPost`: `(avgDelaySec_base - avgDelaySec_post) / 3600 * viajesDiariosAfectados * 22`.
  - `paybackMonths`: `constructionLostHours / max(1, monthlySavedHoursPost)`.
  - `monthlyCurve`: array de `month = 1..24` con `netHours` acumulado (baja en negativo durante los meses de obra = *Valle de la Muerte*, luego sube y cruza `0` en `durationMonths + paybackMonths`).
  - **Modelo Concesión Vespucio Norte:** usa tarifas TAG reales (Pórtico P8 Ruta 5–Condell: TBFP ~$653 / TBP ~$1.306 / TS ~$1.959; P13 Recoleta–Pedro Fontova: TBFP ~$412 / TBP ~$824) para estimar el cambio en flujo pagado (`completedTrips` en troncal/pórtico) + ahorro social (valor social del tiempo MDS Chile ~USD 6–9/hora-persona) y proponer reparto de financiamiento (Patagónica + Concesionaria + mitigación IMIV).

---

## 6. Contrato Técnico Compartido (API & JSON Exactos)

> **Acuerdo clave:** Nahum construirá todo el Frontend contra este contrato exacto usando mocks mientras tú levantas el motor real. Cualquier cambio a estos tipos se avisa en `#dev-contrato`.

### 6.1 Endpoints del Backend

| Método | Ruta | Propósito | Perk usada |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Status del backend + estado de keys/caché | — |
| `GET` | `/api/network` | GeoJSON del grafo real El Cortijo/Vespucio Norte (arcos, nodos, semáforos, pórticos TAG) | OSM estático local |
| `POST` | `/api/simulate` | Corre 1 fase específica y devuelve KPIs + frames | Motor determinista |
| `POST` | `/api/simulate/compare` | **Endpoint principal:** corre las 4 fases (`base`, `construction_raw`, `construction_reinforced`, `post_construction`) con idéntica demanda y semilla + calcula Spillback y Payback | Motor determinista |
| `POST` | `/api/optimize` | Auto-optimizador: evalúa 15–25 combinaciones de diseño + Plan de Refuerzo y devuelve el óptimo de Pareto + razonamiento | **Velum Labs ∞** |
| `POST` | `/api/what-if` | Convierte texto en español del juez → `SimulationRequest` JSON válido | **Mistral AI** |
| `GET` | `/api/ground-truth` | Obras reales Zona Norte (`transporteinforma.cl`), tarifas TAG (`vespucionorte.cl`) y permisos legales chilenos citados (MOP/IMIV/ocupación calzada) | **Firecrawl + Croma** |
| `POST` | `/api/ficha` | Genera la **Ficha Breve Ejecutiva** estructurada (lista para exportar PDF/imprimir) | **Mistral AI** |
| `POST` | `/api/voice-brief` | Genera audio MP3 (15–20s) narrando el veredicto *(puede vivir en Next.js del lado de Nahum)* | **ElevenLabs** |

### 6.2 Tipos Exactos (`src/types/contract.ts`)

```typescript
export type SimulationPhase =
  | "base"
  | "construction_raw"
  | "construction_reinforced"
  | "post_construction";

export interface DemandProfile {
  carsPerHour: number;       // default: 2400
  trucksPerHour: number;     // default: 380
  horizonSec: number;        // default: 3600 (1h punta)
  peakMultiplier?: number;   // ej. 1.0 normal, 1.25 demanda futura con mall abierto
}

export interface InterventionConfig {
  directAccessRamp: boolean;     // nuevo acceso directo desde Vespucio Norte a El Cortijo
  decelerationLane: boolean;     // pista de desaceleración dedicada (evita frenazo en troncal)
  adaptiveSignals: boolean;      // semáforos adaptativos por largo de cola en caletera/acceso
  dedicatedTruckBay: boolean;    // bahía/pre-acumulación interna de camiones en El Cortijo
}

export interface ConstructionConfig {
  durationMonths: number;        // ej. 8 meses
  closedLanes: 1 | 2;            // pistas intervenidas durante faena
  nightWorkOnly: boolean;        // refuerzo 1: faena pesada nocturna
  truckOffPeakShiftPct: number;  // refuerzo 2: 0..50 (% camiones movidos fuera de punta)
  tempDetourActive: boolean;     // refuerzo 3: desvío temporal señalizado
  tempSignalsActive: boolean;    // refuerzo 4: ajuste semafórico de contingencia
}

export interface SimulationRequest {
  seed: number;                  // default: 42 (garantiza reproducibilidad)
  scenarioId: "el_cortijo_vespucio";
  phase?: SimulationPhase;       // requerido en /simulate; omitido en /simulate/compare
  demandProfile: DemandProfile;
  intervention: InterventionConfig;
  construction: ConstructionConfig;
  includeNearbyRoadworks?: boolean; // inyecta fricción real detectada por Firecrawl
}

export interface BriefKPIs {
  avgDelaySec: number;
  maxQueueMeters: number;
  completedTrips: number;
  pendingTrips: number;
  avgSpeedKmh: number;
  totalHoursLostPeak: number;
}

export interface CorridorSpillback {
  id: "vespucio_troncal" | "caletera" | "acceso_cortijo" | "enlace_ruta5";
  name: string;
  baseDelaySec: number;
  phaseDelaySec: number;
  deltaDelayPct: number;         // negativo = mejora, positivo = empeora
  maxQueueM: number;
  status: "improved" | "neutral" | "spillback_risk";
}

export interface EdgeFrameState {
  edgeId: string;
  occupancy: number;             // 0.0 a 1.0 (Nahum colorea verde -> amarillo -> rojo)
  queueMeters: number;
  speedKmh: number;
  carsCount: number;
  trucksCount: number;
  underConstruction: boolean;
}

export interface SimulationFrame {
  tSec: number;                  // 0, 60, 120 ... 3600 (ej. 60 frames ligeros para 60fps interpolados)
  edges: EdgeFrameState[];
}

export interface SinglePhaseResult {
  phase: SimulationPhase;
  kpis: BriefKPIs;
  spillback: {
    movedCongestion: boolean;
    spillbackScore: number;      // 0 = cero traslado, 1 = traslado severo
    verdict: string;
    byCorridor: CorridorSpillback[];
  };
  frames: SimulationFrame[];
}

export interface PaybackAnalysis {
  capexMClp: number;                    // costo obra civil (millones CLP)
  reinforcementCostMClp: number;        // costo Plan de Refuerzo en obra (millones CLP)
  constructionLostHoursRaw: number;     // horas-persona perdidas en obra SIN refuerzo
  constructionLostHoursReinforced: number; // horas-persona perdidas CON refuerzo
  monthlySavedHoursPost: number;        // horas-persona ahorradas/mes post-obra
  paybackMonthsRaw: number;
  paybackMonthsReinforced: number;
  socialBenefitAnnualMClp: number;      // ahorro anual monetizado (valor tiempo + combustible)
  concessionImpact: {
    tagRevenueDeltaAnnualMClp: number;  // efecto en flujo pagado Vespucio Norte
    recommendedCoFunding: {
      patagonicaPct: number;
      concessionairePct: number;
      publicImivPct: number;
    };
    incentiveSummary: string;
  };
  monthlyCurve: Array<{
    month: number;                      // 0..24
    netHoursRaw: number;                // curva Valle de la Muerte sin refuerzo
    netHoursReinforced: number;         // curva Valle de la Muerte con refuerzo
  }>;
}

export interface CompareSimulationResponse {
  reproducibleHash: string;             // hash determinista del request para auditoría
  request: SimulationRequest;
  phases: Record<SimulationPhase, SinglePhaseResult>;
  payback: PaybackAnalysis;
  computeTimeMs: number;
}
```

### 6.3 Esquemas Rápidos para los Otros Endpoints
- **`POST /api/optimize` (Velum Labs ∞):**
  - Input: `{ demandProfile, maxBudgetMClp?, maxConstructionDelayPct? }`
  - Output: `{ evaluatedCount: number, bestConfig: SimulationRequest, paretoCandidates: Array<{ label, config, delayDeltaPct, movedCongestion, paybackMonths, capexMClp }>, reasoning: string }`
- **`GET /api/ground-truth` (Firecrawl + Croma):**
  - Output:
    ```typescript
    {
      source: "live" | "cached_snapshot",
      fetchedAt: string,
      activeRoadworks: Array<{ title: string; location: string; impact: string; url: string }>,
      tagTariffs: Array<{ gantry: string; offPeakClp: number; peakClp: number; saturationClp: number; url: string }>,
      permits: Array<{
        stage: "construction" | "operation";
        name: string;           // ej. "Permiso de Ocupación de Calzada", "IMIV Mayor", "Modificación Enlace MOP"
        authority: string;      // ej. "Municipalidad Conchalí / SERVIU / UOCT / DGC MOP"
        legalCitation: string;  // cita real extraída vía Croma (DS 900, Ley 20.958, dictamen Contraloría)
        estimatedMonths: string;
        riskLevel: "low" | "medium" | "high";
      }>
    }
    ```

---

## 7. Uso Estratégico de las 6 Perks + Fuentes Reales de Chile

| Perk | Variable `.env` sugerida | Cómo la integramos en backend | Regla anti-caída |
| :--- | :--- | :--- | :--- |
| **Velum Labs** (∞ tokens 24h) | `VELUM_API_KEY`, `VELUM_BASE_URL` | Búsqueda iterativa en `/api/optimize`: genera/refina variantes de intervención + Plan de Refuerzo evaluadas contra el simulador real. | Si tarda >5s, devuelve mejor resultado de grid-search determinista local + resumen. |
| **Croma** (20K datos públicos) | `CROMA_API_KEY` | Consulta normativa chilena real: Ley de Concesiones (`DS 900 MOP`), Ley de Aportes al Espacio Público / `IMIV` (`Ley 20.958`), ocupación de calzada y dictámenes Contraloría. | Correr 1 vez real, guardar resultado verificado en `/data/cache/croma_permits.json`. |
| **Firecrawl** (5K créditos) | `FIRECRAWL_API_KEY` | Scrapea `transporteinforma.cl` (obras Zona Norte), `red.cl` (desvíos) y `vespucionorte.cl` (tarifas TAG P8/P13). | Correr 1 vez real, guardar snapshot en `/data/cache/firecrawl_context.json` con timestamp. |
| **Mistral AI** ($40) | `MISTRAL_API_KEY` | JSON mode estricto en `/api/what-if` y `/api/ficha` (Ficha Breve ejecutiva). | Timeout 5s + fallback a plantilla estructurada calculada con los KPIs reales. |
| **ElevenLabs** (131K) | `ELEVENLABS_API_KEY` | Audio MP3 15–20s del veredicto ejecutivo (lo integra Nahum o endpoint simple `/api/voice-brief`). | Pre-generar 3 audios MP3 de respaldo para los 3 presets de demo. |
| **Wispr Flow** (3 meses Pro) | *(App local)* | Dictado rápido para velocidad del equipo durante la noche. | — |

> **Regla de Oro de Estabilidad:** El **100% de la simulación física corre local sin internet**. Todas las APIs externas tienen timeout de **5 segundos** y respaldo automático en `/data/cache/*.json` poblado con datos **reales extraídos durante la hackathon** (nunca fallaremos en una mesa por mal WiFi).

---

## 8. Workflow GitHub + Slack (Cero Conflictos)

- **Slack:** `#general` (checkpoints), `#keys-y-perks` (solo API keys), `#terreno-y-pitch` (insumos Integrante 3), `#dev-contrato` (cambios de API/JSON).
- **GitHub:**
  - `main` siempre estable y levantando.
  - Tu rama: `feat/backend-sim` → carpetas `/src/sim/*`, `/src/app/api/*`, `/data/*` (o `/backend/*` si vas en FastAPI).
  - Rama Nahum: `feat/frontend-ui` → carpetas `/src/components/*`, `/src/app/(dashboard)/*`.
  - Archivo único de contrato: `/src/types/contract.ts`.

---

## 9. Cronograma y Checkpoints de Seba (18:15 → 12:00)

- **18:15 – 18:45 · Alineamiento inmediato:**
  - Confirmar en `#dev-contrato` si vas en **FastAPI (Python)** o **Next.js API (TypeScript)** y validar `contract.ts`.
- **Checkpoint 1 — 20:30 (H2):**
  - [ ] Grafo real de **El Cortijo / Vespucio Norte – Ruta 5** extraído de OSM y guardado en `/data/el_cortijo_network.json` (`GET /api/network` funcionando).
  - [ ] `POST /api/simulate/compare` devolviendo estructura exacta del contrato (aunque sea versión inicial del motor) para conectar ya con Nahum.
- **Checkpoint 2 — 01:00 AM (H6.5 — HITO CORE):**
  - [ ] **Motor determinista 100% real terminado:** CTM/colas + **propagación real de spillback** + autos/camiones + las **4 fases** (`base`, `construction_raw`, `construction_reinforced`, `post_construction`) + **Curva de Payback Vial** + modelo TAG concesión.
  - [ ] Validado con 3 presets claros:
    1. *Acceso directo simple sin pista de desaceleración* → mejora acceso pero **mueve el taco** (`movedCongestion: true`).
    2. *Acceso completo + obra diurna sin refuerzo* → post-obra excelente, pero **colapsa durante 8 meses de obra** (Payback largo).
    3. *Solución NudoCero + Plan de Refuerzo en Obra* → **cero spillback**, impacto en obra controlado y **Payback Vial mínimo**.
- **Checkpoint 3 — 06:00 AM (H11.5 — HITO TUNES):**
  - [ ] `POST /api/optimize` conectado a **Velum Labs ∞**.
  - [ ] `GET /api/ground-truth` conectado a **Firecrawl + Croma** (y snapshots reales guardados en `/data/cache/`).
  - [ ] `POST /api/what-if` y `POST /api/ficha` conectados a **Mistral AI**.
- **Checkpoint 4 — 09:00 AM (H14.5 — FREEZE):**
  - [ ] Cero features nuevas. Probar determinismo (`reproducibleHash`), probar con WiFi apagado (fallbacks), medir tiempos de respuesta y apoyar ensayos del pitch de mesa.

---

### Primer mensaje de vuelta que necesitamos de Seba en `#dev-contrato`
1. **¿FastAPI (Python) o TypeScript (Next.js API)?**
2. **¿Apruebas el contrato `SimulationRequest` / `CompareSimulationResponse` de la Sección 6.2 o cambias algún campo?**
3. **Apenas respondas eso, Nahum levanta el repo base y te pasa el link de GitHub para clonar y arrancar en paralelo.**
