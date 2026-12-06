"use client";

import React from "react";

interface Nud0LogoProps {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const HEIGHT_CLASS: Record<NonNullable<Nud0LogoProps["size"]>, string> = {
  sm: "h-5",
  md: "h-6",
  lg: "h-8",
};

/**
 * Logo oficial de nud0 — Propuesta 01 "Cero Desatado".
 * Tipografía geométrica moderna (Space Grotesk) + "0" con arco superior abierto en verde:
 * el nudo cerrado se libera en flujo continuo.
 */
export function Nud0Logo({ tone = "dark", size = "md", className = "" }: Nud0LogoProps) {
  const ink = tone === "light" ? "#0B0C0E" : "#F3F4F6";
  const accent = tone === "light" ? "#16A34A" : "#22C55E";

  return (
    <span
      className={`inline-flex items-center select-none ${className}`}
      aria-label="nud0"
    >
      <svg
        viewBox="0 0 156 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${HEIGHT_CLASS[size]} w-auto`}
        role="img"
        aria-hidden="true"
      >
        <text
          x="2"
          y="37"
          fill={ink}
          fontFamily="var(--font-space-grotesk), 'Space Grotesk', system-ui, sans-serif"
          fontWeight="700"
          fontSize="38"
          letterSpacing="-1.9"
        >
          nud
        </text>
        <g transform="translate(81, 6)">
          <path
            d="M18 3.5C9.4 3.5 3.5 9.8 3.5 18C3.5 26.2 9.4 32.5 18 32.5C26.6 32.5 32.5 26.2 32.5 18"
            stroke={ink}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <path
            d="M22.2 4.8C27.5 6.4 31.2 10.8 32.2 16.2"
            stroke={accent}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <circle cx="31.2" cy="5.8" r="2.7" fill={accent} />
        </g>
      </svg>
    </span>
  );
}
