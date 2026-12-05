# NudoCero — Deck Oficial Final en Escenario (5 Slides Ultralimpias)

> **Uso:** Copiar y pegar directo a **Google Slides**, **Gamma** o **Figma** para Fase 2 (Final en Escenario · 3:30–4:00 min).  
> **Paleta recomendada (Dark Tech):** Fondo `#080B11` · Tarjetas `#0F1522` · Texto `#F8FAFC` · Acento Cyan `#22D3EE` · Alerta Rojo `#EF4444` · Obra Ámbar `#F59E0B` · Óptimo Esmeralda `#10B981`.  
> **Tipografía:** Display `Space Grotesk` / `Inter Bold` + Monospace `JetBrains Mono` para cifras CTM.  
> **Cifras:** 100% reales del motor CTM determinista (`seed #42`, demanda fija `2.400 autos/h` + `380 camiones/h` El Cortijo sobre red de `16.431 veh/h`).

---

## SLIDE 1 — El Problema Real (0:30)

**Eyebrow:** `HACK INFRA FUTURO 2026 · TRACK 02 PATAGÓNICA · EL CORTIJO × VESPUCIO NORTE`

**Título:**
# ¿Un nuevo acceso alivia el nudo… o solo mueve el taco a la autopista?

**Subtítulo:**
Centro de Empresas El Cortijo enfrenta **1.196 m de fila diaria** en Caletera, **380 camiones/h** y una expansión comercial de **US$25M**.

**3 Tarjetas de Datos (Base Hoy · CTM `Seed #42`):**
- **`45 s`** · Demora promedio actual de la red *(Caletera: `256 s` · Acceso: `240 s`)*
- **`1.196 m`** · Fila máxima hoy frente a El Cortijo
- **`827`** · Viajes que hoy no alcanzan a salir en la hora punta

**Visual sugerido (lado derecho):** Mapa limpio del nudo con 4 pines: *El Cortijo*, *Pórtico TAG P8*, *Nudo Quilicura (Ruta 5)* y *Metro Los Libertadores*.

> **Notas del presentador (30s):**  
> *"Patagónica y miles de personas viven este dilema todos los días en El Cortijo con Vespucio Norte: mejorar la entrada parece obvio, pero si lo haces mal empujas la fila a la autopista, y si no planificas la obra paralizas el sector durante meses. Por eso creamos **NudoCero**."*

---

## SLIDE 2 — Nuestra Innovación: Los 2 Puntos Ciegos (0:35)

**Eyebrow:** `GEMELO DIGITAL DETERMINISTA · 4 FASES CON EXACTAMENTE LA MISMA DEMANDA`

**Título:**
# Dos errores que la ingeniería vial tradicional no muestra a tiempo

**Comparación en 2 Columnas (Cifras Reales CTM):**

| Columna Izquierda (Rojo `#EF4444`) | Columna Derecha (Ámbar `#F59E0B`) |
| :--- | :--- |
| **1. La Trampa Spillback** | **2. El Valle de la Muerte en Obra** |
| Acceso directo sin pista de desaceleración: | Buen diseño, pero 8 meses de obra diurna sin plan: |
| • Acceso El Cortijo: **`-99,9%`** *(parece éxito)* | • Demora en faena: **`174 s`** *(`+286%`)* |
| • Vespucio Troncal: **`+1.668%`** (**`2.912 m`** de cola) | • Fila en faena: **`2.758 m`** |
| • Red global: **`4× peor`** (`193 s`) · **`-1.234 viajes/h`** | • Destruye **`401.393 h-persona`** |
| • Payback: **`>60 meses (No recupera)`** | • Payback Vial: **`33,1 meses`** *(casi 3 años)* |

**Pie de slide:**
`Misma demanda · Misma semilla (#42) · Motor físico CTM en Python/NumPy (cero números inventados por LLM)`

