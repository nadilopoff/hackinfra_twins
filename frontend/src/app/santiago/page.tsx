import type { Metadata } from "next";
import { SantiagoExplorer } from "@/components/santiago/SantiagoExplorer";

export const metadata: Metadata = {
  title: "Santiago: dónde más sirve nud0",
  description:
    "El Cortijo es el caso piloto modelado. Estos son otros nudos de Santiago con taco diario y decisiones pendientes, con fuentes y gemelos exploratorios.",
};

export default function SantiagoPage() {
  return <SantiagoExplorer />;
}
