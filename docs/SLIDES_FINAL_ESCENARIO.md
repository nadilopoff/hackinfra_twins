# NudoCero — Deck Oficial Final en Escenario (5 Slides Ultralimpias)

> **Uso:** Copiar y pegar directo a **Google Slides**, **Gamma** o **Figma** para Fase 2 (Final en Escenario · 3:30–4:00 min).  
> **Lema ganador:** **"No elijas una obra, elige una secuencia."**  
> **Paleta (Dark Tech):** Fondo `#080B11` · Tarjetas `#0F1522` · Texto `#F8FAFC` · Cyan `#22D3EE` · Rojo `#EF4444` · Ámbar `#F59E0B` · Esmeralda `#10B981`.  
> **Cifras:** 100% reales del motor CTM (`seed #42`, `2.400 autos/h` + `380 camiones/h` sobre red `16.166 veh/h`) + cosecha **Croma** (`docs/DATOS_VERIFICADOS.md`: MOP 2026, MDSF 2026, Red Movilidad, BCN/Contraloría). **Cero discrepancias.**

---

## SLIDE 1 — El Problema Real (0:30)

**Eyebrow:** `HACK INFRA FUTURO 2026 · TRACK 02 PATAGÓNICA · EL CORTIJO × VESPUCIO NORTE`

**Título:**
# ¿Un nuevo acceso alivia el nudo… o solo mueve el taco a la autopista?

**Subtítulo:**
El Cortijo (Conchalí) opera a **333 m de Metro Los Libertadores**, con **20 buses Red/h** en zona de obra y un **Mall Abierto de US$ 25,2M** en trámite (ene 2026).

**3 Tarjetas de Datos Reales (Base Hoy · CTM `Seed #42` + Croma):**
- **`51,1 s`** · Demora promedio red hoy *(Caletera: `256 s` · Acceso: `240 s`)*
- **`1.196 m`** · Fila máxima diaria frente a El Cortijo *(862 viajes pendientes)*
- **`20 buses/h`** · Transporte público en caletera oriente *(11 recorridos Red · EAE MINVU 2024)*

**Visual sugerido (lado derecho):** Mapa limpio del nudo con 4 pines: *El Cortijo (Av. Vespucio 2680)*, *Pórtico TAG P8*, *Nudo Quilicura (Ruta 5)* y *Metro Los Libertadores (333 m)*.

> **Notas del presentador (30s):**  
> *"El diagnóstico oficial del MINVU 2024 ya lo advierte en El Cortijo: la carga pesada satura el nudo y retrasa a los **20 buses Red por hora** que pasan por la puerta, a solo **333 metros del Metro**. Con un **Mall Abierto de US$ 25,2 millones** en camino, Patagónica necesita saber si un acceso nuevo alivia el cruce o solo empuja el taco a Vespucio Norte."*

---

## SLIDE 2 — Los 2 Puntos Ciegos de la Ingeniería Tradicional (0:35)

**Eyebrow:** `MOTOR CTM DETERMINISTA · 5 SEMILLAS · 5 NIVELES DE DEMANDA · MISMA DEMANDA`

**Título:**
# Dos trampas invisibles cuando solo comparas "Hoy vs. Después"

**Comparación en 2 Columnas (Cifras Reales CTM · `Seed #42`):**

| Columna Izquierda (Rojo `#EF4444`) | Columna Derecha (Ámbar `#F59E0B`) |
| :--- | :--- |
| **1. La Trampa Spillback (Preset 1)** | **2. El Valle de la Muerte (Preset 2)** |
| Acceso directo sin pista de desaceleración: | Diseño completo, pero 8m de obra diurna (2 pistas): |
| • Acceso El Cortijo: **`-99,9%`** *(falsa victoria)* | • Demora en faena: **`202,5 s`** *(`+296%`)* |
| • Vespucio Troncal: **`+1.060%`** (**`3.173 m`** de cola) | • Fila en faena: **`3.181 m`** *(golpea 20 buses/h)* |
| • Red global: **`+290%`** (`199,4 s`) · **`-1.209 viajes/h`** | • Destruye **`563.569 h-persona`** |
| • Payback: **`>60 meses (No recupera)`** | • Payback Vial: **`35,9 meses`** *(3 años)* |

**Pie de slide:**
`Veredictos 100% estables en 5 semillas (42, 7, 13, 101, 2026) y 5 niveles de demanda (0,8× a 1,25×)`

