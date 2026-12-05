# NudoCero — Guion de Pitch (Fase 1 Torneo por Mesas + Fase 2 Final + Q&A Duro)

> **Evento:** Hack Infra Futuro 2026 · Track 02 (Digital Twins para movilidad urbana · Sponsor: **Patagónica**)  
> **Caso:** Centro de Empresas El Cortijo × Autopista Vespucio Norte / Enlace Ruta 5 Norte (Conchalí)  
> **Fuente de cifras:** 100% reales del motor físico CTM de Seba (`backend/data/mock/preset1..3*.json`, `seed #42`, demanda fija `2.400 autos/h` + `380 camiones/h` El Cortijo sobre red de ~`16.431 veh/h`). **Cero números inventados.**  
> **Regla de oro en Torneo por Mesas (1 vs 1):** Cero slides en la mesa. El juez ve **el gemelo digital vivo desde el segundo 1**, entiende el valor en 3 clics, escucha el veredicto y se lleva la certeza de que no hay humo.

---

## 0. Tabla de Cifras Reales Verificadas (Motor CTM · `Seed #42`)

*(Chuleta rápida para tener a la vista en la mesa — todos los valores redondeados desde los JSON oficiales del backend CTM)*

| Escenario / Fase | Demora Prom. | Fila Máx. | Viajes Comp. | Pendientes | Spillback | Payback Vial |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Base (Hoy)** *(idéntica en los 3 presets)* | **45 s** | **1.196 m** | **15.604** | **827** | Ref. Caletera | — |
| **Preset 1 · Trampa Clásica** *(Post-Obra sin desacel.)* | **193 s** *(+330%)* | **2.912 m** | **14.370** *(-1.234)* | **2.062** | **SÍ (0,80)** | **>60 m (No recupera)** |
| **Preset 2 · Valle de la Muerte** *(En Obra 8m sin plan)* | **174 s** *(+286%)* | **2.758 m** | **14.591** | **1.840** | **Derrame en obra** | **33,1 meses** |
| **Preset 3 · Óptimo NudoCero** *(En Obra 8m c/ Refuerzo)* | **63 s** *(-64% vs obra)* | **495 m** *(-82%)* | **14.937** | **973** | **Contenido (0,0)** | **4,6 meses** |
| **Preset 3 · Óptimo NudoCero** *(Post-Obra activa)* | **14 s** *(-69% vs hoy)* | **242 m** *(-80%)* | **15.919** *(+315)* | **512** *(-38%)* | **NO · CERO (0,0)** | **4,6 meses** |

- **Economía real CTM (Preset 3 Óptimo):** CAPEX **$2.690M CLP** · Plan de Refuerzo **$182M CLP** *(solo 6,8% del CAPEX)* · Horas perdidas en 8m de obra caen **-86%** (**401.393 h → 55.870 h**, ahorrando **345.522 h-persona**) · Ahorro post-obra **12.134 h-persona/mes** · Beneficio social **$1.088M CLP/año** · Impacto TAG Vespucio Norte **+$48M CLP/año** *(vs **-$1.020M CLP/año** si construyes el Preset 1 sin pista de desaceleración)* · Cofinanciamiento sugerido **50% Patagónica · 30% Vespucio Norte · 20% IMIV**.

---

## 1. Setup Antes de Que Llegue el Juez (30 segundos)

- Navegador a pantalla completa (`F11`) en NudoCero con **Vista `Split A/B`** encendida, **`FASTAPI LIVE`** en verde y reproducción en **`2x`**.
- Zoom del navegador al **100%** (se deben ver sin scroll los **3 Presets**, ambos mapas, barra `MISMA DEMANDA` y los **4 KPIs**).
- Volumen del notebook al **85%** (probado con el ruido del salón).
- **Roles en la mesa:**
  - **Integrante 3 (Narrador):** Mira a los ojos al juez, lleva el ritmo y cierra con negocio/terreno.
  - **Nahum (Copiloto de clics):** Hace los clics exactos al ritmo del narrador para que nunca haya pausas mirando el mouse.
  - **Seba (Respaldo técnico):** Entra de inmediato si el juez dispara preguntas de física CTM, spillback, semilla o arquitectura.

---

## 2. Guion Cronometrado — Fase 1: Torneo por Mesas (110 segundos exactos)

