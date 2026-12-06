# NudoCero — Guion Pairwise de Torneo por Mesas (Platanus Hack Style)

> **Evento:** Hack Infra Futuro 2026 · Track 02 (Digital Twins · Sponsor: **Patagónica**) · Deploy público: `https://nudocero.vercel.app`  
> **Lema ganador:** **"No elijas una obra, elige una secuencia."**  
> **Reglas Pairwise Table Judging (1 vs 1):**  
> 1. **Segundo 0 directo al dolor real** (cero presentación de relleno, cero slides en la mesa).  
> 2. **Regla de los 3 segundos:** el juez ve el veredicto y el mapa vivo antes de que termines la primera frase.  
> 3. **Un solo arco imparable de 3 clics (`1` → `2` → `3`):** Trampa → Valle `35,9m` → Secuencia `51,1s → 15,2s` y Payback `0,7m`.  
> 4. **Cierre de negocio y escalabilidad:** Patagónica + Vespucio Norte + Ficha de 1 página reproducible.  
> **Fuente de cifras:** 100% reales del motor CTM (`seed #42`, `b8c1606`) + cosecha **Croma** (`docs/DATOS_VERIFICADOS.md`).

---

## 0. Chuleta Maestra de Cifras Reales (CTM `Seed #42` + Croma)

*(Demanda fija: `2.400 autos/h` + `380 camiones/h` sobre red de `16.166 veh/h`. Estables en **5 semillas** y **5 demandas** `0,8×–1,25×`.)*

| Escenario / Fase | Demora | Fila Máx. | Completados | Pendientes | Spillback | Payback Vial |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Base (hoy)** *(idéntica en los 3 presets)* | **51,1 s** | **1.196 m** | **15.304** | **862** | Ref. Caletera | — |
| **Clic `1` · Trampa Spillback** *(sin desacel.)* | **199,4 s** *(+290%)* | **3.173 m** | **14.095** *(-1.209)* | **2.072** | **SÍ (0,91)** | **>60m (No recupera)** |
| **Clic `2` · Valle de la Muerte** *(obra 8m 2 pistas)* | **202,5 s** *(+296%)* | **3.181 m** | **14.156** | **2.011** | **Derrame en obra** | **35,9 meses** |
| **Clic `3` · Óptimo NudoCero** *(obra c/ refuerzo)* | **59,7 s** *(-67%)* | **480 m** *(-83%)* | **14.606** | **924** | **Contenido (0,11)** | **0,7 meses** *(vs 30,1m)* |
| **Clic `3` · Óptimo NudoCero** *(post-obra)* | **19,6 s** *(-61,6%)* | **433 m** *(-64%)* | **15.595** *(+291)* | **572** *(-34%)* | **NO · CERO (0,0)** | **0,7 meses** |
| **Secuencia · Solo Bahía Camiones** *(sin obra vial)* | **15,2 s** *(-70,3%)* | — | — | — | **NO · CERO** | **0,0 meses (mes 3)** |

- **Croma verificado:** Metro Los Libertadores a **333 m** · **20 buses Red/h** en zona de obra (PB503) · Mall Abierto **US$ 25,2M** (ene 2026) · Vespucio Norte **26,8M tx/mes** (`12,4%` pesados, vence **2033**, P8 `$653/$1.306/$1.960`) · **MDSF 2026** (`$3.338/h-pax`, `$12.954/h-camión` → **`$856M/año`**) · Precedente **Walmart DS 133 MOP (`UF 98.483`, ~5 años)** · Contraloría **`OF144352N26`** (sin consulta ciudadana obligatoria).

---

## 1. Setup Pre-Mesa (15 segundos)

- Pantalla completa (`F11`), zoom `100%`, vista **`Split A/B`**, **`FASTAPI LIVE`** en verde, velocidad **`2x`**.
- Pestaña inicial **`Resumen`**, `DemoGuideOverlay` oculto (atajo tecla **`G`** si el narrador necesita mirarlo al instante).
- Volumen al **85%**, *No Molestar* activo.
- **Roles:** **Matías** narra mirando al juez · **Nahum** dispara los clics `1` → `2` → `3` + Voz + Ficha · **Seba** respalda preguntas técnicas CTM/Croma.

---

## 2. Guion Pairwise de 110 Segundos (Arco Único de 3 Clics)

