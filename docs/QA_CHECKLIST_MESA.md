> ⚠️ **OBSOLETO (6-dic, 06:00):** este documento tiene cifras y nombres antiguos. Usar `docs/GUION_DEMO_JUEZ.md`, `docs/CHECKLIST_MESA.md` y la presentación `/nud0/presentacion`.

# NudoCero — Checklist QA Pre-Mesa (3 Minutos · 1 Página)

> **Cuándo usarlo:** Exactamente **5 minutos antes** del Torneo por Mesas.  
> **Lema:** *"No elijas una obra, elige una secuencia."* · **Cifras oficiales:** CTM calibrado `b8c1606` (`Seed #42`, `2.400 autos/h` + `380 camiones/h`) + Croma (`docs/DATOS_VERIFICADOS.md`).

---

## Minuto 1 — Pantalla, Conexión y Reproducibilidad (0:00 → 1:00)

- [ ] **Pantalla lista:** Navegador en pantalla completa (`F11`), zoom `100%`, vista **`Split A/B`** activa, velocidad **`2x`**, se ven sin scroll los 3 presets + ambos mapas + 4 KPIs.
- [ ] **Estado backend:** Badge superior en verde **`FASTAPI LIVE`** (motor CTM conectado). *Si marca `MOTOR LOCAL DEMO`, revisar `uvicorn`; igual nunca bloquea la demo.*
- [ ] **Base verificada visible:** **`SEED #42`** + hash + **`MISMA DEMANDA`** (`2.400 autos/h · 380 camiones/h`). Base muestra **`51 s`** (`51,1 s`), fila **`1.196 m`**, **`15.304`** completados, **`862`** pendientes.
- [ ] **Cámaras sincronizadas y Guía:** Arrastrar mapa izquierdo → el derecho se mueve en espejo. Probar tecla **`G`** → abre/oculta `DemoGuideOverlay` (dejarlo oculto antes de que llegue el juez).
- [ ] **Audio limpio:** Volumen al **85%**, *No Molestar* activado (cero popups).

---

## Minuto 2 — Prueba de los 3 Presets + Secuencia (1:00 → 2:00)

| Clic | Qué debe aparecer en pantalla (Cifras exactas CTM `b8c1606` · `Seed #42`) | OK |
| :--- | :--- | :-: |
| **1. `PRESET 1 · TRAMPA CLÁSICA`** *(Rojo)* | Salta a `Post-Obra` + `Anti-Spillback`. Banner **ROJO** (`SÍ · DERRAME DETECTADO`, score `0,91`). Acceso/Caletera bajan `-99%`, pero Vespucio Troncal salta a **`290 s`** (**`3.173 m`** cola), red **`199 s`** (`+290%`), completados caen a **`14.095`** (`-1.209`), Payback **`>60 meses (No recupera)`**, TAG **`-$867M/año`**. | [ ] |
| **2. `PRESET 2 · VALLE DE LA MUERTE`** *(Ámbar)* | Salta a `En Obra (Sin Refuerzo)` + `Obra & Payback`. En obra (8m, 2 pistas día): demora **`203 s`** (`202,5 s`), fila **`3.181 m`**, **`563.569 h`** perdidas → **Payback sin plan = `35,9 meses`**. | [ ] |
| **3. `PRESET 3 · ÓPTIMO NUDOCERO`** *(Verde)* | En `Obra & Payback` (Refuerzo **`$182M`** / `6,8%` CAPEX `$2.690M`): demora obra baja a **`60 s`** (`59,7 s`), fila cae `-83%` a **`480 m`**, horas perdidas caen `-97,5%` (`11.582 h` vs `472.598 h`), **Payback cae de `30,1m` → `0,7 meses`**. En `Post-Obra`: banner **VERDE** (`NO · CERO SPILLBACK`), demora **`20 s`** (`19,6 s`, `-61,6%`), fila **`433 m`**, **`15.595`** viajes. | [ ] |
| **Chequeo `En Terreno` & Optimizador** | `En Terreno`: **50% Patagónica · 30% Vespucio · 20% IMIV**, beneficio **`$856M/año`** (MDSF 2026), TAG P8 (`$653–$1.960`, `+$5,3M/año`), permisos Croma (**DS 133 Walmart UF 98.483**, IMIV 60d, `OF144352N26`), **20 buses Red/h**, Metro **333 m**, Mall **US$ 25,2M**. En `IA Copilot`: optimizador evalúa **192 combinaciones** → **Solo Bahía (`$260M`)** baja `51,1s → 15,2s` (`-70,3%`, `0,0m` payback). | [ ] |

---

## Minuto 3 — Interacción, Voz, Ficha PDF y Respaldo (2:00 → 3:00)

- [ ] **Prueba `+25% Mall Abierto`:** En `Anti-Spillback`, activar y desactivar `+25%` → recalcula `<1 s` sin error (en `1,25×`: Base `267 s`, Preset 1 `469 s`, Preset 3 `207 s`, cero spillback).
- [ ] **Voz Ejecutiva (15s):** Clic en **`Veredicto Voz (15s)`** → suena claro y **`Detener Voz`** corta inmediato.
- [ ] **Ficha Breve PDF:** Clic en **`Ficha Breve`** → KPIs redondeados sin floats feos (`51 s`, `1.196 m`, `15.304`), Preset 1 dice `>60 meses (No recupera)`. Vista previa `Imprimir / PDF`: fondo **blanco nítido**, cabe en 1 hoja A4, sin `DemoGuideOverlay`.
- [ ] **Plan B Anti-Caída:** Si cae WiFi/FastAPI, la app sigue operando en `MOTOR LOCAL DEMO` y la voz cae automático a Web Speech `es-CL`. **Dejar pantalla en Split A/B antes de recibir al juez.**

---

## Emergencias en 10 Segundos

- **Mapa congelado:** `Ctrl + R` (`<2 s`, mantiene `SEED #42`).
- **Sin audio o salón ruidoso:** Abrir **`Ficha Breve`** y cerrar leyendo el veredicto + secuencia (`51,1s → 15,2s` Solo Bahía; `30,1m → 0,7m` Payback).
- **Juez cuestiona un supuesto:** Citar **`docs/DATOS_VERIFICADOS.md`** — *"Separamos explícitamente datos Croma (MOP/MDSF 2026/Red/DS 133) de supuestos de aforo reemplazables en segundos."*
