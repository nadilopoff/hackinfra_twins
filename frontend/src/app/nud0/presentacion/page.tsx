import type { Metadata } from "next";
import { PresentationDeck } from "@/components/presentacion/PresentationDeck";

export const metadata: Metadata = {
  title: "nud0 · Presentación",
  description:
    "nud0, gemelo digital de tránsito: qué intervención conviene en un nudo con congestión, cuánto cuesta mientras se construye y cuándo empieza a rendir. No elijas una obra, elige una secuencia.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** `?escenario` o `?modo=escenario` activa el modo escenario: 7 secciones, ~3 min frente al jurado. */
export default async function PresentacionPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const modo = Array.isArray(sp.modo) ? sp.modo[0] : sp.modo;
  const escenario = sp.escenario !== undefined || modo === "escenario";
  return <PresentationDeck escenario={escenario} />;
}