> **Duración total:** `1:50` (110 segundos). Deja tiempo limpio para 1 interacción en vivo pedida por el juez.

### `[0:00 – 0:15]` (15s) · El Gancho y la Garantía de Misma Demanda
- **En pantalla:** Vista Split A/B corriendo (Izquierda: `ESCENARIO BASE · HOY` con **45 s** demora y **1.196 m** de fila en Caletera / Derecha: propuesta). Señalar arriba `SEED #42` + hash y abajo `MISMA DEMANDA`.
- **Qué decimos:**
  > *"El desafío de Patagónica sobre El Cortijo y Vespucio Norte es brutalmente concreto: **¿un nuevo acceso alivia el nudo o solo mueve el taco a otra calle?**  
  > Construimos **NudoCero**: un gemelo digital físico determinista —**misma demanda (`2.400 autos/h` y `380 camiones/h`), misma semilla `#42`**— que además de medir el después, audita el **derrame (spillback)** y los **meses de obra**."*

### `[0:15 – 0:40]` (25s) · CLIC 1 → `PRESET 1 · TRAMPA CLÁSICA` (Trampa Spillback)
- **Acción (Nahum):** Clic en el botón rojo **`PRESET 1 · TRAMPA CLÁSICA (Acceso Directo Simple)`**. La UI salta a `Post-Obra` y pestaña `Anti-Spillback`. Señalar banner rojo `SÍ · DERRAME DETECTADO` y los 4 corredores.
- **Qué decimos:**
  > *"Mira la trampa clásica que se aprueba en papel: abrimos un acceso directo desde Vespucio Norte a El Cortijo **sin pista de desaceleración** ni bahía de camiones.  
  > En tu puerta se ve espectacular: Acceso El Cortijo y Caletera bajan **-99%**. Pero mira la auditoría de los 4 corredores: el frenazo devuelve casi **3 kilómetros de cola (`2.912 m`)** a **Vespucio Norte Troncal** (de `16 s` a **`275 s`**) y colapsa el **Enlace Ruta 5**. La red global empeora **4×** (`45 s` a **`193 s`**), se pierden **1.234 viajes/hora**, el Payback **no recupera nunca (`>60 meses`)** y Vespucio Norte pierde **`$1.020M CLP/año` en TAG**. Moviste el taco a la autopista."*

### `[0:40 – 1:05]` (25s) · CLIC 2 → `PRESET 2 · VALLE DE LA MUERTE` (Obra Diurna Sin Plan)
- **Acción (Nahum):** Clic en el botón ámbar **`PRESET 2 · VALLE DE LA MUERTE (Buen Diseño pero Sin Plan en Obra)`**. La UI cambia sola a `En Obra (Sin Refuerzo)` y pestaña `Obra & Payback`. Señalar el mapa derecho congestionado y la curva roja cayendo en negativo.
- **Qué decimos:**
  > *"Corrijamos el diseño con pista de desaceleración, semáforos adaptativos y bahía de camiones. Post-obra queda impecable: la demora cae **-69%** (`45 s` a **`14 s`**) con cero spillback.  
  > **Pero nadie modela los 8 meses de construcción.** Cerrando 2 pistas de día sin plan, la demora sube casi **4×** (`174 s`), la fila llega a **`2.758 m`** y destruyes **`401.393 horas-persona`** en faena. Aunque post-obra ahorres `12.134 h/mes`, entras en el **Valle de la Muerte**: la ciudad tarda **`33,1 meses`** —casi 3 años— solo en pagar el taco que creaste construyendo."*

### `[1:05 – 1:32]` (27s) · CLIC 3 → `PRESET 3 · ÓPTIMO NUDOCERO` + Terreno y Concesión
- **Acción (Nahum):**
  1. Clic en el botón verde **`PRESET 3 · ÓPTIMO NUDOCERO`** → mostrar en `Obra & Payback` cómo la curva verde recorta el valle y el **Payback cae de `33,1` a `4,6 meses`**.
  2. Clic rápido en fase **`Post-Obra`** + pestaña **`Anti-Spillback`** (2s para mostrar banner verde **`NO · CERO SPILLBACK`** y `-69%` demora).
  3. Clic rápido en pestaña **`En Terreno`** (mostrar barra `50% / 30% / 20%`, tarifas TAG P8 reales y permisos Croma).
