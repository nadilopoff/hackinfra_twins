# NudoCero · Datos verificados y supuestos

Generado desde `backend/data/cache/croma_snapshot.json` (cosecha Croma 2026-12-05T22:24:44+00:00). No editar a mano: `python -m backend.scripts.make_evidence_doc`.

## Verificados (con fuente)

| Dato | Valor | Fuente |
|---|---|---|
| Tarifa TAG 2026 P8 Ruta 5 Norte – Condell (Km 26,64) (cat. 1) | TBFP $653,18 · TBP $1.306,36 · TS $1.959,54 | [MOP tarifario 2026](https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/VESPUCIO-NORTE.pdf) |
| Tarifa TAG 2026 P13 Recoleta – Pedro Fontova (cat. 1) | TBFP $412,00 · TBP $824,01 · TS $1.236,01 | [MOP tarifario 2026](https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/VESPUCIO-NORTE.pdf) |
| Transacciones Vespucio Norte (ago 2026) | 26.831.290/mes | [Díptico MOP](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf) |
| Vehículos pesados en Vespucio Norte | 12,4% | [Díptico MOP](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf) |
| Transacciones facturables | 85,2% | [Díptico MOP](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf) |
| Ingresos por peaje (ago 2026) | 273.114 UF/mes | [Díptico MOP](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf) |
| Fin de la concesión Vespucio Norte | 2033 (inicio 23-04-2003, 30 años) | [Díptico MOP](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf) |
| Valor social del tiempo urbano (en vehículo) | 3.338 CLP/h-pasajero | [MDSF Precios Sociales 2026](https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf) |
| Valor social del tiempo de la carga | 12.954 CLP/h-camión | [MDSF Precios Sociales 2026](https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf) |
| Recorridos de bus frente a El Cortijo | 308, 425, 428, 429, 429c, B07, B08, B11, B18, B37, B43 | Red Movilidad vía Croma |
| Buses/h en caletera oriente (zona de obra), punta AM | 20,0 | Red Movilidad vía Croma (PB503) |
| Buses/h en caletera poniente, punta AM | 54,5 | Red Movilidad vía Croma (PB519) |
| Metro Los Libertadores (L3) | a 333 m del portón | Red Movilidad vía Croma |
| Sponsor | Centro de Empresas El Cortijo (Av. Américo Vespucio 2680, Conchalí), desde 1992; Patagónica Holding nace en 1993 con el proyecto El Cortijo. | [fuente](https://elcortijo.cl/), [fuente](https://elcortijo.cl/nosotros/) |
| Proyecto mall abierto El Cortijo | US$ 25,2 M, ingresado a la municipalidad (ene 2026) | [fuente](https://www.df.cl/regiones/magallanes/holding-patagonica-de-magallanes-proyecta-invertir-us-25-millones-para), [fuente](https://www.adnradio.cl/2026/01/23/este-es-el-nuevo-mall-abierto-que-podria-abrir-en-santiago-inversion-de-us-25-millones/) |
| IMIV: plazo SEREMITT para IMIV Intermedio/Mayor | 60 días corridos (30 para el informe corregido) | [DS 30 MTT](https://www.bcn.cl/leychile/navegar?idNorma=1131679) |
| Precedente Decreto 270 MOP | Oficio Inspector Fiscal 21-09-2016 → decreto 21-12-2016 → toma de razón CGR 03-05-2017 → publicación 12-05-2017 (≈ 8 meses) | [bcn.cl](https://www.bcn.cl/leychile/navegar?idNorma=1102702) |
| Precedente Decreto 127 MOP | Oficio DOM Huechuraba 11-07-2016 → decreto 28-08-2024 (proceso largo) | [bcn.cl](https://www.bcn.cl/leychile/navegar?idNorma=1207653) |
| Precedente obras pagadas por privado (Walmart – Autopista Central) | Pago único a la concesionaria: UF 98.483,02; Oficio SEREMITT RM 09-04-2015 → RCA 16-12-2016 → conformidad técnica PID 2017 → obras recepcionadas 31-07-2019 → decreto 11-11-2019 → publicación 13-06-2020 | [Decreto 133](https://www.bcn.cl/leychile/navegar?idNorma=1146557) |
| Contraloría OF144352N26 | El procedimiento previsto para la modificación de contratos de concesión de obras públicas no considera la realización de consultas ciudadanas obligatorias. | Contraloría vía Croma |
| Diagnóstico oficial del sector (EAE Plan Seccional, MINVU 2024) | “el nivel de flujo es tal que supera su capacidad, aumentando los tiempos en desplazamiento considerablemente.” | [IAC EAE](https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf) |
| Diagnóstico oficial del sector (EAE Plan Seccional, MINVU 2024) | “los vehículos de caga mediana y pesada generan mayor tráfico lo que retrasa el transporte público” | [IAC EAE](https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf) |

## Supuestos NO verificados (no presentarlos como dato duro)

| Supuesto | Valor | Nota |
|---|---|---|
| `demand.occupancyPersonsPerCar` | 1.4 personas/auto | EOD Santiago 2012 aprox. POR VERIFICAR |
| `demand.occupancyPersonsPerTruck` | 1.0 personas/camión | Supuesto |
| `demand.peakHoursPerDay` | 3 h/día | Horas punta equivalentes por día hábil (mañana + tarde) |
| `demand.inducedDemandPostPct` | 3 % | CARB 2025: +3-8% corto plazo. NO se aplica en /compare (misma demanda); solo sensibilidad |
| `demand.busOccupancyPax` | 40 pasajeros/bus | Supuesto de carga media en punta (DTPM no publica carga por paradero). POR VERIFICAR |
| `demand.backgroundCarsPerHour` | ver YAML veh/h | Supuesto de orden de magnitud para autopista urbana de 3 pistas en punta. REEMPLAZAR con aforos Vespucio Norte / UOCT |
| `demand.backgroundTrucksPerHour` | ver YAML veh/h | Troncal ajustada a ~12% pesados (dato MOP VNE ago 2026: 12,4%) manteniendo las PCE de la calibración (cada camión extra = 1,8 autos menos) |
| `demand.sourceShareCars` | ver YAML fracción | Supuesto calibrado a ojo; reemplazar con aforos de la concesionaria / UOCT |
| `demand.sourceShareTrucks` | ver YAML fracción | Supuesto: alta proporción de camiones hacia/desde El Cortijo y Ruta 5 |
| `demand.turnRatiosCars` | ver YAML fracción | Supuesto; con acceso directo, parte de los que hoy entran por caletera usan la rampa (ver accessRampCapture) |
| `demand.turnRatiosTrucks` | ver YAML fracción | Supuesto |
| `demand.rampShiftFromCaletera` | 0.6 fracción | Con acceso directo, fracción de los viajes caletera→El Cortijo (desde cal_eb_w) que pasan a troncal + rampa directa |
| `demand.peakShapeAmplitude` | 0.3 fracción | Perfil de llegadas dentro de la hora punta: 1 + a·(sin(πt/T) − 2/π) (promedio 1) |
| `intervention.noDecelLaneTroncalCapacityFactor` | 0.72 x | Frenazo en troncal por salida sin pista de desaceleración: -28% capacidad en el tramo |
| `intervention.decelLaneTroncalCapacityFactor` | 1.0 x | Con pista de desaceleración la troncal no pierde capacidad |
| `intervention.directRampLanes` | 1 pistas | Diseño propuesto |
| `construction.rawCapacityFactor` | 0.5 x | Brief 5.2: faena diurna en punta, -50% capacidad en arcos en obra (además de pistas cerradas) |
| `construction.fullClosureCapacityFactor` | 0.6 x | Si closedLanes >= pistas del arco, queda 1 pista de contingencia compartida con maquinaria (-40% adicional). Supuesto |
| `construction.rawFreeFlowKmh` | 25 km/h | Brief 5.2 |
| `construction.nightWorkCapacityFactor` | 0.85 x | Brief 5.2: solo fricción menor en punta con faena nocturna (-15%) |
| `construction.nightWorkFreeFlowKmh` | 60 km/h | Supuesto: zona de obra señalizada |
| `construction.tempDetourCapacityGainPce` | 0.25 PCE/s | Pista auxiliar temporal en caletera |
| `construction.tempSignalsGreenBoost` | 0.1 fracción | Ajuste semafórico de contingencia (+10% verde al movimiento crítico) |
| `construction.closedLanesAppliesTo` | ['vt_eb_nudo', 'cal_eb_nudo', 'acc_in'] arcos | La obra del acceso es en el costado sur (sentido oriente): troncal oriente, caletera oriente y acceso |
| `construction.troncalMaxClosedLanes` | 0 pistas | En punta no se cierran pistas expresas de la troncal (la faena usa la berma); la troncal sufre fricción y baja de velocidad |
| `construction.rawTroncalCapacityFactor` | 0.85 x | Fricción de faena junto a la troncal en punta (-15%) |
| `construction.rawTroncalFreeFlowKmh` | 60 km/h | Velocidad señalizada en zona de obra de autopista |
| `economics.capexAccessMClp` | 1850 MM CLP | Brief (estimación del equipo). POR VERIFICAR con Patagónica / referencias MOP |
| `economics.capexDecelLaneMClp` | 420 MM CLP | Supuesto |
| `economics.capexAdaptiveSignalsMClp` | 160 MM CLP | Supuesto |
| `economics.capexTruckBayMClp` | 260 MM CLP | Supuesto |
| `economics.reinforcementNightWorkMClp` | 70 MM CLP | Sobrecosto faena nocturna (recargo mano de obra/iluminación). Supuesto |
| `economics.reinforcementDetourMClp` | 45 MM CLP | Pista auxiliar + señalética. Supuesto |
| `economics.reinforcementTempSignalsMClp` | 25 MM CLP | Programación contingencia. Supuesto |
| `economics.reinforcementTruckShiftMClpPerPct` | 1.2 MM CLP / pct | Incentivo a operadores logísticos por mover camiones fuera de punta. Supuesto |
| `economics.fuelSavingsFactor` | 0.15 x | Ahorro de combustible ≈ 15% del ahorro de tiempo monetizado. Supuesto |

## Obras viales reales cercanas

- [Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante abril - Transporte Informa RM](https://www.transporteinforma.cl/noticias/puntos-con-trabajos-en-la-region-metropolitana-que-afectaran-transito-durante-abril/)
- [Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante marzo - Transporte Informa RM](https://www.transporteinforma.cl/noticias/puntos-con-trabajos-que-afectaran-vias-de-la-region-metropolitana-en-marzo/)
- [Obras AVN](https://obrasavn.cl/desviostransito)
- [ESTE SÁBADO 16 DE FEBRERO COMIENZA A OPERAR DESVÍO EN AV. AMÉRICO VESPUCIO NORTE, ENTRE AV. PRESIDENTE RIESCO Y AV. KENNEDY, POR CONSTRUCCIÓ](https://concesiones.mop.gob.cl/este-sabado-16-de-febrero-comienza-a-operar-desvio-en-av-americo-vespucio-norte-entre-av-presidente-riesco-y-av-kennedy-por-construccion-de-autopista-avo-i/)
- [MOP INFORMA CIERRE DE PISTA IZQUIERDA DE CALZADA PONIENTE DE AV. AMÉRICO VESPUCIO NORTE ENTRE CALLE CANDELARIA GOYENECHEA Y AV. VITACURA POR](https://concesiones.mop.gob.cl/mop-informa-cierre-de-pista-izquierda-de-calzada-poniente-de-av-americo-vespucio-norte-entre-calle-candelaria-goyenechea-y-av-vitacura-por-construccion-de-autopista-avo-i/)
- [Gran congestión en autopista Vespucio Norte tras volcamiento de camión en sector del enlace de Av. Independencia - La Tercera](https://www.latercera.com/nacional/noticia/gran-congestion-en-autopista-vespucio-norte-tras-volcamiento-de-camion-en-sector-del-enlace-de-av-independencia/)