> **Notas del presentador (35s):**  
> *"Nuestro motor CTM —validado en 5 semillas y 5 demandas— destapa dos puntos ciegos. Primero, abrir acceso sin desaceleración devuelve **3,1 kilómetros de cola** a Vespucio Norte y nunca recupera. Segundo, incluso con buen diseño, 8 meses de obra diurna sin mitigación destruyen **563 mil horas-persona** y te dejan **35,9 meses** de Payback Vial."*

---

## SLIDE 3 — Demo en Vivo + Hallazgo de Secuencia (1:30)

**Eyebrow:** `DEMO EN VIVO · SPLIT A/B · OPTIMIZADOR DE 192 COMBINACIONES`

**Título:**
# 3 clics en NudoCero: de 35,9 meses de deuda a 0,7 meses… y un hallazgo inesperado

**3 Bloques Horizontales (puente a la app en vivo):**
1. **PRESET 1 · TRAMPA SPILLBACK (Rojo)** → `3.173 m` en Vespucio · Payback **`>60 meses`** · TAG **`-$867M/año`**
2. **PRESET 2 · VALLE DE LA MUERTE (Ámbar)** → `563.569 h` perdidas en obra · Payback **`35,9 meses`**
3. **PRESET 3 · ÓPTIMO NUDOCERO (Verde)** → Refuerzo **`$182M`** (`6,8%` CAPEX) → fila obra **`-83%`** (`480 m`) · Payback **`0,7 meses`** *(vs `30,1m` sin plan)* · Post-obra **`19,6 s` (`-61,6%`)**, cero spillback

**Cinta Destacada del Optimizador (`192 combinaciones` · 96 descartadas por spillback):**
> **Hallazgo CTM:** **Solo Bahía de Camiones (`$260M`, sin obra vial)** baja la demora hoy de **`51,1 s → 15,2 s` (`-70,3%`)** en **2 meses**, con **Payback `0,0 meses`**.

> **Notas del presentador (90s — EN LA APP EN VIVO):**  
> *"Veámoslo en vivo. [Alt+Tab] Misma demanda, semilla `#42`. Clic 1: Trampa Spillback —Vespucio colapsa con 3,1 km de cola y Payback `>60 meses`. Clic 2: Valle de la Muerte —8 meses de obra diurna nos cuestan `35,9 meses` de retorno. Clic 3: **Óptimo NudoCero** —con `$182M` en faena nocturna, 1 pista y `35%` camiones fuera de punta, la fila en obra baja `83%` y el Payback cae de `30,1` a **`0,7 meses`** con cero spillback. Y al correr nuestras **192 combinaciones**, apareció la jugada maestra: **Solo la Bahía de Camiones** ya baja la demora de `51,1 s` a **`15,2 s`** sin romper una sola calle."*

---

## SLIDE 4 — Terreno Real Chile: Croma, MDSF 2026 y Precedente Walmart (0:40)

**Eyebrow:** `DATOS VERIFICADOS CROMA · MOP 2026 · MDSF 2026 · BCN / CONTRALORÍA`

**Título:**
# Datos reales de Chile: qué está verificado, quién paga y cuánto demora el permiso

**4 Métricas Clave (Bloque Superior):**
- **`$2.690M + $182M`** · CAPEX acceso completo + Plan Refuerzo (`6,8%`) *(vs **`$260M`** Solo Bahía)*
- **`$856M CLP/año`** · Beneficio social con **Precios Sociales MDSF 2026** *(`$3.338/h-pax` · `$12.954/h-camión`)*
- **`-$867M vs +$5,3M`** · Impacto TAG anual P8 (`$653–$1.960`, MOP 2026 · VNE vence **2033**)
- **`UF 98.483 (5 años)`** · Precedente real **Walmart – Autopista Central (DS 133 MOP)**

**Ruta Legal Real (Croma) + Cofinanciamiento (`50% / 30% / 20%`):**
- **Permisos verificados:** IMIV (DS 30 MTT: **60 días** SEREMITT) · Precedente **DS 270 MOP** (~8m) · **Contraloría `OF144352N26`** (modificar concesión **no exige** consulta ciudadana obligatoria).
- **Reparto sugerido:** **50% Patagónica** · **30% Vespucio Norte** *(protege nivel de servicio y evita perder `$867M/año`)* · **20% Mitigación IMIV**.
- **Rigor anti-humo:** Separamos explícitamente datos verificados Croma de supuestos calibrables con aforos reales (`docs/DATOS_VERIFICADOS.md`).

> **Notas del presentador (40s):**  
> *"Cosechamos con **Croma** la realidad chilena: precios sociales **MDSF 2026**, tarifas **MOP 2026** y el precedente real de **Walmart en Autopista Central (Decreto 133)**, donde el privado pagó **UF 98.483** y el trámite tomó 5 años. Eso prueba dos cosas: que las concesionarias solo negocian si evitas destruir su nivel de servicio (`-$867M/año` en Preset 1), y que Patagónica no puede esperar 5 años sin alivio."*

