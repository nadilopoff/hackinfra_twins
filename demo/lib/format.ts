const nf = (d: number) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d });
export const fmt = (x: number, d = 0) => nf(d).format(x);
export const fmtPct = (x: number, d = 0) => {
  const r = Number(x.toFixed(d));
  return `${r > 0 ? "+" : ""}${fmt(r === 0 ? 0 : r, d)}%`;
};
export const fmtClock = (sec: number) => {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};
export const NO_PAYBACK = 999;
export const fmtPayback = (m: number) => (m >= NO_PAYBACK ? "No se recupera" : m < 0.05 ? "Inmediato" : `${fmt(m, 1)} meses`);
export const PHASE_LABEL: Record<string, string> = {
  base: "Hoy",
  construction_raw: "Obra sin plan",
  construction_reinforced: "Obra con refuerzo",
  post_construction: "Obra terminada",
};
export const PHASES = ["base", "construction_raw", "construction_reinforced", "post_construction"] as const;
