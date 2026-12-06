"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { useHydratedReducedMotion } from "./useHydratedReducedMotion";
import { cn } from "./cn";
import { PAL, type CanvasScene, easeArchitectural, mountCanvasStage, seededRandom, smoothstep } from "./canvasStage";

/**
 * Cierre: "gracias" gigante en mosaico de celdas que se arma al entrar en
 * pantalla (stagger de izquierda a derecha), con un cometa de partículas
 * orbitando la segunda "a" y la línea de créditos en mono espaciado.
 */

const WORD = "gracias";
const ORBIT_LETTER = 5; // la segunda "a"
const DEFAULT_CREDITS = "HACK INFRA FUTURO 2026 · TRACK 02 · PATAGÓNICA · nud0";

interface Cell {
  x: number;
  y: number;
  color: string;
  alpha: number;
  delay: number;
  dx: number;
  dy: number;
  phase: number;
  speed: number;
}

interface Layout {
  cells: Cell[];
  cell: number;
  ox: number;
  oy: number;
  gridW: number;
  orbit: { x: number; y: number; r: number; ring: number };
}

type Tone = readonly [string, number, number]; // color, alpha, peso

const TONES_BASE: Tone[] = [
  [PAL.ink, 0.92, 0.22],
  [PAL.inkBody, 0.9, 0.3],
  [PAL.hairlineStrong, 1, 0.2],
  [PAL.indigo, 0.85, 0.12],
  [PAL.indigoLight, 0.9, 0.12],
  [PAL.indigoBright, 1, 0.04],
];
const TONES_ACCENT: Tone[] = [
  [PAL.indigoLight, 1, 0.38],
  [PAL.indigoBright, 1, 0.26],
  [PAL.indigoGlow, 1, 0.08],
  [PAL.indigo, 0.9, 0.16],
  [PAL.inkBody, 0.9, 0.12],
];
const TONES_WARM: Tone[] = [
  [PAL.indigoLight, 0.95, 0.24],
  [PAL.indigo, 0.9, 0.2],
  [PAL.ink, 0.92, 0.2],
  [PAL.inkBody, 0.9, 0.24],
  [PAL.indigoBright, 1, 0.12],
];

function pickTone(tones: Tone[], r: number): Tone {
  let total = 0;
  for (const t of tones) total += t[2];
  let acc = r * total;
  for (const t of tones) {
    acc -= t[2];
    if (acc <= 0) return t;
  }
  return tones[tones.length - 1];
}

