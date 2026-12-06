# nud0 · Hack Infra Futuro 2026

> **Actualización (sáb 5 dic, 18:20):** el proyecto se llama **nud0** (antes NudoSim). `docs/BRIEF.md` es el
> brief técnico acordado y **su contrato (sección 6.2, `src/types/contract.ts`) es ley**. Donde este archivo
> contradiga al brief, manda el brief. Decisiones vigentes:
> - 4 fases con la misma demanda: `base`, `construction_raw`, `construction_reinforced`, `post_construction`.
> - Motor: **Cell Transmission Model propio** en Python/NumPy (NO SUMO). Backend FastAPI en `/backend`
>   (`uvicorn backend.app.main:app --reload --port 8000`), CORS para localhost:3000.
> - `src/types/contract.ts` = fuente de verdad; `backend/app/contract.py` es su espejo Pydantic (camelCase).
> - Supuestos en `backend/data/assumptions.yaml` con `source` y `verified`; nunca hardcodeados.
> - Horas-persona = vehículos × ocupación (`occupancyPersonsPerCar` 1,4, `occupancyPersonsPerTruck` 1,0).
> - Ramas: Seba `feat/backend-sim` (`/backend`, `/src/types`); Nahum `feat/frontend-ui` (`/src/components`, `/src/app/(dashboard)`).
> - Roles: Seba (motor, Anti-Spillback, APIs Velum/Croma/Firecrawl/Mistral) · Nahum (mapa split-screen MapLibre,
>   KPIs, curva de payback, Ficha Breve, ElevenLabs) · Integrante 3 (terreno, datos, mentores Patagónica, QA, pitch).
> - Checkpoints: 20:30 contrato + mocks + red + API · 01:00 CORE sin APIs externas · 06:00 tunes con caché · 09:00 freeze.
> - Las secciones 5.2, 8 y 9 de abajo (SUMO, escenarios s0–s4, estructura `nudosim/`) quedan como referencia histórica.

> **Estado del backend (sáb 5 dic, ~19:40) — rama `feat/backend-sim`:** ver `backend/README.md`.
> - CTM real sirviendo `/api/simulate` y `/api/simulate/compare` (~250 ms, determinista, 35 tests). Red: 23 arcos de OSM.
> - `/api/optimize`: barrido real de 192 combinaciones contra el CTM. `/api/sensitivity`: 5 semillas × 5 niveles de demanda.
> - Croma conectado (`scripts/harvest_croma.py`, caché versionado): tarifas TAG 2026 (MOP), operación de Vespucio Norte,
>   precios sociales MDSF 2026, IMIV (Ley 20.958 / DS 30), precedentes MOP (DS 270, DS 133 Walmart), buses Red Movilidad.
>   Resumen con fuentes en `docs/DATOS_VERIFICADOS.md`. Key en `.env` (nunca en git).
> - Mistral/Velum: cliente listo en `backend/app/integrations/llm.py` + capa con red de seguridad (`backend/app/ai.py`);
>   sin key cae a reglas/plantilla. El LLM nunca produce cifras.
> - Hallazgos del modelo: la bahía de camiones sola da casi todo el beneficio sin obra vial; el acceso directo sin pista de
>   desaceleración mueve el taco; con +10% de demanda el acceso carga la troncal → "elige una secuencia".
> - Front de respaldo (otra sesión) en `feat/demo-fallback`, carpeta `demo/`. Regenerar todo: `bash backend/scripts/regenerate_all.sh`.

Este archivo es el contexto completo del proyecto. Léelo entero antes de escribir código.
Idioma del equipo y de la interfaz: español (Chile). Código y nombres de variables: inglés.

## 1. Qué estamos construyendo (en una frase)

NudoSim es un gemelo digital de un nudo vial que le dice a una concesionaria o al MOP qué intervención
conviene, contando lo que cuesta la obra mientras se construye y cuánto tarda en dar beneficio.
Caso de la demo: nudo Vespucio Norte / El Cortijo (Conchalí, Santiago).

Frase del pitch: **"No elijas una obra, elige una secuencia."**

## 2. El evento

