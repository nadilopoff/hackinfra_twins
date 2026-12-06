// Adaptado de 21st.dev: https://21st.dev/@danielpetho/components/basic-number-ticker (Fancy Components)
// Cambios: cn local, formato es-CL (punto de miles, coma decimal), deps correctas en useCallback,
// ease arquitectónico y disparo por useInView (once) integrado.
"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { animate, motion, useInView, useMotionValue, useTransform, type AnimationPlaybackControls } from "motion/react";
import { cn } from "../cn";
import { useHydratedReducedMotion } from "../useHydratedReducedMotion";

interface NumberTickerProps {
  target: number;
  from?: number;
  decimals?: number;
  duration?: number;
  delay?: number;
  className?: string;
}

export function NumberTicker({ target, from = 0, decimals = 0, duration = 1.9, delay = 0, className }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useHydratedReducedMotion();
  const fmt = useMemo(
    () => new Intl.NumberFormat("es-CL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    [decimals],
  );
  const count = useMotionValue(from);
  const text = useTransform(count, (v) => fmt.format(v));
  const controls = useRef<AnimationPlaybackControls | null>(null);

  const startAnimation = useCallback(() => {
    controls.current?.stop();
    if (reduce) {
      count.set(target);
      return;
    }
    count.set(from);
    controls.current = animate(count, target, { duration, delay, ease: [0.22, 1, 0.36, 1] });
  }, [count, from, target, duration, delay, reduce]);

  useEffect(() => {
    if (reduce && !inView) count.set(target);
  }, [reduce, inView, count, target]);

  useEffect(() => {
    if (inView) startAnimation();
    return () => controls.current?.stop();
  }, [inView, startAnimation]);

  return (
    <span ref={ref} className={cn("relative font-mono tabular-nums", className)}>
      <span className="sr-only">{fmt.format(target)}</span>
      <motion.span aria-hidden="true">{text}</motion.span>
    </span>
  );
}

export default NumberTicker;