function buildLayout(width: number, height: number, family: string): Layout {
  const rand = seededRandom(61226);
  const cell = Math.max(4, Math.min(16, Math.round(width / 110)));
  const cols = Math.max(1, Math.floor(width / cell));
  const rows = Math.max(1, Math.floor(height / cell));
  const gridW = cols * cell;
  const gridH = rows * cell;
  const ox = (width - gridW) / 2;
  const oy = (height - gridH) / 2;
  const empty: Layout = { cells: [], cell, ox, oy, gridW, orbit: { x: width / 2, y: height / 2, r: 0, ring: 0 } };

  const S = 4; // subpíxeles por celda
  const off = document.createElement("canvas");
  off.width = cols * S;
  off.height = rows * S;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return empty;

  // Medición a 100 px y escalado para ocupar ~84% del ancho.
  octx.font = `700 100px ${family}`;
  const widths = Array.from(WORD).map((ch) => octx.measureText(ch).width);
  const spacing = width < 640 ? 4 : 7;
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (WORD.length - 1);
  const m = octx.measureText(WORD);
  const asc = m.actualBoundingBoxAscent || 76;
  const desc = m.actualBoundingBoxDescent || 22;
  const fill = width < 640 ? 0.94 : 0.84;
  const fontPx = Math.min((gridW * fill * 100) / total, (gridH * 0.7 * 100) / (asc + desc));
  const k = fontPx / 100;
  const startX = (gridW - total * k) / 2;
  const baseline = (gridH - (asc + desc) * k) / 2 + asc * k;

  const f = S / cell;
  octx.font = `700 ${fontPx * f}px ${family}`;
  octx.textBaseline = "alphabetic";
  octx.fillStyle = "#000";
  const bounds: [number, number][] = [];
  let x = startX;
  Array.from(WORD).forEach((ch, i) => {
    octx.fillText(ch, x * f, baseline * f);
    bounds.push([x, x + widths[i] * k]);
    x += (widths[i] + spacing) * k;
  });

  const data = octx.getImageData(0, 0, off.width, off.height).data;
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let sum = 0;
      for (let sy = 0; sy < S; sy++) {
        const base = ((row * S + sy) * off.width + col * S) * 4 + 3;
        for (let sx = 0; sx < S; sx++) sum += data[base + sx * 4];
      }
      if (sum / (S * S * 255) < 0.5) continue;
      const cxp = (col + 0.5) * cell;
      let letter = 0;
      let bestD = Infinity;
      bounds.forEach(([a, b], i) => {
        const d = cxp < a ? a - cxp : cxp > b ? cxp - b : 0;
        if (d < bestD) {
          bestD = d;
          letter = i;
        }
      });
      const tones = letter === 3 ? TONES_ACCENT : letter === 2 ? TONES_WARM : TONES_BASE;
      const [color, alpha] = pickTone(tones, rand());
      cells.push({
        x: col * cell,
        y: row * cell,
        color,
        alpha,
        delay: 0.1 + (cxp / gridW) * 1.15 + rand() * 0.4,
        dx: (rand() - 0.5) * cell * 4,
        dy: (rand() - 0.35) * cell * 12,
        phase: rand() * Math.PI * 2,
        speed: 0.6 + rand() * 1.4,
      });
    }
  }
  // Agrupar por color reduce cambios de estado del contexto al dibujar.
  cells.sort((a, b) => (a.color < b.color ? -1 : a.color > b.color ? 1 : 0));

  const [la, lb] = bounds[ORBIT_LETTER] ?? [gridW / 2, gridW / 2];
  const xHeight = 0.55 * fontPx;
  return {
    cells,
    cell,
    ox,
    oy,
    gridW,
    orbit: { x: ox + (la + lb) / 2, y: oy + baseline - xHeight / 2, r: 0.42 * fontPx, ring: 1.05 * fontPx },
  };
}

interface Particle {
  a: number;
  r: number;
  w: number;
  size: number;
  alpha: number;
  color: string;
}

