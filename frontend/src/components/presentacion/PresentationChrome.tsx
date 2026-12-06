"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { Nud0Logo } from "@/components/Nud0Logo";
import { ScrollProgress } from "./ui/ScrollProgress";
import { scrollTargetY, scrollToY } from "./lenisStore";
import { cn } from "./cn";

export interface SlideMeta {
  id: string;
  label: string;
  /** Tiempo sugerido en segundos (modo escenario). */
  seconds?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return el.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

const INTERACTIVE = 'button,a[href],summary,[role=button],[role=link],[role=tab],[tabindex]:not([tabindex="-1"])';
const OWN_KEYS = "[role=slider],[role=listbox],[role=menu],[role=menubar],[role=tablist],[role=radiogroup]";

function toggleFullscreen() {
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  } catch {
    /* sin soporte de pantalla completa */
  }
}

/** Barra superior, barra de progreso, índice de puntos y navegación por teclado. */
export function PresentationChrome({ slides, escenario = false }: { slides: SlideMeta[]; escenario?: boolean }) {
  const [active, setActive] = useState(0);
  const [lightTheme, setLightTheme] = useState(false);
  const activeRef = useRef(0);

  useEffect(() => {
    if (typeof document === "undefined") return;
    setLightTheme(document.documentElement.dataset.projector === "true");
  }, []);

  const toggleTheme = useCallback(() => {
    setLightTheme((prev) => {
      const next = !prev;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.projector = next ? "true" : "false";
      }
      return next;
    });
  }, []);

  const getTops = useCallback(() => {
    return slides.map((s) => {
      const el = document.getElementById(s.id);
      if (!el) return { top: 0, bottom: 0 };
      const r = el.getBoundingClientRect();
      return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
    });
  }, [slides]);

  // Sección activa según la posición del scroll.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const probe = window.scrollY + window.innerHeight * 0.4;
      const tops = getTops();
      let idx = 0;
      for (let i = 0; i < tops.length; i++) if (tops[i].top <= probe) idx = i;
      if (idx !== activeRef.current) {
        activeRef.current = idx;
        setActive(idx);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [getTops]);

  const goTo = useCallback(
    (index: number) => {
      const tops = getTops();
      const i = Math.max(0, Math.min(tops.length - 1, index));
      scrollToY(tops[i].top);
    },
    [getTops],
  );

  // Teclado: ↑/↓, PageUp/PageDown, espacio (Shift+espacio retrocede), Home/End.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const el = e.target instanceof Element ? e.target : null;
      // Espacio activa botones y links enfocados; widgets con teclado propio se respetan.
      if (el?.closest(OWN_KEYS)) return;
      if (e.key === " " && el?.closest(INTERACTIVE)) return;
      // F alterna pantalla completa; → / ← también avanzan (control remoto), con o sin modo escenario.
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      const side = e.key === "ArrowRight" || e.key === "ArrowLeft";
      const forward = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey) || (side && e.key === "ArrowRight");
      const backward = e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey) || (side && e.key === "ArrowLeft");
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        goTo(e.key === "Home" ? 0 : slides.length - 1);
        return;
      }
      if (!forward && !backward) return;
      e.preventDefault();

      const tops = getTops();
      const vh = window.innerHeight;
      // Se usa el destino de Lenis (no la posición intermedia) para no perder pulsaciones seguidas.
      const y = scrollTargetY();
      let cur = 0;
      for (let i = 0; i < tops.length; i++) if (tops[i].top <= y + vh * 0.4) cur = i;
      const sec = tops[cur];
      const tall = sec.bottom - sec.top > vh * 1.3;

      if (forward) {
        // En secciones largas (scroll-linked) se avanza por pantallas dentro de la sección.
        const step = y + vh * 0.85;
        if (tall && step < sec.bottom - vh + 4) {
          scrollToY(step);
          return;
        }
        goTo(cur + 1);
      } else {
        if (tall && y - sec.top > 24) {
          scrollToY(Math.max(sec.top, y - vh * 0.85));
          return;
        }
        if (y - sec.top > 24) {
          scrollToY(sec.top);
          return;
        }
        goTo(cur - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [getTops, goTo, slides.length, escenario]);

  const totalSeconds = slides.reduce((acc, s) => acc + (s.seconds ?? 0), 0);

  return (
    <>
      <ScrollProgress />
      <header className="glass-chrome fixed inset-x-0 top-0 z-50 border-b border-hairline">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-8">
          <button type="button" onClick={() => goTo(0)} className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--indigo-light)]" aria-label="Ir a la portada">
            <Nud0Logo tone={lightTheme ? "light" : "dark"} size="sm" />
          </button>
          <div className="flex items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={toggleTheme}
              className="pressable inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline-mid bg-side-lane text-ink-body transition-colors hover:border-[var(--indigo-light)] hover:text-ink"
              aria-label={lightTheme ? "Cambiar a tema oscuro" : "Cambiar a tema claro"}
              title={lightTheme ? "Cambiar a tema oscuro" : "Cambiar a tema claro"}
            >
              {lightTheme ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link
              href="/"
              className="group inline-flex items-center gap-1.5 rounded-full border border-hairline-mid px-3 py-1.5 text-xs font-medium text-ink-body transition-colors hover:border-[var(--indigo)] hover:text-ink sm:text-[13px]"
            >
              Abrir el gemelo
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            {escenario && totalSeconds > 0 ? (
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted sm:inline" title="Pantalla completa: tecla F">
                Escenario · ≈ {Math.round(totalSeconds / 60)} min · F pantalla completa
              </span>
            ) : null}
            <span className="font-mono text-xs tabular-nums tracking-[0.12em] text-ink-muted">
              <span className="text-ink">{pad(active + 1)}</span> / {pad(slides.length)}
            </span>
          </div>
        </div>
      </header>

      <nav aria-label="Secciones" className="fixed right-3 top-1/2 z-50 hidden -translate-y-1/2 md:block lg:right-6">
        <ul className="flex flex-col items-end gap-2.5">
          {slides.map((s, i) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  goTo(i);
                }}
                aria-label={`${pad(i + 1)} · ${s.label}${s.seconds ? ` · ≈ ${s.seconds} s` : ""}`}
                aria-current={i === active ? "true" : undefined}
                className="group flex items-center gap-3 rounded-full py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--indigo-light)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)]"
              >
                <span
                  className={cn(
                    "pointer-events-none font-mono text-[10px] uppercase tracking-[0.2em] text-ink-body opacity-0 transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100",
                    i === active && "text-indigoBrand-light",
                  )}
                >
                  {s.label}
                </span>
                {escenario && s.seconds ? (
                  <span
                    className={cn(
                      "pointer-events-none font-mono text-[10px] tabular-nums tracking-[0.08em] text-ink-muted opacity-50",
                      i === active && "text-indigoBrand-light opacity-90",
                    )}
                  >
                    ≈ {s.seconds} s
                  </span>
                ) : null}
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    i === active
                      ? "w-6 bg-indigoBrand-light"
                      : "w-1.5 bg-hairline-strong group-hover:bg-ink-muted group-focus-visible:w-4 group-focus-visible:bg-[var(--indigo-light)]",
                  )}
                />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