| Dato | Valor |
| --- | --- |
| Nombre | Hack Infra Futuro 2026 (NO es Platanus Hack) |
| Fecha | Sábado 5 y domingo 6 de diciembre de 2026 |
| Lugar | Universidad del Desarrollo, Av. Plaza 680, Las Condes |
| Organizan | Velum Labs (YC), indies.cl y Alianza Emprende |
| Tamaño | ~500 personas, equipos de 1 a 4 |
| Premios | USD 12.000 en efectivo + créditos de sponsors. Premio aparte de ElevenLabs ("Mejor uso de ElevenLabs"). Markip registra la marca a los 3 primeros |
| Lema | Infraestructura que un agente pueda usar de verdad |
| Web | hackinfrafuturo.cl |

**Programa oficial (sábado):** 16:55 presentación de tracks · 17:30 comienzo del hacking · 19:30 cena ·
23:00 minijuegos y charla "Cómo hacer un buen pitch". Domingo: 08:00 desayuno, luego entrega y evaluación.

**Evaluación (según un deck preliminar, CONFIRMAR con la organización):**
- Cierre de entregas: **domingo 13:00** (confirmado en hackinfrafuturo.cl/programa). Requisito: publicar evidencia online (red social) y entregar en platform.hackinfrafuturo.cl. Mesas 13:45–15:45; final 16:15. Rúbrica: Impacto 35 %, Creatividad 25 %, Funcionalidad 25 %, Complejidad técnica 15 %.
- Los jueces evalúan en la mesa de cada equipo, de 13:00 a 15:30, **con el software corriendo**.
  Una demo en vivo pesa más que las slides.
- 16:00 a 17:00: premiación; los finalistas hacen demo en el escenario.

Consecuencia: tenemos ~17 horas reales de construcción (17:30 sáb → ~10:30 dom).
La prioridad absoluta es una demo que funcione en un notebook en la mesa, sin depender del wifi.

## 3. Los tracks (de las slides del kickoff)

### Track 02 · Digital Twins para la movilidad urbana (sponsor: Patagónica) ← ELEGIDO
Pregunta: ¿cómo reducirías la congestión sin mover el taco a otra calle? Pruébalo con un gemelo digital.
- **Elige tu caso:** modela un cruce, un corredor o un acceso.
- **Compara alternativas:** escenario actual y propuesta, con la misma demanda.
- **Mide el efecto:** demora, filas y viajes completados o pendientes.
- **Muestra la demo:** una demo reproducible y una ficha breve.
- **Piensa en terreno:** costos, permisos e incentivos de la concesión.
- **El Cortijo es opcional:** ¿el acceso desde Vespucio Norte alivia el nudo o traslada la fila?

No sabemos públicamente qué empresa es Patagónica. Preguntar a sus mentores: geometría del acceso, aforos, tiempos de obra.

### Otros tracks (por si hay que justificar uso de sponsors)
- **03 Fintech y Dinero (Payku):** pagos entre personas, pymes, agentes que manejan plata, fraude, finanzas personales, infraestructura financiera. Incluye docs para integrar Payku.
- **04 Industrias Olvidadas:** software o agentes para sectores que operan como en 1998 (agro, salud, puertos, minería, obra, talleres).
- **05 Infraestructura y Dev Tools:** sandboxes y permisos para agentes, debugging/replay, caché y ruteo de modelos, CLIs/SDKs, convertir webs/APIs feas en piezas limpias. Ejemplos citados: kapso.com y usecroma.com.
- El track 01 no lo tenemos documentado.

## 4. Sponsors y qué nos sirve de cada uno

| Sponsor | Qué es | Qué entrega a los equipos | Uso en NudoSim |
| --- | --- | --- | --- |
| Velum Labs | Organizador (YC). El banner del evento dice "Ultra fast inference, in your cloud" | Tokens ilimitados de inferencia (según el equipo) | **Central:** agentes de comportamiento y agente ingeniero de semáforos (sección 7) |
| Patagónica | Sponsor del track 02 | Mentores del caso | Validar geometría, aforos y tiempos de obra |
| Croma | API de datos de gobierno para agentes (empresas, tribunales, sanciones, compras públicas, vehículos, leyes) | 1 mes plan Hobby (20.000 créditos) | **No tiene datos de tráfico.** Uso posible: plazos y montos de obras viales parecidas si una fuente chilena es de compras públicas. Verificar en su consola |
| ElevenLabs | Voz: agentes de voz, TTS, transcripción | 1 mes Creator + premio propio | Opcional: narración de la ficha o "pregúntale al gemelo" por voz. Solo si sobra tiempo, pero hay premio aparte |
| Firecrawl | Búsqueda web y extracción de sitios a datos estructurados | 5.000 créditos | Extraer datos de páginas públicas (MOP, concesiones, UOCT) si los necesitamos |
| Payku | Pasarela de pagos (Chile, Perú, Venezuela) | Track propio | No aplica |
| Flyra | CRM/back-office para empresas de servicios (API REST + MCP) | Track propio | No aplica |
| Wispr Flow | Dictado por voz para programar | 3 meses Pro | Productividad del equipo |
| Markip | Registro de marca | Asesoría a todos, registro al top 3 | Si quedamos top 3, registrar "NudoSim" |
| CENIA | Centro Nacional de IA | Charla | — |
| CChC, Buk, UDD, SmartPlus Robotics, Wallbit | Logos en la landing | — | CChC (Cámara Chilena de la Construcción) es público objetivo natural: obra vial |

