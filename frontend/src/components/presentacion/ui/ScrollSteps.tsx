// Adaptado de 21st.dev: https://21st.dev/@abui/components/scroll-reveal-content-a (abui.io)
// Cambios: items[] genérico (n pasos, umbrales i/n), visual ReactNode (o función según si está activo) en vez de
// next/image, barras guiadas por useTransform (sin re-render por cuadro), visual también en móvil, cn local
// y tokens oscuros del producto.
"use client";

import React, { useRef, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { cn } from "../cn";

export interface StepItem {
  title: string;
  description: string;
  visual: ReactNode | ((active: boolean) => ReactNode);
}

const renderVisual = (item: StepItem, active: boolean) =>
  typeof item.visual === "function" ? item.visual(active) : item.visual;

function StepBar({ progress, start, end }: { progress: MotionValue<number>; start: number; end: number }) {
  const height = useTransform(progress, [start, end], ["0%", "100%"], { clamp: true });
  return <motion.div className="absolute left-1/2 top-0 w-[2px] -translate-x-1/2 bg-indigoBrand" style={{ height }} />;
}

function VisualStack({ items, activeIndex, className }: { items: StepItem[]; activeIndex: number; className: string }) {
  return (
    <div className={className}>
      {items.map((item, i) => (
        <div
          key={item.title}
          aria-hidden={i !== activeIndex}
          className={cn(
            "absolute inset-0 flex items-center justify-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            i === activeIndex ? "scale-100 opacity-100 blur-0" : "scale-[0.97] opacity-0 blur-sm",
          )}
        >
          {renderVisual(item, i === activeIndex)}
        </div>
      ))}
    </div>
  );
}

export function ScrollSteps({ items, className, header }: { items: StepItem[]; className?: string; header?: ReactNode }) {
  const n = items.length;
  const [activeIndex, setActiveIndex] = React.useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const idx = Math.max(0, Math.min(n - 1, Math.floor(v * n)));
    setActiveIndex((prev) => (prev === idx ? prev : idx));
  });

  return (
    <div ref={ref} className={cn("relative", className)} style={{ height: `${n * 85 + 40}vh` }}>
      <div className="sticky top-0 flex min-h-screen w-full items-center pb-6 pt-16 lg:pb-8 lg:pt-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
          {header}
          {/* Bajo lg: el visual activo arriba de la lista. */}
          <VisualStack
            items={items}
            activeIndex={activeIndex}
            className="relative mb-4 h-[30vh] w-full lg:hidden [&_figcaption_p:first-child]:text-2xl [&_figure]:gap-2 [&_svg]:max-h-[20vh]"
          />
          <div className="flex w-full flex-row gap-12 xl:gap-20">
            <div className="flex w-full flex-col justify-center gap-3 sm:gap-7 lg:w-1/2">
              {items.map((item, i) => {
                const isActive = i <= activeIndex;
                return (
                  <div key={item.title} className="flex w-full">
                    <div className="relative mr-4 flex w-8 shrink-0 justify-center sm:mr-5">
                      <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-hairline-mid" />
                      <StepBar progress={scrollYProgress} start={i / n} end={(i + 1) / n} />
                    </div>
                    <div className={cn("transition-opacity duration-500 motion-reduce:transition-none", isActive ? "opacity-100" : "opacity-40")}>
                      <p className="mb-1 font-mono text-xs tracking-[0.2em] text-indigoBrand-light">{String(i + 1).padStart(2, "0")}</p>
                      <h3 className="mb-1 text-[clamp(1.05rem,2vw,1.6rem)] font-semibold tracking-[-0.02em] text-ink">{item.title}</h3>
                      <p
                        className={cn(
                          "max-w-md text-sm leading-relaxed text-ink-body sm:text-base",
                          i !== activeIndex && "max-lg:hidden",
                        )}
                      >
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <VisualStack
              items={items}
              activeIndex={activeIndex}
              className="relative hidden h-[min(60vh,520px)] w-1/2 items-center justify-center lg:flex"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ScrollSteps;
