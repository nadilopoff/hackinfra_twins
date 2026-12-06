/**
 * Infraestructura compartida para los canvas animados de la presentación.
 * - Ajusta el canvas al contenedor (ResizeObserver) y al devicePixelRatio.
 * - Pausa el rAF cuando el contenedor sale del viewport (IntersectionObserver)
 *   o cuando la pestaña queda oculta (visibilitychange).
 * - Con prefers-reduced-motion dibuja un único cuadro estático compuesto.
 * - El reloj de escena solo avanza mientras se anima, así las entradas
 *   (ensamblaje del mosaico) arrancan cuando el bloque se ve por primera vez.
 */

export interface CanvasScene {
  resize(width: number, height: number, dpr: number): void;
  draw(ctx: CanvasRenderingContext2D, time: number, dt: number, width: number, height: number): void;
  /** Tiempo de escena usado para el cuadro estático con reduced-motion. */
  staticTime?: number;
}

export interface StageOptions {
  observeInView?: boolean;
  rootMargin?: string;
  threshold?: number;
  maxDpr?: number;
  /** Límite de cuadros por segundo (0 = sin límite). */
  fps?: number;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function mountCanvasStage(
  canvas: HTMLCanvasElement,
  container: HTMLElement,
  scene: CanvasScene,
  options: StageOptions = {},
): () => void {
  const { observeInView = true, rootMargin = "80px", threshold = 0, maxDpr = 2, fps = 0 } = options;
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;

  let reduced = prefersReducedMotion();
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let time = 0;
  let inView = !observeInView;
  let pageVisible = document.visibilityState !== "hidden";
  let disposed = false;

  const render = (t: number, dt: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);
    scene.draw(ctx, t, dt, width, height);
  };

  const shouldRun = () => !disposed && !reduced && inView && pageVisible && width > 1 && height > 1;

  const tick = (now: number) => {
    raf = 0;
    if (!shouldRun()) return;
    raf = requestAnimationFrame(tick);
    if (fps > 0 && last && now - last < 1000 / fps - 2) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    render(time, dt);
  };

  const start = () => {
    if (!raf && shouldRun()) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const resize = () => {
    // clientWidth/Height = tamaño de layout (ignora transforms de ancestros, p. ej. scale de entrada).
    const w = Math.max(1, Math.round(container.clientWidth));
    const h = Math.max(1, Math.round(container.clientHeight));
    const nextDpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    if (w === width && h === height && nextDpr === dpr) return;
    width = w;
    height = h;
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scene.resize(w, h, dpr);
    render(reduced ? scene.staticTime ?? 0 : time, 0);
    start();
  };

  const ro = new ResizeObserver(() => resize());
  ro.observe(container);

  let io: IntersectionObserver | null = null;
  if (observeInView) {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inView = !!entry && entry.isIntersecting;
        if (inView) start();
        else stop();
      },
      { rootMargin, threshold },
    );
    io.observe(container);
  }

  const onVisibility = () => {
    pageVisible = document.visibilityState !== "hidden";
    if (pageVisible) start();
    else stop();
  };
  document.addEventListener("visibilitychange", onVisibility);

  // Cambios en caliente de prefers-reduced-motion.
  const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const onMotionPref = () => {
    reduced = !!mq?.matches;
    if (reduced) {
      stop();
      render(scene.staticTime ?? 0, 0);
    } else start();
  };
  mq?.addEventListener?.("change", onMotionPref);

  // Cambios de devicePixelRatio (mover la ventana entre monitores 1x y 2x).
  let dprMq: MediaQueryList | null = null;
  const onDpr = () => {
    resize();
    watchDpr();
  };
  const watchDpr = () => {
    dprMq?.removeEventListener?.("change", onDpr);
    if (typeof window.matchMedia !== "function") return;
    dprMq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprMq.addEventListener?.("change", onDpr);
  };
  watchDpr();

  resize();

  return () => {
    disposed = true;
    stop();
    ro.disconnect();
    io?.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    mq?.removeEventListener?.("change", onMotionPref);
    dprMq?.removeEventListener?.("change", onDpr);
  };
}

/** PRNG determinista (mulberry32) para que el mosaico se vea igual en cada carga. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Aproximación de cubic-bezier(0.22, 1, 0.36, 1) (--ease-architectural). */
export const easeArchitectural = (t: number) => 1 - Math.pow(1 - clamp01(t), 4);

export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Paleta nud0 (espejo de las variables de globals.css). */
export const PAL = {
  canvas: "#0e0e12",
  ink: "#f7f7f9",
  inkBody: "#a8a8b2",
  inkMuted: "#62626e",
  hairline: "#1b1b22",
  hairlineMid: "#2a2a34",
  hairlineStrong: "#3a3a48",
  indigo: "#4c5cc8",
  indigoLight: "#8893e8",
  indigoBright: "#c4c7f2",
  indigoGlow: "#dfe0fb",
  vermilion: "#e8452c",
  amber: "#f5a623",
  green: "#35c98a",
} as const;
