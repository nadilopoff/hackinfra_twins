import type { Metadata } from "next";
import { KnotPlannerStudio } from "@/components/planner/KnotPlannerStudio";

export const metadata: Metadata = {
  title: "Planificador Multi-Nudo IMIV · nud0",
  description:
    "Planifica, calibra (GEH SECTRA/IMIV), optimiza en frente de Pareto anti-spillback y genera Fichas Técnicas para cualquier nudo vial.",
};

export default function PlanificadorPage() {
  return <KnotPlannerStudio />;
}
