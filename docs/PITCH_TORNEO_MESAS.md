# NudoCero — Guion de Pitch (Fase 1 Torneo por Mesas + Fase 2 Final + Q&A Duro)

> **Evento:** Hack Infra Futuro 2026 · Track 02 (Digital Twins para movilidad urbana · Sponsor: **Patagónica**)  
> **Lema ganador:** **"No elijas una obra, elige una secuencia."**  
> **Fuente de cifras:** 100% calibradas desde el motor CTM real (`backend/data/mock/preset1..3*.json`, `sequence.json`, `sensitivity.json`, `optimize_fallback.json`) + datos verificados cosechados vía **Croma** (`docs/DATOS_VERIFICADOS.md`: MOP 2026, MDSF 2026, Red Movilidad, BCN/Contraloría). **Cero números inventados.**  
> **Regla de oro en Torneo por Mesas (1 vs 1):** Cero slides en la mesa. El juez ve **el gemelo digital vivo desde el segundo 1**, entiende el valor en 3 clics + secuencia, escucha el veredicto y se lleva la certeza de que no hay humo.

---

## 0. Tabla de Cifras Reales Verificadas (Motor CTM · `Seed #42` + Croma)

*(Chuleta rápida para la mesa — 0 discrepancias con el motor real)*

| Escenario / Fase (`2.400 autos/h` + `380 cam/h` · red `16.166 veh/h`) | Demora Prom. | Fila Máx. | Viajes Comp. | Pendientes | Spillback | Payback Vial |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Base (Hoy)** *(idéntica en los 3 presets)* | **51,1 s** | **1.196 m** | **15.304** | **862** | Ref. Caletera | — |
| **Preset 1 · Trampa Clásica** *(Post-Obra sin desacel.)* | **199,4 s** *(+290%)* | **3.173 m** | **14.095** *(-1.209)* | **2.072** | **SÍ (0,91)** | **>60 m (No recupera)** |
| **Preset 2 · Valle de la Muerte** *(Obra 8m 2 pistas sin plan)* | **202,5 s** *(+296%)* | **3.181 m** | **14.156** | **2.011** | **Derrame en obra** | **35,9 meses** |
| **Preset 3 · Obra 1 pista SIN Refuerzo** *(referencia interna)* | **182,3 s** *(+257%)* | **2.758 m** | **14.294** | **1.873** | **Derrame en obra** | **30,1 meses** |
| **Preset 3 · Óptimo NudoCero** *(Obra 8m c/ Plan Refuerzo)* | **59,7 s** *(-67% vs obra)* | **480 m** *(-83%)* | **14.606** | **924** | **Contenido (0,11)** | **0,7 meses** |
| **Preset 3 · Óptimo NudoCero** *(Post-Obra activa)* | **19,6 s** *(-61,6%)* | **433 m** *(-64%)* | **15.595** *(+291)* | **572** *(-34%)* | **NO · CERO (0,0)** | **0,7 meses** |
| **Hallazgo Secuencia · Solo Bahía Camiones** *(sin obra vial)* | **15,2 s** *(-70,3%)* | — | — | — | **NO · CERO** | **0,0 meses (mes 3)** |

### Datos Duros Verificados de Terreno (Croma · `docs/DATOS_VERIFICADOS.md`)
- **El Cortijo / Patagónica:** Av. Américo Vespucio 2680 (Conchalí), expansión **Mall Abierto US$ 25,2M** ingresada en ene 2026; **Metro Los Libertadores (L3) a 333 m** del portón; **11 recorridos Red Movilidad** con **20 buses/h** en caletera oriente (zona de obra) y **54,5 buses/h** en poniente.
- **Vespucio Norte (MOP 2026):** **26,8M transacciones/mes** (`12,4%` pesados), concesión vence en **2033**; Pórtico **P8** (`$653 / $1.306 / $1.960`).
- **Precios Sociales MDSF 2026:** `$3.338 CLP/h-pasajero` · `$12.954 CLP/h-camión` → Beneficio social acceso completo: **`$856M CLP/año`** (`15.701 h-persona/mes` ahorradas).
- **Precedentes Legales Reales:** **Walmart – Autopista Central (DS 133 MOP):** privado pagó **UF 98.483** a la concesionaria y el trámite duró **5 años** (2015–2020); **DS 270 MOP** ~8 meses; **IMIV (DS 30 MTT)** 60 días corridos; **Contraloría `OF144352N26`**: modificar concesión no exige consulta ciudadana obligatoria.
- **Economía CTM Preset 3:** CAPEX **`$2.690M CLP`** + Plan Refuerzo **`$182M CLP`** (`6,8%` del CAPEX) · Horas perdidas en obra caen **`-97,5%`** (`472.598 h → 11.582 h`, vs `563.569 h` en Preset 2) · TAG neto **`+$5,3M/año`** *(vs perder **`-$867M/año`** en Preset 1)* · Cofinanciamiento **`50% Patagónica · 30% Vespucio Norte · 20% IMIV`**.
- **Robustez & Optimizador:** **192 combinaciones** evaluadas (96 mueven el taco y se descartan); veredictos estables en **5 semillas** (`42, 7, 13, 101, 2026`) y **5 niveles de demanda** (`0,8×` a `1,25×`).

