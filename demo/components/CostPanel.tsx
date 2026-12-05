"use client";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CompareSimulationResponse } from "@/lib/contract";
import type { GroundTruth } from "@/lib/api";
import { fmt } from "@/lib/format";
import { Card, Chip, Stat, Unverified } from "./ui";
import { Linkify } from "./Linkify";

const RISK = { low: { tone: "good", label: "Bajo" }, medium: { tone: "warning", label: "Medio" }, high: { tone: "critical", label: "Alto" } } as const;

export function CostPanel({ res, gt, id }: { res: CompareSimulationResponse; gt: GroundTruth | null; id?: string }) {
  const pb = res.payback;
  const ci = pb.concessionImpact;
  const cf = ci.recommendedCoFunding;
  const precedent = gt?.permits.find((p) => /walmart|privado e incorporadas/i.test(p.name));
  const pie = [
    { name: "Patagónica", value: cf.patagonicaPct, color: "var(--s1)" },
    { name: "Concesionaria", value: cf.concessionairePct, color: "var(--s2)" },
    { name: "Público (IMIV)", value: cf.publicImivPct, color: "var(--s3)" },
  ];
  return (
    <Card id={id} title="Costos, permisos e incentivos de la concesión" subtitle="Montos en millones de pesos (MM CLP)" right={<span className="flex items-center gap-1.5 text-[11px] text-muted">Montos <Unverified /></span>}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="CAPEX obra civil" value={fmt(pb.capexMClp)} unit="MM CLP" />
        <Stat label="Plan de Refuerzo" value={fmt(pb.reinforcementCostMClp)} unit="MM CLP"
          foot={`${fmt((pb.reinforcementCostMClp / Math.max(1, pb.capexMClp)) * 100, 1)}% del CAPEX`} />
        <Stat label="Beneficio social" value={fmt(pb.socialBenefitAnnualMClp)} unit="MM CLP/año" foot="valor del tiempo + combustible" />
        <Stat label="Δ ingresos TAG" value={`${ci.tagRevenueDeltaAnnualMClp > 0 ? "+" : ""}${fmt(ci.tagRevenueDeltaAnnualMClp, 1)}`} unit="MM CLP/año" foot="flujo pagado Vespucio Norte" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[220px_1fr]">
        <div>
          <div className="mb-1 text-[11px] uppercase tracking-wide text-muted">Co-financiamiento recomendado</div>
          <div className="h-[160px]">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={42} outerRadius={70} paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                  {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--axis)", borderRadius: 8, fontSize: 12 }}
                  itemStyle={{ color: "var(--ink)" }} formatter={(v: number, n) => [`${fmt(v)}%`, n]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-1 text-[12px]">
            {pie.map((p) => (
              <li key={p.name} className="flex items-center justify-between gap-2 text-ink-2">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />{p.name}</span>
                <span className="font-semibold tabular text-ink">{fmt(p.value)}%</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          <p className="rounded-lg border border-grid bg-page/60 p-3 text-[13px] leading-relaxed text-ink-2">{ci.incentiveSummary}</p>
          {precedent && (
            <div id="sec-walmart" className="scroll-mt-24 rounded-lg border border-good/40 bg-good/10 p-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wide text-[#5fd35f]">
                <span>Precedente legal para el co-financiamiento</span><Chip tone="good" icon="✓">Verificado</Chip>
              </div>
              <div className="mt-1 text-[13px] font-semibold text-ink">{precedent.name}</div>
              <div className="mt-0.5 text-[12px] leading-snug text-ink-2"><Linkify text={precedent.legalCitation} /></div>
              <div className="mt-1 text-[11px] text-muted">{precedent.authority} · {precedent.estimatedMonths} meses</div>
            </div>
          )}
          {gt && (
            <>
              <div>
                <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-wide text-muted">
                  Permisos <Chip tone="neutral" icon={false}>{gt.source === "live" ? "en vivo" : "snapshot guardado"}</Chip>
                </div>
                <table className="w-full text-[12px]">
                  <tbody>
                    {gt.permits.filter((p) => p !== precedent).map((p) => (
                      <tr key={p.name} className="border-t border-grid align-top">
                        <td className="py-1.5 pr-2 text-ink">{p.name}<div className="text-[11px] text-muted">{p.authority} · <Linkify text={p.legalCitation} /></div></td>
                        <td className="whitespace-nowrap py-1.5 pr-2 text-ink-2 tabular">{p.estimatedMonths} meses</td>
                        <td className="py-1.5"><Chip tone={RISK[p.riskLevel].tone}>{RISK[p.riskLevel].label}</Chip></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