- **Qué decimos:**
  > *"Con el **Óptimo NudoCero** invertimos solo **`$182M CLP`** —el **6,8%** del CAPEX de `$2.690M`— en un **Plan de Refuerzo**: faena nocturna, 1 sola pista cerrada, desvío temporal, semáforos de contingencia y **35% de camiones fuera de punta** (misma demanda diaria).  
  > La fila en obra cae **-82%** (`2.758 m` a **`495 m`**), salvamos **`345.522 horas-persona`** y el **Payback Vial se desploma de `33,1` a `4,6 meses`** —**7 veces más rápido**— con **cero spillback** post-obra (`-69%` demora, `+315` viajes completados/h).  
  > En terreno cerramos el trato: genera **`$1.088M CLP/año`** en beneficio social y **`+$48M CLP/año`** en TAG en Pórtico P8, justificando un cofinanciamiento **50% Patagónica, 30% Vespucio Norte y 20% mitigación IMIV** con sus permisos chilenos citados."*

### `[1:32 – 1:50]` (18s) · Remate: Voz Ejecutiva (ElevenLabs) + Ficha Breve PDF
- **Acción (Nahum):**
  1. Clic en **`Veredicto Voz (15s)`** (dejar sonar 8–10 segundos del veredicto narrado mientras se abre la Ficha).
  2. Clic en **`Ficha Breve`** para mostrar el documento ejecutivo reproducible con hash, tabla de las 4 fases, costos y permisos listo para `Imprimir / PDF` en papel blanco.
- **Qué decimos (introduciendo la voz y cerrando al 1:48):**
  > *"Cada simulación corre en milisegundos, es 100% reproducible con su hash de auditoría y sale en una **Ficha Breve imprimible** lista para el lunes en directorio..."*  
  > *(Suena el veredicto de voz mientras se muestra la Ficha Breve en pantalla).*  
  > *"¿Qué escenario te gustaría probar en vivo ahora? Podemos subir la demanda +25% por el mall abierto o escribirle un What-If en español."*

---

### Jugadas Rápidas de 5 Segundos si el Juez Pide Probar en Vivo

| Si el juez dice... | Clic inmediato (Nahum) | Qué demostrar |
| :--- | :--- | :--- |
| *"¿Y si abre el mall de Patagónica?"* | Pestaña `Anti-Spillback` → marcar checkbox **`Simular demanda futura (+25% Mall Abierto)`** | La demanda sube 25% y los 4 KPIs + auditoría por corredor recalculan al instante. |
| *"¿Qué pasa si solo muevo 20% de camiones?"* | Pestaña `Obra & Payback` → mover slider **`Camiones Fuera Punta`** a `20%` | La curva del Valle de la Muerte y los meses de Payback se actualizan en tiempo real. |
| *"Pruébame algo que yo te pida"* | Pestaña `IA Copilot` → escribir la frase del juez en **What-If** (o clic en un chip) | Traduce español → JSON validado → simula de nuevo con la misma semilla `#42`. |
| *"¿Cómo sé que es la mejor combinación?"* | Pestaña `IA Copilot` → clic en **`Buscar Óptimo Anti-Spillback & Obra`** | Evalúa combinaciones contra el simulador real y entrega la frontera de Pareto (incluyendo alternativa *Cero Hormigón*). |

---

## 3. Estructura de 5 Slides — Fase 2: Final en Escenario (3 a 4 minutos)

> **Regla de escenario:** Máximo 15–20 palabras por slide, números gigantes del motor CTM y **demo en vivo real en el Slide 3**. Nunca leer párrafos de la pantalla.