> **Prohibido decir:** *"Hola, somos el equipo NudoCero, estamos en el Track 02 y construimos una plataforma con IA..."*  
> **Mandato Pairwise:** Arranca en el **segundo `0:00`** directo con el dolor real de El Cortijo en pantalla.

### `[0:00 – 0:12]` (12s) · Segundo 0: Dolor Real de El Cortijo (Cero Relleno)
- **En pantalla:** Mapa Split A/B corriendo sobre El Cortijo (`51,1 s`, `1.196 m` de fila hoy, `SEED #42`, misma demanda).
- **Tú dices:**
  > *"Frente a El Cortijo hoy se arman **1.196 metros de fila** encima de **20 buses Red por hora**, a **333 metros del Metro**, y Patagónica acaba de ingresar un **Mall Abierto de US$ 25,2 millones**.  
  > **¿Un nuevo acceso a Vespucio Norte alivia el nudo o solo empuja el taco a la autopista?** Lo probamos en vivo con **NudoCero**, un motor físico CTM con exactamente la misma demanda (`2.400 autos/h`, `380 camiones/h`, semilla `#42`)."*

### `[0:12 – 0:34]` (22s) · CLIC `1` → Trampa Spillback
- **Acción (Nahum):** Tecla o clic **`1`** (*Trampa Spillback*). Pestaña `Resumen` muestra veredicto rojo **`SÍ · DERRAME (0,91)`**.
- **Tú dices:**
  > *"Clic uno, la trampa clásica: abrimos un acceso directo **sin pista de desaceleración**. En la puerta de El Cortijo parece un éxito (`-99%`).  
  > Pero mira Vespucio Norte Troncal: el frenazo devuelve **`3.173 metros` de cola** (`290 s`), la red empeora **`+290%`** (`199,4 s`), se pierden **1.209 viajes/hora**, el Payback **no recupera nunca (`>60 meses`)** y Vespucio Norte pierde **`$867 millones al año`** en TAG. Moviste el taco a la autopista."*

### `[0:34 – 0:54]` (20s) · CLIC `2` → Valle de la Muerte (`35,9 meses`)
- **Acción (Nahum):** Tecla o clic **`2`** (*Valle de la Muerte*). Salta a `Secuencia y obra` en fase `Obra sin refuerzo` (gráfico Payback).
- **Tú dices:**
  > *"Clic dos: agregamos pista de desaceleración, semáforos y bahía. Post-obra funciona perfecto (`19,6 s`, cero spillback).  
  > **Pero nadie modela los 8 meses de construcción.** Cerrando 2 pistas de día, la demora salta a **`202,5 s`**, la fila llega a **`3.181 m`** encima de los 20 buses/h y destruyes **`563.569 horas-persona`**. La ciudad entra en el Valle de la Muerte y tarda **`35,9 meses`** —tres años— solo en pagar la obra."*

### `[0:54 – 1:26]` (32s) · CLIC `3` → Secuencia Óptima (`51,1s → 15,2s`) y Payback `0,7m`
- **Acción (Nahum):**
  1. Tecla o clic **`3`** (*Óptimo NudoCero*). En `Secuencia y obra`, alternar gráfico **Secuencia** vs **Payback** (`30,1m → 0,7m`).
  2. Clic rápido en pestaña **`Terreno e IA`** (mostrar precedente **Walmart DS 133 · UF 98.483**, cofinanciamiento `50/30/20` y precios MDSF 2026).
- **Tú dices:**
  > *"Clic tres, la solución **NudoCero** —donde nuestro optimizador de **192 combinaciones** dio vuelta la pregunta: **'No elijas una obra, elige una secuencia.'**  
  > Primero, el precedente real de **Walmart en Autopista Central (Decreto 133 MOP)** costó **UF 98.483** y tardó **5 años** en permisos. Esperar cinco años no es opción: habilitar **Solo la Bahía Interna de Camiones (`$260M`, sin obra vial)** en 2 meses ya baja la demora de **`51,1 s` a `15,2 s` (`-70,3%`)** desde el mes 3 (`791.540 h` a 60 meses).  
  > Y cuando ejecutas el enlace definitivo con nuestro **Plan de Refuerzo (`$182M`, solo 6,8% del CAPEX de `$2.690M`)** —faena nocturna, 1 pista y 35% camiones fuera de punta— la fila en obra cae **`83%`** (`480 m`) y el **Payback Vial se desploma de `30,1` a `0,7 meses`** con cero spillback."*