> **Notas del presentador (35s):**  
> *"Casi todos comparan solo Hoy versus Obra Terminada. NudoCero modela el ciclo de vida completo en 4 fases con física real de derrame de colas: primero audita si moviste el taco a Vespucio Norte o Ruta 5; y segundo mide el **Valle de la Muerte**, cuántos meses tarda la ciudad en recuperar el tiempo que perdió mientras construías."*

---

## SLIDE 3 — Demo en Vivo (1:30)

**Eyebrow:** `DEMO EN VIVO · SPLIT A/B · MOTOR CTM EN MILISEGUNDOS`

**Título:**
# NudoCero en acción: 3 clics, cero humo

**Instrucción visual en pantalla (puente hacia la app en vivo):**
Mostrar 3 bloques horizontales minimalistas antes de hacer `Alt+Tab` a la app abierta:

1. **PRESET 1 · TRAMPA CLÁSICA (Rojo)** → `2.912 m` de derrame en Vespucio · Payback `>60 meses`
2. **PRESET 2 · VALLE DE LA MUERTE (Ámbar)** → `401.393 h` perdidas en obra · Payback `33,1 meses`
3. **PRESET 3 · ÓPTIMO NUDOCERO (Verde)** → Refuerzo nocturno + `35%` camiones valle · **Payback `4,6 meses`** · **Cero Spillback**

**Cinta inferior de KPIs del Óptimo (CTM Real):**
- Demora Post-Obra: **`14 s` (`-69%`)**
- Fila Máxima Post-Obra: **`242 m` (`-80%`)**
- Fila en Obra c/ Refuerzo: **`495 m` (`-82%` vs obra sin plan)**
- Viajes Completados: **`15.919` (`+315/h`)**

> **Notas del presentador (90s — EN LA APP EN VIVO):**  
> *"Pasemos directo al gemelo digital en vivo. [Alt+Tab] Misma demanda arriba y abajo, semilla `#42`. Clic 1: acceso directo simple —alivia El Cortijo, pero explota casi 3 km de cola en Vespucio Norte y nunca recupera. Clic 2: diseño completo pero obra diurna sin plan —post-obra es genial, pero 8 meses de faena te dejan `33,1 meses` de Payback. Clic 3: **Óptimo NudoCero** —con faena nocturna, 1 pista cerrada y `35%` de camiones fuera de punta, bajamos la fila en obra `82%`, salvamos `345.522 horas-persona` y desplomamos el Payback de `33,1` a **`4,6 meses`** con cero spillback. Y sale con su **Ficha Breve reproducible** lista para imprimir."*

---

## SLIDE 4 — Viabilidad en Terreno y Modelo de Concesión (0:40)

**Eyebrow:** `TERRENO REAL CHILE · TARIFAS TAG VESPUCIO NORTE · PERMISOS CROMA`

**Título:**
# $182M salvan 345.522 horas y alinean a Patagónica, Concesionaria y Estado

**4 Métricas Clave (Bloque Superior):**
- **`$2.690M CLP`** · CAPEX obra completa *(ramal + desaceleración + semáforos + bahía)*
- **`$182M CLP`** · Plan de Refuerzo en obra *(solo **6,8%** del CAPEX · recorta Payback **7,2×**)*
- **`$1.088M CLP/año`** · Beneficio social anual *(12.134 h-persona/mes ahorradas)*
- **`+$48M CLP/año`** · Flujo TAG ganado en Pórtico P8 *(vs **`-$1.020M/año`** perdidos sin desaceleración)*

**Barra Horizontal de Cofinanciamiento Sugerido:**
- **`50%` Patagónica** *(accesibilidad directa + expansión mall)*
- **`30%` Vespucio Norte** *(protege nivel de servicio + captura flujo TAG P8 `$653–$1.959`)*
- **`20%` Mitigación IMIV** *(Ley 20.958)*

**Ruta de Permisos Citados (Croma):**
- *Faena (1–3 meses):* Ocupación de Calzada (Conchalí/SEREMI · DFL 1) + Contingencia UOCT.
- *Operación (6–18 meses):* IMIV (Ley 20.958 · DS 30) + Convenio Conexión Faja Concesionada (DS 900 MOP).

