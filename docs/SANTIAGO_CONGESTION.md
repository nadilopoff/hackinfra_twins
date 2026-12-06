# Taco diario en Santiago: dónde más podría mirar nud0

El Cortijo / Vespucio Norte es el **único caso modelado** (piloto). Los 11 puntos de abajo son **candidatos para un gemelo
exploratorio**. Si se modelan, se rotulan siempre así: **«Exploratorio: red OSM real, demanda supuesta (sin aforos)»**, y sus
cifras nunca se muestran igual que las de El Cortijo.

Contexto: según el TomTom Traffic Index, Santiago tuvo en 2025 un nivel de congestión promedio de **52,4%** y **125 horas**
perdidas en hora punta por conductor ([TomTom](https://www.tomtom.com/traffic-index/city/santiago/)).

**Cómo se armó (6-dic-2026):** las fuentes se buscaron y leyeron con Croma (web-search y extract). Las respuestas quedan en
`backend/data/cache/croma/`. Las coordenadas se verificaron en OpenStreetMap: Nominatim para ubicar el punto y la API 0.6 con
un bbox de ~300 m para confirmar que las vías nombradas están ahí. Los datos para la máquina están en
`backend/data/cases/santiago_points.json`, que genera `backend/scripts/build_santiago_points.py`. No incluimos puntos sin
fuente. Cuando una fuente es vieja o débil, lo decimos.

## Recomendados para un gemelo exploratorio

1. **`cruce-chicureo`**: es un acceso nuevo a un mall (Parque Chicureo) desde la caletera de una autopista, igual que El
   Cortijo. La red es compacta y la decisión, concreta: semáforos y una pista de mitigación que hoy están congestionados.
2. **`cd-lo-aguirre`**: acceso único a un centro de distribución con camiones (Walmart, Pudahuel), con una ampliación aprobada
   y un semáforo de mitigación pendiente de la UOCT. Repite el tema de la bahía de camiones del piloto. Ojo: la evidencia de
   congestión sale del EISTU del proyecto, no de la prensa.

Alternativa si se quiere la red más chica posible: **`rotonda-piedra-roja`**, una sola rotonda con capacidades publicadas por
la UOCT (de 2018) y una mejora que el municipio priorizó el 12-nov-2026.

## Tabla

| id | Punto (comuna) | Problema, con fuente | Obra o decisión pendiente, con fuente | Apto para gemelo rápido |
| --- | --- | --- | --- | --- |
| `cruce-chicureo` | Cruce Chicureo, Los Libertadores con Av. Chicureo (Colina). −33,2855, −70,7017 | El cruce semaforizado sigue concentrando congestión una semana después de activarse el semáforo nuevo. Hay filas hasta Algarrobal y en la caletera oriente ([Chicureo Hoy, 4-nov-2026](https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/)) | Mitigación del mall Parque Chicureo: un cruce semaforizado nuevo ~200 m al oriente como acceso principal y una pista nueva en la caletera poniente ([Chicureo Hoy, 19-dic-2025](https://www.chicureohoy.cl/actualidad/nuevo-cruce-semaforizado-sera-el-principal-acceso-a-mall-de-chicureo/)). La alcaldesa se refirió a los problemas de ese semáforo ([Chicureo Hoy, 13-nov-2026](https://www.chicureohoy.cl/actualidad/concejo-municipal-prioriza-proyectos-para-mejorar-la-conectividad-en-chicureo/)) | **Alta** |
| `cd-lo-aguirre` | CD Lo Aguirre de Walmart, Ruta 68 (Pudahuel). −33,4462, −70,8495 | Según el EISTU, «el único punto con saturación corresponde a un arco de Ruta 68». El acceso es solo por Camino Lo Aguirre Sur y Ruta 68 ([Walmart, Q&A 17-nov-2025](https://cdloaguirre.walmartchile.cl/wp-content/uploads/2025/11/QA_Comunitario_CDLoA_20251117.pdf)). No encontramos prensa sobre taco diario | Ampliación de 65.614 m² con RCA favorable ([Walmart, 20-may-2025](https://cdloaguirre.walmartchile.cl/2025/05/20/walmart-chile-invierte-us200-millones-en-la-ampliacion-de-lo-aguirre-la-operacion-automatizada-mas-ambiciosa-de-la-region/)) y 393 estacionamientos de camiones. Mitigaciones en la caletera y en la rotonda Los Vientos. El semáforo de Av. Del Canal / Las Flores está «sujeto a estudio y aprobación de UOCT» (Q&A) | **Alta** |
| `rotonda-piedra-roja` | Rotonda Piedra Roja, Av. Chicureo con Av. del Valle (Colina). −33,2843, −70,6532 | La UOCT (2018) dijo que el arco de Av. del Valle tiene capacidad de 1.350 veh/h y colapsa con 200 vehículos más. Un concejal, citando mediciones de la UOCT, dijo que en punta mañana entran ~4.500 veh/h ([Chicureo Hoy, 29-mar-2018](https://www.chicureohoy.cl/actualidad/rotonda-piedra-roja-uoct-confirma-que-el-transito-colapsaria-con-200-vehiculos-mas/)). En 2026 sigue la fila desde Laguna Piedra Roja ([Chicureo Hoy, 4-nov-2026](https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/)) | El Concejo priorizó en el PIIMEP el «mejoramiento del cruce» y el ensanche de Av. Chicureo, todavía sin financiamiento ni plazo ([Chicureo Hoy, 13-nov-2026](https://www.chicureohoy.cl/actualidad/concejo-municipal-prioriza-proyectos-para-mejorar-la-conectividad-en-chicureo/)). Los semáforos de 2017 fracasaron ([Chicureo Hoy, 7-ene-2024](https://www.chicureohoy.cl/actualidad/video-rotonda-piedra-roja-a-20-anos-de-su-construccion-no-registra-cambio-significativo-pese-a-explosivo-crecimiento-inmobiliario/)) | **Alta** |
| `nudo-quilicura-lo-ruiz` | Enlace Quilicura, Ruta 5 con Vespucio Norte (Quilicura / Renca). −33,3665, −70,7005 | El Túnel Lo Ruiz busca absorber ~25% del flujo del Nudo Quilicura y ahorrar hasta 20 min ([Transporte Informa, 20-nov-2026](https://www.transporteinforma.cl/noticias/tramo-de-general-velasquez-en-renca-estara-cerrada-por-obras-del-proyecto-tunel-lo-ruiz/)) | Túnel de US$ 450 millones con 20% de avance; operación a mediados de 2029 ([MOP, 19-ago-2026](https://www.mop.gob.cl/construccion-de-tunel-lo-ruiz-que-va-a-descongestionar-el-nudo-quilicura-ya-tiene-un-20-de-avance/)). Mientras tanto hay cortes totales de General Velásquez | Media: enlace grande, pegado a El Cortijo |
| `enlace-avn-ruta68` | Enlace Vespucio Norte con Ruta 68 (Pudahuel). −33,4475, −70,7785 | El MOP y Carabineros lo señalaron como «el más crítico» de 30 puntos ([Diario Usach](https://www.diariousach.cl/super-lunes-revelan-30-puntos-criticos-por-congestion-en-la-region), nota sin fecha visible). En 2026, el tramo «desde Ruta 68 hasta Pajaritos» fue zona roja PM ([24horas, 4-mar-2026](https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora)) | Obra **terminada**: enlace tipo molino y cuartas pistas ([Obras AVN](https://obrasavn.cl/descripcionproyecto)), operativo en junio de 2026 ([Meganoticias, 26-jun-2026](https://www.meganoticias.cl/nacional/525585-vespucio-norte-enlace-ruta-68-operativo-ruta-68-fin-de-semana-largo-26-06-2026.html)). No hay decisión pendiente: sirve para evaluar después | Media: evaluación posterior |
| `enea-ruta78-68` | Enea y la conexión Ruta 78–68 (Pudahuel / Maipú). −33,4279, −70,7783 | Hoy se tarda 35–40 min entre Ruta 68 y Ruta 78; Enea tiene ~400 empresas ([Enea, oct-2026](https://www.enea.cl/noticias/nueva-conexion-ruta-78-68-fortalecera-la-posicion-estrategica-de-enea-como-polo-logistico-y-empresarial/)). La Ruta 78 tiene pistas angostadas hasta el 9-ene-2027 ([BioBioChile, 9-nov-2026](https://www.biobiochile.cl/noticias/nacional/region-metropolitana/2026/11/09/ruta-78-en-maipu-tendra-capacidad-reducida-por-dos-meses-ante-trabajos-de-angostamiento.shtml)) | Concesión de 9,4 km por ~US$ 262 millones, con término a fines de 2027 (Enea, oct-2026) | Media: acotar a un acceso |
| `puente-lo-saldes` | Puente Lo Saldes, Kennedy con Costanera Norte (Vitacura / Providencia). −33,4092, −70,6045 | Zona roja de la UOCT en marzo de 2025 ([The Clinic, 13-mar-2025](https://www.theclinic.cl/2025/03/13/radiografia-de-los-tacos-en-santiago-los-puntos-de-mayor-congestion-y-las-alternativas-para-evitarlos/)). Más de 50 mil veh/día ([DGC MOP](https://concesiones.mop.gob.cl/mop-inicia-recambio-de-superestructura-del-puente-lo-saldes-obra-clave-para-la-conectividad-del-sector-oriente-de-santiago/)) | Recambio por fases (US$ 16 millones): Fase 1 hasta enero de 2027 con una pista por sentido; Fase 2 de enero a abril de 2027 (DGC MOP) | Media |
| `costanera-center` | Entorno del Costanera Center (Providencia). −33,4180, −70,6068 | Zona roja de la UOCT (The Clinic, 13-mar-2025) y zona roja AM según Cabify ([24horas](https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora)). En 2025 había tres obras simultáneas ([AS Chile, 6-ago-2025](https://chile.as.com/actualidad/si-te-ha-tocado-pasar-por-el-costanera-center-y-ves-un-colapso-estos-son-los-motivos-los-expertos-dan-sus-soluciones-n/)) | EISTU por etapas ([Providencia, 2021](https://www.providencia.cl/provi/explora/noticias/municipalidad/esta-semana-parten-obras-para-descongestionar-el-entorno-del-costanera)). Cencosud se reunió con la DOM por las torres 1 y 3 ([The Clinic, 8-sep-2026](https://www.theclinic.cl/2026/09/08/costanera-center-podria-volver-a-crecer-cencosud-retoma-gestiones-por-las-dos-torres-del-proyecto-original-que-nunca-se-construyeron/)) | Media: grilla urbana densa |
| `plaza-baquedano` | Nudo Baquedano (Providencia / Santiago). −33,4367, −70,6341 | Según la UDP, la velocidad en punta cayó 67% y el taco se derramó a Alameda, Providencia y Vicuña Mackenna ([Cooperativa, 7-ago-2026](https://www.cooperativa.cl/noticias/pais/transportes/automovilistas/nueva-plaza-baquedano-velocidad-en-los-alrededores-cayo-67-en-hora-punta/2026-08-07/142054.html)) | Providencia quiere que la pista central sea mixta y espera la aprobación del MTT (Cooperativa). No encontramos si se aprobó | Media: buses y autos por pista |
| `avo2-rotonda-grecia` | AVO II y Rotonda Grecia (Peñalolén / La Reina / Macul). −33,4695, −70,5766 | Desvío de Vespucio Sur por 58 meses ([DGC MOP](https://concesiones.mop.gob.cl/a-partir-del-4-de-febrero-se-implementara-desvio-en-vespucio-sur-en-la-comuna-de-penalolen/)). Vespucio Sur de Pdte. Riesco a Tobalaba fue zona roja PM ([24horas](https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora)) | Los desvíos se retiran entre el 1T y el 3T de 2028 ([AVO II](https://avo2.cl/cronograma/)). La puesta en marcha se atrasó a fines de 2029 ([The Clinic, 4-sep-2026](https://www.theclinic.cl/2026/09/04/se-vuelve-a-retrasar-avo-ii-puesta-en-marcha-se-extiende-a-fines-de-2029-tras-encargo-del-mop-por-mejores-obras-para-evitar-filtraciones-de-agua/)) | Baja |
| `vitacura-cenco` | Terreno del proyecto Cenco Malls, junto al Saint George's (Vitacura). Aprox. −33,3848, −70,5974 | Congestión **proyectada**: el DICTUC no pudo asegurar que el proyecto no generaría «congestión severa» ([Vitacura, 22-nov-2025](https://vitacura.cl/noticias/comunicado-respecto-al-proceso-de-invalidacion-del-imiv-del-proyecto-cencomalls/)) | IMIV invalidado y proyecto desistido por Cenco Malls ([Cencosud, 2-dic-2025](https://www.cencosud.com/centro-de-medios/inversionistas/cenco-malls-proyecto-centro-comercial-vitacura)). El punto exacto no está publicado | Baja |

## La pregunta de nud0 en cada punto

- **Cruce Chicureo:** ¿la mitigación del mall alivió el cruce o llevó la fila a la caletera y a Av. Chicureo? ¿Qué reparto de
  verdes o qué pista lo corrige?
- **CD Lo Aguirre:** ¿los camiones de la ampliación cargan el arco saturado de Ruta 68? ¿Conviene más un semáforo, una bahía
  de espera o ventanas horarias de despacho?
- **Rotonda Piedra Roja:** ¿cruce semaforizado, ensanche de Av. del Valle o de Av. Chicureo? ¿Cuál no traslada la fila a José
  Rabat o Guay Guay, y cuánto cuesta la obra misma?
- **Nudo Quilicura / Lo Ruiz:** ¿qué calendario de cierres minimiza las horas-persona hasta que el túnel abra en 2029?
- **Enlace AVN–Ruta 68:** evaluación posterior: ¿alivió el nudo o la fila se fue hacia Pajaritos y a las calles de Pudahuel?
- **Enea / Ruta 78–68:** al abrir, ¿descarga Vespucio Norte o lleva camiones a los accesos de Enea?
- **Puente Lo Saldes:** ¿cuánto cuesta cada fase y qué refuerzo (faena nocturna, desvío, semáforos) la reduce?
- **Costanera Center:** si vuelven las torres 1 y 3, ¿qué mitigación de accesos evita que la fila del estacionamiento se
  derrame a la calle?
- **Plaza Baquedano:** ¿abrir la pista central a autos le traslada la demora a los buses? Medir en horas-persona.
- **AVO II / Grecia:** ¿cuántas horas-persona cuesta cada fase de desvío y qué refuerzo la reduce?
- **Vitacura:** para el próximo proyecto en ese terreno, ¿qué mitigación no traslada el taco? Con supuestos a la vista.

## Qué falta en todos

Faltan **aforos**: ninguno de estos puntos tiene conteos públicos actualizados, salvo las cifras de 2018 de Piedra Roja y lo
que resume el EISTU de Lo Aguirre. Sin aforos, un gemelo exploratorio sirve para comparar alternativas con la misma demanda
supuesta y para ver si el taco se traslada. **No sirve para afirmar cuántos minutos se ahorran en la realidad.** Las fuentes
para conseguirlos son la UOCT (solicitud vía ChileAtiende), las concesionarias, Vialidad y los IMIV o EISTU de cada proyecto
(SEIA y SEIM).
