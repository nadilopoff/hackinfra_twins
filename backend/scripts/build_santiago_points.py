"""Genera backend/data/cases/santiago_points.json: puntos de taco en la RM con fuente (investigados con Croma, 6-dic-2026).

Cada texto resume una fuente leída (URLs en problemSources y decisionSources). No hay cifras sin fuente.
Uso: python backend/scripts/build_santiago_points.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "backend/data/cases/santiago_points.json"


def bbox(lat, lon, half_lat=0.0036, half_lon=0.0043):
    """~800 x 800 m centrado en el punto (W,S,E,N)."""
    return f"{lon - half_lon:.4f},{lat - half_lat:.4f},{lon + half_lon:.4f},{lat + half_lat:.4f}"


P = []


def add(**kw):
    kw["bboxSuggestion"] = bbox(kw["lat"], kw["lon"])
    P.append(kw)


add(
    id="cruce-chicureo",
    name="Cruce Chicureo: acceso al mall Parque Chicureo",
    comuna="Colina",
    lat=-33.2855, lon=-70.7017,
    osmCheck="Autopista Los Libertadores, General San Martín (caleteras), Avenida Chicureo, Centro Comercial Parque Chicureo",
    fitScore="alta",
    problem=("A una semana de activarse el nuevo semáforo de mitigación, el cruce semaforizado sigue concentrando congestión: "
             "filas hasta las cercanías de Algarrobal y caletera oriente de General San Martín congestionada desde Puertas de "
             "Chicureo hasta Camino Santa Luisa (Chicureo Hoy, 4-nov-2026)."),
    problemSources=["https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/"],
    pendingDecision=("Mitigación vial del mall Parque Chicureo (Vialidad Chacabuco): nuevo cruce semaforizado ~200 m al oriente "
                     "como acceso principal al mall, semaforización total del cruce Chicureo y una pista nueva en la caletera "
                     "poniente; entrega máxima junio de 2026. El 12-nov-2026 la alcaldesa, al pedir que las mitigaciones no se ejecuten "
                     "sin planificación, se refirió a los problemas que generó el semáforo del cruce Chicureo. Queda abierto cómo programar los semáforos o qué "
                     "pista adicional corrige el taco."),
    decisionSources=["https://www.chicureohoy.cl/actualidad/nuevo-cruce-semaforizado-sera-el-principal-acceso-a-mall-de-chicureo/",
                     "https://www.chicureohoy.cl/actualidad/concejo-municipal-prioriza-proyectos-para-mejorar-la-conectividad-en-chicureo/"],
    nud0Question=("¿La mitigación del mall (nuevo acceso semaforizado) alivió el cruce o trasladó la fila a la caletera y a Av. "
                  "Chicureo? ¿Qué reparto de verdes o qué pista adicional la corrige sin cargar la autopista?"),
    dataNeeded=("Programación semafórica actual de ambos cruces (UOCT o Vialidad), conteos de punta mañana en el cruce y en las "
                "caleteras, IMIV del mall Parque Chicureo y geometría de la pista nueva."),
    exploratoryFit=("Alta. Es casi el mismo problema que El Cortijo: un acceso a un mall desde la caletera de una autopista. Red "
                    "compacta (autopista, dos caleteras, dos cruces semaforizados y Av. Chicureo) y una decisión concreta y "
                    "reciente (semáforos y pista de mitigación). Sin aforos públicos: demanda supuesta."),
)

add(
    id="cd-lo-aguirre",
    name="Centro de Distribución Lo Aguirre (Walmart): ampliación con acceso único por Ruta 68",
    comuna="Pudahuel",
    lat=-33.4462, lon=-70.8495,
    osmCheck="Ruta 68, Avenida Los Vientos (dirección del CD: Los Vientos 20.254, aprox. -33.4481, -70.8485), Avenida del Canal, Camino Las Flores, Rotonda Los Valles",
    fitScore="alta",
    problem=("El propio EISTU del proyecto, según el documento de preguntas frecuentes de Walmart, concluye que «el único punto con "
             "saturación corresponde a un arco de Ruta 68 (vía concesionada)». El predio se accede únicamente por Camino Lo Aguirre "
             "Sur y Ruta 68 (Walmart, 17-nov-2025). No encontramos una fuente de prensa sobre taco diario en este acceso: el "
             "problema documentado es la saturación de ese arco de Ruta 68."),
    problemSources=["https://cdloaguirre.walmartchile.cl/wp-content/uploads/2025/11/QA_Comunitario_CDLoA_20251117.pdf"],
    pendingDecision=("Ampliación de 65.614 m² (total 128.428 m²) con RCA favorable (mayo de 2025), parte de un plan de US$ 1.300 "
                     "millones; 793 estacionamientos proyectados (393 de camiones). Mitigaciones comprometidas: aperturas de mediana "
                     "y dispositivos en Lo Aguirre Sur / caletera Ruta 68 y en la rotonda Los Vientos / Los Valles / Las Flores, y "
                     "un semáforo en Av. Del Canal / Av. Las Flores «sujeto a estudio y aprobación de UOCT»."),
    decisionSources=["https://cdloaguirre.walmartchile.cl/wp-content/uploads/2025/11/QA_Comunitario_CDLoA_20251117.pdf",
                     "https://cdloaguirre.walmartchile.cl/2025/05/20/walmart-chile-invierte-us200-millones-en-la-ampliacion-de-lo-aguirre-la-operacion-automatizada-mas-ambiciosa-de-la-region/",
                     "https://seia.sea.gob.cl/expediente/ficha/fichaPrincipal.php?id_expediente=2162134777&modo=ficha"],
    nud0Question=("Con la ampliación operando, ¿los camiones que entran y salen por Lo Aguirre Sur cargan el arco ya saturado de "
                  "Ruta 68? ¿Conviene el semáforo de Av. Del Canal / Las Flores, una bahía de espera de camiones o ventanas "
                  "horarias de despacho?"),
    dataNeeded=("EISTU completo (expediente SEIA), aforos de Ruta 68 y de la caletera (concesionaria), perfil horario de llegadas "
                "de camiones del CD y geometría de la rotonda Los Vientos."),
    exploratoryFit=("Alta. Acceso a un centro logístico con camiones, como El Cortijo (donde la bahía de camiones dio casi todo el "
                    "beneficio). Red compacta: caletera de Ruta 68, Camino Lo Aguirre Sur y una rotonda. Decisión concreta "
                    "(paquete de mitigación y semáforo pendiente de UOCT). Ojo: la evidencia de congestión es la del EISTU, no de "
                    "prensa."),
)

add(
    id="rotonda-piedra-roja",
    name="Rotonda Piedra Roja: Av. Chicureo con Av. del Valle",
    comuna="Colina",
    lat=-33.2843, lon=-70.6532,
    osmCheck="Rotonda Piedra Roja, Avenida del Valle, Avenida Chicureo",
    fitScore="alta",
    problem=("La UOCT informó en 2018 que la rotonda estaba pronta a colapsar: el arco de Av. del Valle tiene capacidad de 1.350 "
             "veh/h y bastan 200 vehículos más para colapsarlo; según el concejal citando mediciones de la UOCT, entran ~4.500 "
             "veh/h en punta mañana con capacidad ~5.300 (Chicureo Hoy, 29-mar-2018). En noviembre de 2026 la congestión en Av. "
             "Chicureo se extendía desde Laguna Piedra Roja hasta la rotonda (Chicureo Hoy, 4-nov-2026)."),
    problemSources=["https://www.chicureohoy.cl/actualidad/rotonda-piedra-roja-uoct-confirma-que-el-transito-colapsaria-con-200-vehiculos-mas/",
                    "https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/",
                    "https://www.chicureohoy.cl/actualidad/video-rotonda-piedra-roja-a-20-anos-de-su-construccion-no-registra-cambio-significativo-pese-a-explosivo-crecimiento-inmobiliario/"],
    pendingDecision=("El 12-nov-2026 el Concejo de Colina incorporó al PIIMEP el «mejoramiento del cruce entre Av. Chicureo y Av. "
                     "del Valle (rotonda Piedra Roja)» y la ampliación de pistas de Av. Chicureo hasta Los Libertadores; no están "
                     "financiadas ni tienen plazo. Antecedentes: semáforos de 2017 apagados por colapso y retirados en 2019; tercera "
                     "pista segregada en 2021–2022; alternativas discutidas: cruce semaforizado, paso superior o soterramiento."),
    decisionSources=["https://www.chicureohoy.cl/actualidad/concejo-municipal-prioriza-proyectos-para-mejorar-la-conectividad-en-chicureo/",
                     "https://www.chicureohoy.cl/actualidad/adios-rotonda-piedra-roja-cruce-tradicional-seria-la-nueva-opcion/"],
    nud0Question=("¿Qué alternativa para la rotonda (cruce semaforizado, ensanche de Av. del Valle o de Av. Chicureo) reduce la "
                  "demora total sin trasladar la fila a José Rabat o Guay Guay? ¿Y cuánto cuesta en horas-persona la obra misma?"),
    dataNeeded=("Mediciones actualizadas de la UOCT (las publicadas son de 2018), reparto de giros por ramal, demanda futura de la "
                "ZODUC (14.376 viviendas, hoy < 5.500 con salida a la rotonda según Chicureo Hoy) y los diseños del PIIMEP."),
    exploratoryFit=("Alta. Una sola rotonda con cuatro ramales: la red más compacta de la lista, con capacidades publicadas por la "
                    "UOCT y una decisión recién priorizada. No es un acceso a mall, aunque los semáforos de 2017 estaban ligados a la "
                    "mitigación del Mall Vivo (hoy Espacio Urbano La Laguna). Las cifras de demanda son de 2018: rotular como supuesto."),
)

add(
    id="nudo-quilicura-lo-ruiz",
    name="Nudo Quilicura y Túnel Lo Ruiz: obra MOP con cierres",
    comuna="Quilicura / Renca",
    lat=-33.3665, lon=-70.7005,
    osmCheck="Enlace Quilicura: Autopista Vespucio Norte, Autopista Central, Av. Presidente Eduardo Frei Montalva (túnel en obra: aprox. -33.3841, -70.7094)",
    fitScore="media",
    problem=("El Túnel Lo Ruiz busca absorber cerca del 25% del flujo del Nudo Quilicura y reducir los tiempos de viaje hasta en 20 "
             "minutos (Transporte Informa, 20-nov-2026). En noviembre de 2026 el enlace de Ruta 5 Norte hacia Vespucio presentaba "
             "alta intensidad vehicular hacia Quilicura y Huechuraba (Chicureo Hoy, 4-nov-2026)."),
    problemSources=["https://www.transporteinforma.cl/noticias/tramo-de-general-velasquez-en-renca-estara-cerrada-por-obras-del-proyecto-tunel-lo-ruiz/",
                    "https://www.chicureohoy.cl/actualidad/alta-congestion-en-cruce-chicureo-a-una-semana-de-activacion-del-nuevo-semaforo/"],
    pendingDecision=("Túnel Lo Ruiz: dos túneles de ~1,47 km, US$ 450 millones, 20% de avance a agosto de 2026, operación a "
                     "mediados de 2029. Durante la obra hay cortes totales (General Velásquez al sur cerrada del 20 al 23 de "
                     "noviembre de 2026, con desvío por Ruta 5). Lo que queda por decidir es el calendario de cierres y desvíos."),
    decisionSources=["https://www.mop.gob.cl/construccion-de-tunel-lo-ruiz-que-va-a-descongestionar-el-nudo-quilicura-ya-tiene-un-20-de-avance/",
                     "https://www.transporteinforma.cl/noticias/tramo-de-general-velasquez-en-renca-estara-cerrada-por-obras-del-proyecto-tunel-lo-ruiz/"],
    nud0Question=("¿Cuánto cargan la Ruta 5 y el propio nudo los cierres de la obra? ¿Qué calendario (noche o fin de semana) y qué "
                  "refuerzo minimizan las horas-persona perdidas antes de que el túnel rinda?"),
    dataNeeded=("Plan de gestión de tránsito de la concesionaria (Autopista Central / VíasChile), aforos de Ruta 5, Vespucio Norte "
                "y General Velásquez, calendario de cierres."),
    exploratoryFit=("Media. Decisión clara (calendario de cierres), pero el nudo es un enlace de autopistas grande: la red no es "
                    "compacta. Está pegado a El Cortijo: se puede extender la red del piloto en vez de partir de cero."),
)

add(
    id="enlace-avn-ruta68",
    name="Enlace Vespucio Norte – Ruta 68: obra terminada, evaluar después",
    comuna="Pudahuel",
    lat=-33.4475, lon=-70.7785,
    osmCheck="Ruta 68, Autopista Vespucio Norte, Avenida Américo Vespucio, Camino San Pedro",
    fitScore="media",
    problem=("En un «súper lunes», el MOP y Carabineros identificaron 30 puntos críticos en autopistas urbanas, «siendo el más "
             "crítico el punto donde se realizan obras entre la Ruta 68 y la Autopista Vespucio Norte» (Diario Usach, nota sin fecha "
             "visible). En marzo de 2026, Cabify listó en la punta tarde el tramo «desde Ruta 68 hasta Pajaritos» entre las zonas "
             "rojas (24horas, 4-mar-2026)."),
    problemSources=["https://www.diariousach.cl/super-lunes-revelan-30-puntos-criticos-por-congestion-en-la-region",
                    "https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora"],
    pendingDecision=("La obra ya terminó: nuevo enlace tipo molino de tres niveles y cuartas pistas entre Los Mares y el enlace, "
                     "financiados por el MOP; todas las conexiones operativas desde junio de 2026. No hay una decisión pendiente "
                     "con fuente: el valor está en la evaluación posterior."),
    decisionSources=["https://obrasavn.cl/descripcionproyecto",
                     "https://www.meganoticias.cl/nacional/525585-vespucio-norte-enlace-ruta-68-operativo-ruta-68-fin-de-semana-largo-26-06-2026.html"],
    nud0Question=("Evaluación ex post: ¿el enlace nuevo alivió el nudo o trasladó la fila a Vespucio hacia Pajaritos y a las "
                  "calles locales de Pudahuel? ¿Cuántas horas-persona costaron los 18 meses de obra?"),
    dataNeeded=("Aforos antes y después de la concesionaria (Vespucio Norte), velocidades de Waze/UOCT antes y después, geometría "
                "final del enlace en OSM (revisar si ya está actualizada)."),
    exploratoryFit=("Media. Sirve para mostrar el uso «después de la obra», pero un enlace de tres niveles es una red grande y "
                    "no hay decisión pendiente."),
)

add(
    id="enea-ruta78-68",
    name="Enea y la Conexión Vial Ruta 78 – Ruta 68",
    comuna="Pudahuel / Maipú",
    lat=-33.4279, lon=-70.7783,
    osmCheck="Avenida Américo Vespucio, Autopista Aeropuerto, Boulevard Aeropuerto Norte y Sur, Enea",
    fitScore="media",
    problem=("Hoy el trayecto entre Ruta 68 y Ruta 78 puede tomar 35 a 40 minutos; Enea concentra cerca de 400 empresas (Enea, "
             "oct-2026). La UOCT señaló en 2025 la Ruta 78 tramo Rinconada de Maipú entre los puntos con taco en hora punta "
             "(The Clinic, 13-mar-2025). Desde el 9-nov-2026 y hasta el 9-ene-2027 la Ruta 78 hacia Santiago tiene pistas angostadas "
             "y 60 km/h entre Rinconada de Maipú y El Rosal por las obras de la conexión (BioBioChile, 9-nov-2026)."),
    problemSources=["https://www.enea.cl/noticias/nueva-conexion-ruta-78-68-fortalecera-la-posicion-estrategica-de-enea-como-polo-logistico-y-empresarial/",
                    "https://www.theclinic.cl/2025/03/13/radiografia-de-los-tacos-en-santiago-los-puntos-de-mayor-congestion-y-las-alternativas-para-evitarlos/",
                    "https://www.biobiochile.cl/noticias/nacional/region-metropolitana/2026/11/09/ruta-78-en-maipu-tendra-capacidad-reducida-por-dos-meses-ante-trabajos-de-angostamiento.shtml"],
    pendingDecision=("Concesión MOP «Conexión Vial Ruta 78 hasta Ruta 68»: 9,4 km, ~US$ 262 millones, 20% de avance a octubre de "
                     "2026, término a fines de 2027, con conexiones directas a Costanera Norte, Ruta 68 y Ruta 78."),
    decisionSources=["https://www.enea.cl/noticias/nueva-conexion-ruta-78-68-fortalecera-la-posicion-estrategica-de-enea-como-polo-logistico-y-empresarial/"],
    nud0Question=("Cuando abra, ¿descarga Vespucio Norte o lleva camiones y fila a los accesos de Enea? ¿Qué conviene antes, una "
                  "bahía de camiones o gestión de accesos? Y mientras se construye, ¿cuánto cuesta el angostamiento de la Ruta 78?"),
    dataNeeded=("Aforos de camiones en los accesos de Enea, flujos de Vespucio Norte, Ruta 68 y Ruta 78 (concesionarias), "
                "geometría de la nueva conexión."),
    exploratoryFit=("Media. Polo logístico con accesos desde autopista, como El Cortijo, pero la decisión es una autopista nueva "
                    "de 9,4 km: para un gemelo rápido conviene acotar a un solo acceso de Enea."),
)

add(
    id="puente-lo-saldes",
    name="Puente Lo Saldes: reemplazo por fases con una pista por sentido",
    comuna="Vitacura / Providencia / Las Condes",
    lat=-33.4092, lon=-70.6045,
    osmCheck="Avenida Presidente Kennedy, Autopista Costanera Norte, Avenida Santa María, Los Conquistadores, Costanera Sur, Río Mapocho",
    fitScore="media",
    problem=("La UOCT identificó en marzo de 2025 el tramo del Puente Lo Saldes entre las «zonas rojas» de Santiago (The Clinic, "
             "13-mar-2025). Por el sector circulan en promedio más de 50 mil vehículos al día (DGC MOP, jul-2026)."),
    problemSources=["https://www.theclinic.cl/2025/03/13/radiografia-de-los-tacos-en-santiago-los-puntos-de-mayor-congestion-y-las-alternativas-para-evitarlos/",
                    "https://concesiones.mop.gob.cl/mop-inicia-recambio-de-superestructura-del-puente-lo-saldes-obra-clave-para-la-conectividad-del-sector-oriente-de-santiago/"],
    pendingDecision=("Recambio de la superestructura (US$ 16 millones, Costanera Norte) en tres fases: Fase 1 desde el 27-jul-2026 "
                     "hasta enero de 2027 con una pista por sentido por la sección central; Fase 2 de enero a abril de 2027 sobre la "
                     "sección central. Falta definir cómo se gestiona el tránsito en la Fase 2."),
    decisionSources=["https://concesiones.mop.gob.cl/mop-inicia-recambio-de-superestructura-del-puente-lo-saldes-obra-clave-para-la-conectividad-del-sector-oriente-de-santiago/"],
    nud0Question=("Es la curva de «costo durante la obra» en estado puro: ¿cuántas horas-persona cuesta cada fase y qué refuerzo "
                  "(faena nocturna, desvío por Kennedy hacia Costanera Norte, semáforos de contingencia) la reduce?"),
    dataNeeded=("Plan de desvíos de la Fase 2 (Costanera Norte), aforos del puente y de Kennedy, Santa María y Los Conquistadores, "
                "programación semafórica del entorno (UOCT)."),
    exploratoryFit=("Media. Decisión clara y con fechas, red acotada (puente más cuatro ejes), pero el entorno mezcla autopista "
                    "urbana, túnel y ejes semaforizados: más trabajo de red que un acceso simple."),
)

add(
    id="costanera-center",
    name="Entorno Costanera Center: accesos al mall más visitado de Chile",
    comuna="Providencia",
    lat=-33.4180, lon=-70.6068,
    osmCheck="Costanera Center, Avenida Andrés Bello, Nueva Los Leones, Isidora Goyenechea, Teleférico Bicentenario, Línea 7",
    fitScore="media",
    problem=("La UOCT incluyó la zona del Mall Costanera Center entre las «zonas rojas» de marzo de 2025 (The Clinic, 13-mar-2025). "
             "Cabify listó el «entorno del Costanera Center y El Golf (marcado además por las obras del teleférico)» entre los "
             "puntos más congestionados de la punta mañana (24horas, 4-mar-2026). En 2025 coincidían tres obras: estación del "
             "Teleférico Bicentenario, un pique de la Línea 7 y una nueva rampa de salida del mall hacia Holanda (AS Chile, 6-ago-2025)."),
    problemSources=["https://www.theclinic.cl/2025/03/13/radiografia-de-los-tacos-en-santiago-los-puntos-de-mayor-congestion-y-las-alternativas-para-evitarlos/",
                    "https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora",
                    "https://chile.as.com/actualidad/si-te-ha-tocado-pasar-por-el-costanera-center-y-ves-un-colapso-estos-son-los-motivos-los-expertos-dan-sus-soluciones-n/"],
    pendingDecision=("El plan de mitigación (EISTU) del mall sigue en ejecución por etapas (Subetapa 2: salida subterránea hacia "
                     "Holanda, UF 58.000, según Providencia en 2021). En diciembre de 2025 Cencosud se reunió con la DOM de "
                     "Providencia por la «ejecución Torres 1 y 3» y la vigencia del permiso; la empresa dice que fue una reunión "
                     "técnica sobre mitigaciones comprometidas (The Clinic, 8-sep-2026)."),
    decisionSources=["https://www.providencia.cl/provi/explora/noticias/municipalidad/esta-semana-parten-obras-para-descongestionar-el-entorno-del-costanera",
                     "https://www.theclinic.cl/2026/09/08/costanera-center-podria-volver-a-crecer-cencosud-retoma-gestiones-por-las-dos-torres-del-proyecto-original-que-nunca-se-construyeron/"],
    nud0Question=("Si se construyen las torres 1 y 3, ¿qué mitigación de accesos (rampas, virajes, semáforos) evita que la fila del "
                  "estacionamiento se derrame a Andrés Bello, Vitacura y Nueva Tobalaba?"),
    dataNeeded=("EISTU del Costanera Center y su estado de cumplimiento (Providencia / SEREMITT), aforos de los accesos al "
                "estacionamiento, programación semafórica UOCT y demanda de las torres nuevas."),
    exploratoryFit=("Media. Es un acceso a mall con decisión latente, pero la red es una grilla urbana densa con muchos semáforos y "
                    "accesos subterráneos que OSM describe mal. Más trabajo que un acceso desde autopista."),
)

add(
    id="plaza-baquedano",
    name="Nudo Baquedano: rotonda eliminada y taco derramado",
    comuna="Providencia / Santiago",
    lat=-33.4367, lon=-70.6341,
    osmCheck="Baquedano, Avenida Providencia, Avenida Vicuña Mackenna, Avenida Libertador Bernardo O'Higgins, Pío Nono",
    fitScore="media",
    problem=("Un estudio de la UDP encontró que, tras eliminar la rotonda (obras 2024–2026), la velocidad en hora punta cayó 67% "
             "y la congestión se trasladó a Alameda, Providencia, Vicuña Mackenna y calles aledañas; el principal cuello de botella "
             "es al poniente, con una sola pista para autos (Cooperativa, 7-ago-2026)."),
    problemSources=["https://www.cooperativa.cl/noticias/pais/transportes/automovilistas/nueva-plaza-baquedano-velocidad-en-los-alrededores-cayo-67-en-hora-punta/2026-08-07/142054.html",
                    "https://www.t13.cl/videos/nacional/nueva-plaza-baquedano-mas-tacos-mas-lento-7-8-2026"],
    pendingDecision=("Providencia decidió que la pista central ya no sea solo para buses y esperaba que el Ministerio de Transportes "
                     "aprobara pintarla como pista mixta (Cooperativa, 7-ago-2026). No encontramos fuente sobre si se aprobó."),
    decisionSources=["https://www.cooperativa.cl/noticias/pais/transportes/automovilistas/nueva-plaza-baquedano-velocidad-en-los-alrededores-cayo-67-en-hora-punta/2026-08-07/142054.html"],
    nud0Question=("Es la pregunta del track: ¿abrir la pista central a autos alivia el nudo o le traslada la demora a los buses? "
                  "Medir horas-persona, no horas-vehículo, porque los buses llevan a mucha más gente."),
    dataNeeded=("Programación semafórica actual (UOCT), aforos por pista y por modo, frecuencias y cargas de buses RED en el "
                "eje, y el estudio de la UDP."),
    exploratoryFit=("Media. Decisión muy clara y red chica, pero es un cruce urbano con prioridad de buses: el CTM necesita "
                    "separar buses y autos por pista. Útil para mostrar «no mover el taco a otra calle»."),
)

add(
    id="avo2-rotonda-grecia",
    name="AVO II: desvío de 58 meses en Vespucio Sur hacia la Rotonda Grecia",
    comuna="Peñalolén / La Reina / Macul",
    lat=-33.4695, lon=-70.5766,
    osmCheck="Rotonda Grecia, Autopista Vespucio Sur, Avenida Grecia, Avenida Américo Vespucio",
    fitScore="baja",
    problem=("Las obras de AVO II desvían Vespucio Sur al oriente, entre Los Presidentes y El Valle, por 58 meses: la vía expresa "
             "pasa a la vía local con tres pistas hasta el viaducto Grecia o la Rotonda Grecia (DGC MOP). Cabify listó «Vespucio Sur "
             "desde Presidente Riesco hasta Tobalaba» entre los tramos más congestionados de la punta tarde (24horas, 4-mar-2026)."),
    problemSources=["https://concesiones.mop.gob.cl/a-partir-del-4-de-febrero-se-implementara-desvio-en-vespucio-sur-en-la-comuna-de-penalolen/",
                    "https://www.24horas.cl/actualidad/nacional/calles-tacos-santiago-hora"],
    pendingDecision=("El cronograma de AVO II prevé retirar los desvíos entre el primer y el tercer trimestre de 2028; la puesta en "
                     "marcha se retrasó a fines de 2029 (The Clinic, 4-sep-2026)."),
    decisionSources=["https://avo2.cl/cronograma/",
                     "https://www.theclinic.cl/2026/09/04/se-vuelve-a-retrasar-avo-ii-puesta-en-marcha-se-extiende-a-fines-de-2029-tras-encargo-del-mop-por-mejores-obras-para-evitar-filtraciones-de-agua/"],
    nud0Question=("Con años de obra por delante, ¿cuántas horas-persona cuesta cada fase de desvío y qué refuerzo la reduce? ¿El "
                  "desvío traslada el taco a la vialidad local de Peñalolén y Macul?"),
    dataNeeded=("Fases del plan de desvíos (concesionaria AVO II), aforos de Vespucio Sur y de las calles locales, programación "
                "semafórica del entorno."),
    exploratoryFit=("Baja para un gemelo rápido: la Rotonda Grecia cruza autopista, Av. Grecia y Metro, y el desvío cambia por "
                    "fases. Muy buena para la narrativa de costo durante la obra."),
)

add(
    id="vitacura-cenco",
    name="Terreno del proyecto Cenco Malls Vitacura: IMIV invalidado",
    comuna="Vitacura",
    lat=-33.3848, lon=-70.5974,
    osmCheck="Saint George's College (Av. Santa María). Las fuentes no publican el punto exacto del terreno: referencia aproximada.",
    fitScore="baja",
    problem=("La municipalidad, con una revisión del DICTUC, sostuvo que el IMIV no permitía asegurar que el proyecto no generaría "
             "«congestión severa en el sector» (Vitacura, 22-nov-2025) y acusó que la modelación carecía de datos de calibración y "
             "validación (La Tercera, 13-nov-2024). Ojo: es congestión proyectada, no un taco diario medido."),
    problemSources=["https://vitacura.cl/noticias/comunicado-respecto-al-proceso-de-invalidacion-del-imiv-del-proyecto-cencomalls/",
                    "https://www.latercera.com/pulso/noticia/municipio-acusa-irregularidades-en-informe-vial-de-proyecto-de-mall-de-cencosud-en-vitacura/KOOGMCYNUNGDJJBYDROXJIM6C4/"],
    pendingDecision=("La SEREMITT RM invalidó el IMIV el 20-nov-2025 y Cenco Malls anunció que no continúa con el proyecto; invitó "
                     "a la dueña de los terrenos a concluir la tramitación (Cencosud, 2-dic-2025)."),
    decisionSources=["https://www.cencosud.com/centro-de-medios/inversionistas/cenco-malls-proyecto-centro-comercial-vitacura"],
    nud0Question=("Para el próximo proyecto en ese terreno, ¿qué paquete de mitigación no traslada el taco a las calles vecinas? "
                  "Con supuestos a la vista y reproducibles, justo lo que se le criticó al IMIV."),
    dataNeeded=("Ubicación exacta del terreno, el IMIV y la revisión del DICTUC (expediente SEIM), aforos municipales y demanda "
                "generada por el proyecto."),
    exploratoryFit=("Baja. No hay punto exacto publicado ni proyecto vigente; sirve como caso de uso (auditar un IMIV), no como "
                    "gemelo rápido."),
)

COMMON = {
    "label": "Exploratorio: red OSM real, demanda supuesta (sin aforos)",
    "researchedAt": "2026-12-06",
    "method": ("Fuentes buscadas y leídas con Croma (web-search y extract), caché en backend/data/cache/croma/. Coordenadas "
               "verificadas en OpenStreetMap (Nominatim y API 0.6 con bbox de ~300 m: los nombres de vías listados en osmCheck "
               "aparecen en ese bbox). El bbox sugerido es de ~800 x 800 m, W,S,E,N."),
}
for p in P:
    p["status"] = "exploratory_candidate"

doc = {
    **COMMON,
    "context": {
        "text": "Santiago 2025: 52,4% de congestión promedio y 125 horas perdidas en hora punta por conductor (TomTom Traffic Index).",
        "source": "https://www.tomtom.com/traffic-index/city/santiago/",
    },
    "pilot": {"id": "el-cortijo", "name": "El Cortijo / Vespucio Norte", "comuna": "Conchalí", "status": "pilot_modeled"},
    "recommendedExploratory": ["cruce-chicureo", "cd-lo-aguirre"],
    "points": P,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(OUT, len(P))
for p in P:
    print(p["id"], p["bboxSuggestion"])
