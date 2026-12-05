import { GroundTruthResponse } from "@/types/contract";

/**
 * Snapshot verificado de datos reales de Chile (Tarifas TAG Vespucio Norte 2026,
 * obras Zona Norte MOP/Transporte Informa y normativa chilena de permisos/concesiones).
 * Se usa automáticamente si el endpoint /api/ground-truth de Seba (Firecrawl + Croma) aún no responde.
 */
export const GROUND_TRUTH_FALLBACK: GroundTruthResponse = {
  source: "cached_snapshot",
  fetchedAt: "2026-12-05T18:00:00-03:00",
  activeRoadworks: [
    {
      title: "Proyecto Modificación Nudo Quilicura / Túnel Lo Ruiz",
      location: "Enlace Ruta 5 Norte × Américo Vespucio Norte",
      impact: "Desvíos y angostamientos intermitentes en lazos de incorporación poniente (-12% capacidad en punta).",
      url: "https://www.mop.gob.cl",
    },
    {
      title: "Trabajos de mantención de calzada y señalización Zona Norte",
      location: "Caletera Américo Vespucio entre Ruta 5 e Independencia (Conchalí)",
      impact: "Reducción puntual de pista derecha en horario diurno; congestión de acceso hacia paraderos Red.",
      url: "https://www.transporteinforma.cl",
    },
    {
      title: "Desvíos preventivos de buses Red Movilidad",
      location: "Eje Av. Independencia / Metro Los Libertadores (L3)",
      impact: "Mayor presión de buses articulados compartiendo caletera con carga pesada del sector industrial.",
      url: "https://www.red.cl",
    },
  ],
  tagTariffs: [
    {
      gantry: "P8 · Ruta 5 Norte – Condell (Vespucio Norte)",
      offPeakClp: 653,
      peakClp: 1306,
      saturationClp: 1959,
      url: "https://www.vespucionorte.cl",
    },
    {
      gantry: "P13 · Recoleta – Pedro Fontova (Vespucio Norte)",
      offPeakClp: 412,
      peakClp: 824,
      saturationClp: 1236,
      url: "https://www.vespucionorte.cl",
    },
    {
      gantry: "P15 · El Salto – Recoleta (Vespucio Norte)",
      offPeakClp: 141,
      peakClp: 281,
      saturationClp: 422,
      url: "https://www.vespucionorte.cl",
    },
  ],
  permits: [
    {
      stage: "construction",
      name: "Permiso de Ocupación de Calzada y Plan de Desvíos",
      authority: "I. Municipalidad de Conchalí · SEREMI Transportes RM",
      legalCitation: "Ley de Tránsito (DFL 1) Art. 96–101 · Manual de Señalización de Tránsito Cap. 5 (Obras)",
      estimatedMonths: "1 – 2 meses",
      riskLevel: "low",
    },
    {
      stage: "construction",
      name: "Autorización de Programación Semafórica de Contingencia",
      authority: "UOCT (Unidad Operativa de Control de Tránsito)",
      legalCitation: "Resolución Exenta MTT · Protocolo de Integración de Controladores SCATS/UOCT",
      estimatedMonths: "1 – 3 meses",
      riskLevel: "low",
    },
    {
      stage: "operation",
      name: "Informe de Mitigación de Impacto Vial (IMIV Mayor / Intermedio)",
      authority: "SEIM · SEREMI de Transportes y Telecomunicaciones RM",
      legalCitation: "Ley 20.958 (Aportes al Espacio Público) · DS 30/2017 MTT sobre mitigaciones viales",
      estimatedMonths: "6 – 10 meses",
      riskLevel: "medium",
    },
    {
      stage: "operation",
      name: "Convenio Ad-Referéndum de Conexión a Faja Concesionada",
      authority: "Dirección General de Concesiones (MOP) · Sociedad Concesionaria Vespucio Norte",
      legalCitation: "DS 900/1996 MOP (Ley de Concesiones de Obras Públicas, Arts. 19–20) · Dictámenes CGR sobre modificaciones de obra",
      estimatedMonths: "12 – 18 meses",
      riskLevel: "high",
    },
  ],
};
