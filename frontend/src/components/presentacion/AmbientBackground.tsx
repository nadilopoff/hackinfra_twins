"use client";

import { useEffect, useRef } from "react";
import { PAL, type CanvasScene, mountCanvasStage, seededRandom } from "./canvasStage";

/**
 * Fondo fijo y sobrio para toda la presentación: una grilla vial muy tenue
 * (líneas hairline, avenidas cada 4 cuadras) con pocas luces de tránsito
 * lejanas avanzando lentamente por las calles, sobre un degradé índigo suave.
 */

const BLOCK = 72; // px entre calles

interface Light {
  horizontal: boolean;
  line: number; // coordenada fija de la calle (px)
  pos: number; // posición a lo largo de la calle (px)
  speed: number; // px/s con signo
  tail: number;
  color: string;
  rgb: string; // "r,g,b" precalculado al crear la luz
  alpha: number;
}

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function createScene(): CanvasScene {
  const rand = seededRandom(30812);
  let grid: HTMLCanvasElement | null = null;
  let lights: Light[] = [];
  let w = 0;
  let h = 0;

  const paintGrid = (width: number, height: number, dpr: number) => {
    const off = document.createElement("canvas");
    off.width = Math.round(width * dpr);
    off.height = Math.round(height * dpr);
    const g = off.getContext("2d");
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ox = (width % BLOCK) / 2;
    const oy = (height % BLOCK) / 2;
    const cols = Math.ceil(width / BLOCK) + 1;
    const rows = Math.ceil(height / BLOCK) + 1;
    for (let i = 0; i < cols; i++) {
      const x = Math.round(ox + i * BLOCK) + 0.5;
      const major = i % 4 === 0;
      g.strokeStyle = major ? PAL.hairlineMid : PAL.hairline;
      g.lineWidth = major ? 1 : 0.75;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, height);
      g.stroke();
    }
    for (let j = 0; j < rows; j++) {
      const y = Math.round(oy + j * BLOCK) + 0.5;
      const major = j % 4 === 0;
      g.strokeStyle = major ? PAL.hairlineMid : PAL.hairline;
      g.lineWidth = major ? 1 : 0.75;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(width, y);
      g.stroke();
    }
    // Nodos en los cruces de avenidas.
    g.fillStyle = PAL.hairlineStrong;
    for (let i = 0; i < cols; i += 4) {
      for (let j = 0; j < rows; j += 4) {
        g.fillRect(Math.round(ox + i * BLOCK) - 1, Math.round(oy + j * BLOCK) - 1, 3, 3);
      }
    }
    // Desvanecer hacia los bordes para que la grilla no compita con el contenido.
    g.globalCompositeOperation = "destination-in";
    const fade = g.createRadialGradient(width * 0.55, height * 0.4, 0, width * 0.55, height * 0.4, Math.max(width, height) * 0.75);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(0.6, "rgba(0,0,0,0.55)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, width, height);
    return off;
  };

  const spawn = (horizontal: boolean): Light => {
    const ox = (w % BLOCK) / 2;
    const oy = (h % BLOCK) / 2;
    const count = Math.max(1, Math.floor((horizontal ? h : w) / BLOCK));
    const line = Math.round((horizontal ? oy : ox) + Math.floor(rand() * (count + 1)) * BLOCK) + 0.5;
    const roll = rand();
    const dir = rand() < 0.5 ? -1 : 1;
    return {
      horizontal,
      line,
      pos: rand() * (horizontal ? w : h),
      speed: dir * (9 + rand() * 18),
      tail: 22 + rand() * 40,
      color: roll < 0.66 ? PAL.inkMuted : roll < 0.9 ? PAL.indigoLight : roll < 0.97 ? PAL.amber : PAL.vermilion,
      rgb: "",
      alpha: 0.35 + rand() * 0.4,
    };
  };

  return {
    staticTime: 0,
    resize(width, height, dpr) {
      w = width;
      h = height;
      grid = paintGrid(width, height, dpr);
      const n = Math.max(10, Math.min(36, Math.round((width * height) / 45000)));
      lights = Array.from({ length: n }, (_, i) => spawn(i % 2 === 0));
    },
    draw(ctx, _time, dt, width, height) {
      if (grid) {
        ctx.globalAlpha = 1;
        ctx.drawImage(grid, 0, 0, width, height);
      }
      ctx.lineCap = "round";
      for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        l.pos += l.speed * dt;
        const span = l.horizontal ? width : height;
        if (l.pos < -l.tail || l.pos > span + l.tail) {
          lights[i] = spawn(l.horizontal);
          lights[i].pos = l.speed > 0 ? -l.tail : span + l.tail;
          continue;
        }
        const dir = Math.sign(l.speed);
        const hx = l.horizontal ? l.pos : l.line;
        const hy = l.horizontal ? l.line : l.pos;
        const tx = l.horizontal ? l.pos - dir * l.tail : l.line;
        const ty = l.horizontal ? l.line : l.pos - dir * l.tail;
        const rgb = l.rgb || (l.rgb = hexToRgb(l.color));
        const grad = ctx.createLinearGradient(tx, ty, hx, hy);
        grad.addColorStop(0, `rgba(${rgb},0)`);
        grad.addColorStop(1, `rgba(${rgb},${l.alpha})`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.globalAlpha = l.alpha;
        ctx.fillStyle = l.color;
        ctx.fillRect(hx - 1, hy - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
    },
  };
}

export function AmbientBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    return mountCanvasStage(canvas, container, createScene(), { observeInView: false, fps: 30, maxDpr: 1.5 });
  }, []);

  return (
    <div ref={containerRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-canvas">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 72% 18%, rgba(76,92,200,0.10), transparent 70%), radial-gradient(45% 40% at 12% 88%, rgba(76,92,200,0.06), transparent 70%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full opacity-70" />
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(10,10,14,0.75) 100%)" }}
      />
    </div>
  );
}
