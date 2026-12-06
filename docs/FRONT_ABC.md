# Front nud0: A · B · C (brief para Nahum)

**Problema:** la página muestra demasiado. Un juez tiene ~3 minutos en la mesa y se queda con 3 números, no con 30.
**Regla:** una pantalla, tres actos. Cada acto = **un estado del mapa + un número grande + una frase**. Todo lo demás va a
un "Ver detalle" colapsado o se saca de la vista principal.

Todas las cifras de abajo salen del motor (`/api/simulate/compare` con los presets) o de fuentes verificadas
(`docs/DATOS_VERIFICADOS.md`). **El front no escribe números a mano: los lee de la API o de los JSON precalculados.**

---

## A · HOY — "El taco no está en la autopista, está en la puerta de El Cortijo"

- **Mapa:** fase `base`, fila roja en la caletera frente a El Cortijo.
- **Número grande:** **1,1 km de fila** frente a El Cortijo (`phases.base.kpis.maxQueueMeters` = 1.121 m).
- **Apoyo (máx. 2):**
  - **3 min 53 s** de demora por vehículo en la caletera (`byCorridor[caletera].baseDelaySec` = 233 s).
  - **20 buses/h** quedan atrapados ahí (11 recorridos, dato real de Red Movilidad: `ground-truth.transit`).
- **Frase:** "Hoy la fila para entrar a El Cortijo bloquea la caletera y atrapa a los buses."

## B · LA OBRA — "El costo que nadie mide: los meses de obra"

- **Mapa:** fase `construction_raw` vs `construction_reinforced` (un solo interruptor: **Sin plan / Con Plan de Refuerzo**).
- **Número grande:** horas-persona perdidas durante la obra: **481.796 → 12.096** (−97 %)
  (`payback.constructionLostHoursRaw` / `constructionLostHoursReinforced`, preset 3).
- **Apoyo:** la inversión se recupera en **33 meses sin plan** vs **menos de 1 mes con el plan** (`paybackMonthsRaw` / `paybackMonthsReinforced`).
- **La trampa (preset 1), en una línea:** "Un acceso sin pista de desaceleración saca la fila de la caletera… y la tira a la
  troncal: de 25 a 290 s por vehículo." → chip grande **¿Movió el taco? SÍ** (rojo). Preset 3: **NO** (verde).
- **Frase:** "No basta con elegir la obra: hay que elegir cómo se construye."

## C · LA DECISIÓN — "No elijas una obra, elige una secuencia"

- **Mapa:** fase `post_construction`.
- **Número grande:** **14.600 horas-persona ahorradas al mes** (`payback.monthlySavedHoursPost`).
- **Apoyo:**
  - Demora media de la red: **49 s → 20 s** por vehículo, sin mover el taco a otra calle (`movedCongestion: false`).
  - La secuencia es: acceso con pista de desaceleración **+ cómo se construye** (faena nocturna, camiones fuera de punta,
    desvío y semáforos de contingencia). Con eso la obra se paga en **menos de 1 mes** en vez de 33.
  - Quién paga: precedente real **DS MOP 133** (Walmart pagó obras dentro de Autopista Central). Patagónica ya planea un
    mall de US$ 25 M en El Cortijo → su mitigación vial puede financiar esto.
- **Frase:** "La misma obra, construida con plan, se paga en semanas y no mueve el taco."

---

## Qué sacar de la vista principal

PerksStatusBar (pasa a un ícono pequeño o a la ficha), 2D/3D, los 4 KPIs por fase, la auditoría completa por corredor,
la tabla de co-financiamiento, las tarifas TAG, los permisos, el panel IA. **Todo eso sigue existiendo** en "Ver detalle"
y en la Ficha Breve. La Ficha es donde va la profundidad, no la pantalla.

## No vender humo: cómo decir cada cifra

| Cifra | Cómo decirla | Por qué |
|---|---|---|
| 1,1 km de fila, 49→20 s, horas-persona | "según el gemelo, con la misma demanda" | Es resultado del modelo, calibrado con supuestos |
| 20 buses/h, 11 recorridos | dato duro (Red Movilidad) | Verificado |
| Tarifas TAG, valor del tiempo 3.338 CLP/h | dato duro (MOP / MDSF 2026) | Verificado |
| DS MOP 133 (Walmart), DS 270, IMIV 60 días | dato duro, con link a bcn.cl | Verificado |
| CAPEX 2.690 MM CLP, costo del refuerzo | **no ponerlo en grande**; "estimación por validar con Patagónica" | Supuesto |
| "Ahorro de 856 MM CLP/año" | solo como "valor social del tiempo", nunca como plata que alguien recibe | Es valor social, no caja |

