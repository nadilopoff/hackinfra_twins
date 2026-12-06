// Adaptado de 21st.dev: https://21st.dev/@infiniterraetincelle/components/spotlight-card (PrequelUI Animate, MIT)
// Cambios: cn local, tokens oscuros del producto (side-lane / hairline-mid), luz índigo por defecto.
"use client";

import * as React from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "motion/react";
import { cn } from "../cn";
import { useHydratedReducedMotion } from "../useHydratedReducedMotion";

export type SpotlightCardProps = React.ComponentProps<"div"> & {
  color?: string;
  size?: number;
  intensity?: number;
};

export function SpotlightCard({
  color = "rgba(76,92,200,0.22)",
  size = 360,
  intensity = 1,
  className,
  children,
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  ...props
}: SpotlightCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduce = useHydratedReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 240, damping: 32, mass: 0.5 });
  const springY = useSpring(pointerY, { stiffness: 240, damping: 32, mass: 0.5 });
  const [active, setActive] = React.useState(false);
  const gradient = useMotionTemplate`radial-gradient(${size}px circle at ${springX}px ${springY}px, ${color}, transparent 68%)`;

  const place = React.useCallback(
    (clientX: number, clientY: number) => {
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerX.set(clientX - rect.left);
      pointerY.set(clientY - rect.top);
    },
    [pointerX, pointerY],
  );

  return (
    <div
      ref={ref}
      className={cn("relative isolate overflow-hidden rounded-2xl border border-hairline-mid bg-[color-mix(in_srgb,var(--side-lane)_80%,transparent)] text-ink", className)}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        if (e.pointerType === "touch") return;
        place(e.clientX, e.clientY);
      }}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (reduce || e.pointerType === "touch") return;
        place(e.clientX, e.clientY);
        setActive(true);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        setActive(false);
      }}
      {...props}
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px z-0 rounded-[inherit]"
        animate={{ opacity: active ? intensity : 0 }}
        transition={{ duration: reduce ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{ background: gradient }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] bg-[linear-gradient(180deg,rgba(255,255,255,0.04),transparent_42%)]"
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export default SpotlightCard;