function createScene(family: string): CanvasScene {
  const rand = seededRandom(7720);
  let layout: Layout = {
    cells: [],
    cell: 8,
    ox: 0,
    oy: 0,
    gridW: 0,
    orbit: { x: 0, y: 0, r: 0, ring: 0 },
  };
  let comet: { off: number; spread: number; size: number }[] = [];
  let ring: Particle[] = [];

  const ellipse = (a: number, r: number, ratio: number, tilt: number) => {
    const ex = Math.cos(a) * r;
    const ey = Math.sin(a) * r * ratio;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    return { x: ex * ct - ey * st, y: ex * st + ey * ct };
  };

  return {
    staticTime: 9,
    resize(width, height) {
      layout = buildLayout(width, height, family);
      const k = Math.max(0.45, Math.min(1.2, width / 1200));
      comet = Array.from({ length: Math.round(140 * k) }, () => ({
        off: Math.pow(rand(), 1.7) * 2.2,
        spread: rand() - 0.5,
        size: 0.5 + rand() * 1.1,
      }));
      ring = Array.from({ length: Math.round(420 * k) }, () => {
        const r = 0.8 + rand() * 0.45 + (rand() < 0.2 ? rand() * 0.8 : 0);
        return {
          a: rand() * Math.PI * 2,
          r,
          w: 0.06 + rand() * 0.06,
          size: 1 + rand() * 0.8,
          alpha: 0.3 + rand() * 0.45,
          color: rand() < 0.55 ? PAL.indigoLight : PAL.inkBody,
        };
      });
    },
    draw(ctx, time, dt) {
      const { cells, cell, ox, oy, gridW, orbit } = layout;
      const partsIn = smoothstep(1.0, 2.6, time);

      // Anillo de polvo detrás de las letras.
      if (partsIn > 0) {
        for (const p of ring) {
          p.a += p.w * dt;
          const e = ellipse(p.a, p.r * orbit.ring, 0.62, -0.32);
          ctx.globalAlpha = p.alpha * partsIn;
          ctx.fillStyle = p.color;
          ctx.fillRect(orbit.x + e.x, orbit.y + e.y, p.size, p.size);
        }
      }

      // Mosaico.
      const size = cell * 0.82;
      const pad = (cell - size) / 2;
      const sweep = (((time - 2.4) * 0.16) % 1.7 + 1.7) % 1.7 - 0.35; // barrido índigo ocasional
      const sweepX = ox + sweep * gridW;
      let lastColor = "";
      for (const c of cells) {
        const e = easeArchitectural((time - c.delay) / 0.95);
        if (e <= 0.001) continue;
        const s = size * (0.3 + 0.7 * e);
        const px = ox + c.x + pad + (size - s) / 2 + c.dx * (1 - e);
        const py = oy + c.y + pad + (size - s) / 2 + c.dy * (1 - e);
        const shimmer = e >= 1 ? 0.84 + 0.16 * Math.sin(time * c.speed + c.phase) : 1;
        ctx.globalAlpha = c.alpha * Math.min(1, e * 1.3) * shimmer;
        if (c.color !== lastColor) {
          ctx.fillStyle = c.color;
          lastColor = c.color;
        }
        ctx.fillRect(px, py, s, s);
      }
      if (time > 2.4) {
        ctx.fillStyle = PAL.indigoBright;
        const band = cell * 7;
        for (const c of cells) {
          const d = Math.abs(ox + c.x - sweepX);
          if (d > band) continue;
          ctx.globalAlpha = (1 - d / band) * 0.45;
          ctx.fillRect(ox + c.x + pad, oy + c.y + pad, size, size);
        }
      }

      // Cometa orbitando la segunda "a".
      if (partsIn > 0) {
        ctx.globalCompositeOperation = "lighter";
        const head = time * 1.1;
        for (const p of comet) {
          const a = head - p.off;
          const r = orbit.r * (1 + p.spread * 0.28 * (0.4 + p.off));
          const e = ellipse(a, r, 0.6, -0.5);
          const fall = 1 - p.off / 2.2;
          ctx.globalAlpha = (0.12 + 0.88 * fall * fall) * partsIn;
          ctx.fillStyle = fall > 0.75 ? PAL.indigoGlow : PAL.indigoBright;
          const s = p.size * (0.6 + fall * 0.9);
          ctx.fillRect(orbit.x + e.x - s / 2, orbit.y + e.y - s / 2, s, s);
        }
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.globalAlpha = 1;
    },
  };
}

function renderCredits(text: string): ReactNode[] {
  return text.split(/(nud0)/gi).map((part, i) =>
    part.toLowerCase() === "nud0" ? (
      <span key={i} className="font-semibold normal-case tracking-[0.2em] text-indigoBrand-light">
        nud0
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

export function GraciasMosaic({ className, credits = DEFAULT_CREDITS }: { className?: string; credits?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useHydratedReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    let cancelled = false;
    let cleanup: (() => void) | null = null;
    const family = getComputedStyle(container).fontFamily || "Inter, system-ui, sans-serif";

    const mount = () => {
      if (cancelled) return;
      cleanup = mountCanvasStage(canvas, container, createScene(family), {
        rootMargin: "0px 0px -12% 0px",
        threshold: 0.15,
      });
    };

    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (fonts) {
      const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 1500));
      Promise.race([
        fonts.load(`700 100px ${family}`).then(() => fonts.ready).then(() => undefined),
        timeout,
      ])
        .catch(() => undefined)
        .then(mount);
    } else {
      mount();
    }

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <div className={cn("relative flex w-full flex-col items-center", className)}>
      <h2 className="sr-only">Gracias</h2>
      <div ref={containerRef} className="relative aspect-[16/9] w-full font-sans sm:aspect-[16/6]">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
      </div>
      <motion.p
        className="mt-6 px-4 text-center font-mono text-[11px] uppercase leading-relaxed tracking-[0.32em] text-ink-body sm:text-sm sm:tracking-[0.38em]"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.9, delay: 1.4, ease: [0.22, 1, 0.36, 1] }}
      >
        {renderCredits(credits)}
      </motion.p>
    </div>
  );
}
