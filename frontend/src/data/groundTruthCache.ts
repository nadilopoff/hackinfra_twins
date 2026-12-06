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
 * Respuesta real de producción (POST /api/sequence con el preset 3, semilla 42), versionada como respaldo sin conexión.
 */
export const SEQUENCE_FALLBACK: SequenceResponse = {
 "delaysSec": {
  "base": 49.1,
  "worksAllAtOnce": 57.8,
  "truckBayOnly": 15.2,
  "worksWithBay": 38.0,
  "fullPost": 19.6
 },
 "assumptions": {
  "truckBayImplementationMonths": 2,
  "rampStartMonth": 6,
  "rampWorksMonths": 8
 },
 "paths": {
  "allAtOnce": {
   "label": "Todo junto (acceso + refuerzo)",
   "curve": [
    {
     "month": 0,
     "netHours": 0.0
    },
    {
     "month": 1,
     "netHours": -3309.9
    },
    {
     "month": 2,
     "netHours": -6619.8
    },
    {
     "month": 3,
     "netHours": -9929.7
    },
    {
     "month": 4,
     "netHours": -13239.6
    },
    {
     "month": 5,
     "netHours": -16549.4
    },
    {
     "month": 6,
     "netHours": -19859.3
    },
    {
     "month": 7,
     "netHours": -23169.2
    },
    {
     "month": 8,
     "netHours": -26479.1
    },
    {
     "month": 9,
     "netHours": -15255.9
    },
    {
     "month": 10,
     "netHours": -4032.7
    },
    {
     "month": 11,
     "netHours": 7190.5
    },
    {
     "month": 12,
     "netHours": 18413.6
    },
    {
     "month": 13,
     "netHours": 29636.8
    },
    {
     "month": 14,
     "netHours": 40860.0
    },
    {
     "month": 15,
     "netHours": 52083.2
    },
    {
     "month": 16,
     "netHours": 63306.4
    },
    {
     "month": 17,
     "netHours": 74529.6
    },
    {
     "month": 18,
     "netHours": 85752.8
    },
    {
     "month": 19,
     "netHours": 96976.0
    },
    {
     "month": 20,
     "netHours": 108199.2
    },
    {
     "month": 21,
     "netHours": 119422.3
    },
    {
     "month": 22,
     "netHours": 130645.5
    },
    {
     "month": 23,
     "netHours": 141868.7
    },
    {
     "month": 24,
     "netHours": 153091.9
    },
    {
     "month": 25,
     "netHours": 164315.1
    },
    {
     "month": 26,
     "netHours": 175538.3
    },
    {
     "month": 27,
     "netHours": 186761.5
    },
    {
     "month": 28,
     "netHours": 197984.7
    },
    {
     "month": 29,
     "netHours": 209207.9
    },
    {
     "month": 30,
     "netHours": 220431.0
    },
    {
     "month": 31,
     "netHours": 231654.2
    },
    {
     "month": 32,
     "netHours": 242877.4
    },
    {
     "month": 33,
     "netHours": 254100.6
    },
    {
     "month": 34,
     "netHours": 265323.8
    },
    {
     "month": 35,
     "netHours": 276547.0
    },
    {
     "month": 36,
     "netHours": 287770.2
    },
    {
     "month": 37,
     "netHours": 298993.4
    },
    {
     "month": 38,
     "netHours": 310216.6
    },
    {
     "month": 39,
     "netHours": 321439.7
    },
    {
     "month": 40,
     "netHours": 332662.9
    },
    {
     "month": 41,
     "netHours": 343886.1
    },
    {
     "month": 42,
     "netHours": 355109.3
    },
    {
     "month": 43,
     "netHours": 366332.5
    },
    {
     "month": 44,
     "netHours": 377555.7
    },
    {
     "month": 45,
     "netHours": 388778.9
    },
    {
     "month": 46,
     "netHours": 400002.1
    },
    {
     "month": 47,
     "netHours": 411225.3
    },
    {
     "month": 48,
     "netHours": 422448.5
    },
    {
     "month": 49,
     "netHours": 433671.6
    },
    {
     "month": 50,
     "netHours": 444894.8
    },
    {
     "month": 51,
     "netHours": 456118.0
    },
    {
     "month": 52,
     "netHours": 467341.2
    },
    {
     "month": 53,
     "netHours": 478564.4
    },
    {
     "month": 54,
     "netHours": 489787.6
    },
    {
     "month": 55,
     "netHours": 501010.8
    },
    {
     "month": 56,
     "netHours": 512234.0
    },
    {
     "month": 57,
     "netHours": 523457.2
    },
    {
     "month": 58,
     "netHours": 534680.3
    },
    {
     "month": 59,
     "netHours": 545903.5
    },
    {
     "month": 60,
     "netHours": 557126.7
    }
   ],
   "firstPositiveMonth": 11,
   "cumulativeHours24": 153091.9,
   "cumulativeHours60": 557126.7
  },
  "nudoceroSequence": {
   "label": "Secuencia nud0: bahía primero, acceso después",
   "curve": [
    {
     "month": 0,
     "netHours": 0.0
    },
    {
     "month": 1,
     "netHours": 0.0
    },
    {
     "month": 2,
     "netHours": 0.0
    },
    {
     "month": 3,
     "netHours": 12897.2
    },
    {
     "month": 4,
     "netHours": 25794.3
    },
    {
     "month": 5,
     "netHours": 38691.5
    },
    {
     "month": 6,
     "netHours": 51588.6
    },
    {
     "month": 7,
     "netHours": 55811.6
    },
    {
     "month": 8,
     "netHours": 60034.6
    },
    {
     "month": 9,
     "netHours": 64257.5
    },
    {
     "month": 10,
     "netHours": 68480.5
    },
    {
     "month": 11,
     "netHours": 72703.4
    },
    {
     "month": 12,
     "netHours": 76926.4
    },
    {
     "month": 13,
     "netHours": 81149.4
    },
    {
     "month": 14,
     "netHours": 85372.3
    },
    {
     "month": 15,
     "netHours": 96595.5
    },
    {
     "month": 16,
     "netHours": 107818.7
    },
    {
     "month": 17,
     "netHours": 119041.9
    },
    {
     "month": 18,
     "netHours": 130265.1
    },
    {
     "month": 19,
     "netHours": 141488.3
    },
    {
     "month": 20,
     "netHours": 152711.5
    },
    {
     "month": 21,
     "netHours": 163934.7
    },
    {
     "month": 22,
     "netHours": 175157.8
    },
    {
     "month": 23,
     "netHours": 186381.0
    },
    {
     "month": 24,
     "netHours": 197604.2
    },
    {
     "month": 25,
     "netHours": 208827.4
    },
    {
     "month": 26,
     "netHours": 220050.6
    },
    {
     "month": 27,
     "netHours": 231273.8
    },
    {
     "month": 28,
     "netHours": 242497.0
    },
    {
     "month": 29,
     "netHours": 253720.2
    },
    {
     "month": 30,
     "netHours": 264943.4
    },
    {
     "month": 31,
     "netHours": 276166.5
    },
    {
     "month": 32,
     "netHours": 287389.7
    },
    {
     "month": 33,
     "netHours": 298612.9
    },
    {
     "month": 34,
     "netHours": 309836.1
    },
    {
     "month": 35,
     "netHours": 321059.3
    },
    {
     "month": 36,
     "netHours": 332282.5
    },
    {
     "month": 37,
     "netHours": 343505.7
    },
    {
     "month": 38,
     "netHours": 354728.9
    },
    {
     "month": 39,
     "netHours": 365952.1
    },
    {
     "month": 40,
     "netHours": 377175.2
    },
    {
     "month": 41,
     "netHours": 388398.4
    },
    {
     "month": 42,
     "netHours": 399621.6
    },
    {
     "month": 43,
     "netHours": 410844.8
    },
    {
     "month": 44,
     "netHours": 422068.0
    },
    {
     "month": 45,
     "netHours": 433291.2
    },
    {
     "month": 46,
     "netHours": 444514.4
    },
    {
     "month": 47,
     "netHours": 455737.6
    },
    {
     "month": 48,
     "netHours": 466960.8
    },
    {
     "month": 49,
     "netHours": 478184.0
    },
    {
     "month": 50,
     "netHours": 489407.1
    },
    {
     "month": 51,
     "netHours": 500630.3
    },
    {
     "month": 52,
     "netHours": 511853.5
    },
    {
     "month": 53,
     "netHours": 523076.7
    },
    {
     "month": 54,
     "netHours": 534299.9
    },
    {
     "month": 55,
     "netHours": 545523.1
    },
    {
     "month": 56,
     "netHours": 556746.3
    },
    {
     "month": 57,
     "netHours": 567969.5
    },
    {
     "month": 58,
     "netHours": 579192.7
    },
    {
     "month": 59,
     "netHours": 590415.8
    },
    {
     "month": 60,
     "netHours": 601639.0
    }
   ],
   "firstPositiveMonth": 3,
   "cumulativeHours24": 197604.2,
   "cumulativeHours60": 601639.0
  },
  "truckBayOnly": {
   "label": "Solo bahía de camiones",
   "curve": [
    {
     "month": 0,
     "netHours": 0.0
    },
    {
     "month": 1,
     "netHours": 0.0
    },
    {
     "month": 2,
     "netHours": 0.0
    },
    {
     "month": 3,
     "netHours": 12897.2
    },
    {
     "month": 4,
     "netHours": 25794.3
    },
    {
     "month": 5,
     "netHours": 38691.5
    },
    {
     "month": 6,
     "netHours": 51588.6
    },
    {
     "month": 7,
     "netHours": 64485.8
    },
    {
     "month": 8,
     "netHours": 77382.9
    },
    {
     "month": 9,
     "netHours": 90280.1
    },
    {
     "month": 10,
     "netHours": 103177.3
    },
    {
     "month": 11,
     "netHours": 116074.4
    },
    {
     "month": 12,
     "netHours": 128971.6
    },
    {
     "month": 13,
     "netHours": 141868.7
    },
    {
     "month": 14,
     "netHours": 154765.9
    },
    {
     "month": 15,
     "netHours": 167663.0
    },
    {
     "month": 16,
     "netHours": 180560.2
    },
    {
     "month": 17,
     "netHours": 193457.3
    },
    {
     "month": 18,
     "netHours": 206354.5
    },
    {
     "month": 19,
     "netHours": 219251.7
    },
    {
     "month": 20,
     "netHours": 232148.8
    },
    {
     "month": 21,
     "netHours": 245046.0
    },
    {
     "month": 22,
     "netHours": 257943.1
    },
    {
     "month": 23,
     "netHours": 270840.3
    },
    {
     "month": 24,
     "netHours": 283737.4
    },
    {
     "month": 25,
     "netHours": 296634.6
    },
    {
     "month": 26,
     "netHours": 309531.8
    },
    {
     "month": 27,
     "netHours": 322428.9
    },
    {
     "month": 28,
     "netHours": 335326.1
    },
    {
     "month": 29,
     "netHours": 348223.2
    },
    {
     "month": 30,
     "netHours": 361120.4
    },
    {
     "month": 31,
     "netHours": 374017.5
    },
    {
     "month": 32,
     "netHours": 386914.7
    },
    {
     "month": 33,
     "netHours": 399811.9
    },
    {
     "month": 34,
     "netHours": 412709.0
    },
    {
     "month": 35,
     "netHours": 425606.2
    },
    {
     "month": 36,
     "netHours": 438503.3
    },
    {
     "month": 37,
     "netHours": 451400.5
    },
    {
     "month": 38,
     "netHours": 464297.6
    },
    {
     "month": 39,
     "netHours": 477194.8
    },
    {
     "month": 40,
     "netHours": 490091.9
    },
    {
     "month": 41,
     "netHours": 502989.1
    },
    {
     "month": 42,
     "netHours": 515886.3
    },
    {
     "month": 43,
     "netHours": 528783.4
    },
    {
     "month": 44,
     "netHours": 541680.6
    },
    {
     "month": 45,
     "netHours": 554577.7
    },
    {
     "month": 46,
     "netHours": 567474.9
    },
    {
     "month": 47,
     "netHours": 580372.0
    },
    {
     "month": 48,
     "netHours": 593269.2
    },
    {
     "month": 49,
     "netHours": 606166.4
    },
    {
     "month": 50,
     "netHours": 619063.5
    },
    {
     "month": 51,
     "netHours": 631960.7
    },
    {
     "month": 52,
     "netHours": 644857.8
    },
    {
     "month": 53,
     "netHours": 657755.0
    },
    {
     "month": 54,
     "netHours": 670652.1
    },
    {
     "month": 55,
     "netHours": 683549.3
    },
    {
     "month": 56,
     "netHours": 696446.4
    },
    {
     "month": 57,
     "netHours": 709343.6
    },
    {
     "month": 58,
     "netHours": 722240.8
    },
    {
     "month": 59,
     "netHours": 735137.9
    },
    {
     "month": 60,
     "netHours": 748035.1
    }
   ],
   "firstPositiveMonth": 3,
   "cumulativeHours24": 283737.4,
   "cumulativeHours60": 748035.1
  }
 },
 "best": "truckBayOnly",
 "verdict": "Con la misma demanda, «Solo bahía de camiones» acumula más horas-persona ahorradas a 60 meses (748.035). Todo junto: 557.127 (rinde desde el mes 11); secuencia nud0: 601.639 (desde el mes 3); solo bahía: 748.035."
};

