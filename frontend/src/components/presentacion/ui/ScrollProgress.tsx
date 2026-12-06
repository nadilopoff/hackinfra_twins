// Adaptado de 21st.dev: https://21st.dev/@cnippet-dev/components/scroll-progress
// Cambios: cn local, scroll de la ventana (compatible con Lenis), degradado índigo del producto.
"use client";

import { motion, type SpringOptions, useScroll, useSpring } from "motion/react";
import { cn } from "../cn";

const DEFAULT_SPRING_OPTIONS: SpringOptions = { damping: 50, restDelta: 0.001, stiffness: 200 };

export function ScrollProgress({ className, springOptions }: { className?: string; springOptions?: SpringOptions }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { ...DEFAULT_SPRING_OPTIONS, ...(springOptions ?? {}) });
  return (
    <motion.div
      aria-hidden="true"
      className={cn(
        "fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-gradient-to-r from-indigoBrand via-[var(--indigo-light)] to-[var(--indigo-bright)]",
        className,
      )}
      style={{ scaleX }}
    />
  );
}

export default ScrollProgress;