---

## 1. Setup Antes de Que Llegue el Juez (30 segundos)

- Navegador a pantalla completa (`F11`) en NudoCero con **Vista `Split A/B`** encendida, **`FASTAPI LIVE`** en verde y reproducción en **`2x`**.
- Zoom del navegador al **100%** (se ven sin scroll los **3 Presets**, ambos mapas, barra `MISMA DEMANDA` y los **4 KPIs**). Tecla **`G`** disponible para abrir/ocultar nuestra chuleta discreta (`DemoGuideOverlay`).
- Volumen del notebook al **85%** (probado con ruido de salón).
- **Roles en la mesa:**
  - **Integrante 3 (Narrador):** Mira a los ojos al juez, lleva el ritmo y remata con secuencia y terreno real.
  - **Nahum (Copiloto de clics):** Ejecuta cada clic exacto al ritmo del narrador.
  - **Seba (Respaldo técnico):** Entra de inmediato ante preguntas de CTM, 192 combinaciones, sensibilidad o fuentes Croma.

---

## 2. Guion Cronometrado — Fase 1: Torneo por Mesas (110 segundos exactos)

> **Duración total:** `1:50` (110 segundos). Deja tiempo limpio para 1 prueba en vivo pedida por el juez.

### `[0:00 – 0:15]` (15s) · El Gancho, Misma Demanda y Realidad Local
- **En pantalla:** Vista Split A/B corriendo (`ESCENARIO BASE · HOY`: **51,1 s** demora, **1.196 m** fila en Caletera, **15.304** completados, **862** pendientes). Señalar `SEED #42` y `MISMA DEMANDA`.
- **Qué decimos:**
  > *"En El Cortijo con Vespucio Norte —a **333 metros de Metro Los Libertadores**, con **20 buses Red por hora** en la zona de obra y un **Mall Abierto de US$ 25,2M** en trámite— la pregunta de Patagónica es concreta: **¿un nuevo acceso alivia el nudo o solo mueve el taco?**  
  > **NudoCero** es un gemelo digital físico determinista con **exactamente la misma demanda (`2.400 autos/h` + `380 camiones/h`, semilla `#42`)** que audita **spillback**, **construcción** y **secuencia**."*

### `[0:15 – 0:38]` (23s) · CLIC 1 → `PRESET 1 · TRAMPA CLÁSICA` (Trampa Spillback)
- **Acción (Nahum):** Clic en el botón rojo **`PRESET 1 · TRAMPA CLÁSICA`**. Salta a `Post-Obra` + `Anti-Spillback`. Señalar banner rojo **`SÍ · DERRAME DETECTADO (0,91)`** y los 4 corredores.
- **Qué decimos:**
  > *"Mira la trampa clásica: abrimos un acceso directo desde Vespucio Norte **sin pista de desaceleración**. En tu puerta se ve genial: El Cortijo y Caletera bajan **-99%**.  
  > Pero mira la auditoría de los 4 corredores: el frenazo devuelve **`3.173 metros` de cola** a **Vespucio Norte Troncal** (`25 s` a **`290 s`**) y golpea Ruta 5. La red empeora **`+290%`** (`51 s` a **`199 s`**), se pierden **1.209 viajes/hora**, el Payback **no recupera nunca (`>60 meses`)** y Vespucio Norte pierde **`$867M CLP/año`** en TAG."*

