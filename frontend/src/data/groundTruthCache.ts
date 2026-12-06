import {
  GroundTruthResponse,
  SensitivityResponse,
  SequenceCurvePoint,
  SequenceResponse,
} from "@/types/contract";

/**
 * Snapshot verificado de datos reales de Chile (Firecrawl + Croma):
 * - Obras activas RM / Vespucio Norte (Transporte Informa / Obras AVN / MOP)
 * - Tarifas TAG Vespucio Norte 2026 (P8, P13)
 * - Permisos y precedentes reales (Contraloría OF144352N26, Walmart DS 133 UF 98.483,02, Ley 20.958 / DS 30 MTT)
 * - Concesión Vespucio Norte Express S.A. (Díptico VNE 2026-08)
 * - Transporte público Red Movilidad (DTPM vía Croma: 35 paraderos, PB503 20 buses/h, PB519 54,5 buses/h)
 * - Precios Sociales MDSF 2026 (VST urbano $3.338/h-pax, carga $12.954/h-camión)
 * - Sponsor Patagónica + Mall Abierto US$25,2M + EAE SEREMI MINVU RM
 *
 * Se usa automáticamente como respaldo cero-fallo si /api/ground-truth aún no responde.
 */
export const GROUND_TRUTH_FALLBACK: GroundTruthResponse = {
  source: "cached_snapshot",
  fetchedAt: "2026-12-05T22:24:44+00:00",
  activeRoadworks: [
    {
      title: "Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante abril - Transporte Informa RM",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "23 de marzo de 2026 # Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante abril Debido a obras en pavimentos, implementación de estructuras y renovación de estructura vial, v",
      url: "https://www.transporteinforma.cl/noticias/puntos-con-trabajos-en-la-region-metropolitana-que-afectaran-transito-durante-abril/",
    },
    {
      title: "Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante marzo - Transporte Informa RM",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "26 de febrero de 2026 # Puntos con trabajos en la Región Metropolitana que afectarán tránsito durante marzo Debido a obras en pavimentos, implementación de estructuras y renovación de estructura vial,",
      url: "https://www.transporteinforma.cl/noticias/puntos-con-trabajos-que-afectaran-vias-de-la-region-metropolitana-en-marzo/",
    },
    {
      title: "Obras AVN",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "Obras AVN ## Desvíos de tránsito Apegados al Plan de Gestión Vial, durante la ejecución de las obras de Mejoramiento conexión Autopista Vespucio Norte –Ruta 68, se mantendrán condiciones de tránsito a",
      url: "https://obrasavn.cl/desviostransito",
    },
    {
      title:
        "ESTE SÁBADO 16 DE FEBRERO COMIENZA A OPERAR DESVÍO EN AV. AMÉRICO VESPUCIO NORTE, ENTRE AV. PRESIDENTE RIESCO Y AV. KENNEDY, POR CONSTRUCCIÓ",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "La intervención, que se extenderá por aproximadamente un año, traslada el flujo vehicular en sentido sur-norte a una nueva vialidad construida en el Parque Vespucio, manteniendo la actual capacidad vi",
      url: "https://concesiones.mop.gob.cl/este-sabado-16-de-febrero-comienza-a-operar-desvio-en-av-americo-vespucio-norte-entre-av-presidente-riesco-y-av-kennedy-por-construccion-de-autopista-avo-i/",
    },
    {
      title:
        "MOP INFORMA CIERRE DE PISTA IZQUIERDA DE CALZADA PONIENTE DE AV. AMÉRICO VESPUCIO NORTE ENTRE CALLE CANDELARIA GOYENECHEA Y AV. VITACURA POR",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "MOP INFORMA CIERRE DE PISTA IZQUIERDA DE CALZADA PONIENTE DE AV. AMÉRICO VESPUCIO NORTE ENTRE CALLE CANDELARIA GOYENECHEA Y AV. VITACURA POR CONSTRUCCIÓN DE AUTOPISTA AVO I Mientras duren los trabajos",
      url: "https://concesiones.mop.gob.cl/mop-informa-cierre-de-pista-izquierda-de-calzada-poniente-de-av-americo-vespucio-norte-entre-calle-candelaria-goyenechea-y-av-vitacura-por-construccion-de-autopista-avo-i/",
    },
    {
      title:
        "Gran congestión en autopista Vespucio Norte tras volcamiento de camión en sector del enlace de Av. Independencia - La Tercera",
      location: "Región Metropolitana / Vespucio Norte",
      impact:
        "# Gran congestión en autopista Vespucio Norte tras volcamiento de camión en sector del enlace de Av. Independencia ## El corte se realizó debido a un procedimiento de emergencia tras el volcamietno de",
      url: "https://www.latercera.com/nacional/noticia/gran-congestion-en-autopista-vespucio-norte-tras-volcamiento-de-camion-en-sector-del-enlace-de-av-independencia/",
    },
  ],
  tagTariffs: [
    {
      gantry: "P8 Ruta 5 Norte – Condell (Km 26,64)",
      offPeakClp: 653.18,
      peakClp: 1306.36,
      saturationClp: 1959.54,
      url: "https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/VESPUCIO-NORTE.pdf",
    },
    {
      gantry: "P13 Recoleta – Pedro Fontova",
      offPeakClp: 412.0,
      peakClp: 824.01,
      saturationClp: 1236.01,
      url: "https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/VESPUCIO-NORTE.pdf",
    },
  ],
  permits: [
    {
      stage: "construction",
      name: "Modificación de obras por interés público en la concesión Vespucio Norte (Convenio Ad-Referéndum)",
      authority: "DGC MOP / Inspección Fiscal + toma de razón Contraloría",
      legalCitation:
        "DS MOP 900/1996 art. 19 y DS MOP 956/1997 art. 69 (citados en Decreto 270 MOP, https://www.bcn.cl/leychile/navegar?idNorma=1102702). Contraloría OF144352N26: El procedimiento previsto para la modificación de contratos de concesión de obras públicas no considera la realización de consultas ciudadanas obligatorias.",
      estimatedMonths: "6-10 (precedente DS 270: ≈ 8 meses)",
      riskLevel: "high",
    },
    {
      stage: "construction",
      name: "Obras de mitigación financiadas por el privado e incorporadas a la concesión (modelo Walmart – Autopista Central)",
      authority: "Titular privado (Patagónica) + Sociedad Concesionaria + Inspección Fiscal DGC MOP",
      legalCitation:
        "Precedente Decreto 133 MOP (https://www.bcn.cl/leychile/navegar?idNorma=1146557): obras ejecutadas por Walmart a su entero cargo e incorporadas al contrato Sistema Norte-Sur; pago único del privado a la concesionaria de UF 98.483,02.",
      estimatedMonths: "24-60 (precedente: 2015 → 2020, incluye RCA y PID)",
      riskLevel: "medium",
    },
    {
      stage: "construction",
      name: "Informe de Mitigación de Impacto Vial (IMIV Mayor, si el acceso viene con crecimiento del polo El Cortijo)",
      authority: "SEREMITT RM, previa consulta a DOM Conchalí",
      legalCitation:
        "Ley 20.958 (https://www.bcn.cl/leychile/navegar?idNorma=1095541); DS 30 MTT reglamento IMIV art. 4.3.1.: plazo máximo de 60 días corridos para IMIV Intermedio o Mayor; 30 días para el informe corregido.",
      estimatedMonths: "2-4",
      riskLevel: "medium",
    },
    {
      stage: "construction",
      name: "Permiso de ocupación de calzada y plan de desvío (faena en caletera)",
      authority: "Municipalidad de Conchalí / UOCT / Concesionaria (Plan de Gestión Vial)",
      legalCitation:
        "Ley de Tránsito (DFL 1/2007 MTT) y ordenanza municipal — NO verificado: no está en el dataset de Ley Chile de Croma",
      estimatedMonths: "1-2",
      riskLevel: "low",
    },
    {
      stage: "operation",
      name: "Programación semafórica adaptativa (planes horarios)",
      authority: "UOCT (MTT)",
      legalCitation: "Competencia UOCT — NO verificado",
      estimatedMonths: "1",
      riskLevel: "low",
    },
  ],
  concession: {
    source: "https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf",
    contract: "Sistema Américo Vespucio Nor-Poniente, Av. El Salto – Ruta 78 (DS MOP N°493 de 2002)",
    concessionaire: "Sociedad Concesionaria Vespucio Norte Express S.A.",
    startDate: "2003-04-23",
    termYears: 30,
    lengthKm: 28.5,
    investmentUf: 21794860,
    monthlyTransactionsAug2026: 26831290.0,
    heavyVehicleSharePct: 12.4,
    billableSharePct: 85.2,
    monthlyTollRevenueUfAug2026: 273114.0,
    topGantries: "P8, P9, P16 y P17 (Km 26,64; 27,46; 13,00; 8,97) = 38,9% de los ingresos",
    complementaryAgreements: [
      "CC1 DS 1321/2005",
      "CC2 DS 836/2007",
      "CAR1 DS 270/2016",
      "CAR2 DS 149/2019",
      "CAR3 DS 218/2021",
      "CAR4 DS 130/2023",
    ],
    assistanceRoadworksSharePct: 19.59,
  },
  transit: {
    source: "Red Movilidad (DTPM) vía Croma",
    radiusM: 700,
    stopsCount: 35,
    frontStops: [
      {
        stopId: "PB503",
        name: "Parada / Barrio Industrial El Cortijo",
        distanceM: 69,
        routes: ["429", "B07", "B08"],
        lat: -33.36642100129788,
        lon: -70.69660099646947,
      },
      {
        stopId: "PB519",
        name: "Parada / Barrio Industrial El Cortijo",
        distanceM: 115,
        routes: ["308", "425", "428", "429", "429c", "B07", "B08", "B11", "B18", "B37", "B43"],
        lat: -33.36562899797774,
        lon: -70.69608899967977,
      },
    ],
    routesAtFrontStops: ["308", "425", "428", "429", "429c", "B07", "B08", "B11", "B18", "B37", "B43"],
    routesWithin700m: [
      "201",
      "214",
      "230",
      "264n",
      "272",
      "303",
      "307",
      "307c",
      "308",
      "314",
      "425",
      "428",
      "428e",
      "429",
      "429c",
      "B04",
      "B05",
      "B06",
      "B07",
      "B08",
      "B11",
      "B12",
      "B18",
      "B18e",
      "B21",
      "B26",
      "B31n",
      "B33",
      "B35",
      "B36",
      "B37",
      "B42",
      "B43",
      "L3",
    ],
    metro: {
      name: "Parada 1 / Andén (M) Los Libertadores",
      distanceM: 333,
      lat: -33.36525701543062,
      lon: -70.69273489167409,
      stopId: "PB1979",
    },
    busesPerHourCaleteraEb: 20.0,
    busesPerHourCaleteraWb: 54.5,
    busesSource:
      "Red Movilidad vía Croma: salidas programadas lunes 07-12-2026 07:00-09:00. PB503 = caletera oriente (zona de obra); PB519 = caletera poniente.",
  },
  socialPrices: {
    source: "https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf",
    vstUrbanInVehicleClpPerPaxHour: 3338.0,
    vstUrbanWaitWalkClpPerPaxHour: 6676.0,
    vstFreightClpPerTruckHour: 12954.0,
    fuelCarClpPerLiter: 760.0,
    socialDiscountRatePct: 5.5,
  },
  sponsor: {
    verified: true,
    summary:
      "Centro de Empresas El Cortijo (Av. Américo Vespucio 2680, Conchalí), desde 1992; Patagónica Holding nace en 1993 con el proyecto El Cortijo.",
    sources: [
      "https://elcortijo.cl/",
      "https://elcortijo.cl/nosotros/",
      "https://linkedin.com/company/inmobiliaria-patagonica-s-a",
      "https://elcortijo.cl/tipo-de-propiedad/oficina/",
      "https://dkohome.cl/pages/sobre-nosotros",
      "https://elcortijo.cl/propiedad/edificio-d3/",
    ],
    mallProject: {
      summary:
        "Holding Patagónica proyecta invertir US$ 25,2 millones en un mall abierto en el frontis del parque industrial El Cortijo; proyecto ingresado a la Municipalidad de Conchalí, a la espera del permiso de inicio de obras (enero 2026).",
      investmentMUsd: 25.2,
      sources: [
        "https://www.df.cl/regiones/magallanes/holding-patagonica-de-magallanes-proyecta-invertir-us-25-millones-para",
        "https://www.adnradio.cl/2026/01/23/este-es-el-nuevo-mall-abierto-que-podria-abrir-en-santiago-inversion-de-us-25-millones/",
        "https://laprensaaustral.cl/2026/01/24/sanchez-y-sanchez-invierte-37-millones-de-dolares-para-competir-en-el-retail-capitalino/",
        "https://www.radiopolar.com/holding-patagonica-magallanes-proyecta-invertir-us-25-millones-construir-mall-abierto-parque-industrial-cortijo-conchali",
      ],
      implication:
        "Un mall en el frontis genera viajes nuevos (peakMultiplier 1,25 en la demo) y probablemente exige IMIV: las obras de acceso pueden ser su medida de mitigación, financiadas por el titular (modelo Walmart).",
    },
    officialDiagnosis: {
      source: "https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf",
      document:
        "Informe Ambiental Complementario, EAE Plan Seccional Zona de Remodelación Sector El Cortijo (SEREMI MINVU RM, abril 2024)",
      quotes: [
        "el nivel de flujo es tal que supera su capacidad, aumentando los tiempos en desplazamiento considerablemente.",
        "los vehículos de caga mediana y pesada generan mayor tráfico lo que retrasa el transporte público",
      ],
    },
  },
  legal: {
    imivLaw: {
      normId: "1095541",
      name: "Ley 20958",
      title: "ESTABLECE UN SISTEMA DE APORTES AL ESPACIO PÚBLICO",
      publicationDate: "2016-10-15",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=1095541",
    },
    imivRegulation: {
      normId: "1131679",
      name: "Decreto 30",
      title:
        "REGLAMENTO SOBRE MITIGACIÓN DE IMPACTOS AL SISTEMA DE MOVILIDAD LOCAL DERIVADOS DE PROYECTOS DE CRECIMIENTO URBANO",
      publicationDate: "2019-05-17",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=1131679",
    },
    imivDeadlineArticle: {
      article: "4.3.1.",
      text: "Artículo 4.3.1. Plazo para pronunciarse y consulta a otros órganos competentes Notificado el ingreso de un IMIV Intermedio o Mayor, el Secretario Regional Ministerial de Transportes y Telecomunicaciones tendrá un plazo máximo de sesenta días corridos para aprobar, observar o rechazar el informe de mitigación mediante resolución fundada, previa consulta a la Dirección de Obras Municipales y a los demás órganos que, co",
    },
    imivCorrectedDeadlineArticle: {
      article: "del Artículo 1º",
      text: "TÍTULO I. DISPOSICIONES GENERALES CAPÍTULO I. ÁMBITO DE APLICACIÓN, DEFINICIONES Y FORMATOS Artículo 1.1.1. Objeto Artículo 1.1.2. Sistema de movilidad local y mitigación de impactos relevantes Artículo 1.1.3. Aportes al espacio público mediante ejecución de estudios, proyectos, obras o medidas Artículo 1.1.4. Definiciones, siglas y abreviaturas Artículo 1.1.5. Formatos CAPÍTULO II. ANTECEDENTES DEL PROYECTO Y DETERM",
    },
    concessionModificationPrecedents: [
      {
        normId: "1102702",
        name: "Decreto 270",
        title:
          'MODIFICA, POR RAZONES DE INTERÉS PÚBLICO, LAS CARACTERÍSTICAS DE LAS OBRAS Y SERVICIOS QUE INDICA DEL CONTRATO DE CONCESIÓN DE LA OBRA PÚBLICA FISCAL DENOMINADA "SISTEMA AMÉRICO VESPUCIO NOR-PONIENTE, AV. EL SALTO - RUTA 78" Y APRUEBA CONVENIO AD-REFERÉNDUM N° 1',
        publicationDate: "2017-05-12",
        url: "https://www.bcn.cl/leychile/navegar?idNorma=1102702",
        what: "Modifica por interés público las obras del contrato VNE y aprueba Convenio Ad-Referéndum N°1 (PID Obras Tramo 6). Cita DS MOP 900/1996 art. 19 y DS MOP 956/1997 art. 69.",
        timeline:
          "Oficio Inspector Fiscal 21-09-2016 → decreto 21-12-2016 → toma de razón CGR 03-05-2017 → publicación 12-05-2017 (≈ 8 meses)",
      },
      {
        normId: "1207653",
        name: "Decreto 127",
        title:
          "MODIFICA, POR RAZONES DE INTERÉS PÚBLICO, LAS CARACTERÍSTICAS DE LAS OBRAS Y SERVICIOS QUE INDICA DEL CONTRATO DE CONCESIÓN DE LA OBRA PÚBLICA FISCAL DENOMINADA “SISTEMA AMÉRICO VESPUCIO NOR-PONIENTE, AV. EL SALTO - RUTA 78”",
        publicationDate: "2024-10-22",
        url: "https://www.bcn.cl/leychile/navegar?idNorma=1207653",
        what: "Modifica obras del contrato VNE (demolición Pasarela Mercurio, Huechuraba): plazo de obra 60 días, multa 5 UTM/día de atraso.",
        timeline: "Oficio DOM Huechuraba 11-07-2016 → decreto 28-08-2024 (proceso largo)",
      },
    ],
    privateMitigationPrecedent: {
      normId: "1146557",
      name: "Decreto 133",
      title:
        'MODIFICA, POR RAZONES DE INTERÉS PÚBLICO, LAS CARACTERÍSTICAS DE LAS OBRAS Y SERVICIOS QUE INDICA DEL CONTRATO DE CONCESIÓN DE LA OBRA PÚBLICA FISCAL DENOMINADA "SISTEMA NORTE - SUR"',
      publicationDate: "2020-06-13",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=1146557",
      what: "Autopista Central (Sistema Norte-Sur): se incorporan al contrato las 'Obras de Mitigación Walmart', ejecutadas por Walmart Chile S.A. a su entero cargo, costo y responsabilidad (PID aprobado por el Inspector Fiscal). La concesionaria las conserva y opera hasta el fin del contrato, y el privado le paga una suma única por ello.",
      privatePaymentToConcessionaireUf: 98483.02,
      timeline:
        "Oficio SEREMITT RM 09-04-2015 → RCA 16-12-2016 → conformidad técnica PID 2017 → obras recepcionadas 31-07-2019 → decreto 11-11-2019 → publicación 13-06-2020",
      evidence:
        '1. Modifícanse, por razones de interés público, las características de las obras y servicios del contrato de concesión de la obra pública fiscal denominada "Sistema Norte-Sur", en el sentido que se incorporan al contrato de concesión las obras denominadas "Obras de Mitigación Walmart", que ejecutó Walmart Chile S.A. de conformidad con los proyectos de ingeniería definitiva denominadas "PID Obras de Mitigación Walmart", cuya conformidad técnica fue comunicada por el Inspector Fiscal mediante los oficios Ord. Nº 12167/17, de fecha 16 de enero de 2017, Nº 12529/17, de fecha 22 de mayo de 2017, y ',
    },
  },
};

