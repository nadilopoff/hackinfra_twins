// Adaptado de 21st.dev: https://21st.dev/@motiondotdev/components/motion-scroll-word-reveal (ejemplos oficiales de Motion)
// Cambios: sin CSS externo (Tailwind), sigue el scroll de la ventana (compatible con Lenis), texto y palabras
// destacadas como props, encabezado y pie opcionales dentro del escenario sticky, paleta oscura del producto.
"use client";

import { Fragment, useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { cn } from "../cn";
import { useHydratedReducedMotion } from "../useHydratedReducedMotion";

const REST_OPACITY = 0.12;
const REVEAL_SPAN = 0.62;
const WORD_WINDOW = 0.16;

function getWordRange(index: number, count: number) {
  const start = count <= 1 ? 0 : (index / (count - 1)) * REVEAL_SPAN;
  return { start, end: Math.min(1, start + WORD_WINDOW) };
}

function getWordOpacity(progress: number, { start, end }: { start: number; end: number }, rest = REST_OPACITY) {
  if (progress <= start) return rest;
  if (progress >= end) return 1;
  const t = (progress - start) / (end - start);
  return rest + (1 - rest) * t;
}

function Word({
  children,
  progress,
  index,
  count,
  reducedMotion,
  className,
}: {
  children: string;
  progress: MotionValue<number>;
  index: number;
  count: number;
  reducedMotion: boolean;
  className?: string;
}) {
  const range = getWordRange(index, count);
  const opacity = useTransform(progress, (v) => getWordOpacity(v, range));
  return (
    <motion.span aria-hidden="true" className={className} style={reducedMotion ? undefined : { opacity }}>
      {children}
    </motion.span>
  );
}

const normalize = (w: string) =>
  w
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ]/g, "");

interface ScrollWordRevealProps {
  id?: string;
  text: string;
  kicker?: string;
  header?: ReactNode;
  footer?: ReactNode;
  /** palabra normalizada (sin tildes ni signos) → clases */
  highlight?: Record<string, string>;
  className?: string;
  heightClass?: string;
}

export function ScrollWordReveal({
  id,
  text,
  kicker,
  header,
  footer,
  highlight = {},
  className,
  heightClass = "h-[230vh]",
}: ScrollWordRevealProps) {
  const targetRef = useRef<HTMLElement>(null);
  const reducedMotion = useHydratedReducedMotion();
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ["start start", "end end"] });
  const words = text.split(" ");

  return (
    <section id={id} ref={targetRef} data-slide className={cn("relative scroll-mt-16", heightClass, className)}>
      <div className="sticky top-0 flex min-h-screen items-center pb-8 pt-20 sm:pb-12 sm:pt-24">
        <div className="mx-auto flex w-full max-w-6xl gap-6 px-4 sm:gap-10 sm:px-8">
          <div className="relative hidden w-[2px] shrink-0 self-stretch overflow-hidden rounded-full bg-hairline-mid sm:block" aria-hidden="true">
            <motion.span
              className="absolute inset-0 block origin-top bg-indigoBrand"
              style={{ scaleY: reducedMotion ? 1 : scrollYProgress }}
            />
          </div>
          <div className="min-w-0 flex-1">
            {kicker ? <p className="mb-6 font-mono text-xs uppercase tracking-[0.3em] text-indigoBrand-light">{kicker}</p> : null}
            {header}
            <p
              className="font-sans text-[clamp(1.6rem,4.2vw,3.6rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-ink"
            >
              <span className="sr-only">{text}</span>
              {words.map((word, index) => (
                <Fragment key={`${word}-${index}`}>
                  <Word
                    progress={scrollYProgress}
                    index={index}
                    count={words.length}
                    reducedMotion={!!reducedMotion}
                    className={highlight[normalize(word)]}
                  >
                    {word}
                  </Word>
                  {index < words.length - 1 ? " " : null}
                </Fragment>
              ))}
            </p>
            {footer}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ScrollWordReveal;
