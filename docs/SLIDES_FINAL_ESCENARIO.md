> ⚠️ **OBSOLETO (6-dic, 06:00):** este documento tiene cifras y nombres antiguos. Usar `docs/GUION_DEMO_JUEZ.md`, `docs/CHECKLIST_MESA.md` y la presentación `/nud0/presentacion`.

# nud0 — Deck Oficial Final en Escenario (5 Slides · Estructura de 3 Bloques)

> **Estructura oficial (alineada al 35% de Impacto en la rúbrica):**  
> - **Bloque 1 · Problemática Social** → Slide 1  
> - **Bloque 2 · Solución Ingenieril (CTM + Velum 192 comb. + Demo A · B · C + QR Juez)** → Slides 2 y 3  
> - **Bloque 3 · Impacto (Foco principal: Impacto Social + Overview breve empresarial/terreno)** → Slides 4 y 5  
> **Paleta (Asfalto Técnico):** Fondo `#0B0C0E` · Superficie `#121417` · Hairline `#22262C` · Texto `#F3F4F6` · Verde `#22C55E` · Ámbar `#F59E0B` · Rojo `#EF4444` · Blueprint `#38BDF8`.  
> **Regla Cero Humo (`docs/FRONT_ABC.md`):** Cifras del modelo siempre etiquetadas *"según el gemelo CTM, con la misma demanda"*; CAPEX/refuerzo nunca en grande y siempre *"estimación por validar con Patagónica"*; monto MDSF 2026 solo como *"valor social del tiempo, no flujo de caja"*.

---

## SLIDE 1 — BLOQUE 1 · PROBLEMÁTICA SOCIAL (`0:35`)

**Sección:** Problemática social · El Cortijo y Vespucio Norte (Conchalí)

**Título:**
# El taco no está en la autopista: está en la puerta, atrapando a 20 buses por hora

**Subtítulo:**
Frente al Centro de Empresas El Cortijo —a **333 m de Metro Los Libertadores**— la fila de camiones y autos bloquea la caletera, retrasa el transporte público y enfrenta un **Mall Abierto de US$ 25,2M** (ene 2026).

**3 Cifras Clave (con etiqueta de origen):**
- **`20 buses/h`** · **11 recorridos Red Movilidad** atrapados en caletera oriente *(dato duro verificado, paradero PB503)*
- **`1,2 km`** · Fila frente a El Cortijo (`1.196 m`) y **`4 min 16 s`** de demora en caletera *(según el gemelo CTM, con la misma demanda)*
- **`8 meses`** · El daño invisible que nadie mide cuando se construye sin plan de mitigación *(EAE MINVU 2024: la carga pesada retrasa el transporte público)*

**Visual (lado derecho):** Mapa limpio en fase `base` mostrando la fila roja en caletera frente a El Cortijo + pines de *Metro Los Libertadores (333 m)* y *Paradero Red PB503 (20 buses/h)*.

> **Notas del presentador (35s):**  
> *"Partamos por las personas que pasan por Conchalí todas las mañanas. Es un dato duro de Red Movilidad: **20 buses por hora de 11 recorridos** quedan atrapados en la caletera frente a El Cortijo, a 333 metros del Metro. Según nuestro gemelo CTM, hoy se forma una fila de **1,2 kilómetros** y más de 4 minutos de espera. Y con un nuevo Mall Abierto de US$ 25,2 millones en camino, resolver mal este acceso solo mueve el taco a la autopista o castiga a la comuna durante 8 meses de obra."*

---

## SLIDE 2 — BLOQUE 2 · SOLUCIÓN INGENIERIL (`0:35`)

**Sección:** Solución ingenieril · Gemelo físico CTM + Optimizador Velum (192 combinaciones)

**Título:**
# Motor físico CTM determinista y barrido automático de 192 combinaciones

**Subtítulo:**
Comparamos escenarios con **exactamente la misma demanda y semilla (`#42`)**, auditando derrame de colas (`spillback`), meses de construcción y secuencia óptima.

**2 Columnas Claras (Qué descubre la ingeniería):**

| Columna Izquierda — Física CTM + Spillback | Columna Derecha — Optimizador Velum (`192 combinaciones`) |
| :--- | :--- |
| • Grafo real OSM con autos (`1,0 PCE`), camiones (`2,8 PCE`) y **20 buses/h** verificados. | • Barre **3 diseños × semáforos × bahía × 16 planes de obra** contra el CTM real. |
| • **La Trampa (Preset 1):** acceso sin desaceleración limpia la caletera, pero tira la fila a la troncal (**`25 → 290 s`**) → **`¿Movió el taco? SÍ`**. | • **96 combinaciones mueven el taco** y se descartan automáticamente. |
| • **Estabilidad probada:** veredictos idénticos en **5 semillas** y **5 niveles de demanda** (`0,8×–1,25×`). | • **Hallazgo de secuencia:** *"No elijas una obra, elige una secuencia"* — solo bahía ya baja **`51 → 15 s`** y con plan de obra la demora queda en **`20 s`** sin derrame. |

