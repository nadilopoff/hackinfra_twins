"use client";

import { useEffect, useRef } from "react";
import { cn } from "./cn";
import {
  PAL,
  type CanvasScene,
  easeArchitectural,
  mountCanvasStage,
  seededRandom,
  smoothstep,
} from "./canvasStage";

/**
 * Portada: el símbolo "Enlace Desatado" de nud0 como mosaico de celdas que se
 * ensambla en espiral, con tráfico fluyendo por las dos rampas (sin cruzarse)
 * y un cometa de partículas orbitando el nodo de secuenciación índigo.
 */

type V2 = { x: number; y: number };
interface Ramp {
  p0: V2;
  p1: V2;
  p2: V2;
  p3: V2;
}

// Geometría exacta del SVG del logo (viewBox 0 0 24 24).
const RAMPS: Ramp[] = [
  { p0: { x: 2, y: 12 }, p1: { x: 8, y: 12 }, p2: { x: 10, y: 8 }, p3: { x: 12, y: 2 } },
  { p0: { x: 12, y: 22 }, p1: { x: 14, y: 16 }, p2: { x: 16, y: 12 }, p3: { x: 22, y: 12 } },
];
const RAMP_PATHS = ["M2 12C8 12 10 8 12 2", "M12 22C14 16 16 12 22 12"];
const STROKE = 2.55;
const NODE = { x: 12, y: 12, r: 2.35 };
const GRID = 24;
const SPAN = 30; // unidades visibles en el lado corto del canvas
const EXT_LEN = 6; // largo (en unidades) por unidad de s fuera de la curva

function bezier(r: Ramp, t: number): V2 {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * r.p0.x + b * r.p1.x + c * r.p2.x + d * r.p3.x,
    y: a * r.p0.y + b * r.p1.y + c * r.p2.y + d * r.p3.y,
  };
}

function bezierTangent(r: Ramp, t: number): V2 {
  const u = 1 - t;
  const x = 3 * u * u * (r.p1.x - r.p0.x) + 6 * u * t * (r.p2.x - r.p1.x) + 3 * t * t * (r.p3.x - r.p2.x);
  const y = 3 * u * u * (r.p1.y - r.p0.y) + 6 * u * t * (r.p2.y - r.p1.y) + 3 * t * t * (r.p3.y - r.p2.y);
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

/** Punto sobre la rampa con extensiones rectas antes (s<0) y después (s>1). */
function rampPoint(r: Ramp, s: number): { x: number; y: number; nx: number; ny: number } {
  if (s < 0) {
    const t = bezierTangent(r, 0);
    return { x: r.p0.x + t.x * s * EXT_LEN, y: r.p0.y + t.y * s * EXT_LEN, nx: -t.y, ny: t.x };
  }
  if (s > 1) {
    const t = bezierTangent(r, 1);
    return { x: r.p3.x + t.x * (s - 1) * EXT_LEN, y: r.p3.y + t.y * (s - 1) * EXT_LEN, nx: -t.y, ny: t.x };
  }
  const p = bezier(r, s);
  const t = bezierTangent(r, s);
  return { x: p.x, y: p.y, nx: -t.y, ny: t.x };
}

function roundRectPath(x: number, y: number, w: number, h: number, rad: number): Path2D {
  const p = new Path2D();
  p.moveTo(x + rad, y);
  p.lineTo(x + w - rad, y);
  p.arcTo(x + w, y, x + w, y + rad, rad);
  p.lineTo(x + w, y + h - rad);
  p.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  p.lineTo(x + rad, y + h);
  p.arcTo(x, y + h, x, y + h - rad, rad);
  p.lineTo(x, y + rad);
  p.arcTo(x, y, x + rad, y, rad);
  p.closePath();
  return p;
}

type CellKind = "node" | "ramp" | "outline" | "plate" | "scatter";
interface Cell {
  kind: CellKind;
  ux: number; // centro en unidades del logo
  uy: number;
  color: string;
  alpha: number;
  delay: number;
  spin: number;
  r0: number; // radio inicial (unidades) del vuelo en espiral
  phase: number;
  s: number; // parámetro sobre la rampa (solo ramp)
}

/** Rasteriza las capas del logo a una grilla y devuelve la cobertura por celda. */
function rasterLayers(): {
  plate: Float32Array;
  outline: Float32Array;
  ramp: Float32Array;
  node: Float32Array;
  pad: number;
  size: number;
} {
  const K = 8;
  const pad = 4; // celdas extra alrededor de la placa para el polvo de celdas
  const size = GRID + pad * 2;
  const off = document.createElement("canvas");
  off.width = size * K;
  off.height = size * K;
  const octx = off.getContext("2d", { willReadFrequently: true });
  const empty = () => new Float32Array(size * size);
  if (!octx) return { plate: empty(), outline: empty(), ramp: empty(), node: empty(), pad, size };

  const sample = (paint: (c: CanvasRenderingContext2D) => void): Float32Array => {
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, off.width, off.height);
    octx.setTransform(K, 0, 0, K, pad * K, pad * K);
    paint(octx);
    const data = octx.getImageData(0, 0, off.width, off.height).data;
    const out = empty();
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        let sum = 0;
        for (let y = 0; y < K; y++) {
          const base = ((row * K + y) * off.width + col * K) * 4 + 3;
          for (let x = 0; x < K; x++) sum += data[base + x * 4];
        }
        out[row * size + col] = sum / (K * K * 255);
      }
    }
    return out;
  };

  const plate = sample((c) => {
    c.fillStyle = "#000";
    c.fill(roundRectPath(2, 2, 20, 20, 4.5));
  });
  // Contorno de la placa, desplazado media celda hacia adentro para caer sobre una sola fila de celdas.
  const outline = sample((c) => {
    c.strokeStyle = "#000";
    c.lineWidth = 1;
    c.stroke(roundRectPath(2.5, 2.5, 19, 19, 4));
  });
  const ramp = sample((c) => {
    c.strokeStyle = "#000";
    c.lineWidth = STROKE;
    c.lineCap = "round";
    for (const d of RAMP_PATHS) c.stroke(new Path2D(d));
  });
  const node = sample((c) => {
    c.fillStyle = "#000";
    c.beginPath();
    c.arc(NODE.x, NODE.y, NODE.r + 0.35, 0, Math.PI * 2);
    c.fill();
  });
  return { plate, outline, ramp, node, pad, size };
}

