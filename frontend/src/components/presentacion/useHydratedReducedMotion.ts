"use client";

import { useSyncExternalStore } from "react";
import { useReducedMotion } from "motion/react";

const subscribe = () => () => {};

/**
 * prefers-reduced-motion seguro para hidratación: en el servidor y en el primer render
 * del cliente devuelve false (igual que el HTML del servidor); después del montaje, el valor real.
 */
export function useHydratedReducedMotion(): boolean {
  const reduce = useReducedMotion() ?? false;
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return mounted ? reduce : false;
}