**Pie técnico:** `Cero números inventados por LLM: el CTM calcula en ~20 ms; Velum optimiza; Mistral traduce What-If; Croma verifica fuentes oficiales.`

> **Notas del presentador (35s):**  
> *"Para no adivinar ni vender humo, construimos un **gemelo digital CTM determinista** sobre el grafo real de OpenStreetMap y lo conectamos a un **optimizador con Velum que barre las 192 combinaciones posibles** de diseño y plan de obra. 96 se descartan porque trasladan la fila a otra calle —como el acceso sin pista de desaceleración, que dispara Vespucio Troncal de 25 a 290 segundos— y el barrido nos revela la solución óptima y su secuencia."*

---

## SLIDE 3 — BLOQUE 2 · DEMO EN VIVO A · B · C + QR JUEZ (`1:25`)

**Sección:** Demo en vivo reproducible · El juez decide

**Título:**
# Una pantalla, tres actos y un QR para que el juez lo audite en vivo

**Puente visual hacia la app en vivo (`Alt+Tab`):**
1. **Acto A · HOY:** Mapa en `base` → **`1,2 km` de fila** atrapando **20 buses/h** (11 recorridos).
2. **Acto B · LA OBRA:** Interruptor **`Sin plan / Con Plan de Refuerzo`** → daño en obra cae **`472.598 → 11.582 h`** (**`-98%`**) y payback baja de **`30 meses` a `<1 mes`** (`0,7 m`). Trampa Preset 1: **`¿Movió el taco? SÍ`**.
3. **Acto C · LA DECISIÓN:** Post-obra **`51 s → 20 s`**, **`15.700 h-persona/mes`** ahorradas, **`¿Movió el taco? NO`**.

**Momento interactivo + QR Juez (cinta inferior):**
- **El juez decide:** 3 botones en vivo (*Quitar pista de desaceleración* / *Obra de día sin plan* / *Mall abierto +25%*) + cuadro **What-If** en español (Mistral).
- **QR Juez reproducible:** Escanea el código con el hash determinista → mismo escenario, mismo resultado, cero humo.

> **Notas del presentador (85s — EN LA APP EN VIVO):**  
> *"Veámoslo en vivo en 3 actos. [Alt+Tab] Acto A: hoy, 1,2 km de fila atrapando 20 buses/h. Acto B, lo que nadie mide: la obra. Si quitas la pista de desaceleración, la troncal salta a 290 segundos y prende **¿Movió el taco? SÍ**. Y si construyes sin plan, pierdes **472.598 horas-persona** (30 meses de retorno). Con un clic en nuestro **Plan de Refuerzo** —faena nocturna, camiones fuera de punta, desvío y semáforos— el daño cae **98%** a **11.582 horas** y el payback baja a **menos de 1 mes**. Acto C: **15.700 horas-persona ahorradas al mes**, red de 51 a 20 segundos y **¿Movió el taco? NO**. Y cualquiera en la sala puede escanear el **QR del Juez** para correr este mismo hash."*

---

## SLIDE 4 — BLOQUE 3 · IMPACTO SOCIAL (EL CORAZÓN — 35% RÚBRICA) (`0:45`)

**Sección:** Impacto social · Tiempo de vida devuelto a las personas

**Título:**
# Menos horas perdidas en el taco, buses liberados y obra sin castigar a la comuna

**4 Cifras Hero de Impacto Social (con rigor 100% honesto):**

| **`15.700 h-persona/mes`** | **`-98%` daño en obra** |
| :--- | :--- |
| **Devueltas a trabajadores y vecinos** cada mes en régimen permanente *(según el gemelo CTM, con la misma demanda)*. | De **`472.598` a `11.582 horas-persona`** perdidas en 8 meses; payback vial cae de **`30 meses` a `<1 mes`** (`0,7 m`, *según el gemelo CTM*). |

| **`20 buses/h` liberados** | **`$856M CLP/año`** |
| :--- | :--- |
| **11 recorridos de Red Movilidad** *(dato duro verificado)* despejados frente a El Cortijo y a **333 m del Metro**, **sin mover el taco** a otra calle. | **Valor social del tiempo** *(MDSF 2026 verificado: **`$3.338 CLP/h-pax`** y `$12.954/h-camión`)* — **bienestar ciudadano, no flujo de caja**. |

**Pie de slide:**
`Misma obra, construida con plan de refuerzo y secuencia: se paga en semanas, protege al transporte público y no traslada la congestión.`

> **Notas del presentador (45s):**  
> *"Este es el corazón de nud0: el **impacto social**. Según el gemelo CTM con la misma demanda, devolvemos **15.700 horas-persona cada mes** a quienes trabajan y viven en el sector; reducimos en **98%** el daño durante la construcción —bajando el retorno de **30 meses a menos de 1 mes**— y liberamos los **20 buses por hora de Red Movilidad** sin empujar el taco hacia otra calle. Valorado con el precio social oficial del **MDSF 2026 ($3.338 por hora-pasajero)**, hablamos de **$856 millones al año en valor social del tiempo** —siendo totalmente transparentes: esto es bienestar para las personas, no plata en caja."*