---

## SLIDE 5 — El Veredicto Final: Secuencia NudoCero (0:25)

**Eyebrow:** `NUDOCERO · HORIZONTE 60 MESES · FICHA BREVE REPRODUCIBLE`

**Título:**
# "No elijas una obra, elige una secuencia."

**Comparación a 60 Meses (Curva Real `sequence.json` — Izquierda):**
- **Todo junto (acceso + refuerzo):** rinde desde **mes 11** → **`596.525 h`** ahorradas
- **Secuencia NudoCero (bahía mes 1–2 → acceso después):** rinde desde **mes 3**, obra baja a **`38,0 s`** *(¡mejor que hoy `51,1 s`!)* → **`645.260 h`** ahorradas
- **Solo Bahía (alivio inmediato sin MOP):** rinde desde **mes 3** → **`791.540 h`** ahorradas *(+ prepara el nudo mientras tramitas el enlace para el Mall de US$ 25,2M)*

**Visual (Derecha):** Captura nítida de la **Ficha Breve PDF en papel blanco** con hash auditable y veredicto verde `CERO SPILLBACK`.

**Frase de cierre en grande:**
> **Paso 1 (hoy): Bahía interna (`$260M`, `51,1s → 15,2s`). Paso 2 (mall + MOP): Acceso completo con Refuerzo (`Payback 0,7 meses`).**  
> `NudoCero · Hack Infra Futuro 2026 · Track 02`

> **Notas del presentador (25s):**  
> *"Nuestro mensaje final para Patagónica y para cualquier ciudad de Chile es simple: **no elijas una obra, elige una secuencia**. Empieza en 2 meses con la bahía interna (`51,1` a `15,2 segundos`) sin esperar 5 años de MOP, y ejecuta el acceso definitivo con Plan de Refuerzo (`0,7 meses` de Payback) listo para el Mall de US$ 25,2 millones. Todo en una Ficha Breve reproducible lista el lunes. Muchas gracias."*

---

## Anexo — Prompt Rápido para Autogenerar en Gamma.app (Opcional)

```text
Crea una presentación ejecutiva oscura de exactamente 5 slides (16:9, estética Dark Tech #080B11 con acentos cyan #22D3EE, rojo #EF4444, ámbar #F59E0B y esmeralda #10B981, tipografía geométrica + números monospace grandes) para "NudoCero — Digital Twin Anti-Spillback" (Hack Infra Futuro 2026, Track 02 Patagónica, El Cortijo × Vespucio Norte). Lema central: "No elijas una obra, elige una secuencia."
Regla estricta: máximo 20 palabras por bloque, cero párrafos largos, usar exactamente estas cifras reales verificadas (CTM + Croma):
- Slide 1: Base hoy 51,1s demora, 1.196m fila Caletera, 862 pendientes, 20 buses Red/h en obra, Metro Los Libertadores a 333m, Mall Abierto US$ 25,2M (ene 2026).
- Slide 2: 2 trampas (estables en 5 semillas y 5 demandas) — Trampa Spillback (acceso -99,9% pero Vespucio Troncal +1.060% y 3.173m cola, red 199,4s, -1.209 viajes/h, Payback >60m) vs Valle de la Muerte (8m obra diurna 2 pistas = 202,5s, 3.181m fila, 563.569h perdidas, Payback 35,9m).
- Slide 3: Demo en vivo — Preset 1 (>60m) -> Preset 2 (35,9m) -> Preset 3 Óptimo ($182M refuerzo = 6,8% CAPEX, fila obra -83% a 480m, Payback 0,7m vs 30,1m sin refuerzo, post 19,6s -61,6%, cero spillback) + Optimizador 192 combinaciones: Solo Bahía baja de 51,1s a 15,2s (-70,3%) sin obra vial.
- Slide 4: Terreno Chile (Croma) — CAPEX $2.690M + Refuerzo $182M, Beneficio $856M/año (MDSF 2026: $3.338/h-pax y $12.954/h-camión), TAG P8 (-$867M/año vs +$5,3M/año, VNE vence 2033), Precedente Walmart DS 133 (UF 98.483, 5 años), Contraloría OF144352N26, Cofinanciamiento 50/30/20.
- Slide 5: "No elijas una obra, elige una secuencia" — Curva 60 meses: Todo junto 596.525h (mes 11) vs Secuencia NudoCero 645.260h (mes 3, obra 38,0s) vs Solo Bahía 791.540h (mes 3) + Ficha Breve PDF reproducible.
```
