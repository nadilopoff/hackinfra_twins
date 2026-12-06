import type Lenis from "lenis";

/** Instancia compartida de Lenis (null si está desactivado por prefers-reduced-motion). */
let current: Lenis | null = null;

export function setLenis(instance: Lenis | null): void {
  current = instance;
}

/** Destino lógico del scroll: hacia donde va Lenis (o la posición actual si no hay Lenis). */
export function scrollTargetY(): number {
  return current ? current.targetScroll : window.scrollY;
}

export function scrollToY(y: number): void {
  const top = Math.max(0, Math.round(y));
  if (current) {
    current.scrollTo(top, { duration: 1.15, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
    return;
  }
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
}
