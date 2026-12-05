"use client";
import type { ReactNode } from "react";

export function Card({ title, subtitle, right, children, className = "", id }: {
  title?: ReactNode; subtitle?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; id?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-16 rounded-xl border border-grid bg-surface p-4 ${className}`}>
      {(title || right) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-sm font-semibold tracking-tight text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

export type Tone = "good" | "warning" | "serious" | "critical" | "neutral" | "info";
const toneCls: Record<Tone, string> = {
  good: "border-good/40 bg-good/15 text-[#5fd35f]",
  warning: "border-warning/40 bg-warning/15 text-warning",
  serious: "border-serious/40 bg-serious/15 text-serious",
  critical: "border-critical/50 bg-critical/20 text-[#ff8a8a]",
  neutral: "border-axis bg-surface-2 text-ink-2",
  info: "border-s1/40 bg-s1/15 text-[#8fbdf5]",
};
const toneIcon: Record<Tone, string> = { good: "▼", warning: "◆", serious: "▲", critical: "▲", neutral: "●", info: "ℹ" };

export function Chip({ tone = "neutral", icon, children, className = "" }: { tone?: Tone; icon?: string | false; children: ReactNode; className?: string }) {
  const ic = icon === false ? null : icon ?? toneIcon[tone];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneCls[tone]} ${className}`}>
      {ic && <span aria-hidden className="text-[9px]">{ic}</span>}
      {children}
    </span>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-2 ${disabled ? "opacity-50" : ""}`}>
      <span>
        <span className="block text-[13px] text-ink">{label}</span>
        {hint && <span className="block text-[11px] leading-snug text-muted">{hint}</span>}
      </span>
      <button
        type="button" role="switch" aria-checked={checked} disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-s1" : "bg-axis"}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, size = "md" }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex rounded-lg border border-grid bg-page p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)} type="button" onClick={() => onChange(o.value)}
          className={`rounded-md ${size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs"} font-medium transition-colors ${
            o.value === value ? "bg-surface-2 text-ink shadow-[inset_0_0_0_1px_var(--axis)]" : "text-muted hover:text-ink-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, unit, foot, tag }: { label: string; value: string; unit?: string; foot?: ReactNode; tag?: ReactNode }) {
  return (
    <div className="rounded-lg border border-grid bg-page/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
        {tag}
      </div>
      <div className="stat-value mt-1 text-xl font-semibold tabular text-ink">
        {value}{unit && <span className="ml-1 text-xs font-normal text-ink-2">{unit}</span>}
      </div>
      {foot && <div className="mt-1 text-[11px] text-muted">{foot}</div>}
    </div>
  );
}

export const Unverified = () => <Chip tone="warning" icon="!">Supuesto no verificado</Chip>;