function buildPiecewiseCurve(segments: Array<{ untilMonth: number; monthlyDelta: number }>): SequenceCurvePoint[] {
  const curve: SequenceCurvePoint[] = [{ month: 0, netHours: 0 }];
  let acc = 0;
  for (let m = 1; m <= 60; m++) {
    const seg = segments.find((s) => m <= s.untilMonth) ?? segments[segments.length - 1];
    acc += seg.monthlyDelta;
    curve.push({ month: m, netHours: Math.round(acc * 10) / 10 });
  }
  return curve;
}

/**
 * Snapshot real replicado de backend/data/cache/sequence.json (respaldo 0-fallos offline para POST /api/sequence).
 */
export const SEQUENCE_FALLBACK: SequenceResponse = {
  delaysSec: {
    base: 51.1,
    worksAllAtOnce: 59.7,
    truckBayOnly: 15.2,
    worksWithBay: 38.0,
    fullPost: 19.6,
  },
  assumptions: {
    truckBayImplementationMonths: 2,
    rampStartMonth: 6,
    rampWorksMonths: 8,
  },
  paths: {
    allAtOnce: {
      label: "Todo junto (acceso + refuerzo)",
      curve: buildPiecewiseCurve([
        { untilMonth: 8, monthlyDelta: -3269.257 },
        { untilMonth: 60, monthlyDelta: 11974.603 },
      ]),
      firstPositiveMonth: 11,
      cumulativeHours24: 165439.6,
      cumulativeHours60: 596525.3,
    },
    nudoceroSequence: {
      label: "Secuencia NudoCero: bahía primero, acceso después",
      curve: buildPiecewiseCurve([
        { untilMonth: 2, monthlyDelta: 0 },
        { untilMonth: 6, monthlyDelta: 13647.245 },
        { untilMonth: 14, monthlyDelta: 4979.914 },
        { untilMonth: 60, monthlyDelta: 11974.603 },
      ]),
      firstPositiveMonth: 3,
      cumulativeHours24: 214174.3,
      cumulativeHours60: 645260.0,
    },
    truckBayOnly: {
      label: "Solo bahía de camiones",
      curve: buildPiecewiseCurve([
        { untilMonth: 2, monthlyDelta: 0 },
        { untilMonth: 60, monthlyDelta: 13647.245 },
      ]),
      firstPositiveMonth: 3,
      cumulativeHours24: 300239.4,
      cumulativeHours60: 791540.2,
    },
  },
  best: "truckBayOnly",
  verdict:
    "Con la misma demanda, «Solo bahía de camiones» acumula más horas-persona ahorradas a 60 meses (791.540). Todo junto: 596.525 (rinde desde el mes 11); secuencia NudoCero: 645.260 (desde el mes 3); solo bahía: 791.540.",
};