function nearestRampParam(ux: number, uy: number): number {
  let best = Infinity;
  let bestS = 0;
  for (const r of RAMPS) {
    for (let i = 0; i <= 48; i++) {
      const s = i / 48;
      const p = bezier(r, s);
      const d = (p.x - ux) ** 2 + (p.y - uy) ** 2;
      if (d < best) {
        best = d;
        bestS = s;
      }
    }
  }
  return bestS;
}

function buildCells(): Cell[] {
  const rand = seededRandom(240612);
  const { plate, outline, ramp, node, pad, size } = rasterLayers();
  const cells: Cell[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = row * size + col;
      const ux = col - pad + 0.5;
      const uy = row - pad + 0.5;
      const cr = ramp[i];
      const cp = plate[i];
      const co = outline[i];
      const dn = Math.hypot(ux - NODE.x, uy - NODE.y);
      const base = {
        ux,
        uy,
        spin: 1.4 + rand() * 1.8,
        r0: 9 + rand() * 9,
        phase: rand() * Math.PI * 2,
        s: 0,
      };
      if (dn <= NODE.r + 0.3) {
        // Nodo sólido índigo, separado del resto por un anillo vacío.
        cells.push({ ...base, kind: "node", color: PAL.indigoLight, alpha: 1, delay: 0.05 + rand() * 0.2 });
      } else if (cr > 0.3) {
        const s = nearestRampParam(ux, uy);
        cells.push({
          ...base,
          kind: "ramp",
          color: cr > 0.6 ? PAL.ink : cr > 0.42 ? PAL.indigoBright : PAL.inkBody,
          alpha: cr > 0.6 ? 1 : 0.85,
          delay: 0.3 + s * 0.45 + rand() * 0.25,
          s,
        });
      } else if (dn <= NODE.r + 1.25) {
        continue;
      } else if (co > 0.35) {
        cells.push({
          ...base,
          kind: "outline",
          color: rand() < 0.6 ? PAL.indigo : PAL.indigoLight,
          alpha: 0.62 + rand() * 0.2,
          delay: 0.55 + rand() * 0.4,
        });
      } else if (cp > 0.45) {
        if (rand() > 0.3) continue;
        const roll = rand();
        cells.push({
          ...base,
          kind: "plate",
          color: roll < 0.4 ? PAL.hairlineStrong : roll < 0.72 ? PAL.indigo : roll < 0.9 ? PAL.hairlineMid : PAL.indigoLight,
          alpha: roll < 0.72 && roll >= 0.4 ? 0.5 : roll >= 0.9 ? 0.35 : 0.85,
          delay: 0.65 + rand() * 0.5,
        });
      } else {
        const d = Math.hypot(ux - 12, uy - 12);
        const p = 0.16 * (1 - smoothstep(10, 16.5, d));
        if (rand() > p) continue;
        cells.push({
          ...base,
          kind: "scatter",
          color: rand() < 0.55 ? PAL.indigo : PAL.hairlineStrong,
          alpha: 0.28 + rand() * 0.3,
          delay: 0.85 + rand() * 0.6,
        });
      }
    }
  }
  return cells;
}

