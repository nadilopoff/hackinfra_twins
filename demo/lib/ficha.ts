import type { CompareSimulationResponse } from "./contract";
import type { Ficha } from "./api";
import { fmt, NO_PAYBACK } from "./format";

const pbTxt = (m: number) => (m >= NO_PAYBACK ? "no se recupera en el horizonte" : `${fmt(m, 1)} meses tras la obra`);

/** Ficha armada en el navegador desde el compare (misma plantilla que backend/app/ficha.py). */
export function buildLocalFicha(r: CompareSimulationResponse, unverified: string[]): Ficha {
  const p = r.phases, pb = r.payback, q = r.request;
  const b = p.base.kpis, raw = p.construction_raw.kpis, rei = p.construction_reinforced.kpis, post = p.post_construction.kpis;
  return {
    title: "NudoCero · Ficha Breve · Nudo El Cortijo / Vespucio Norte",
    subtitle: `Hash reproducible ${r.reproducibleHash.slice(0, 12)} · cifras de costos y tarifas no verificadas`,
    source: "local",
    unverifiedAssumptions: unverified,
    sections: [
      { title: "Caso", body: `Nudo Vespucio Norte / El Cortijo (Conchalí). Acceso al Centro de Empresas El Cortijo, caletera y Enlace Ruta 5. Hora punta de ${fmt(q.demandProfile.horizonSec / 60)} min con ${fmt(q.demandProfile.carsPerHour)} autos/h y ${fmt(q.demandProfile.trucksPerHour)} camiones/h.` },
      { title: "Alternativas comparadas (misma demanda y semilla)", body: "Hoy · Obra sin plan · Obra con Plan de Refuerzo · Obra terminada." },
      { title: "Efecto medido", body: `Demora media: hoy ${fmt(b.avgDelaySec)} s · obra sin plan ${fmt(raw.avgDelaySec)} s · con refuerzo ${fmt(rei.avgDelaySec)} s · terminada ${fmt(post.avgDelaySec)} s. Fila máxima: ${fmt(b.maxQueueMeters)} m → ${fmt(post.maxQueueMeters)} m. Viajes completados: ${fmt(b.completedTrips)} → ${fmt(post.completedTrips)}; pendientes ${fmt(b.pendingTrips)} → ${fmt(post.pendingTrips)}.` },
      { title: "¿Movió el taco?", body: `Obra terminada: ${p.post_construction.spillback.verdict} Obra con refuerzo: ${p.construction_reinforced.spillback.verdict}` },
      { title: "Payback Vial", body: `Horas-persona perdidas en obra: ${fmt(pb.constructionLostHoursRaw)} sin plan vs ${fmt(pb.constructionLostHoursReinforced)} con refuerzo. Ahorro post-obra: ${fmt(pb.monthlySavedHoursPost)} h-persona/mes. Payback: ${pbTxt(pb.paybackMonthsRaw)} sin plan; ${pbTxt(pb.paybackMonthsReinforced)} con refuerzo.` },
      { title: "Costos, permisos e incentivos (supuestos por verificar)", body: `CAPEX ${fmt(pb.capexMClp)} MM CLP + Plan de Refuerzo ${fmt(pb.reinforcementCostMClp)} MM CLP. Beneficio social ${fmt(pb.socialBenefitAnnualMClp)} MM CLP/año. ${pb.concessionImpact.incentiveSummary}` },
    ],
  };
}