### `[0:38 – 1:00]` (22s) · CLIC 2 → `PRESET 2 · VALLE DE LA MUERTE` (Obra Diurna 35,9m)
- **Acción (Nahum):** Clic en el botón ámbar **`PRESET 2 · VALLE DE LA MUERTE`**. Cambia a `En Obra (Sin Refuerzo)` + `Obra & Payback`. Señalar el mapa derecho en rojo y la curva del **Valle de la Muerte**.
- **Qué decimos:**
  > *"Bien, agreguemos pista de desaceleración, semáforos y bahía. Post-obra la demora cae **`-61,6%`** (`19,6 s`) con **cero spillback**.  
  > **Pero nadie modela los 8 meses de obra.** Con 2 pistas cerradas de día, la demora salta a **`202,5 s`**, la fila llega a **`3.181 m`** —afectando 20 buses Red/h— y destruyes **`563.569 horas-persona`**. La ciudad entra en el Valle de la Muerte y tarda **`35,9 meses`** (3 años) solo en pagar el taco que creaste construyendo."*

### `[1:00 – 1:32]` (32s) · CLIC 3 → `PRESET 3 · ÓPTIMO NUDOCERO (0,7m)` + Secuencia & Terreno Real
- **Acción (Nahum):**
  1. Clic en el botón verde **`PRESET 3 · ÓPTIMO NUDOCERO`** → señalar el salto de Payback de **`30,1 meses` sin refuerzo** (y `35,9m` con 2 pistas) a **`0,7 meses`** con Plan de Refuerzo (`$182M`, `6,8%` del CAPEX).
  2. Clic rápido en **`Post-Obra`** (`NO · CERO SPILLBACK`, `19,6 s`) y en **`En Terreno`** (permisos Croma + precedente real **Walmart DS 133** + cofinanciamiento **50/30/20**).
- **Qué decimos:**
  > *"Con el **Óptimo NudoCero**, invertir solo **`$182M`** (`6,8%` del CAPEX de `$2.690M`) en faena nocturna, 1 pista, desvío y **35% de camiones fuera de punta** baja la fila en obra **`-83%`** (`480 m`), salva **`461 mil horas-persona`** y desploma el Payback de **`30,1` a `0,7 meses`** —en menos de 3 semanas de operación recuperas toda la obra— con **`$856M CLP/año`** de beneficio social (precios **MDSF 2026**).  
  > Y nuestro optimizador de **192 combinaciones** descubrió algo aún más poderoso: **'No elijas una obra, elige una secuencia.'** El precedente real de **Walmart en Autopista Central (DS 133, UF 98.483)** tardó 5 años en permisos MOP; pero implementar **Solo la Bahía de Camiones (`$260M`) primero**, sin obra vial, ya baja la demora de **`51,1 s` a `15,2 s` (`-70,3%`)** desde el mes 3 y rinde **`791.540 horas`** a 60 meses —mientras tramitas el enlace definitivo."*

### `[1:32 – 1:50]` (18s) · Remate: Voz Ejecutiva (ElevenLabs) + Ficha Breve PDF
- **Acción (Nahum):**
  1. Clic en **`Veredicto Voz (15s)`** (dejar sonar 8–10s).
  2. Clic en **`Ficha Breve`** para mostrar el documento reproducible con hash y tabla de 4 fases listo para `Imprimir / PDF` en papel blanco.
- **Qué decimos:**
  > *"Todo es estable en **5 semillas y 5 niveles de demanda**, distingue datos verificados vía **Croma** de supuestos editables, y se exporta en una **Ficha Breve PDF** con veredicto narrado lista para el lunes..."*  
  > *(Suena la voz mientras se ve la Ficha).*  
  > *"¿Qué escenario te gustaría probar en vivo ahora? Podemos activar **+25% Mall Abierto** o correr el optimizador de 192 combinaciones."*

---

### Jugadas Rápidas de 5 Segundos si el Juez Pide Probar en Vivo

