# NudoCero — Checklist QA Pre-Mesa (3 Minutos · 1 Página)

> **Cuándo usarlo:** Exactamente **5 minutos antes** de que empiecen a pasar los jueces en Fase 1 (Torneo por Mesas). Si todo está marcado, la mesa es invencible.

---

## Minuto 1 — Pantalla, Conexión y Reproducibilidad (0:00 → 1:00)

- [ ] **Pantalla lista:** Navegador en pantalla completa (`F11`), zoom `100%`, vista **`Split A/B`** activa, velocidad **`2x`**, se ven sin scroll los 3 presets + ambos mapas + 4 KPIs.
- [ ] **Estado backend:** Badge superior en verde **`FASTAPI LIVE`** (motor CTM conectado en `localhost:8000` o deploy). *Si marca `MOTOR LOCAL DEMO`, revisar que `uvicorn` esté corriendo; igual nunca bloquea la demo.*
- [ ] **Garantía determinista visible:** Arriba aparece **`SEED #42`** + hash reproducible; abajo aparece **`MISMA DEMANDA`** fija al cambiar de preset.
- [ ] **Cámaras sincronizadas:** Arrastrar mapa izquierdo → el derecho se mueve en espejo sin saltos.
- [ ] **Audio probado:** Volumen del notebook al **85%**, modo *No Molestar* activado (cero notificaciones de Slack/WhatsApp).

---

## Minuto 2 — Prueba de los 3 Presets de 1 Clic (1:00 → 2:00)

| Clic | Qué debe aparecer en pantalla (Cifras reales CTM · `Seed #42`) | OK |
| :--- | :--- | :-: |
| **1. `PRESET 1 · TRAMPA CLÁSICA`** *(Rojo)* | Salta a `Post-Obra` + `Anti-Spillback`. Banner **ROJO** (`SÍ · DERRAME DETECTADO`). El Cortijo/Caletera bajan `-99%`, pero Vespucio Troncal salta a **`~275 s`** (`2.912 m` cola), red **`193 s`**, viajes bajan a **`14.370`**, Payback dice **`>60 meses (No recupera)`**. | [ ] |
| **2. `PRESET 2 · VALLE DE LA MUERTE`** *(Ámbar)* | Salta a `En Obra (Sin Refuerzo)` + `Obra & Payback`. Demora en obra **`174 s`**, fila **`2.758 m`**, gráfico muestra caída profunda (**`401.393 h`** perdidas) y **Payback sin plan = `33,1 meses`**. | [ ] |
| **3. `PRESET 3 · ÓPTIMO NUDOCERO`** *(Verde)* | En `Obra & Payback`: fila en obra baja a **`495 m` (`-82%`)**, horas perdidas caen a **`55.870 h`**, **Payback c/ Refuerzo = `4,6 meses`**. Al pasar a `Post-Obra`: banner **VERDE** (`NO · CERO SPILLBACK`), demora **`14 s` (`-69%`)**, fila **`242 m` (`-80%`)**, viajes **`15.919`**. | [ ] |
| **Chequeo `En Terreno`** | Muestra barra **`50% Patagónica · 30% Vespucio Norte · 20% IMIV`**, TAG **`+$48M/año`** (P8 `$653–$1.959`) y 4 permisos chilenos con citas legales (IMIV Ley 20.958 · DS 900 MOP). | [ ] |

---

## Minuto 3 — Interacción, Voz, Ficha PDF y Respaldo (2:00 → 3:00)

- [ ] **Interacción en vivo (10s):** En `Anti-Spillback`, activar y desactivar **`+25% Mall Abierto`** → recalcula en `<1 s` sin errores. En `IA Copilot`, verificar que los chips de **What-If** y el botón **Buscar Óptimo** responden.
- [ ] **Voz Ejecutiva (15s):** Clic en **`Veredicto Voz (15s)`** → suena claro y **`Detener Voz`** corta el audio inmediato.
- [ ] **Ficha Breve PDF:** Clic en **`Ficha Breve`** → números limpios **sin decimales feos** (ej. `45 s`, `1.196 m`, `15.604`), Payback `>=999` muestra `>60 meses (No recupera)`. Abrir vista previa `Imprimir / PDF`: fondo **blanco nítido**, texto negro legible, cabe en 1 página A4.
- [ ] **Plan B Anti-Caída:** Confirmar que existen respaldo local (si cae WiFi o FastAPI, la UI cambia sola a `MOTOR LOCAL DEMO` y la voz usa Web Speech `es-CL`). **Dejar la pantalla lista en Split A/B antes de recibir al juez.**

---

## Emergencias en 10 Segundos (Solo si algo falla)

- **Se congeló el mapa:** `Ctrl + R` (recarga limpia en `<2 s`, mantiene `SEED #42`).
- **No suena ElevenLabs:** No entrar en pánico — el botón cae automático a voz del navegador (`es-CL`); si hay mucho ruido en el salón, mostrar directo la **Ficha Breve** y leer el veredicto en 5 segundos.
- **El backend FastAPI se cayó:** NudoCero ya tiene fallback automático sin internet (`MOTOR LOCAL DEMO`); seguir el pitch exactamente igual sin mencionarlo.