| Slide | Tiempo | Título en Pantalla | Visual Principal | Mensaje Exacto del Presentador |
| :---: | :---: | :--- | :--- | :--- |
| **1** | `0:30` | **El Cortijo × Vespucio Norte: ¿Alivio real o taco prestado?** | Mapa satelital limpio del nudo (El Cortijo, Pórtico P8, Nudo Quilicura, Metro Los Libertadores) + cifras base reales: **1.196 m** de fila hoy en Caletera + **380 camiones/h** + expansión mall abierto ~US$25M. | Plantear el dolor real del sponsor y la pregunta central del Track 02: aliviar la puerta de El Cortijo es fácil; hacerlo **sin empujar 3 km de cola a Vespucio Norte ni paralizar el sector 8 meses en obra** es el verdadero problema. |
| **2** | `0:35` | **Dos puntos ciegos de la ingeniería vial tradicional** | Diagrama simple de 2 columnas con cifras CTM: **(1) Trampa Spillback** (`-99%` en acceso, pero `+1.668%` y `2.912 m` en Vespucio Troncal) + **(2) Valle de la Muerte** (`401.393 h` perdidas en 8m de obra = `33,1 meses` de Payback). | Explicar nuestra innovación (Creatividad 25%): nadie modela el ciclo de vida completo en **4 estados con exactamente la misma demanda** (`Base → Obra Sin Plan → Obra Reforzada → Post-Obra`). |
| **3** | `1:30` | **DEMO EN VIVO — 3 clics en NudoCero** | **Cambiar de slides a la app en vivo** (Split A/B). Secuencia exacta: Preset 1 (rojo, `2.912 m` derrame, `>60 meses`) → Preset 2 (`33,1 meses` payback) → Preset 3 (`4,6 meses` payback, `-69%` demora, cero spillback) + Ficha Breve. | Probar Funcionalidad (25%) y Complejidad Técnica (15%): motor CTM determinista en milisegundos, semilla `#42` auditable y cero humo. |
| **4** | `0:40` | **Viabilidad en terreno: $182M salvan 345.522 horas y destraban el trato** | Barra apilada **50% Patagónica · 30% Vespucio Norte · 20% IMIV** + tarjetas con cifras CTM: CAPEX `$2.690M`, Refuerzo `$182M` (`6,8%`), Beneficio Social `$1.088M/año`, TAG `+$48M/año` *(vs `-$1.020M/año` sin pista)* y permisos reales (IMIV Ley 20.958 · DS 900 MOP · UOCT). | Responder "Piensa en terreno": NudoCero no es solo un simulador, es una **mesa de negociación cuantificada** que alinea incentivos entre inmobiliaria, concesionaria y Estado. |
| **5** | `0:25` | **NudoCero: Del Cortijo a toda la red urbana de Chile** | Captura nítida de la **Ficha Breve PDF** en papel blanco + 3 tarjetas de escalamiento (Polos logísticos / Enlaces concesionados / Obras IMIV y MOP). | Cierre de Impacto (35%): hoy resuelve El Cortijo recortando el Payback Vial **7 veces** (`33,1 → 4,6 meses`) con una ficha lista para directorio el lunes; mañana audita cualquier obra urbana antes de poner el primer cono. |

---

## 4. Respuestas a las 7 Preguntas Más Duras del Jurado (Q&A)

### 1. *"¿Esto es un modelo de tráfico real o son números inventados por una IA / LLM?"*
> **Respuesta directa:** *"Es **100% simulación física determinista (Cell Transmission Model / CTM)**, cero números inventados por LLM. El motor en Python/NumPy corre sobre el grafo georreferenciado de El Cortijo y Vespucio Norte con autos (`1,0 PCE`) y camiones (`2,8 PCE`), capacidad por celda y acoplamiento físico de derrame (`spillback`): cuando el arco destino se llena, bloquea la descarga del arco anterior —por eso en el Preset 1 la cola retrocede exactamente `2.912 m` hacia Vespucio Troncal y `656 m` al Enlace Ruta 5. Misma semilla (`#42`) produce siempre el mismo hash. Los LLMs solo asisten arriba: **Mistral** traduce español a JSON y redacta la ficha, **Velum** busca combinaciones contra el simulador real, y **Croma/Firecrawl** traen normativa y tarifas reales."*

### 2. *"Si desplazan 35% de camiones fuera de hora punta en obra, ¿no están haciendo trampa cambiando la demanda?"*
> **Respuesta directa:** *"Excelente pregunta —por eso lo separamos con total transparencia: **la demanda diaria total de El Cortijo es exactamente la misma**; no desaparece ni un camión. En la comparación permanente (`Base` vs `Post-Obra`) corren exactamente los mismos `2.400 autos/h` y `380 camiones/h` en punta (más el flujo pasante de Vespucio Norte, ~`16.431 veh/h` totales en la red). Solo durante los **8 meses transitorios de obra reforzada** modelamos una medida operacional real: pactar ventanas de recepción temprana (ej. 05:30–07:00 AM) con operadores logísticos de Patagónica, cuyo costo está pagado dentro de los **`$182M CLP`** del Plan de Refuerzo. Si quieres verlo con `0%` de desplazamiento, bajamos el slider ahora mismo en vivo."*

