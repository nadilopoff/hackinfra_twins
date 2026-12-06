// Formateadores compartidos (es-CL). El contrato usa 999 como centinela de
// "no se recupera dentro de 60 meses" para los paybacks.

export const PAYBACK_SENTINEL = 999;

export function isPaybackUnrecovered(months: number): boolean {
  return !Number.isFinite(months) || months >= PAYBACK_SENTINEL;
}

function fmtMonths(months: number): string {
  const rounded = Math.round(months * 10) / 10;
  return rounded.toLocaleString("es-CL", { maximumFractionDigits: 1 });
}

/** Versión larga: "30,1 meses", ">60 meses" o "inmediato". */
export function formatPaybackMonths(months: number, unrecoveredLabel = ">60 meses"): string {
  if (isPaybackUnrecovered(months)) return unrecoveredLabel;
  if (months <= 0) return "inmediato";
  return `${fmtMonths(months)} meses`;
}

/** Versión para listas compactas (optimizador). */
export function formatPaybackShort(months: number): string {
  if (isPaybackUnrecovered(months)) return "no se recupera (>60 meses)";
  if (months <= 0) return "inmediato";
  return `${fmtMonths(months)} meses`;
}

/** Horas perdidas en obra como "-1.234 h obra" (sin "-0"). */
export function formatLostHours(hours: number): string {
  if (!Number.isFinite(hours)) return "—";
  const h = Math.round(hours);
  return h === 0 ? "0 h obra" : `-${Math.abs(h).toLocaleString("es-CL")} h obra`;
}

/** CLP entero con separador de miles: "$1.306". */
export function formatClp(value: number): string {
  return Number.isFinite(value) ? `$${Math.round(value).toLocaleString("es-CL")}` : "—";
}

/** Evita que siglas internas (CTM) lleguen a textos visibles. */
export function sanitizeUserText(s?: string | null): string {
  return (s ?? "")
    .replace(/\bgemelo CTM\b/gi, "gemelo (modelo de celdas)")
    .replace(/\bmotor CTM\b/gi, "motor de tráfico")
    .replace(/\bCTM\b/g, "modelo de celdas");
}
