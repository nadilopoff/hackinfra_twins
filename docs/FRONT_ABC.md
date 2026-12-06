# Front NudoCero: A · B · C (brief para Nahum)

**Problema:** la página muestra demasiado. Un juez tiene ~3 minutos en la mesa y se queda con 3 números, no con 30.
**Regla:** una pantalla, tres actos. Cada acto = **un estado del mapa + un número grande + una frase**. Todo lo demás va a
un "Ver detalle" colapsado o se saca de la vista principal.

Todas las cifras de abajo salen del motor (`/api/simulate/compare` con los presets) o de fuentes verificadas
(`docs/DATOS_VERIFICADOS.md`). **El front no escribe números a mano: los lee de la API o de los JSON precalculados.**

---

## A · HOY — "El taco no está en la autopista, está en la puerta de El Cortijo"

- **Mapa:** fase `base`, fila roja en la caletera frente a El Cortijo.
- **Número grande:** **1,2 km de fila** frente a El Cortijo (`phases.base.kpis.maxQueueMeters` = 1.196 m).
- **Apoyo (máx. 2):**
  - **4 min 16 s** de demora por vehículo en la caletera (`byCorridor[caletera].baseDelaySec` = 256 s).
  - **20 buses/h** quedan atrapados ahí (11 recorridos, dato real de Red Movilidad: `ground-truth.transit`).
- **Frase:** "Hoy la fila para entrar a El Cortijo bloquea la caletera y atrapa a los buses."

## B · LA OBRA — "El costo que nadie mide: los meses de obra"

- **Mapa:** fase `construction_raw` vs `construction_reinforced` (un solo interruptor: **Sin plan / Con Plan de Refuerzo**).
- **Número grande:** horas-persona perdidas durante la obra: **472.598 → 11.582** (−98 %)
  (`payback.constructionLostHoursRaw` / `constructionLostHoursReinforced`, preset 3).
- **Apoyo:** la inversión se recupera en **30 meses sin plan** vs **menos de 1 mes con el plan** (`paybackMonthsRaw` / `paybackMonthsReinforced`).
- **La trampa (preset 1), en una línea:** "Un acceso sin pista de desaceleración saca la fila de la caletera… y la tira a la
  troncal: de 25 a 290 s por vehículo." → chip grande **¿Movió el taco? SÍ** (rojo). Preset 3: **NO** (verde).
- **Frase:** "No basta con elegir la obra: hay que elegir cómo se construye."

## C · LA DECISIÓN — "No elijas una obra, elige una secuencia"

- **Mapa:** fase `post_construction`.
- **Número grande:** **15.700 horas-persona ahorradas al mes** (`payback.monthlySavedHoursPost`).
- **Apoyo:**
  - Demora media de la red: **51 s → 20 s** por vehículo.
  - Gráfico de 3 curvas de `/api/sequence`: **bahía de camiones primero rinde desde el mes 3**; todo junto, desde el mes 11.
  - Quién paga: precedente real **DS MOP 133** (Walmart pagó obras dentro de Autopista Central). Patagónica ya planea un
    mall de US$ 25 M en El Cortijo → su mitigación vial puede financiar esto.
- **Frase:** "Primero ordenamos la entrada de camiones (sin cerrar pistas), después construimos el acceso con plan."

---

## Qué sacar de la vista principal

PerksStatusBar (pasa a un ícono pequeño o a la ficha), 2D/3D, los 4 KPIs por fase, la auditoría completa por corredor,
la tabla de co-financiamiento, las tarifas TAG, los permisos, el panel IA. **Todo eso sigue existiendo** en "Ver detalle"
y en la Ficha Breve. La Ficha es donde va la profundidad, no la pantalla.

## No vender humo: cómo decir cada cifra

| Cifra | Cómo decirla | Por qué |
|---|---|---|
| 1,2 km de fila, 51→20 s, horas-persona | "según el gemelo, con la misma demanda" | Es resultado del modelo, calibrado con supuestos |
| 20 buses/h, 11 recorridos | dato duro (Red Movilidad) | Verificado |
| Tarifas TAG, valor del tiempo 3.338 CLP/h | dato duro (MOP / MDSF 2026) | Verificado |
| DS MOP 133 (Walmart), DS 270, IMIV 60 días | dato duro, con link a bcn.cl | Verificado |
| CAPEX 2.690 MM CLP, costo del refuerzo | **no ponerlo en grande**; "estimación por validar con Patagónica" | Supuesto |
| "Ahorro de 856 MM CLP/año" | solo como "valor social del tiempo", nunca como plata que alguien recibe | Es valor social, no caja |
| Bahía de camiones | "si la recepción interna es el cuello de botella (por confirmar con Patagónica)" | Supuesto clave no verificado |

## Demo en vivo (lo que más pega)

Un solo momento interactivo, en el acto B o C: **el juez decide**.
1. Le pasamos el control: "¿Qué cambiarías?". Tres botones grandes: **Quitar pista de desaceleración** · **Obra de día sin plan** · **Mall abierto +25 %**.
   Y un cuadro para escribir lo que quiera (`/api/what-if` con Mistral).
2. El motor recalcula **en vivo** (~20 ms en local) y el mapa cambia delante de él: la fila se mueve a la troncal, aparece "¿Movió el taco? SÍ".
3. Mostrar el hash reproducible: "mismo escenario, mismo resultado; escanéalo y lo corres tú".

Para que no falle en la mesa: backend y front corriendo **locales en el notebook** (no Vercel), los 3 botones precalculados
como respaldo, y el video `demo/screenshots/tour.mp4` como plan C.