interface Traffic {
  ramp: number;
  s: number;
  speed: number;
  lane: number;
  color: string;
  alpha: number;
  width: number;
}
interface Orbiter {
  a: number;
  r: number;
  w: number;
  size: number;
  alpha: number;
  color: string;
}

function createScene(): CanvasScene {
  const rand = seededRandom(51226);
  const cells = buildCells();
  let unit = 10;
  let cx = 0;
  let cy = 0;
  let traffic: Traffic[] = [];
  let comet: { off: number; spread: number; size: number }[] = [];
  let halo: Orbiter[] = [];
  let dust: Orbiter[] = [];

  const toPx = (ux: number, uy: number): V2 => ({ x: cx + (ux - 12) * unit, y: cy + (uy - 12) * unit });

  const ellipse = (a: number, r: number, ratio: number, tilt: number): V2 => {
    const ex = Math.cos(a) * r;
    const ey = Math.sin(a) * r * ratio;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    return { x: ex * ct - ey * st, y: ex * st + ey * ct };
  };

  const populate = () => {
    const k = Math.max(0.5, Math.min(1.3, unit / 18));
    traffic = [];
    for (let ri = 0; ri < RAMPS.length; ri++) {
      const n = Math.round(64 * k);
      for (let i = 0; i < n; i++) {
        const outer = rand() < 0.08;
        const roll = rand();
        traffic.push({
          ramp: ri,
          s: -0.6 + rand() * 2.2,
          speed: 0.07 + rand() * 0.09,
          lane: outer ? (rand() < 0.5 ? -1 : 1) * (1.8 + rand() * 0.8) : (rand() - 0.5) * 1.3,
          color: roll < 0.42 ? PAL.indigoLight : roll < 0.85 ? PAL.ink : PAL.indigoGlow,
          alpha: outer ? 0.25 + rand() * 0.25 : 0.45 + rand() * 0.5,
          width: 0.7 + rand() * 0.9,
        });
      }
    }
    comet = [];
    const nc = Math.round(220 * k);
    for (let i = 0; i < nc; i++) {
      comet.push({ off: Math.pow(rand(), 1.7) * 2.1, spread: rand() - 0.5, size: 0.7 + rand() * 1.3 });
    }
    halo = [];
    const nh = Math.round(90 * k);
    for (let i = 0; i < nh; i++) {
      const r = 4.5 + Math.pow(rand(), 0.8) * 5.5;
      halo.push({
        a: rand() * Math.PI * 2,
        r,
        w: 0.9 / Math.pow(r / 4.5, 1.5),
        size: 0.4 + rand() * 0.8,
        alpha: 0.12 + rand() * 0.35,
        color: rand() < 0.7 ? PAL.indigoBright : PAL.ink,
      });
    }
    dust = [];
    const nd = Math.round(240 * k);
    for (let i = 0; i < nd; i++) {
      const r = 12.5 + rand() * 4.5 + (rand() < 0.15 ? rand() * 4 : 0);
      dust.push({
        a: rand() * Math.PI * 2,
        r,
        w: 0.05 + rand() * 0.04,
        size: 0.4 + rand() * 0.7,
        alpha: 0.06 + rand() * 0.24,
        color: rand() < 0.5 ? PAL.indigoLight : PAL.inkBody,
      });
    }
  };

  return {
    staticTime: 7,
    resize(width, height) {
      unit = Math.min(width, height) / SPAN;
      cx = width / 2;
      cy = height / 2;
      populate();
    },
    draw(ctx, time, dt) {
      const partsIn = smoothstep(0.7, 2.4, time);

      // 1) Polvo lejano en anillo (como la galaxia de la referencia).
      if (partsIn > 0) {
        for (const p of dust) {
          p.a += p.w * dt;
          const e = ellipse(p.a, p.r * unit, 0.56, -0.38);
          ctx.globalAlpha = p.alpha * partsIn;
          ctx.fillStyle = p.color;
          ctx.fillRect(cx + e.x, cy + e.y, p.size, p.size);
        }
      }

      // 2) Halo índigo del nodo, respirando.
      const breathe = 0.75 + 0.25 * Math.sin(time * 1.3);
      const np = toPx(NODE.x, NODE.y);
      const glowR = unit * 6.5;
      const grad = ctx.createRadialGradient(np.x, np.y, 0, np.x, np.y, glowR);
      grad.addColorStop(0, "rgba(136,147,232,0.32)");
      grad.addColorStop(0.45, "rgba(76,92,200,0.12)");
      grad.addColorStop(1, "rgba(76,92,200,0)");
      ctx.globalAlpha = smoothstep(0, 0.8, time) * breathe;
      ctx.fillStyle = grad;
      ctx.fillRect(np.x - glowR, np.y - glowR, glowR * 2, glowR * 2);

      // 3) Mosaico: celdas que llegan en espiral hacia su lugar.
      const cs = unit * 0.8;
      const pulsePhase = time * 0.32;
      for (const c of cells) {
        const e = easeArchitectural((time - c.delay) / 1.5);
        if (e <= 0.001) continue;
        const dx = c.ux - 12;
        const dy = c.uy - 12;
        let px: number;
        let py: number;
        if (e >= 1) {
          // Ya ensamblada: posición final directa (sin trigonometría).
          px = cx + dx * unit;
          py = cy + dy * unit;
        } else {
          const fr = Math.hypot(dx, dy);
          const fa = Math.atan2(dy, dx);
          const r = c.r0 + (fr - c.r0) * e;
          const a = fa + c.spin * (1 - e);
          px = cx + Math.cos(a) * r * unit;
          py = cy + Math.sin(a) * r * unit;
        }
        const size = cs * (0.35 + 0.65 * e);
        let alpha = c.alpha * Math.min(1, e * 1.4);
        if (c.kind === "plate" || c.kind === "scatter") {
          alpha *= 0.72 + 0.28 * Math.sin(time * 0.9 + c.phase);
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = c.color;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
        if (c.kind === "ramp" && e > 0.98) {
          // Onda de "secuencia" recorriendo cada rampa hacia afuera.
          const ph = (((pulsePhase - c.s * 0.55) % 1) + 1) % 1;
          const pulse = Math.exp(-((ph - 0.5) ** 2) / 0.006);
          if (pulse > 0.02) {
            ctx.globalAlpha = pulse * 0.75;
            ctx.fillStyle = PAL.indigoLight;
            ctx.fillRect(px - size / 2, py - size / 2, size, size);
          }
        }
        if (c.kind === "node" && e > 0.98) {
          ctx.globalAlpha = 0.12 + 0.12 * Math.sin(time * 2.2 + c.phase);
          ctx.fillStyle = PAL.indigoGlow;
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
        }
      }

      if (partsIn <= 0) {
        ctx.globalAlpha = 1;
        return;
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      // 4) Tráfico fluyendo por las rampas (cada una por su lado: no se cruzan).
      for (const p of traffic) {
        p.s += p.speed * dt;
        if (p.s > 1.6) p.s -= 2.2;
        const r = RAMPS[p.ramp];
        const head = rampPoint(r, p.s);
        const tail = rampPoint(r, p.s - 0.035 - p.speed * 0.15);
        const fade = smoothstep(-0.6, -0.25, p.s) * (1 - smoothstep(1.25, 1.6, p.s));
        if (fade <= 0.01) continue;
        const hx = head.x + head.nx * p.lane;
        const hy = head.y + head.ny * p.lane;
        const tx = tail.x + tail.nx * p.lane;
        const ty = tail.y + tail.ny * p.lane;
        const h = toPx(hx, hy);
        const t = toPx(tx, ty);
        ctx.globalAlpha = p.alpha * fade * partsIn;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(h.x, h.y);
        ctx.stroke();
      }

      // 5) Halo orbitando el nodo.
      for (const p of halo) {
        p.a += p.w * dt;
        const e = ellipse(p.a, p.r * unit, 0.62, -0.62);
        ctx.globalAlpha = p.alpha * partsIn;
        ctx.fillStyle = p.color;
        ctx.fillRect(np.x + e.x, np.y + e.y, p.size, p.size);
      }

      // 6) Cometa denso orbitando el nodo índigo.
      const headA = time * 1.05;
      const R0 = 5.6;
      for (const p of comet) {
        const a = headA - p.off;
        const r = (R0 + p.spread * 0.9 * (0.35 + p.off)) * unit;
        const e = ellipse(a, r, 0.62, -0.62);
        const fall = 1 - p.off / 2.1;
        ctx.globalAlpha = (0.22 + 0.78 * fall * fall) * partsIn;
        ctx.fillStyle = fall > 0.75 ? PAL.indigoGlow : PAL.indigoBright;
        const s = p.size * (0.7 + fall * 0.8);
        ctx.fillRect(np.x + e.x - s / 2, np.y + e.y - s / 2, s, s);
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    },
  };
}

export function LogoSwarm({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    return mountCanvasStage(canvas, container, createScene(), { rootMargin: "60px" });
  }, []);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Símbolo de nud0: dos rampas que se desatan alrededor de un nodo índigo"
      className={cn("relative aspect-square w-full", className)}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
    </div>
  );
}
