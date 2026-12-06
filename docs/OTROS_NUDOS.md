# nud0 en otros nudos: El Cortijo es solo el piloto

nud0 responde una pregunta que se repite en todo Chile: **una obra vial, un acceso nuevo o la mitigación de un mall, ¿alivia el
nudo o traslada el taco a otra calle?** También mide cuánto le cuesta a la gente mientras se construye. El motor (CTM sobre la
red de OpenStreetMap), las cuatro fases con la misma demanda (hoy, obra sin plan, obra con refuerzo, obra terminada), el
optimizador y la auditoría anti-spillback no dependen de El Cortijo. Lo que cambia de un nudo a otro está en la tabla del final.

Contexto: según el TomTom Traffic Index, Santiago tuvo en 2025 un nivel de congestión promedio de **52,4%** (+2,7 puntos
respecto de 2024) y **125 horas** perdidas en hora punta por conductor
([TomTom](https://www.tomtom.com/traffic-index/city/santiago/)).

**Cómo se armó:** fuentes buscadas y leídas con Croma (web-search y extract); las respuestas quedan en el caché
`backend/data/cache/croma/`. Las coordenadas son aproximadas y salen de OpenStreetMap (Nominatim). Cada cifra tiene su
fuente: no hay proyectos ni números inventados. Los nudos están ordenados por cuánto se parecen al caso piloto.

---

## 1. Mallplaza Trébol: acceso nuevo desde la caletera de la autopista (Talcahuano)

- **Ubicación:** autopista Concepción–Talcahuano, Talcahuano, Biobío. Aprox. −36,7911, −73,0703.
- **Problema:** el SEA cuestionó el impacto de la ampliación en la congestión de «una de las zonas más transitadas del Gran
  Concepción» ([El Dínamo, 2-jul-2025](https://www.eldinamo.cl/economia/negocios-economia/2025/07/02/gaviotas-fosiles-y-tacos-las-inusuales-condiciones-que-enfrenta-la-ampliacion-de-mall-plaza-trebol/)).
  Con las obras en ejecución, el alcalde de Talcahuano pidió medidas porque es «un área que está altamente saturada», con
  vehículos desde San Pedro, Concepción, Hualpén y Talcahuano
  ([Canal 9 / Bío Bío, 25-nov-2026](https://www.canal9.cl/episodios/2026/11/25/ampliacion-de-mallplaza-trebol-alcalde-de-talcahuano-pide-medidas-para-evitar-congestion-ante-navidad)).
- **Obra o decisión:** ampliación de 26 mil m² (US$ 110 millones), en ejecución desde julio de 2026. Como mitigación incorpora
  **un nuevo acceso bidireccional desde la caletera de la autopista Concepción–Talcahuano**
  ([Diario Concepción, 2-jul-2026](https://www.diarioconcepcion.cl/ciudad/2026/07/02/nuevo-acceso-bidireccional-a-autopista-y-renovacion-de-areas-verdes-contempla-ampliacion-de-mallplaza-trebol.html)).
- **Pregunta para nud0:** es la misma pregunta que El Cortijo. ¿El acceso nuevo desde la caletera alivia la entrada al mall o
  traslada la fila a la troncal de la autopista? ¿Y cuánto se congestiona el sector durante la obra, con menos estacionamientos?
- **Datos que faltan:** aforos de la autopista y de la caletera (concesionaria o SEREMITT Biobío), geometría del acceso y
  largo de la pista de entrada, el IMIV aprobado del proyecto (en el expediente SEA) y el calendario de obras.

## 2. Cruce Chicureo: semáforo de mitigación de un mall (Colina)

- **Ubicación:** autopista Los Libertadores con Av. Chicureo, Colina, RM. Aprox. −33,2855, −70,7017.
- **Problema:** a una semana de activarse el nuevo semáforo, «el cruce semaforizado continúa concentrando congestión», con
  filas hasta las cercanías de Algarrobal y la caletera oriente de General San Martín congestionada desde Puertas de Chicureo
  hasta Camino Santa Luisa
  ([Chicureo Hoy, 4-nov-2026](https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/)).
- **Obra o decisión:** mitigación vial del mall Parque Chicureo. Incluye un nuevo cruce semaforizado unos 200 m al oriente,
  la semaforización total del cruce Chicureo y una pista nueva en la caletera poniente (Vialidad Chacabuco, citada en
  [Chicureo Hoy, 19-dic-2025](https://www.chicureohoy.cl/actualidad/nuevo-cruce-semaforizado-sera-el-principal-acceso-a-mall-de-chicureo/)).
- **Pregunta para nud0:** ¿la mitigación ya construida movió el taco desde el cruce hacia la caletera y hacia Av. Chicureo?
  ¿Qué reparto de verdes o qué pista adicional lo corrige sin cargar la autopista?
- **Datos que faltan:** programación semafórica actual (UOCT o Vialidad), conteos en punta de mañana en el cruce y en las
  caleteras, y el IMIV del mall.

## 3. Nudo Quilicura y Túnel Lo Ruiz: obra MOP en curso (Quilicura y Renca)

- **Ubicación:** Ruta 5 Norte, Vespucio Norte y General Velásquez. Obra del túnel bajo el cerro Lo Ruiz, aprox. −33,3832, −70,7034.
- **Problema:** el proyecto busca absorber cerca del 25% del flujo del nudo Quilicura y reducir los tiempos de viaje hasta
  en 20 minutos
  ([Transporte Informa RM, 20-nov-2026](https://www.transporteinforma.cl/noticias/tramo-de-general-velasquez-en-renca-estara-cerrada-por-obras-del-proyecto-tunel-lo-ruiz/)).
- **Obra o decisión:** Túnel Lo Ruiz, con dos túneles de 1,47 km, conexiones con General Velásquez y Vespucio, US$ 450 millones,
  20% de avance a agosto de 2026 y operación a mediados de 2029
  ([MOP, 19-ago-2026](https://www.mop.gob.cl/construccion-de-tunel-lo-ruiz-que-va-a-descongestionar-el-nudo-quilicura-ya-tiene-un-20-de-avance/)).
  Durante la obra hay cortes totales: General Velásquez al sur, desde el empalme con Ruta 5 hasta el sector Dorsal, cerrada un
  fin de semana completo, con la recomendación de desviarse por Ruta 5 (misma fuente de Transporte Informa).
- **Pregunta para nud0:** ¿cuánto cargan la Ruta 5 y el propio nudo Quilicura los cortes y desvíos de la obra? ¿Qué
  calendario de cierres (noche o fin de semana) y qué refuerzo minimizan las horas-persona perdidas antes de que el túnel rinda?
- **Datos que faltan:** plan de gestión de tránsito de la concesionaria (Autopista Central / VíasChile), aforos de Ruta 5,
  Vespucio Norte y General Velásquez, y el calendario de cierres.

## 4. Enlace Los Batros, Ruta 160: decidir el orden de las obras (San Pedro de la Paz)

- **Ubicación:** enlace Los Batros en la Ruta 160, San Pedro de la Paz, Biobío. Aprox. −36,8386, −73,1126.
- **Problema:** las obras buscan aliviar «uno de los principales cuellos de botella viales del Biobío». Los ramales nuevos
  eliminan el cruce semaforizado del enlace Los Batros, «uno de los principales puntos de congestión de la comuna»
  ([El Fuerte, 9-feb-2026](https://www.elfuerte.cl/web/2026/02/09/autoridades-coordinan-inicio-de-obras-en-ruta-160-para-solucionar-congestion-historica-del-gran-concepcion/)).
- **Obra o decisión:** el MOP decidió **postergar** las faenas de los ramales de Los Batros hasta que opere el Puente
  Industrial, para no cerrar pistas en la Ruta 160 durante la construcción; mientras tanto, los movimientos se resuelven con
  desvíos ([Hora12, 15-jun-2026](https://hora12.cl/2026/06/15/mop-presenta-plan-de-infraestructura-en-la-ruta-160-las-obras-de-conexion-del-puente-industrial-y-la-futura-ruta-pie-de-monte-que-conectara-a-coronel-con-san-pedro-de-la-paz/)).
- **Pregunta para nud0:** es exactamente «elige una secuencia». ¿Cuántas horas-persona ahorra hacer primero el puente y
  después los ramales, frente a hacer todo junto? ¿Los desvíos provisorios trasladan la fila a Av. Pedro Aguirre Cerda?
- **Datos que faltan:** aforos de la Ruta 160 y de Pedro Aguirre Cerda (Vialidad Biobío), cronograma de las dos obras y
  diseño de los arcos de desvío.

## 5. Proyecto Cenco Malls en Vitacura: IMIV invalidado (Vitacura)

- **Ubicación:** terrenos junto al colegio Saint George's, Vitacura, RM
  ([La Tercera, 13-nov-2024](https://www.latercera.com/pulso/noticia/municipio-acusa-irregularidades-en-informe-vial-de-proyecto-de-mall-de-cencosud-en-vitacura/KOOGMCYNUNGDJJBYDROXJIM6C4/)).
  Las fuentes no publican el punto exacto: como referencia, el centro de la comuna está en aprox. −33,3871, −70,5765.
- **Problema:** la municipalidad, con una revisión del DICTUC, sostuvo que había deficiencias técnicas que impedían asegurar
  que el proyecto no generaría «congestión severa en el sector»
  ([Municipalidad de Vitacura, 22-nov-2025](https://vitacura.cl/noticias/comunicado-respecto-al-proceso-de-invalidacion-del-imiv-del-proyecto-cencomalls/)).
  Entre otras cosas acusó que la modelación de tránsito carecía de «un conjunto de datos de calibración y otro de validación»
  (La Tercera, misma nota).
- **Obra o decisión:** la SEREMITT RM invalidó el IMIV el 20 de noviembre de 2025 y Cenco Malls anunció que no continúa con
  el proyecto (US$ 125 millones según La Tercera); invitó a la dueña de los terrenos a concluir la tramitación
  ([Cencosud, 2-dic-2025](https://www.cencosud.com/centro-de-medios/inversionistas/cenco-malls-proyecto-centro-comercial-vitacura)).
- **Pregunta para nud0:** para el próximo proyecto en ese terreno, ¿qué paquete de mitigación no traslada el taco a las
  calles vecinas? Y cada supuesto de demanda queda a la vista y es reproducible, justo lo que se le criticó al IMIV.
- **Datos que faltan:** el IMIV y la revisión del DICTUC (expediente SEIM), aforos municipales y la demanda generada por el
  proyecto.

## 6. AVO II, Vespucio Oriente: desvío de 58 meses (La Reina y Peñalolén)

- **Ubicación:** Américo Vespucio entre Príncipe de Gales y Los Presidentes, con la rotonda Grecia. Aprox. −33,4688, −70,5762.
- **Problema:** las obras de AVO II implican un desvío de tránsito en Vespucio Sur hacia el oriente, entre Av. Los
  Presidentes y Av. El Valle, **por 58 meses**
  ([DGC MOP](https://concesiones.mop.gob.cl/a-partir-del-4-de-febrero-se-implementara-desvio-en-vespucio-sur-en-la-comuna-de-penalolen/)).
- **Obra o decisión:** el cronograma prevé el retiro de los desvíos entre el primer y el tercer trimestre de 2028
  ([AVO II](https://avo2.cl/cronograma/)). La puesta en marcha se volvió a retrasar hasta fines de 2029
  ([The Clinic, 4-sep-2026](https://www.theclinic.cl/2026/09/04/se-vuelve-a-retrasar-avo-ii-puesta-en-marcha-se-extiende-a-fines-de-2029-tras-encargo-del-mop-por-mejores-obras-para-evitar-filtraciones-de-agua/)).
- **Pregunta para nud0:** con años de obra por delante, ¿cuántas horas-persona cuesta cada fase de desvío y qué refuerzo
  (faena nocturna, semáforos de contingencia) reduce esa pérdida? ¿Los desvíos trasladan el taco a la vialidad local?
- **Datos que faltan:** fases del plan de desvíos (concesionaria AVO II), aforos de Vespucio Sur y de las calles locales de
  Peñalolén y Macul, y la programación semafórica del entorno.

## 7. Enea y la conexión Ruta 78–Ruta 68 (Pudahuel y Maipú)

- **Ubicación:** parque de negocios Enea, Pudahuel, RM. Aprox. −33,4279, −70,7783.
- **Problema:** hoy el trayecto entre la Ruta 68 y la Ruta 78 puede tomar entre 35 y 40 minutos; Enea concentra cerca de 400
  empresas ([Enea, oct-2026](https://www.enea.cl/noticias/nueva-conexion-ruta-78-68-fortalecera-la-posicion-estrategica-de-enea-como-polo-logistico-y-empresarial/)).
  Es un polo logístico con accesos desde autopistas, como El Cortijo.
- **Obra o decisión:** concesión MOP «Conexión Vial Ruta 78 hasta Ruta 68», de 9,4 km, por más de US$ 263 millones. Se
  presenta como vía alternativa a la Autopista Vespucio Norte y debería estar terminada a fines de 2027
  ([Enea, dic-2025](https://www.enea.cl/noticias/nueva-carretera-entre-las-rutas-78-y-68-mejorara-la-conectividad-de-enea-con-los-puertos/));
  tenía 20% de avance a octubre de 2026 (Enea, oct-2026).
- **Pregunta para nud0:** cuando abra, ¿descarga Vespucio Norte o traslada camiones y fila a los accesos de Enea y a la Ruta 68?
  ¿Qué conviene antes, una bahía de camiones o una gestión de accesos?
- **Datos que faltan:** aforos de camiones en los accesos de Enea, flujos de Vespucio Norte y Ruta 68 (concesionarias), y la
  geometría de la nueva conexión.

---

## ¿Qué cambia de un nudo a otro?

| Red (OSM) | Demanda y aforos | Costos |
| --- | --- | --- |
| Se baja el polígono del área desde OpenStreetMap con el mismo script (`backend/scripts/build_network.py`) y se revisan a mano las rampas, el número de pistas y los semáforos. El motor CTM y las cuatro fases no cambian. | Es lo que más cambia y lo que más pesa en el resultado. Hacen falta aforos de punta por acceso (concesionaria, UOCT, Vialidad o el IMIV del proyecto) y el reparto de giros. Sin aforos, nud0 funciona con supuestos explícitos, pero hay que decirlo, igual que en el piloto. | Se reutilizan los rangos con fuente de `docs/COSTOS_REFERENCIA.md` (pista‑km, intersección semaforizada, patio de camiones, % de faena nocturna). Si hay una licitación o un decreto propio de la obra (MOP, Mercado Público, IMIV), ese costo reemplaza al rango. |