## Demo en vivo: el juez decide con el optimizador (QR)

Primero la **solución de ingeniería**, después la **solución social**. El juez no elige A/B/C: dice qué le importa.

1. En la pantalla: botón **Modo juez** (abajo a la izquierda) → aparece un QR. El juez lo escanea (`/juez` en su celular).
2. En el celular elige **qué le importa**: *Menos taco* · *Menos plata* · *Menos molestia en la obra*, y dos condiciones:
   *Quiero el acceso directo desde Vespucio* y *Con el mall abierto (+25 %)*. O lo escribe: «me importa más el taco que la plata».
3. Aprieta **APLICAR**. El optimizador revisa las **192 combinaciones** ya evaluadas en el gemelo, **descarta las 96 que mueven
   el taco** y elige la mejor para su prioridad. El mapa de la pantalla cambia frente a él.
4. **"¿Y para la gente?"** → la pantalla muestra la solución social: **14.600 horas-persona ahorradas al mes**, demora
   **49 s → 20 s**, **20 buses/h** liberados y en cuánto se paga.

Lo que va a pasar (para que nadie se sorprenda en la mesa):
- Sin condiciones, el gemelo dice que **lo mejor es la bahía de camiones sin obra vial** (−69 % de demora, 260 MM CLP). Es el
  hallazgo honesto: decirlo así ("el gemelo nos contradijo") suma, no resta.
- Si exige el acceso directo: *menos plata* → acceso + pista sin refuerzo, pero **la obra sube la demora +271 %**;
  *menos molestia* → el mismo acceso con faena nocturna y camiones fuera de punta: **+18 %**. Ese contraste es el mensaje:
  **"No elijas una obra, elige una secuencia."**
- El mapa base es **satelital** (Esri). `?mapa=oscuro` vuelve al mapa oscuro.

Para que no falle: el celular necesita la web pública (nudocero.vercel.app) y la sesión vive en Redis en Vercel. Plan B: los
3 presets en la pantalla. Plan C: el video `demo/screenshots/tour.mp4`.

## El Cortijo es un SECTOR (no un punto) · ficha al hacer clic

- En el mapa, **Sector El Cortijo** = polígono celeste punteado: Parque Industrial y Centro Empresarial El Cortijo
  (Av. Américo Vespucio 2680, Conchalí, de Patagónica), sacado de OpenStreetMap con sus calles internas privadas.
- Los accesos (ingreso, egreso y bahía de camiones) siguen las **calles internas reales** de OSM, y el modelo usa esos largos.
  Por eso las cifras cambiaron un poco (fila 1,2 → 1,1 km; ahorro 15.700 → 14.600 h-persona/mes). Los veredictos no cambian.
- **Mall proyectado (aprox.)** = zona naranja en el frontis sobre Vespucio, junto a DKo Home. La prensa lo ubica "en el frontis
  del parque industrial"; la ubicación exacta no es pública, por eso dice "aprox.".
- **Clic** en el sector, el mall, la rampa propuesta o la bahía abre una ficha con costo estimado, plazo de obra, demora durante
  y después de la obra, si mueve el taco y en cuánto se paga. Datos de `GET /api/sector` (respaldo `public/mock/sector.json`).
  Si abre el mall sin hacer nada, la demora sube de 49 a 265 s y la fila de 1,1 a 2,9 km, según el gemelo.

## nud0 es para cualquier nudo con congestión (El Cortijo = caso piloto)

Lo que debe decir el front (textos sugeridos):
- **Titular de portada:** "nud0 · Prueba obras viales antes de construirlas, en cualquier nudo con congestión."
- **Bajada:** "Caso piloto: Sector El Cortijo / Vespucio Norte (Conchalí)". El Cortijo va como *caso*, nunca como el nombre del producto.
- **Acto C, una línea extra:** "El mismo gemelo sirve para cualquier cruce, corredor o acceso: cambian la red (OpenStreetMap), la
  demanda y el menú de obras; el motor, la auditoría anti-traslado y el optimizador son los mismos."
- **Opcional:** un chip "Próximos nudos" que lleve a `docs/OTROS_NUDOS.md` (candidatos reales con fuente).
- No mostrar cifras de otros nudos: solo El Cortijo está modelado. Detalle honesto en `docs/REPLICAR_EN_OTRO_NUDO.md`.