## 5. El producto

### 5.1 El índice de beneficio acumulado
Cada opción se mide por el tiempo que le ahorra a la gente sumado mes a mes, no por el resultado final.

```
B(T) = Σ_{t=1..T} [ D_base(t) − D_opcion(t) ] · V
```

- `D(t)`: horas de demora totales en el nudo en el mes t (base vs opción).
- `V`: valor del tiempo (CLP/hora). Con V = 1 el índice queda en horas.
- Horizonte por defecto: 24 meses (selector 12 / 24 / 60).
- **Mes de equilibrio:** primer mes en que B(t) > 0 (la opción recuperó lo perdido en la obra).

Fases de cada curva: (1) obra: pistas cerradas, la demora sube, B cae bajo cero; (2) recién terminada: entra
el beneficio; (3) después: la demanda crece y el acceso atrae autos nuevos, el ahorro mensual se achica.

**Cálculo práctico:** NO simular 24 meses. Simular un día punta representativo por fase (base, obra,
post-obra) con demanda de los meses 0, 12 y 24, e interpolar los meses intermedios. ~10 simulaciones por opción.

### 5.2 Escenarios (misma demanda base)

| ID | Escenario | Implementación (supuesto) | Modelo en SUMO |
| --- | --- | --- | --- |
| s0 | Base | — | Red actual, demanda creciente |
| s1 | Acceso nuevo sin gestión | 6 meses de obra | Obra = capacidad reducida; después acceso abierto + demanda inducida (+0/5/10%) |
| s2 | Acceso + planes de desvío | 6 meses de obra | s1 + planes de semáforos por horario (5.3) |
| s3 | Ramp metering | 2 meses | ALINEA en la rampa con límite de cola |
| s4 | Secuencia: ramp metering → acceso | 2 + 6 meses | RM desde mes 3, obra mes 3–9, acceso desde mes 10 |

s4 es el momento ganador de la demo. Los tiempos son supuestos: validar con Patagónica.

### 5.3 Planes de semáforos para desvíos
Durante la obra, por bloque horario (punta mañana 7–9, valle, punta tarde 18–20), buscar el reparto de verdes en
las intersecciones del desvío que minimiza la demora **de toda la red**. Búsqueda con Optuna vía TraCI; el agente
ingeniero de Velum (7.2) propone candidatos. Salida: tabla por intersección con bloque, ciclo, fases y segundos de
verde (formato de planes horarios de la UOCT).

**Recomienda, no controla:** en Santiago los semáforos los opera la UOCT; no hay API pública para controlarlos.
Funciona como Google Green Light: entrega recomendaciones que los ingenieros de la UOCT evalúan e implementan.

### 5.4 Ramp metering (ALINEA)
`r(k) = r(k−1) + K_R · (o_target − o_out(k))`, con `o_out` = ocupación de la troncal aguas abajo de la rampa,
actualizado cada 30–60 s. Valores iniciales: K_R ≈ 70 veh/h por punto de ocupación, o_target ≈ 0,2 (ajustar).
Override: si la cola de la rampa alcanza la calle local, abrir (no trasladar el taco a El Cortijo).

### 5.5 KPIs (los que pide el track)
Demora media por viaje · largo de cola por calle · viajes completados y pendientes · horas-vehículo totales.
Además: mapa de diferencias por arco (rojo = la fila creció, verde = bajó).

## 6. Evidencia (para pitch y ficha)

