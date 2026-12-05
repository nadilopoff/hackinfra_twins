"use client";
/** Convierte URLs dentro de un texto en links (para citas legales que traen la URL embebida). */
export function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s),;]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" className="text-[#8fbdf5] underline decoration-dotted underline-offset-2 hover:text-ink">
            {p.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)}{p.length > 56 ? "…" : ""}
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export const host = (u: string) => {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; }
};
