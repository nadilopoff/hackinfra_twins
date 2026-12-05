"use client";
import { useState } from "react";
import type { SimulationRequest } from "@/lib/contract";
import { whatIf } from "@/lib/api";

const EXAMPLES = ["¿Y si la obra dura 12 meses y es diurna?", "Con el mall abierto, 25% más demanda", "Acceso sin pista de desaceleración, sin refuerzo"];
const SRC = { live: "Interpretado con IA", cached_snapshot: "Respuesta guardada", rule_based: "Interpretado por reglas (sin IA)" } as const;

export function WhatIfBox({ online, onApply }: { online: boolean; onApply: (r: SimulationRequest) => void }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: "ok" | "err" } | null>(null);

  const submit = async (q: string) => {
    if (!q.trim() || !online) return;
    setLoading(true);
    setMsg(null);
    try {
      const r = await whatIf(q);
      onApply(r.request);
      setMsg({ text: `${r.explanation} · ${SRC[r.source]}. Escenario cargado en los controles.`, tone: "ok" });
    } catch {
      setMsg({ text: "No se pudo interpretar (backend no responde). Ajusta los controles a mano.", tone: "err" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-grid bg-surface p-3">
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <label htmlFor="whatif" className="text-sm font-semibold text-ink">¿Qué pasa si…?</label>
        <input
          id="whatif" value={text} onChange={(e) => setText(e.target.value)} disabled={!online || loading}
          placeholder={online ? "Escribe un escenario en español, por ejemplo: la obra dura 12 meses y es diurna" : "Necesita el backend: sin conexión al motor"}
          className="min-w-[220px] flex-1 rounded-md border border-axis bg-page px-3 py-1.5 text-[13px] text-ink placeholder:text-muted focus:border-s1 focus:outline-none disabled:opacity-60"
        />
        <button type="submit" disabled={!online || loading || !text.trim()}
          className="flex items-center gap-2 rounded-md bg-s1 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50">
          {loading && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Simular
        </button>
      </form>
      {online ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => { setText(e); submit(e); }} disabled={loading}
              className="rounded-full border border-grid px-2 py-0.5 text-[11px] text-ink-2 hover:border-axis hover:text-ink">{e}</button>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-[11px] text-warning">Deshabilitado sin backend: interpretar texto requiere el motor. Los presets y controles siguen funcionando.</p>
      )}
      {msg && <p className={`mt-2 text-[12px] ${msg.tone === "ok" ? "text-[#5fd35f]" : "text-warning"}`}>{msg.text}</p>}
    </div>
  );
}