### `[1:26 – 1:50]` (24s) · Cierre de Negocio, Escalabilidad + Voz + Ficha 1 Página
- **Acción (Nahum):** Clic en **`Veredicto Voz (15s)`** (dejar sonar 8s) y clic en **`Ficha Breve`** para mostrar la hoja ejecutiva de 1 página con las 3 cifras hero (`19,6 s`, `0,7 meses`, `UF 98.483`) lista para PDF.
- **Tú dices:**
  > *"Esto cierra el trato entre **Patagónica y Vespucio Norte**: con precios **MDSF 2026** genera **`$856M CLP/año`** en beneficio social, evita que la concesionaria pierda **`$867M/año`** en TAG (sumando `+$5,3M/año`) y justifica cofinanciar **50% Patagónica, 30% Vespucio Norte y 20% IMIV** —respaldado en Contraloría `OF144352N26`.  
  > Todo ya está en vivo en `nudocero.vercel.app`, estable en 5 semillas, escalable a cualquier polo logístico o enlace MOP de Chile, y sale en esta **Ficha Breve de 1 página**..."*  
  > *(Suena la voz mientras se ve la Ficha limpia).*  
  > *"¿Quieres que activemos ahora el **+25% Mall Abierto** o le escribas un escenario What-If en español?"*

---

## 3. Jugadas Rápidas de 5 Segundos (Si el Juez Pide Probar en Vivo)

| Si el juez dice... | Acción rápida (Nahum) | Qué demostrar (cifras reales) |
| :--- | :--- | :--- |
| *"¿Y si abre el mall de US$ 25,2M?"* | Acordeón de demanda → **`+25% Mall Abierto`** | En `1,25×`, Base salta a `267 s`, Preset 1 colapsa a `469 s`, Preset 3 baja a `207 s` (`-22,5%`, cero spillback, Payback `0,0m`). |
| *"¿Y si cambias la semilla?"* | Abrir acordeón **Robustez 5 semillas** | Probado en `42, 7, 13, 101, 2026`: Preset 1 siempre mueve taco; Preset 2 `34,2–35,9m`; Preset 3 **`0,3–1,3m`**. |
| *"Pruébame un escenario mío"* | Pestaña `Terreno e IA` → **What-If** (Mistral) | Traduce español → JSON estricto → recalcula el CTM real en ~60 ms. |
| *"¿Por qué Solo Bahía gana?"* | Pestaña `Secuencia y obra` → gráfico **Secuencia** | A 60m: Todo junto `596.525 h` (mes 11) · Secuencia `645.260 h` (mes 3, obra `38,0 s`) · Solo Bahía `791.540 h` (mes 3). |

---

## 4. Estructura de 5 Slides — Fase 2: Final en Escenario (3:30–4:00 min)

*(Detalle completo listo para copiar a Google Slides / Gamma / Figma en [`docs/SLIDES_FINAL_ESCENARIO.md`](SLIDES_FINAL_ESCENARIO.md))*

| Slide | Tiempo | Título en Pantalla | Cifras Reales Clave |
| :---: | :---: | :--- | :--- |
| **1** | `0:30` | **El Cortijo × Vespucio Norte: ¿Alivio real o taco prestado?** | Base `51,1 s` · `1.196 m` fila · `862` pendientes · `20 buses Red/h` · Metro `333 m` · Mall `US$ 25,2M`. |
| **2** | `0:35` | **Dos trampas invisibles cuando solo comparas "Hoy vs. Después"** | Preset 1: Vespucio `3.173 m` (`+290%`, `>60m`) · Preset 2: obra 8m `202,5 s`, `563.569 h`, Payback `35,9m`. |
| **3** | `1:30` | **DEMO EN VIVO — Arco de 3 clics + Secuencia NudoCero** | `1` (`>60m`) → `2` (`35,9m`) → `3` (`0,7m`, obra `480 m`, post `19,6 s`) + **192 comb.**: *Solo Bahía* `51,1s → 15,2s`. |
| **4** | `0:40` | **Negocio real: Patagónica + Vespucio Norte + Precedente DS 133** | CAPEX `$2.690M` + Refuerzo `$182M` (`6,8%`) · `$856M/año` (MDSF 2026) · **Walmart DS 133 (`UF 98.483`, 5 años)** · `OF144352N26` · Reparto `50/30/20`. |
| **5** | `0:25` | **"No elijas una obra, elige una secuencia."** | Curva 60m (`596.525 h` vs `645.260 h` vs `791.540 h`) + Ficha Breve 1 página PDF + escalabilidad nacional. |

