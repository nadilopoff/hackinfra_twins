# Costos de referencia con fuente (nud0)

Este documento junta costos reales de obras parecidas en Chile para las intervenciones del gemelo, y propone rangos para
reemplazar los capex de `backend/data/assumptions.yaml`, que hoy son supuestos sin fuente.
**Todavía no cambia `assumptions.yaml`, el motor ni el frontend.** La integración la hace backend.

- Datos: `backend/data/cost_benchmarks.json`.
- Script: `python -m backend.scripts.harvest_costs`. Usa el caché de Croma en `backend/data/cache/croma/`; con `--refresh` vuelve a consultar.
- Regla del script: cada cifra se extrae con una expresión regular del texto de la fuente. Si el patrón no aparece, el script
  falla. No hay números escritos a mano.
- Conversión: los montos en CLP se pasan a UF con la UF del día de adjudicación o publicación (tablas del SII). Los montos en
  USD usan el dólar observado promedio del mes (SII). Todo se expresa en MM CLP con la **UF del 06‑12‑2026 = $41.481,24** (SII).

## 1. Propuesta por capex (MM CLP a UF del 06‑12‑2026)

| Parámetro | Actual | Propuesta | De dónde sale |
| --- | ---: | --- | --- |
| `capexAccessMClp` (acceso directo) | 1.850 | **738** si la rampa es a nivel. Rango sugerido **738–1.850**: el techo es el valor actual, que no tiene fuente, y da margen para muros, drenaje y cambios de servicios | Rampa de 506 m y 1 pista (arco `acc_direct_ramp` de la red) × UF 33.034 por pista‑km (terceras pistas MOP, General Velásquez 2024) + 6,6% de ingeniería (PID Tramo 6 / OPT6 de Vespucio Norte). Si la rampa necesita estructura, la obra pasa a la clase «enlace», que va de UF 322.000 a UF 1,22 millones (13.357–50.656 MM CLP). Sin expropiaciones |
| `capexDecelLaneMClp` (pista de desaceleración) | 420 | **200–420** | Piso: pista de desaceleración adjudicada en Pirque en nov‑2026 (199,5 MM CLP), pero en una vía local. Para una pista de autopista el costo por largo es 137 MM CLP cada 100 m (Velásquez), así que 420 MM CLP equivale a unos 307 m de pista. El largo lo debe fijar el diseño |
| `capexAdaptiveSignalsMClp` (semáforos adaptativos) | 160 | **124 – 208 – 255** (mín – p50 – máx) | Las 2 intersecciones semaforizadas del modelo (`cal_eb_nudo`, `cal_wb_nudo`) × el costo por intersección de 4 licitaciones adjudicadas entre 2024 y 2026 (62–127 MM CLP cada una). Son semáforos convencionales: **no encontré con fuente el costo extra del control adaptativo** (detectores y software) |
| `capexTruckBayMClp` (bahía de camiones) | 260 | **No se puede proponer un total**: el modelo no define el tamaño de la bahía | Costos por unidad: hormigón 98.300 CLP/m² (SERVIU 2025), estabilizado 50.200 CLP/m² (Puerto de Iquique 2019), 58,7 MM CLP por camión (estacionamiento MOP de Cuya, rural y con acceso propio). Con 260 MM CLP se pavimentan unos 2.645 m² de hormigón o 5.180 m² de estabilizado, o alcanza para 4,4 camiones al costo de Cuya |
| `reinforcementNightWorkMClp` (faena nocturna) | 70 | **+10% a +25%** de la parte de la obra que se hace de noche | En Chile no hay recargo legal por trabajo nocturno (Andersen, Costo Laboral 2026); el sobrecosto viene de iluminación, logística y productividad. La referencia internacional es +10% a +25% (Illinois DOT 2025). Sobre una rampa de 738 MM CLP da 74–184 MM CLP; sobre 1.850 MM CLP da 185–462. **Los 70 actuales quedan bajo ese rango** |
| `reinforcementDetourMClp` (desvío) | 45 | **≈ 53 MM CLP + 1% de la obra** (con el ancho supuesto de abajo) | Pista auxiliar de carpeta asfáltica de 5 cm y base de 20 cm: 1,387 UF/m², o 57.500 CLP/m² (SERVIU 2025). Para los 264 m del tramo en obra (`cal_eb_nudo`) con un ancho de 3,5 m da 53 MM CLP; **ese ancho es un supuesto, no viene de una fuente**. El SERVIU presupuesta la señalización provisoria como el 1% del costo directo |
| `reinforcementTempSignalsMClp` (semáforos de contingencia) | 25 | **Sin fuente**: se mantiene como supuesto | No encontré costos publicados de reprogramar semáforos de contingencia |
| `reinforcementTruckShiftMClpPerPct` (camiones fuera de punta) | 1,2 por punto | **Sin fuente**: se mantiene como supuesto | Hay precedente del mecanismo: el Gobierno rebajó un 50% el peaje a camiones de 2 o más ejes de 00:00 a 07:00 (gob.cl, nov‑2025). El costo sería 50% × peaje del camión × camiones desplazados × días. Las tarifas de categoría 2 y 3 están en el tarifario MOP 2026 de Vespucio Norte, pero la asignación por pórtico hay que revisarla a mano |