| Pieza | Hallazgo | Fuente |
| --- | --- | --- |
| Contexto | Santiago 2025: 52,4% de congestión y 125 h perdidas por conductor en punta | TomTom Traffic Index |
| Costo de la obra | Durante las obras de Vespucio Oriente algunos viajes llegaron a tomar el triple | Chilevisión (2019) |
| Demanda inducida | +10% capacidad → +3–8% tráfico total corto plazo, +8–10% o más largo plazo | California Air Resources Board (2025) |
| Demanda inducida | Km recorridos crecen en proporción a km-pista de autopista (EE.UU.) | Duranton y Turner (2011) |
| Ramp metering | Al apagarlos en Minnesota: +22% tiempo de viaje, −9% volumen, +26% choques | MnDOT |
| Ramp metering | Coordinado en I-80 California: hasta −9% demora, +28% confiabilidad | USDOT ITS |
| Semáforos adaptativos | SCOOT Toronto: −17% demora, −22% detenciones, −8% tiempo de viaje | USDOT ITS |
| Semáforos adaptativos | Green Light: hasta −30% detenciones, −10% emisiones en intersecciones | Google |
| Límite | La ganancia de SCOOT cae a casi cero cerca de la saturación | TRID |
| El Cortijo | Plan Seccional Zona de Remodelación: parte del Parque Conchalí pasa a residencial (viviendas de interés público) → más viajes | MINVU |

## 7. Agentes con Velum Labs

Regla de oro: **el LLM decide comportamiento, SUMO resuelve la física.** Nunca un LLM manejando cada auto.

### 7.1 Agentes de comportamiento
Un agente por grupo origen-destino (persona tipo: "trabajador de Quilicura que va a Huechuraba a las 7:30").
Ante el anuncio de la obra decide: mantener ruta / desviarse / salir antes o después / cambiarse al Metro.
Se traduce a parámetros de SUMO: % de rerouting por grupo, desplazamiento de hora de salida, % de demanda que sale de la red.
Cachear respuestas (mismo prompt + semilla → misma salida) para que la demo sea reproducible.
Presentarlo como escenario de sensibilidad vs. el rerouting estándar de SUMO (no está validado con datos reales).

### 7.2 Agente ingeniero de semáforos
Bucle: propone plan por bloque horario (JSON) → SUMO lo evalúa → recibe KPIs → propone el siguiente.
Combinar con Optuna: el agente siembra candidatos, Optuna refina.

### 7.3 Configuración
- Variables de entorno: `VELUM_API_KEY`, `VELUM_BASE_URL`, `VELUM_MODEL`.
- **Pendiente:** confirmar con los organizadores el endpoint, el formato de la API y los modelos disponibles.
  No asumir el formato: escribir un cliente delgado (`agents/llm_client.py`) para cambiarlo en un solo lugar.

## 8. Stack y estructura del repo

| Capa | Herramienta |
| --- | --- |
| Red vial | OpenStreetMap + osmWebWizard / netconvert; correcciones en netedit |
| Demanda | routeSampler / duarouter; EOD Santiago 2012 + aforos estimados |
| Simulación | Eclipse SUMO + TraCI (Python) |
| Control | ALINEA (Python); Optuna; sumo-rl + Stable-Baselines3 (PPO) solo si sobra tiempo |
| Agentes | LLM vía Velum Labs |
| Índice | pandas / numpy |
| Backend | FastAPI (sirve resultados precalculados) |
| Datos | Supabase (Postgres) o archivos JSON/Parquet locales como respaldo |
| Frontend | Next.js + MapLibre + deck.gl (TripsLayer, mapa de calor) + Recharts |
| Deploy | Vercel (front) + Railway/Fly (backend). La demo de mesa corre local |

```
nudosim/
├── CLAUDE.md
├── sim/
│   ├── net/              # red SUMO (*.net.xml) y correcciones
│   ├── demand/           # rutas y matrices por fase (mes 0, 12, 24)
│   ├── scenarios/        # s0_base … s4_sequence (sumocfg + additional)
│   ├── control/          # alinea.py, signal_plans.py
│   ├── run_experiments.py  # corre escenario × fase × semilla (5 semillas fijas)
│   └── kpis.py           # tripinfo/queue/edgedata → KPIs por arco
├── agents/
│   ├── llm_client.py     # único punto de contacto con Velum
│   ├── behavior.py       # 7.1
│   └── signal_engineer.py  # 7.2
├── index/
│   └── compute_index.py  # interpolación mensual, B(T), mes de equilibrio
├── api/                  # FastAPI
├── web/                  # Next.js
└── data/results/         # salidas precalculadas (FCD, KPIs, curvas, planes)
```

