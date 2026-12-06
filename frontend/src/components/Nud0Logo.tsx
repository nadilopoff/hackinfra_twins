"use client";

import React from "react";

interface Nud0LogoProps {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
  showWordmark?: boolean;
}

const MARK_SIZE: Record<NonNullable<Nud0LogoProps["size"]>, string> = {
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

const TEXT_SIZE: Record<NonNullable<Nud0LogoProps["size"]>, string> = {
  sm: "text-[18px] leading-none tracking-[-0.04em]",
  md: "text-[22px] leading-none tracking-[-0.045em]",
  lg: "text-[28px] leading-none tracking-[-0.05em]",
};

/**
 * Nueva identidad visual nud0 — "Enlace Desatado".
 * Símbolo arquitectónico de dos rampas viales que se desanudan sin cruce de fricción
 * alrededor de un nodo de secuenciación en índigo (#4C5CC8).
 */
export function Nud0Logo({
  tone = "dark",
  size = "md",
  className = "",
  showWordmark = true,
}: Nud0LogoProps) {
  const isLight = tone === "light";
  const plateBg = isLight ? "#0E0E12" : "#F7F7F9";
  const pathInk = isLight ? "#F7F7F9" : "#0E0E12";
  const nodeAccent = isLight ? "#8893E8" : "#4C5CC8";
  const wordmarkColor = isLight ? "text-[#0E0E12]" : "text-[#F7F7F9]";

  return (
    <span
      className={`group inline-flex items-center gap-2 select-none ${className}`}
      aria-label="nud0"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${MARK_SIZE[size]} shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]`}
        role="img"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="4.5" fill={plateBg} />
        <path
          d="M2 12C8 12 10 8 12 2"
          stroke={pathInk}
          strokeWidth="2.55"
          strokeLinecap="round"
        />
        <path
          d="M12 22C14 16 16 12 22 12"
          stroke={pathInk}
          strokeWidth="2.55"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.35" fill={nodeAccent} />
      </svg>
      {showWordmark && (
        <span className={`font-sans font-extrabold ${TEXT_SIZE[size]} ${wordmarkColor}`}>
          nud<span className={isLight ? "text-[#3A48B8]" : "text-[#8893E8]"}>0</span>
        </span>
      )}
    </span>
  );
}