---

## 5. Respuestas a las 7 Preguntas Más Duras del Jurado (Q&A)

### 1. *"¿Esto es un modelo físico real o son números inventados por una IA?"*
> *"Es **100% simulación física determinista (Cell Transmission Model / CTM)** en Python/NumPy sobre grafo real OSM, con autos (`1,0 PCE`), camiones (`2,8 PCE`), **20 buses Red/h** y derrame físico aguas arriba (`spillback`). Validamos estabilidad en **5 semillas** y **5 demandas**. Los LLMs solo asisten en la interfaz: Mistral traduce What-If a JSON, Croma cosecha fuentes oficiales y Velum explora combinaciones contra el CTM real."*

### 2. *"Si desplazan 35% de camiones fuera de punta en obra, ¿no están cambiando la demanda?"*
> *"La demanda diaria total es **exactamente la misma** (`2.400 autos/h`, `380 camiones/h` en Base vs Post-Obra). Solo durante los 8 meses de obra reforzada modelamos ventanas tempranas pagadas dentro de los `$182M` del Plan de Refuerzo. Además, **Solo Bahía de Camiones (`51,1 s → 15,2 s`)** logra **`-70,3%` de demora con `0%` de desplazamiento de camiones** y sin cerrar pistas."*

### 3. *"¿Por qué Vespucio Norte cofinanciaría un acceso si el beneficiado es Patagónica?"*
> *"Con una concesión que factura **273.114 UF/mes** y vence en **2033**, el incentivo real de Vespucio Norte no es ganar `+$5,3M/año` extra —es **evitar perder `-$867M/año` en TAG y niveles de servicio** si se construye un acceso sin pista de desaceleración (Preset 1). Citamos el precedente real **DS 133 (Walmart – Autopista Central, UF 98.483)** para mostrar cómo negociar reparto (**50/30/20**) o partir hoy con la **Bahía interna de `$260M`** sin esperar a la concesionaria."*

### 4. *"¿Cómo calibraron esto en 24 horas sin aforos privados ni pórticos?"*
> *"Separamos explícitamente **datos 100% verificados vía Croma** (TAG MOP 2026, `12,4%` pesados VNE, precios sociales MDSF 2026, `20 buses/h` PB503, Metro `333 m`, BCN/Contraloría) de los **supuestos de aforo y CAPEX** declarados en `docs/DATOS_VERIFICADOS.md` y desacoplados en YAML. Si el lunes nos entregan aforos UOCT o de pórticos, el CTM recalibra en segundos."*

### 5. *"Un convenio MOP tarda años (ustedes citan 5 años en Walmart). ¿De qué sirve optimizar 8 meses de obra?"*
> *"Por eso nuestro lema es **'No elijas una obra, elige una secuencia.'** El caso **Walmart (DS 133, 2015–2020)** prueba que esperar al MOP puede tomar 5 años. Ejecutar **Solo la Bahía (`$260M`) en 2 meses** baja la demora de **`51,1 s` a `15,2 s`** desde el mes 3 (`791.540 h` a 60m) y, cuando sí toque construir el acceso definitivo, hace que la obra baje a **`38,0 s`** —¡mejor que hoy!— con Payback de **`0,7 meses`**."*

### 6. *"¿Qué pasa cuando Patagónica abra su Mall Abierto de US$ 25,2M y suba la demanda 25%?"*
> *"Lo corrimos en nuestra matriz de sensibilidad (`1,25×`) y está a un clic: Base salta a **`266,8 s`**, Preset 1 colapsa a **`469,1 s`** con derrame masivo, y el diseño completo con refuerzo contiene la demora en **`206,8 s` (`-22,5%`, cero spillback, Payback `0,0 meses`)**."*

### 7. *"¿Esto solo sirve para El Cortijo o escala a otros proyectos?"*
> *"El motor CTM, el optimizador de **192 combinaciones**, la curva de secuencia a 60 meses y el cosechador Croma son agnósticos al lugar: consumen cualquier grafo OSM + demanda + precios MDSF 2026. Cualquier polo logístico, concesionaria MOP, municipio o consultora IMIV en Chile puede auditar su nudo en segundos."*