---

## SLIDE 5 — BLOQUE 3 · VIABILIDAD EN TERRENO Y ESCALA (`0:30`)

**Sección:** Viabilidad empresarial (Patagónica + Vespucio Norte) y escalabilidad

**Título:**
# Viable hoy en terreno y escalable a cualquier nudo urbano de Chile

**Columna Izquierda — Viabilidad Real (Overview breve · Datos Verificados Croma):**
- **Precedente legal de financiamiento (`bcn.cl`):** **DS MOP 133 (Walmart – Autopista Central)** demostró que un privado puede financiar obras dentro de una concesionaria (**`UF 98.483`**).
- **Alineación Patagónica + Vespucio Norte:** La mitigación vial del **Mall Abierto (US$ 25,2M)** —IMIV con plazo SEREMITT de **60 días** (DS 30) y **Contraloría `OF144352N26`** sin consulta ciudadana obligatoria— junto con proteger el servicio de Vespucio Norte (**tarifas TAG 2026 MOP**, concesión hasta **2033**), viabiliza la secuencia.
- **Honestidad de costos:** CAPEX y costo de refuerzo quedan declarados como **estimación por validar con Patagónica** en nuestra Ficha Breve de 1 página.

**Columna Derecha — Escala + Evidencia:**
- Captura limpia de la **Ficha Breve de 1 página (PDF blanco)** + **QR Juez**.
- **Escala nacional:** Mismo motor CTM + Velum 192 combinaciones + Croma aplicable a cualquier polo logístico, obra MOP o corredor de transporte público en Chile.

**Frase de cierre:**
> **"No elijas una obra, elige una secuencia: 15.700 horas devueltas al mes, 98% menos daño en obra y cero humo."**

> **Notas del presentador (30s):**  
> *"Y es viable en terreno: el precedente real **Decreto MOP 133** prueba que un privado puede cofinanciar obras en una autopista concesionada —Walmart pagó UF 98.483 en Autopista Central— y Patagónica ya tiene en trámite un mall de US$ 25 millones cuya mitigación IMIV puede impulsar esta secuencia, validando los costos reales con ellos el lunes. Hoy resuelve El Cortijo con una Ficha de 1 página auditable; mañana protege el tiempo de millones de personas en cualquier obra urbana de Chile. Muchas gracias."*

---

## Anexo — Prompt Rápido para Autogenerar en Gamma.app (Opcional)

```text
Crea una presentación ejecutiva oscura de exactamente 5 slides (16:9, fondo asfalto #0B0C0E, tarjetas #121417, bordes #22262C, acentos verde #22C55E, ámbar #F59E0B, rojo #EF4444, tipografía geométrica + números tabular-nums) para "nud0" (Hack Infra Futuro 2026, Track 02 Patagónica, El Cortijo × Vespucio Norte).
Estructura estricta de 3 bloques (foco principal en Impacto Social = 35% rúbrica) y cero humo:
- Slide 1 (Problemática Social): 20 buses/h de Red Movilidad (11 recorridos, dato duro verificado) atrapados en la puerta de El Cortijo a 333 m de Metro Los Libertadores; 1,2 km de fila y 4 min 16 s en caletera (según gemelo CTM, misma demanda); Mall Abierto US$ 25,2M; EAE MINVU 2024.
- Slide 2 (Solución Ingenieril): Gemelo CTM determinista (seed #42, 5 semillas) + optimizador Velum barriendo 192 combinaciones (96 descartadas por spillback). Trampa Preset 1: troncal 25 -> 290 s (¿Movió el taco? SÍ). Hallazgo: "No elijas una obra, elige una secuencia" (Solo bahía 51 -> 15 s; solución completa 51 -> 20 s).
- Slide 3 (Demo en Vivo A-B-C + QR Juez): 3 actos (A Hoy 1,2 km -> B Obra 472.598 -> 11.582 h [-98%] y payback 30m -> <1 mes -> C Decisión 15.700 h/mes y ¿Movió el taco? NO) + El juez decide (What-If Mistral) + QR reproducible.
- Slide 4 (Impacto Social - Foco Principal): 4 tarjetas grandes — 15.700 h-persona/mes devueltas (gemelo CTM), -98% daño social en obra (472.598 -> 11.582 h, payback 30m -> <1 mes), 20 buses/h Red Movilidad liberados sin mover el taco, y $856M CLP/año exclusivamente como "valor social del tiempo (MDSF 2026: $3.338/h pax), no flujo de caja".
- Slide 5 (Viabilidad en Terreno y Escala): Overview breve Patagónica + Vespucio Norte — precedente legal verificado DS MOP 133 Walmart (UF 98.483, bcn.cl), IMIV 60 días (DS 30), Contraloría OF144352N26, tarifas TAG 2026 MOP (concesión 2033). Costos CAPEX/refuerzo marcados solo como estimación por validar con Patagónica + Ficha Breve 1 página + escala nacional.
```
