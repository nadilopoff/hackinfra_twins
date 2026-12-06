// Adaptado de 21st.dev: https://21st.dev/@manuarora700/components/timeline (Aceternity UI)
// Cambios: import desde "motion/react", sin encabezado fijo, altura medida con ResizeObserver,
// puntos que se encienden al pasar el haz, tokens oscuros del producto (haz índigo).
"use client";

import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import React, { useEffect, useRef, useState } from "react";
import { cn } from "../cn";

export interface TimelineEntry {
  title: string;
  tone?: "indigo" | "vermilion" | "green";
  content: React.ReactNode;
}

const DOT: Record<NonNullable<TimelineEntry["tone"]>, string> = {
  indigo: "bg-indigoBrand-light shadow-[0_0_14px_var(--indigo)]",
  vermilion: "bg-vermilion shadow-[0_0_14px_var(--vermilion)]",
  green: "bg-greenSignal shadow-[0_0_14px_var(--green)]",
};

export function Timeline({ data }: { data: TimelineEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setHeight(node.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start 30%", "end 60%"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    // Cantidad de puntos encendidos; solo re-renderiza cuando cambia.
    let lit = 0;
    for (let i = 0; i < data.length; i++) if (v >= i / Math.max(1, data.length) - 0.02) lit = i + 1;
    setLitCount((prev) => (prev === lit ? prev : lit));
  });
  const heightTransform = useTransform(scrollYProgress, [0, 1], [0, height]);
  const opacityTransform = useTransform(scrollYProgress, [0, 0.1], [0, 1]);

  return (
    <div className="w-full font-sans" ref={containerRef}>
      <div ref={ref} className="relative mx-auto max-w-5xl pb-10">
        {data.map((item, index) => {
          const lit = index < litCount;
          return (
            <div key={item.title} className="flex justify-start pt-10 md:gap-10 md:pt-24">
              <div className="sticky top-32 z-40 flex max-w-xs flex-col items-center self-start md:w-full md:flex-row lg:max-w-sm">
                <div className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full bg-canvas">
                  <div
                    className={cn(
                      "h-3.5 w-3.5 rounded-full border border-hairline-mid transition-all duration-500",
                      lit ? DOT[item.tone ?? "indigo"] : "bg-hairline-strong",
                    )}
                  />
                </div>
                <h3
                  className={cn(
                    "hidden font-mono text-xl font-semibold tracking-[-0.01em] transition-colors duration-500 md:block md:pl-20 md:text-3xl",
                    lit ? "text-ink" : "text-ink-muted",
                  )}
                >
                  {item.title}
                </h3>
              </div>
              <div className="relative w-full pl-20 pr-2 md:pl-4">
                <h3 className={cn("mb-3 block font-mono text-xl font-semibold md:hidden", lit ? "text-ink" : "text-ink-muted")}>
                  {item.title}
                </h3>
                {item.content}
              </div>
            </div>
          );
        })}
        <div
          style={{ height: height + "px" }}
          className="absolute left-8 top-0 w-[2px] overflow-hidden bg-[linear-gradient(to_bottom,var(--tw-gradient-stops))] from-transparent from-[0%] via-[var(--hairline-mid)] to-transparent to-[99%] [mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_90%,transparent_100%)]"
        >
          <motion.div
            style={{ height: heightTransform, opacity: opacityTransform }}
            className="absolute inset-x-0 top-0 w-[2px] rounded-full bg-gradient-to-t from-[var(--indigo-light)] from-[0%] via-[var(--indigo)] via-[10%] to-transparent"
          />
        </div>
      </div>
    </div>
  );
}

export default Timeline;