Comandos base: `pip install eclipse-sumo traci optuna pandas fastapi uvicorn` · red: `osmWebWizard.py` o
`netconvert --osm-files map.osm -o sim/net/nudo.net.xml` · correr: `sumo -c sim/scenarios/s0_base/s0.sumocfg`.

## 9. Plan para ~17 horas (sábado 17:30 → domingo ~10:30)

1. **17:30–20:00:** red desde OSM del área (Vespucio Norte entre Panamericana e Independencia + El Cortijo), rampas corregidas, demanda base. s0 corriendo. Preguntar a Patagónica geometría y tiempos de obra.
2. **20:00–23:00:** script de KPIs, s1 (obra + acceso) y s3 (ALINEA). 5 semillas.
3. **23:00–02:00:** `compute_index.py` con curvas y mes de equilibrio. s2 y s4. En paralelo: agentes de comportamiento con Velum.
4. **02:00–06:00:** frontend: mapas lado a lado, mapa de diferencias, curvas acumuladas, tabla de planes. Precalcular todo.
5. **06:00–08:30:** agente ingeniero de semáforos si hay tiempo; si no, pulir sensibilidad de demanda (±20%).
6. **08:30–10:30:** ficha breve (1 página), congelar código, video de respaldo, ensayo de la demo de mesa (3 min).

Roles: Simulación y transporte (Sebastián, Ing. Civil) · Backend, agentes y datos · Frontend y visual · Pitch y ficha (si hay 4º).

## 10. Decisiones abiertas (valor por defecto entre paréntesis)

- [ ] Horizonte del índice (24 meses con selector).
- [ ] Unidad (minutos por viaje en la vista principal; pesos en selector para la concesionaria).
- [ ] Modelar la obra (cerrar pistas en SUMO, una variante por fase).
- [ ] Tiempos reales de implementación del acceso y del ramp metering (preguntar a Patagónica).
- [ ] Valor del tiempo V (precio social del tiempo del Ministerio de Desarrollo Social).
- [ ] Endpoint, formato y modelos de Velum Labs.
- [ ] Hora exacta de cierre de entregas y formato de evaluación (confirmar con la organización).
- [ ] ¿Vale la pena un mini-feature con ElevenLabs para su premio aparte?

## 11. Cómo trabajar en este repo (instrucciones para Claude)

- Prioridad: que la demo funcione de punta a punta antes que cualquier mejora. Primero s0 + s1 + índice + un mapa.
- Todo lo que se muestra en la mesa se **precalcula**; nada se simula en vivo durante la evaluación.
- Reproducibilidad: semillas fijas, configuración versionada, un comando que regenere todos los resultados.
- Comparar siempre con la **misma demanda** entre escenarios.
- Medir a nivel de red, no solo en el cruce.
- No inventar datos reales: todo supuesto va en `sim/assumptions.yaml` y se muestra en la ficha.
- Interfaz en español chileno, sin jerga innecesaria. Unidades siempre explícitas.

## 12. Fuentes

- Hack Infra Futuro: hackinfrafuturo.cl · hackinfrafuturo.cl/programa
- Croma: docs.usecroma.com
- TomTom Traffic Index Chile: tomtom.com/traffic-index/country/chile
- Plan Seccional El Cortijo (MINVU): eae.mma.gob.cl (memoria explicativa)
- Google Green Light en Santiago: blog.google (es-419) y 24horas.cl
- UOCT, Guía ciudadana de gestión de tránsito: transporteinforma.cl
- Solicitar información de tránsito a la UOCT: chileatiende.gob.cl/fichas/23628
- Duranton y Turner (2011), The Fundamental Law of Road Congestion
- California Air Resources Board (2025), Roadway Capacity and Induced Travel
- MnDOT Ramp Meter Study · USDOT ITS Knowledge Resources (2022-b01687, 2024-b01900, 2007-b00385, 2015-b01015)
- Kim y Cassidy, On-Ramp Metering and Commuter Delay (UC Berkeley)
- TRID: SCOOT Adaptive Signal Control over a range of congestion intensities
- Chilevisión: obras en Vespucio Oriente triplican tiempos de viaje (2019)

Doc colaborativo del equipo (versión anterior, con plan de 36 h ya desactualizado): https://claude.ai/artifact/RnwHNi4HCHfhtWpUX2mdsr