/**
 * Respuesta real de producción (GET /api/sensitivity), versionada como respaldo sin conexión.
 */
export const SENSITIVITY_FALLBACK: SensitivityResponse = {
 "seeds": [
  42,
  7,
  13,
  101,
  2026
 ],
 "demandMultipliers": [
  0.8,
  0.9,
  1.0,
  1.1,
  1.25
 ],
 "summary": {
  "preset1_acceso_sin_desaceleracion": {
   "verdictStableAcrossSeeds": true,
   "movedCongestionPost": true,
   "paybackReinforcedMin": 999.0,
   "paybackReinforcedMax": 999.0,
   "byDemand": {
    "1.0": {
     "moved": true,
     "paybackReinforced": 999.0,
     "postVsBasePct": 306.3
    },
    "0.8": {
     "moved": true,
     "paybackReinforced": 999.0,
     "postVsBasePct": 377.7
    },
    "0.9": {
     "moved": true,
     "paybackReinforced": 999.0,
     "postVsBasePct": 400.0
    },
    "1.1": {
     "moved": true,
     "paybackReinforced": 999.0,
     "postVsBasePct": 158.0
    },
    "1.25": {
     "moved": true,
     "paybackReinforced": 999.0,
     "postVsBasePct": 77.3
    }
   }
  },
  "preset2_obra_diurna_sin_refuerzo": {
   "verdictStableAcrossSeeds": true,
   "movedCongestionPost": false,
   "paybackReinforcedMin": 37.4,
   "paybackReinforcedMax": 39.2,
   "byDemand": {
    "1.0": {
     "moved": false,
     "paybackReinforced": 39.2,
     "postVsBasePct": -60.1
    },
    "0.8": {
     "moved": false,
     "paybackReinforced": 999.0,
     "postVsBasePct": -93.1
    },
    "0.9": {
     "moved": false,
     "paybackReinforced": 42.7,
     "postVsBasePct": -95.9
    },
    "1.1": {
     "moved": true,
     "paybackReinforced": 33.0,
     "postVsBasePct": -34.0
    },
    "1.25": {
     "moved": false,
     "paybackReinforced": 26.8,
     "postVsBasePct": -21.8
    }
   }
  },
  "preset3_nudocero_refuerzo": {
   "verdictStableAcrossSeeds": true,
   "movedCongestionPost": false,
   "paybackReinforcedMin": 0.4,
   "paybackReinforcedMax": 1.4,
   "byDemand": {
    "1.0": {
     "moved": false,
     "paybackReinforced": 0.8,
     "postVsBasePct": -60.1
    },
    "0.8": {
     "moved": false,
     "paybackReinforced": 0.0,
     "postVsBasePct": -93.1
    },
    "0.9": {
     "moved": false,
     "paybackReinforced": 0.0,
     "postVsBasePct": -95.9
    },
    "1.1": {
     "moved": true,
     "paybackReinforced": 0.0,
     "postVsBasePct": -34.0
    },
    "1.25": {
     "moved": false,
     "paybackReinforced": 0.0,
     "postVsBasePct": -21.8
    }
   }
  }
 },
 "rows": [
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 42,
   "peakMultiplier": 1.0,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.91,
   "delayBaseSec": 49.1,
   "delayPostSec": 199.5,
   "delayRawSec": 182.3,
   "delayReinforcedSec": 85.4,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 7,
   "peakMultiplier": 1.0,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.92,
   "delayBaseSec": 50.1,
   "delayPostSec": 201.7,
   "delayRawSec": 183.4,
   "delayReinforcedSec": 87.0,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 13,
   "peakMultiplier": 1.0,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.942,
   "delayBaseSec": 44.0,
   "delayPostSec": 196.5,
   "delayRawSec": 176.0,
   "delayReinforcedSec": 80.7,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 101,
   "peakMultiplier": 1.0,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.937,
   "delayBaseSec": 45.8,
   "delayPostSec": 195.3,
   "delayRawSec": 176.6,
   "delayReinforcedSec": 79.0,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 2026,
   "peakMultiplier": 1.0,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.939,
   "delayBaseSec": 45.6,
   "delayPostSec": 203.0,
   "delayRawSec": 178.9,
   "delayReinforcedSec": 83.1,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 42,
   "peakMultiplier": 0.8,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.967,
   "delayBaseSec": 13.0,
   "delayPostSec": 62.1,
   "delayRawSec": 80.1,
   "delayReinforcedSec": 9.5,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 42,
   "peakMultiplier": 0.9,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.989,
   "delayBaseSec": 24.3,
   "delayPostSec": 121.5,
   "delayRawSec": 121.6,
   "delayReinforcedSec": 32.4,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 42,
   "peakMultiplier": 1.1,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.795,
   "delayBaseSec": 115.4,
   "delayPostSec": 297.7,
   "delayRawSec": 273.0,
   "delayReinforcedSec": 149.6,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset1_acceso_sin_desaceleracion",
   "seed": 42,
   "peakMultiplier": 1.25,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.64,
   "delayBaseSec": 264.6,
   "delayPostSec": 469.2,
   "delayRawSec": 460.9,
   "delayReinforcedSec": 305.6,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 49.1,
   "delayPostSec": 19.6,
   "delayRawSec": 202.5,
   "delayReinforcedSec": 202.5,
   "paybackRaw": 39.2,
   "paybackReinforced": 39.2
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 7,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 50.1,
   "delayPostSec": 20.0,
   "delayRawSec": 203.6,
   "delayReinforcedSec": 203.6,
   "paybackRaw": 38.3,
   "paybackReinforced": 38.3
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 13,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 44.0,
   "delayPostSec": 14.4,
   "delayRawSec": 196.2,
   "delayReinforcedSec": 196.2,
   "paybackRaw": 38.9,
   "paybackReinforced": 38.9
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 101,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 45.8,
   "delayPostSec": 15.2,
   "delayRawSec": 196.8,
   "delayReinforcedSec": 196.8,
   "paybackRaw": 37.4,
   "paybackReinforced": 37.4
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 2026,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 45.6,
   "delayPostSec": 15.6,
   "delayRawSec": 199.1,
   "delayReinforcedSec": 199.1,
   "paybackRaw": 38.6,
   "paybackReinforced": 38.6
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 42,
   "peakMultiplier": 0.8,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 13.0,
   "delayPostSec": 0.9,
   "delayRawSec": 102.9,
   "delayReinforcedSec": 102.9,
   "paybackRaw": 999.0,
   "paybackReinforced": 999.0
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 42,
   "peakMultiplier": 0.9,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 24.3,
   "delayPostSec": 1.0,
   "delayRawSec": 142.7,
   "delayReinforcedSec": 142.7,
   "paybackRaw": 42.7,
   "paybackReinforced": 42.7
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.1,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.12,
   "delayBaseSec": 115.4,
   "delayPostSec": 76.2,
   "delayRawSec": 293.1,
   "delayReinforcedSec": 293.1,
   "paybackRaw": 33.0,
   "paybackReinforced": 33.0
  },
  {
   "preset": "preset2_obra_diurna_sin_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.25,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 264.6,
   "delayPostSec": 206.8,
   "delayRawSec": 481.8,
   "delayReinforcedSec": 481.8,
   "paybackRaw": 26.8,
   "paybackReinforced": 26.8
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 49.1,
   "delayPostSec": 19.6,
   "delayRawSec": 182.3,
   "delayReinforcedSec": 57.8,
   "paybackRaw": 33.0,
   "paybackReinforced": 0.8
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 7,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 50.1,
   "delayPostSec": 20.0,
   "delayRawSec": 183.4,
   "delayReinforcedSec": 61.1,
   "paybackRaw": 32.2,
   "paybackReinforced": 1.3
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 13,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 44.0,
   "delayPostSec": 14.4,
   "delayRawSec": 176.0,
   "delayReinforcedSec": 54.3,
   "paybackRaw": 32.7,
   "paybackReinforced": 1.2
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 101,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 45.8,
   "delayPostSec": 15.2,
   "delayRawSec": 176.6,
   "delayReinforcedSec": 52.4,
   "paybackRaw": 31.4,
   "paybackReinforced": 0.4
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 2026,
   "peakMultiplier": 1.0,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 45.6,
   "delayPostSec": 15.6,
   "delayRawSec": 178.9,
   "delayReinforcedSec": 57.2,
   "paybackRaw": 32.4,
   "paybackReinforced": 1.4
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 42,
   "peakMultiplier": 0.8,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 13.0,
   "delayPostSec": 0.9,
   "delayRawSec": 80.1,
   "delayReinforcedSec": 7.4,
   "paybackRaw": 999.0,
   "paybackReinforced": 0.0
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 42,
   "peakMultiplier": 0.9,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 24.3,
   "delayPostSec": 1.0,
   "delayRawSec": 121.6,
   "delayReinforcedSec": 15.4,
   "paybackRaw": 34.0,
   "paybackReinforced": 0.0
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.1,
   "movedCongestionPost": true,
   "spillbackScorePost": 0.12,
   "delayBaseSec": 115.4,
   "delayPostSec": 76.2,
   "delayRawSec": 273.0,
   "delayReinforcedSec": 114.3,
   "paybackRaw": 28.4,
   "paybackReinforced": 0.0
  },
  {
   "preset": "preset3_nudocero_refuerzo",
   "seed": 42,
   "peakMultiplier": 1.25,
   "movedCongestionPost": false,
   "spillbackScorePost": 0.0,
   "delayBaseSec": 264.6,
   "delayPostSec": 206.8,
   "delayRawSec": 460.9,
   "delayReinforcedSec": 237.7,
   "paybackRaw": 23.7,
   "paybackReinforced": 0.0
  }
 ]
};
