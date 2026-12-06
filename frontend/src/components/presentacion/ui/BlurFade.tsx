// Adaptado de 21st.dev: https://21st.dev/@dillionverma/components/blur-fade (Magic UI)
// Cambios: import desde "motion/react", ease arquitectónico, offset y duración para slides, sin AnimatePresence.
"use client";

import { useRef, type ReactNode } from "react";
import { motion, useInView, type UseInViewOptions, type Variants } from "motion/react";
import { useHydratedReducedMotion } from "../useHydratedReducedMotion";

type MarginType = UseInViewOptions["margin"];

interface BlurFadeProps {
  children: ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  yOffset?: number;
  inViewMargin?: MarginType;
  blur?: string;
  as?: "div" | "li" | "span";
}

export function BlurFade({
  children,
  className,
  duration = 0.7,
  delay = 0,
  yOffset = 14,
  inViewMargin = "-60px",
  blur = "8px",
  as = "div",
}: BlurFadeProps) {
  const ref = useRef<HTMLElement | null>(null);
  const isInView = useInView(ref, { once: true, margin: inViewMargin });
  const reduce = useHydratedReducedMotion();
  const variants: Variants = reduce
    ? { hidden: { opacity: 0, y: 0, filter: "blur(0px)" }, visible: { opacity: 1, y: 0, filter: "blur(0px)" } }
    : {
        hidden: { y: yOffset, opacity: 0, filter: `blur(${blur})` },
        visible: { y: 0, opacity: 1, filter: "blur(0px)" },
      };
  const Comp = as === "li" ? motion.li : as === "span" ? motion.span : motion.div;
  return (
    <Comp
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      variants={variants}
      transition={{ delay: 0.04 + delay, duration: reduce ? 0.2 : duration, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </Comp>
  );
}