## 2. Referencias encontradas

En la columna «Verif.», ✅ significa fuente oficial (Mercado Público, MOP, SERVIU, Ley Chile, memoria de la concesionaria o una
empresa del Estado) y ⚠️ significa prensa o fuente secundaria.

| Ítem | Costo original | MM CLP (UF 06‑12‑26) | Por unidad | Año | Verif. | Fuente |
| --- | --- | ---: | --- | --- | :-: | --- |
| Pista de desaceleración, Av. Virginia Subercaseaux (Pirque), vía local, BIP 40075504 | $199.094.176 adjudicado | 199,5 | 1 pista (largo no publicado) | 2026 | ✅ | [MP 2719-47-B226](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=2719-47-B226) · [monto](https://www.todolicitaciones.cl/licitacion/2719-47-B226/const-pista-desaceleracion-av-virg-subercaseax) |
| Mejoramiento y semaforización cruce Madrid – El Mirador (Villa Alemana) | $108.723.444 | 113,2 | 1 intersección | 2026 | ✅ | [MP 2684-9-LP26](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=2684-9-LP26) |
| Mejoramiento y semaforización cruce Madrid – I. Carrera Pinto (Villa Alemana) | $121.793.751 | 127,3 | 1 intersección | 2026 | ✅ | [MP 2684-58-LP25](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=2684-58-LP25) |
| Construcción semáforos Bustos – Errázuriz (Freire) | $59.478.701 | 62,0 | 1 intersección | 2026 | ✅ | [MP 3935-131-LP25](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=3935-131-LP25) |
| Mejoramiento intersección Malloquito – Rosales con semáforos (Peñaflor, RM) | $85.291.203 | 94,9 | 1 intersección | 2024 | ✅ | [MP 2732-48-LQ23](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=2732-48-LQ23) |
| Terceras pistas Autopista Central, eje General Velásquez: 2 km × 2 sentidos | US$ 5,3 millones («aprox.») | 5.481 | **UF 33.034 (1.370 MM CLP) por pista‑km** | 2024 | ✅ | [DGC MOP](https://concesiones.mop.gob.cl/mop-inicia-operacion-de-nuevas-terceras-pistas-en-eje-general-velasquez-con-una-inversion-de-us-53-millones/) |
| OPT6 Vespucio Norte: enlace tipo molino con Ruta 68 (contrato EPC) | UF 1.221.173,08 neto | 50.656 | 1 enlace | 2022 | ✅ | [Memoria AVN 2022](https://www.avn.cl/Content/AVN/pdfs/memorias/AVN_memoria_2022.pdf) |
| Enlace Vespucio – Independencia (viaducto de 140 m y ramales), sin expropiaciones | UF 322.000 | 13.357 | 1 enlace | 2001 | ⚠️ | [Minuta MOP reproducida](https://chicureo.com/proyectos/mop/enlace_indep.htm) |
| Enlace Peñuelas (paso superior Ruta 5 Norte) | $7.500 millones de 2012 | sin conversión | 1 enlace | 2012 | ⚠️ | [El Día](https://www.diarioeldia.cl/noticias/2012/10/18/26099-autoridades-colocan-primera-piedra-de-enlace-penuelas) |
| Estacionamiento de camiones Cuya, Ruta A‑306 (Vialidad), 40 camiones | $2.257.072.333 adjudicado | 2.350 | **UF 1.416 (58,7 MM CLP) por camión** | 2026 | ✅ | [MOP contratos mar‑2026](https://planeamiento.mop.gob.cl/uploads/sites/12/2026/04/Contratos-Iniciados-marzo-de-2026.pdf) · [MP 687236-18-O124](https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=687236-18-O124) · capacidad: [prensa](https://vilasradio.cl/vialidad-fiscaliza-en-terreno-las-obras-y-la-calidad-del-pavimento-en-el-nuevo-estacionamiento-de-camiones-de-cuya/) |
| Parqueadero de camiones, Puerto de Iquique: 11.800 m² de estabilizado | ~$400 millones (estimado) | 592 | **UF 1,21 (50.200 CLP) por m²** | 2019 | ✅ | [EPI](https://epi.cl/tres-empresas-presentaron-ofertas-para-construir-parqueadero-de-camiones-en-el-puerto-de-iquique/) |
| Patio de hormigón: calzada HCV de 25 cm + base de 20 cm (precio con GG, utilidad e IVA) | UF 2,369/m² | — | **98.300 CLP por m²** | 2025 | ✅ | [SERVIU Valparaíso, Res. 3803/2025](https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf) |
| Pista auxiliar: carpeta asfáltica de 5 cm + base de 20 cm | UF 1,387/m² | — | **57.500 CLP por m²** | 2025 | ✅ | ídem |
| Señalización provisoria (factor del presupuesto SERVIU) | 1% del costo directo | — | — | 2025 | ✅ | ídem |
| Ingeniería PID Obras Tramo 6, Vespucio Norte (monto máximo MOP) | UF 80.000 | 3.318 | 6,6% del contrato OPT6 | 2016 | ✅ | [DS MOP 270](https://www.bcn.cl/leychile/navegar?idNorma=1102702) |
| Walmart paga a Autopista Central por conservar y operar sus obras de mitigación (no es el costo de construirlas) | UF 98.483,02 | 4.085 | pago único | 2019 | ✅ | [DS MOP 133](https://www.bcn.cl/leychile/navegar?idNorma=1146557) |
| Costanera Center: 54 mitigaciones viales a cargo de Cencosud (tope estimado) | hasta US$ 35 millones | 35.166 | 651 MM CLP por medida | 2019 | ⚠️ | [Diario Financiero](https://www.df.cl/empresas/retail/el-millonario-costo-para-cencosud-que-tuvo-la-paralizacion-del) |
| Recargo legal por trabajo nocturno en Chile | 0% | — | — | 2026 | ✅ | [Andersen, Costo Laboral 2026](https://chirgwin.cl/wp-content/uploads/2026/03/Costo-Laboral-2026-Final-febrero.pdf) |
| Sobrecosto de la faena nocturna en carreteras (referencia internacional) | +10% a +25% | — | — | 2025 | ✅ | [Illinois DOT](https://idot.illinois.gov/about-idot/stay-connected/idot-blog/nighttime-the-right-time-for-construction.html) |
| Rebaja de peaje a camiones de madrugada (precedente del incentivo) | 50% de 00:00 a 07:00 | — | — | 2025 | ✅ | [gob.cl](https://www.gob.cl/noticias/peaje-luca-fin-semana-largo-medidas-feriados-iglesias-evangelicas-todos-santos/) |

Rangos por unidad, en UF:

- Intersección semaforizada: 1.495 / 2.508 / 3.069 (mín / p50 / máx, 4 licitaciones).
- Pista‑km urbana: 33.034 (1 sola referencia).
- Patio de camiones: 1,21 a 2,37 por m² (estabilizado a hormigón).

## 3. Lo que no encontré o no se pudo usar

- **Mercado Público** no es un dataset de Croma. Las licitaciones se leyeron con la extracción web de Croma desde la ficha
  pública (fechas y presupuesto) y desde todolicitaciones.cl, que replica el monto adjudicado que informa el organismo.
- **BIP (MDSF):** las fichas no se pudieron leer vía Croma. Se citan los códigos BIP que aparecen en las licitaciones.
- **Contraloría:** busqué «pista de desaceleración» y «obras de mitigación vial costo concesionaria». Los dictámenes que
  aparecen no traen montos unitarios; la lista queda registrada en `contraloriaChecked` del JSON.
- **SEIA:** no encontré la inversión declarada para la obra vial de un mall, solo totales del proyecto.
- **Sin fuente:** el costo extra del control adaptativo, el costo de programar semáforos de contingencia y el costo por
  punto porcentual de camiones movidos fuera de punta.
- **Cuidado con:**
  - Pirque es una vía local, así que su costo queda bajo el de una pista de autopista.
  - Cuya es una obra rural con su propio acceso, así que su costo por camión es una cota alta para una bahía dentro de un predio.
  - Los enlaces de 2001 y 2012 están en UF o en pesos nominales; la UF corrige por IPC, no por el costo de construcción.
  - Velásquez es una única referencia y su inversión es «aproximada».
- **Discrepancia en Pirque:** la ficha de Mercado Público declara un monto estimado de 1.000 a 2.000 UTM, pero el monto
  adjudicado ($199 millones) queda sobre ese rango. La prensa habla de unos $237 millones, ITO incluido.

## 4. Cómo integrarlo (sugerencia para backend)

1. Para cada capex, reemplazar `source` por la fila de la tabla 1 y dejar `verified: false` cuando el valor sea derivado:
   acceso, pista de desaceleración y desvío dependen de una geometría que todavía falta validar con Patagónica.
2. Los semáforos son el único capex con un rango directo (124–208–255). Se puede usar el p50 de 208 y la fuente de las 4
   licitaciones.
3. Para la bahía, primero hay que fijar su tamaño (m² o número de camiones) y después multiplicar por el costo por unidad.