### 3. *"¿Por qué la concesionaria (Vespucio Norte) cofinanciaría un acceso si el beneficiado es Patagónica?"*
> **Respuesta directa:** *"Por un número brutal que sale directo de nuestro motor: si Patagónica construye un acceso mal diseñado sin pista de desaceleración (Preset 1), el derrame sobre la troncal le hace perder a Vespucio Norte **`$1.020M CLP/año`** en flujo TAG y hunde la velocidad de la autopista en hora punta. En cambio, con el diseño completo anti-spillback (Preset 3), la red procesa **`+315 viajes completados/hora`** y la concesionaria captura **`+$48M CLP/año`** en flujo pagado adicional en el Pórtico P8 (`$653` a `$1.959` por pasada) mientras protege su nivel de servicio. Por eso proponemos un reparto realista: **50% Patagónica, 30% Vespucio Norte y 20% mitigación IMIV**."*

### 4. *"¿Cómo calibraron esto en 24 horas sin acceso a datos privados de pórticos ni conteos de terreno?"*
> **Respuesta directa:** *"Usamos la geometría vial real de OpenStreetMap sobre Av. Américo Vespucio 2680, tarifas TAG oficiales de Vespucio Norte (P8/P13/P15), obras vigentes de la Zona Norte (Nudo Quilicura / Túnel Lo Ruiz) y parámetros estándar de ingeniería de transporte en Chile (PCE de camiones, tasa de descarga por pista, valor social del tiempo MDS). Y lo más importante: **la matriz de demanda y las velocidades base están 100% desacopladas**. El lunes, si Patagónica o Vespucio Norte entregan un CSV de conteos de pórtico o espiras UOCT, se reemplaza la entrada y el CTM recalibra en segundos sin tocar el código."*

### 5. *"Un convenio MOP (DS 900) y un IMIV tardan 12 a 18 meses; ¿de qué sirve ahorrar meses de construcción?"*
> **Respuesta directa:** *"Sirve en dos frentes. Primero, distinguimos permisos de **faena** (ocupación de calzada y contingencia UOCT, 1–3 meses) de permisos de **operación** (IMIV Ley 20.958 y convenio DS 900 MOP, 6–18 meses), y el optimizador incluye una alternativa **'Cero Hormigón'** implementable rápido mientras corre el convenio MOP. Segundo, el motivo #1 por el que un IMIV o un enlace MOP se traba en observaciones es no probar que **evitas spillback en la autopista y mitigas la faena**: invertir `$182M` en refuerzo ahorra **`345.522 horas-persona`** y baja el Payback Vial de **`33,1` a `4,6 meses`**, entregando desde el día 1 la evidencia técnica reproducible que destraba el permiso."*

### 6. *"¿Qué pasa si Patagónica abre el nuevo mall y el tráfico sube 25%? ¿Tu solución se vuelve a colapsar?"*
> **Respuesta directa:** *"No tenemos que adivinarlo: probémoslo ahora."* *(Marcar el checkbox `Simular demanda futura (+25% Mall Abierto)` en vivo).* *"El motor CTM recalcula toda la red con +25% de flujo bajo las mismas leyes físicas y muestra al instante si el diseño resiste sin spillback o si exige ampliar bahía interna / ajustar planes semafóricos UOCT antes de invertir US$25M."*

### 7. *"¿Esto es un juguete hecho a medida para El Cortijo o puede escalar a otros proyectos?"*
> **Respuesta directa:** *"El Cortijo es nuestro caso estrella precargado por el Track 02 de Patagónica, pero el motor CTM es **agnóstico al lugar**: consume un JSON estándar de red vial (`arcos`, `pistas`, `largos`, `velocidades`, `zonas en obra`) + matriz de demanda + costos/tarifas. Cualquier inmobiliaria industrial, concesionaria, municipio o consultora de IMIV puede cargar otro nudo de Santiago o regiones (Vespucio Sur, Acceso Sur, corredor de buses) y obtener en segundos la misma auditoría Anti-Spillback, curva Valle de la Muerte y Ficha Breve reproducible."*
