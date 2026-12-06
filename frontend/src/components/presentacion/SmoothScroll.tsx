"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { setLenis } from "./lenisStore";

/** Inicializa Lenis para el scroll suave; se desactiva con prefers-reduced-motion. */
export function SmoothScroll() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;

    const start = () => {
      if (lenis || media.matches) return;
      // globals.css define scroll-behavior: smooth; con Lenis debe ser auto para no pelear.
      html.style.scrollBehavior = "auto";
      lenis = new Lenis({
        duration: 1.15,
        easing: (t: number) => 1 - Math.pow(1 - t, 4),
        smoothWheel: true,
        autoRaf: true,
      });
      setLenis(lenis);
    };
    const stop = () => {
      lenis?.destroy();
      lenis = null;
      setLenis(null);
      html.style.scrollBehavior = prevBehavior;
    };
    const onChange = () => (media.matches ? stop() : start());

    start();
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return null;
}
