import type { Metadata } from "next";
import { VelumEngineerPanel } from "@/components/VelumEngineerPanel";

export const metadata: Metadata = {
  title: "Velum, el agente ingeniero · nud0",
  description:
    "Velum propone planes de obra y el gemelo digital los evalúa con la misma demanda: ninguna cifra la inventa el LLM.",
};

export default function AgentePage() {
  return <VelumEngineerPanel />;
}