> **Notas del presentador (40s):**  
> *"La pregunta de terreno es quién paga y por qué la concesionaria firmaría. Si construyes sin pista de desaceleración, Vespucio Norte pierde más de mil millones al año en flujo TAG; con el diseño NudoCero gana `+$48M` anuales y protege su velocidad. Invertir apenas `$182M` en refuerzo ahorra `345 mil` horas-persona y entrega la evidencia reproducible que destraba el IMIV y el convenio DS 900."*

---

## SLIDE 5 — Impacto y Escala (0:25)

**Eyebrow:** `NUDOCERO · INFRAESTRUCTURA CON EVIDENCIA REPRODUCIBLE`

**Título:**
# Hoy resuelve El Cortijo. Mañana audita cada obra urbana antes del primer cono.

**Visual Principal (Izquierda):** Captura nítida de la **Ficha Breve PDF en papel blanco** con hash auditable y veredicto verde `CERO SPILLBACK`.

**3 Columnas de Escalamiento (Derecha):**
1. **Polos Logísticos e Inmobiliarios** · Valida accesos e IMIV sin mover el taco al vecino.
2. **Autopistas Concesionadas (MOP)** · Cuantifica derrame en pórticos TAG y negocia cofinanciamiento con datos.
3. **Ciudades y Municipios** · Elimina el *Valle de la Muerte* en obras públicas y corredores Red.

**Frase de cierre en grande:**
> **"Menos tacos prestados. Obras que se pagan en 4,6 meses, no en 3 años."**  
> `NudoCero · Hack Infra Futuro 2026 · Track 02`

> **Notas del presentador (25s):**  
> *"Nuestro motor es agnóstico al lugar: le pasas cualquier grafo vial y demanda, y en segundos entrega la auditoría anti-spillback, el plan de obra y la ficha ejecutiva lista para directorio el lunes. Con NudoCero pasamos de tacos prestados a obras que se pagan en `4,6 meses`. Muchas gracias."*

---

## Anexo — Prompt Rápido para Autogenerar en Gamma.app (Opcional)

```text
Crea una presentación ejecutiva oscura de exactamente 5 slides (16:9, estética Dark Tech #080B11 con acentos cyan #22D3EE, rojo #EF4444, ámbar #F59E0B y esmeralda #10B981, tipografía geométrica + números monospace grandes) para "NudoCero — Digital Twin Anti-Spillback" (Hack Infra Futuro 2026, Track 02 Patagónica, El Cortijo × Vespucio Norte).
Regla estricta: máximo 20 palabras por bloque, cero párrafos largos, priorizar KPIs gigantes y usar exactamente estas cifras reales sin cambiarlas:
- Slide 1: Base hoy 45s demora, 1.196m fila Caletera, 827 viajes pendientes, 380 camiones/h, expansión US$25M.
- Slide 2: 2 puntos ciegos — Trampa Spillback (acceso -99,9% pero Vespucio Troncal +1.668% y 2.912m cola, red 193s, -1.234 viajes/h, Payback >60 meses) vs Valle de la Muerte (8m obra diurna = 174s, 2.758m fila, 401.393h perdidas, Payback 33,1 meses).
- Slide 3: Demo en vivo — 3 Presets (Trampa Spillback -> Valle 33,1m -> Óptimo NudoCero 4,6m, -69% demora a 14s, -80% fila a 242m, -82% fila en obra a 495m, cero spillback).
- Slide 4: Terreno Chile — CAPEX $2.690M, Plan Refuerzo $182M (6,8%) salva 345.522h, Beneficio Social $1.088M/año, TAG +$48M/año (vs -$1.020M/año sin pista), Cofinanciamiento 50% Patagónica / 30% Vespucio Norte / 20% IMIV, permisos IMIV Ley 20.958 y DS 900 MOP.
- Slide 5: Escala nacional + Ficha Breve PDF reproducible + cierre "Menos tacos prestados. Obras que se pagan en 4,6 meses, no en 3 años."
```
