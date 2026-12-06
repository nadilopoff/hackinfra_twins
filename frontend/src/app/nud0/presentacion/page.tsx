import type { Metadata } from "next";
import { PresentationDeck } from "@/components/presentacion/PresentationDeck";

export const metadata: Metadata = {
  title: "nud0 · Presentación",
  description:
    "nud0, gemelo digital de tránsito: qué intervención conviene en un nudo con congestión, cuánto cuesta mientras se construye y cuándo empieza a rendir. No elijas una obra, elige una secuencia.",
};

export default function PresentacionPage() {
  return <PresentationDeck />;
}