| Si el juez dice... | Clic inmediato (Nahum) | Qué demostrar (cifras reales) |
| :--- | :--- | :--- |
| *"¿Y si abre el mall de US$ 25,2M?"* | `Anti-Spillback` → checkbox **`+25% Mall Abierto`** | En `1,25×`, Base salta a `267 s`; Preset 1 colapsa a `469 s`; Preset 3 baja a `207 s` (`-22,5%`, `moved: false`, Payback `0,0m`). |
| *"¿Cómo sé que no depende de la semilla?"* | Mostrar tabla de sensibilidad / explicar 5 semillas | Probado en `seed 42, 7, 13, 101, 2026`: Preset 1 siempre mueve taco; Preset 2 payback `34,2–35,9m`; Preset 3 payback **`0,3–1,3m`**. |
| *"Pruébame algo en español"* | `IA Copilot` → escribir en **What-If** (Mistral) | Traduce texto → JSON estricto → recalcula el CTM real en milisegundos. |
| *"¿Cuál es la mejor combinación?"* | `IA Copilot` → **`Buscar Óptimo Anti-Spillback & Obra`** | Evalúa **192 combinaciones** (descarta 96 por spillback) y propone **Solo Bahía (`15,2 s`, `$260M`)** como Fase 1 inmediata. |

---

## 3. Estructura de 5 Slides — Fase 2: Final en Escenario (3:30–4:00 min)

*(Ver detalle completo listo para copiar a Google Slides / Gamma / Figma en [`docs/SLIDES_FINAL_ESCENARIO.md`](SLIDES_FINAL_ESCENARIO.md))*

| Slide | Tiempo | Título en Pantalla | Cifras Reales Clave |
| :---: | :---: | :--- | :--- |
| **1** | `0:30` | **El Cortijo × Vespucio Norte: ¿Alivio real o taco prestado?** | Base `51,1 s` · `1.196 m` fila · `862` pendientes · `20 buses Red/h` · Metro L3 a `333 m` · Mall `US$ 25,2M`. |
| **2** | `0:35` | **Dos puntos ciegos: Trampa Spillback y Valle de la Muerte** | Preset 1: acceso `-99,9%` pero Vespucio `3.173 m` (`+290%` red, `>60m`) · Preset 2: obra 8m `202,5 s`, `563.569 h`, Payback `35,9m`. |
| **3** | `1:30` | **DEMO EN VIVO — 3 Presets + Secuencia NudoCero** | Preset 1 (`>60m`) → Preset 2 (`35,9m`) → Preset 3 (`0,7m`, obra `480 m`, post `19,6 s`) + **192 combinaciones**: *Solo Bahía* `51,1s → 15,2s` sin obra vial. |
| **4** | `0:40` | **Terreno real Chile: Datos Croma, MDSF 2026 y DS 133 Walmart** | CAPEX `$2.690M` + Refuerzo `$182M` (`6,8%`) · Beneficio `$856M/año` (MDSF 2026) · Precedente **Walmart DS 133 (UF 98.483, 5 años)** · `OF144352N26` · Cofinanciamiento `50/30/20`. |
| **5** | `0:25` | **No elijas una obra, elige una secuencia** | A 60 meses: Todo junto `596.525 h` (mes 11) vs Secuencia NudoCero `645.260 h` (mes 3) vs Solo Bahía `791.540 h` (mes 3) + Ficha Breve PDF. |

---

## 4. Respuestas a las 7 Preguntas Más Duras del Jurado (Q&A)

### 1. *"¿Esto es un modelo físico real o son números inventados por una IA / LLM?"*
> **Respuesta directa:** *"Es **100% simulación física determinista (Cell Transmission Model / CTM)** en Python/NumPy sobre el grafo real de OpenStreetMap, con autos (`1,0 PCE`), camiones (`2,8 PCE`), **20 buses Red/h** en la caletera y derrame físico aguas arriba (`spillback`). Validamos estabilidad en **5 semillas** (`42, 7, 13, 101, 2026`) y **5 niveles de demanda** (`0,8×` a `1,25×`): los veredictos nunca cambian. Los LLMs solo asisten en la interfaz: **Mistral** convierte What-If a JSON y redacta la ficha, **Croma** cosecha fuentes oficiales chilenas verificables y **Velum** explora combinaciones contra el CTM real."*

### 2. *"Si desplazan 35% de camiones fuera de hora punta en obra, ¿no están haciendo trampa cambiando la demanda?"*
> **Respuesta directa:** *"La demanda diaria total de El Cortijo es **exactamente la misma** (`2.400 autos/h` y `380 camiones/h` en punta en la comparación Base vs Post-Obra). Solo durante los 8 meses de obra reforzada modelamos una medida operacional real: ventanas tempranas con operadores de bodegas pagadas dentro de los `$182M` del Plan de Refuerzo. Y ojo: nuestro hallazgo más fuerte (**Solo Bahía Interna de Camiones**, `51,1 s → 15,2 s`) logra **`-70,3%` de demora con `0%` de desplazamiento de camiones** y sin cerrar pistas."*