/**
 * Snapshot real replicado de backend/data/cache/sensitivity.json (respaldo 0-fallos offline para GET /api/sensitivity).
 */
export const SENSITIVITY_FALLBACK: SensitivityResponse = {
  seeds: [42, 7, 13, 101, 2026],
  demandMultipliers: [0.8, 0.9, 1.0, 1.1, 1.25],
  summary: {
    preset1_acceso_sin_desaceleracion: {
      verdictStableAcrossSeeds: true,
      movedCongestionPost: true,
      paybackReinforcedMin: 999.0,
      paybackReinforcedMax: 999.0,
      byDemand: {
        "1.0": { moved: true, paybackReinforced: 999.0, postVsBasePct: 290.2 },
        "0.8": { moved: true, paybackReinforced: 999.0, postVsBasePct: 325.3 },
        "0.9": { moved: true, paybackReinforced: 999.0, postVsBasePct: 362.0 },
        "1.1": { moved: true, paybackReinforced: 999.0, postVsBasePct: 153.4 },
        "1.25": { moved: true, paybackReinforced: 999.0, postVsBasePct: 75.8 },
      },
    },
    preset2_obra_diurna_sin_refuerzo: {
      verdictStableAcrossSeeds: true,
      movedCongestionPost: false,
      paybackReinforcedMin: 34.2,
      paybackReinforcedMax: 35.9,
      byDemand: {
        "1.0": { moved: false, paybackReinforced: 35.9, postVsBasePct: -61.6 },
        "0.8": { moved: false, paybackReinforced: 999.0, postVsBasePct: -93.8 },
        "0.9": { moved: false, paybackReinforced: 38.1, postVsBasePct: -96.2 },
        "1.1": { moved: true, paybackReinforced: 30.6, postVsBasePct: -35.1 },
        "1.25": { moved: false, paybackReinforced: 25.4, postVsBasePct: -22.5 },
      },
    },
    preset3_nudocero_refuerzo: {
      verdictStableAcrossSeeds: true,
      movedCongestionPost: false,
      paybackReinforcedMin: 0.3,
      paybackReinforcedMax: 1.3,
      byDemand: {
        "1.0": { moved: false, paybackReinforced: 0.7, postVsBasePct: -61.6 },
        "0.8": { moved: false, paybackReinforced: 0.0, postVsBasePct: -93.8 },
        "0.9": { moved: false, paybackReinforced: 0.0, postVsBasePct: -96.2 },
        "1.1": { moved: true, paybackReinforced: 0.0, postVsBasePct: -35.1 },
        "1.25": { moved: false, paybackReinforced: 0.0, postVsBasePct: -22.5 },
      },
    },
  },
  rows: [
    { preset: "preset1_acceso_sin_desaceleracion", seed: 42, peakMultiplier: 1.0, movedCongestionPost: true, spillbackScorePost: 0.91, delayBaseSec: 51.1, delayPostSec: 199.4, delayRawSec: 182.3, delayReinforcedSec: 87.5, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 7, peakMultiplier: 1.0, movedCongestionPost: true, spillbackScorePost: 0.92, delayBaseSec: 52.1, delayPostSec: 201.6, delayRawSec: 183.4, delayReinforcedSec: 89.1, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 13, peakMultiplier: 1.0, movedCongestionPost: true, spillbackScorePost: 0.942, delayBaseSec: 46.0, delayPostSec: 196.4, delayRawSec: 175.9, delayReinforcedSec: 82.8, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 101, peakMultiplier: 1.0, movedCongestionPost: true, spillbackScorePost: 0.937, delayBaseSec: 47.9, delayPostSec: 195.3, delayRawSec: 176.6, delayReinforcedSec: 81.1, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 2026, peakMultiplier: 1.0, movedCongestionPost: true, spillbackScorePost: 0.939, delayBaseSec: 47.6, delayPostSec: 203.0, delayRawSec: 178.9, delayReinforcedSec: 85.3, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 42, peakMultiplier: 0.8, movedCongestionPost: true, spillbackScorePost: 0.967, delayBaseSec: 14.6, delayPostSec: 62.1, delayRawSec: 80.1, delayReinforcedSec: 10.4, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 42, peakMultiplier: 0.9, movedCongestionPost: true, spillbackScorePost: 0.989, delayBaseSec: 26.3, delayPostSec: 121.5, delayRawSec: 121.6, delayReinforcedSec: 34.1, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 42, peakMultiplier: 1.1, movedCongestionPost: true, spillbackScorePost: 0.795, delayBaseSec: 117.5, delayPostSec: 297.7, delayRawSec: 273.0, delayReinforcedSec: 151.8, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset1_acceso_sin_desaceleracion", seed: 42, peakMultiplier: 1.25, movedCongestionPost: true, spillbackScorePost: 0.64, delayBaseSec: 266.8, delayPostSec: 469.1, delayRawSec: 460.9, delayReinforcedSec: 308.1, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 42, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 51.1, delayPostSec: 19.6, delayRawSec: 202.5, delayReinforcedSec: 202.5, paybackRaw: 35.9, paybackReinforced: 35.9 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 7, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 52.1, delayPostSec: 19.9, delayRawSec: 203.6, delayReinforcedSec: 203.6, paybackRaw: 35.0, paybackReinforced: 35.0 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 13, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 46.0, delayPostSec: 14.4, delayRawSec: 196.2, delayReinforcedSec: 196.2, paybackRaw: 35.6, paybackReinforced: 35.6 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 101, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 47.9, delayPostSec: 15.2, delayRawSec: 196.8, delayReinforcedSec: 196.8, paybackRaw: 34.2, paybackReinforced: 34.2 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 2026, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 47.6, delayPostSec: 15.6, delayRawSec: 199.1, delayReinforcedSec: 199.1, paybackRaw: 35.3, paybackReinforced: 35.3 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 42, peakMultiplier: 0.8, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 14.6, delayPostSec: 0.9, delayRawSec: 102.9, delayReinforcedSec: 102.9, paybackRaw: 999.0, paybackReinforced: 999.0 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 42, peakMultiplier: 0.9, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 26.3, delayPostSec: 1.0, delayRawSec: 142.7, delayReinforcedSec: 142.7, paybackRaw: 38.1, paybackReinforced: 38.1 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 42, peakMultiplier: 1.1, movedCongestionPost: true, spillbackScorePost: 0.12, delayBaseSec: 117.5, delayPostSec: 76.2, delayRawSec: 293.1, delayReinforcedSec: 293.1, paybackRaw: 30.6, paybackReinforced: 30.6 },
    { preset: "preset2_obra_diurna_sin_refuerzo", seed: 42, peakMultiplier: 1.25, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 266.8, delayPostSec: 206.8, delayRawSec: 481.8, delayReinforcedSec: 481.8, paybackRaw: 25.4, paybackReinforced: 25.4 },
    { preset: "preset3_nudocero_refuerzo", seed: 42, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 51.1, delayPostSec: 19.6, delayRawSec: 182.3, delayReinforcedSec: 59.7, paybackRaw: 30.1, paybackReinforced: 0.7 },
    { preset: "preset3_nudocero_refuerzo", seed: 7, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 52.1, delayPostSec: 19.9, delayRawSec: 183.4, delayReinforcedSec: 63.1, paybackRaw: 29.4, paybackReinforced: 1.2 },
    { preset: "preset3_nudocero_refuerzo", seed: 13, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 46.0, delayPostSec: 14.4, delayRawSec: 175.9, delayReinforcedSec: 56.2, paybackRaw: 29.8, paybackReinforced: 1.0 },
    { preset: "preset3_nudocero_refuerzo", seed: 101, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 47.9, delayPostSec: 15.2, delayRawSec: 176.6, delayReinforcedSec: 54.3, paybackRaw: 28.6, paybackReinforced: 0.3 },
    { preset: "preset3_nudocero_refuerzo", seed: 2026, peakMultiplier: 1.0, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 47.6, delayPostSec: 15.6, delayRawSec: 178.9, delayReinforcedSec: 59.2, paybackRaw: 29.6, paybackReinforced: 1.3 },
    { preset: "preset3_nudocero_refuerzo", seed: 42, peakMultiplier: 0.8, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 14.6, delayPostSec: 0.9, delayRawSec: 80.1, delayReinforcedSec: 7.4, paybackRaw: 45.0, paybackReinforced: 0.0 },
    { preset: "preset3_nudocero_refuerzo", seed: 42, peakMultiplier: 0.9, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 26.3, delayPostSec: 1.0, delayRawSec: 121.6, delayReinforcedSec: 16.8, paybackRaw: 30.2, paybackReinforced: 0.0 },
    { preset: "preset3_nudocero_refuerzo", seed: 42, peakMultiplier: 1.1, movedCongestionPost: true, spillbackScorePost: 0.12, delayBaseSec: 117.5, delayPostSec: 76.2, delayRawSec: 273.0, delayReinforcedSec: 116.4, paybackRaw: 26.3, paybackReinforced: 0.0 },
    { preset: "preset3_nudocero_refuerzo", seed: 42, peakMultiplier: 1.25, movedCongestionPost: false, spillbackScorePost: 0.0, delayBaseSec: 266.8, delayPostSec: 206.8, delayRawSec: 460.9, delayReinforcedSec: 240.0, paybackRaw: 22.3, paybackReinforced: 0.0 },
  ],
};
