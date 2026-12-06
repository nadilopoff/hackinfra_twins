import type Lenis from "lenis";

/** Instancia compartida de Lenis (null si está desactivado por prefers-reduced-motion). */
let current: Lenis | null = null;

export function setLenis(instance: Lenis | null): void {
  current = instance;
}

/** Destino del último scrollToY mientras Lenis sigue animando (Lenis no lo expone en scroll programático). */
let pendingTarget: number | null = null;

/** Destino lógico del scroll: hacia donde va Lenis (o la posición actual si no hay Lenis o no está animando). */
export function scrollTargetY(): number {
  if (current && pendingTarget !== null && current.isScrolling === "smooth") return pendingTarget;
  return window.scrollY;
}

export function scrollToY(y: number): void {
  const top = Math.max(0, Math.round(y));
  if (current) {
    pendingTarget = top;
    current.scrollTo(top, {
      duration: 1.15,
      easing: (t: number) => 1 - Math.pow(1 - t, 4),
      onComplete: () => {
        pendingTarget = null;
      },
    });
    return;
  }
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
}