### 3. *"¿Por qué la concesionaria (Vespucio Norte) cofinanciaría un acceso si el beneficiado es Patagónica?"*
> **Respuesta directa:** *"Primero, somos totalmente transparentes con los números MOP 2026: con una concesión que factura **273.114 UF/mes** y vence en **2033**, el incentivo real de Vespucio Norte no es hacerse rico con `+$5,3M/año` de TAG extra —es **evitar perder `-$867M/año` en TAG y niveles de servicio** si se construye un acceso sin pista de desaceleración (Preset 1). Segundo, citamos el precedente real del **Decreto 133 MOP (Walmart – Autopista Central)**, donde el privado financió **UF 98.483** a la concesionaria. Con NudoCero, Patagónica entra a la mesa con evidencia para repartir costos (**50% Patagónica · 30% Concesionaria · 20% IMIV**), o partir de inmediato con la **Bahía interna de `$260M`** sin esperar a la concesionaria."*

### 4. *"¿Cómo calibraron esto en 24 horas sin datos privados de pórticos ni aforos UOCT?"*
> **Respuesta directa:** *"Separamos quirúrgicamente **datos 100% verificados vía Croma** —tarifas TAG MOP 2026 (`$653/$1.306/$1.960`), `12,4%` vehículos pesados en VNE, precios sociales **MDSF 2026** (`$3.338/h-pax` y `$12.954/h-camión`), **20 buses/h** Red Movilidad en paradero PB503 y Metro a **333 m**— de nuestros **supuestos de aforo y CAPEX**, que declaramos abiertamente en `docs/DATOS_VERIFICADOS.md` y están desacoplados en YAML. Si el lunes Patagónica o UOCT entregan aforos reales, se reemplaza la entrada y el CTM recalibra en segundos."*

### 5. *"Un convenio MOP (DS 900) tarda años —ustedes mismos citan el caso Walmart (5 años). ¿De qué sirve optimizar 8 meses de obra?"*
> **Respuesta directa:** *"Justamente por eso nació nuestro lema: **'No elijas una obra, elige una secuencia.'** El precedente real de **Walmart (DS 133, 2015–2020)** demuestra que esperar el convenio MOP puede tomar 5 años (y un IMIV DS 30 toma 60 días por iteración, aunque Contraloría `OF144352N26` confirma que no requiere consulta ciudadana). Nuestro modelo prueba que ejecutar **Solo la Bahía de Camiones (`$260M`) en los meses 1–2** reduce la demora de **`51,1 s` a `15,2 s`** desde el mes 3 (acumulando **`791.540 h`** a 60 meses) y, cuando sí toque construir el acceso definitivo, hace que la obra baje a **`38,0 s`** —¡mejor que hoy!— con un Payback de **`0,7 meses`**."*

### 6. *"¿Qué pasa cuando Patagónica abra su Mall Abierto de US$ 25,2M y suba la demanda 25%?"*
> **Respuesta directa:** *"Ya lo corrimos en nuestra matriz de sensibilidad (`1,25×`) y lo puedes activar ahora mismo con un clic. Con `+25%` de demanda, el escenario Base explota a **`266,8 s`** y el acceso sin desaceleración colapsa a **`469,1 s`** con derrame masivo. El diseño completo con refuerzo contiene la demora en **`206,8 s` (`-22,5%`, cero spillback, Payback `0,0 meses`)**, demostrando que la secuencia **Bahía primero + Acceso completo después** es imprescindible para absorber el mall."*

### 7. *"¿Esto solo sirve para El Cortijo o escala a otros nudos de Chile?"*
> **Respuesta directa:** *"El motor CTM, el optimizador de **192 combinaciones**, la curva de **secuencia a 60 meses** y el cosechador **Croma** son completamente agnósticos al lugar: consumen un grafo OSM + matriz de demanda + precios sociales MDSF 2026. Cualquier inmobiliaria industrial, concesionaria MOP, municipio o consultora IMIV puede cargar otro nudo de Santiago o regiones y recibir en segundos la misma auditoría Anti-Spillback, plan de secuencia y Ficha Breve reproducible."*
