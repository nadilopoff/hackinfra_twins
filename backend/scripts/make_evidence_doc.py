"""Genera docs/DATOS_VERIFICADOS.md desde los snapshots (Croma) y assumptions.yaml. Para el pitch y la ficha.
Uso: python -m backend.scripts.make_evidence_doc
"""
from __future__ import annotations

import json

from backend.app.config import BACKEND, CACHE, assumptions_raw


def cl(x, d=0) -> str:
    """Número en formato chileno: 1.306,36"""
    return f"{x:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def main():
    f = json.loads((CACHE / "croma_snapshot.json").read_text())
    c, sp, tr, lg, spn = f["concession"], f["socialPrices2026"], f["transit"], f["legal"], f["sponsor"]
    L = ["# NudoCero · Datos verificados y supuestos", "",
         f"Generado desde `backend/data/cache/croma_snapshot.json` (cosecha Croma {f['harvestedAt']}). No editar a mano: "
         "`python -m backend.scripts.make_evidence_doc`.", "",
         "## Verificados (con fuente)", "",
         "| Dato | Valor | Fuente |", "|---|---|---|"]
    row = lambda d, v, s: L.append(f"| {d} | {v} | {s} |")  # noqa: E731
    for t in f["tagTariffs2026"]["values"]:
        row(f"Tarifa TAG 2026 {t['gantry']} (cat. 1)", f"TBFP ${cl(t['offPeakClp'],2)} · TBP ${cl(t['peakClp'],2)} · TS ${cl(t['saturationClp'],2)}", f"[MOP tarifario 2026]({f['tagTariffs2026']['source']})")
    row("Transacciones Vespucio Norte (ago 2026)", f"{cl(c['monthlyTransactionsAug2026'],0)}/mes", f"[Díptico MOP]({c['source']})")
    row("Vehículos pesados en Vespucio Norte", f"{cl(c['heavyVehicleSharePct'], 1)}%", f"[Díptico MOP]({c['source']})")
    row("Transacciones facturables", f"{cl(c['billableSharePct'], 1)}%", f"[Díptico MOP]({c['source']})")
    row("Ingresos por peaje (ago 2026)", f"{cl(c['monthlyTollRevenueUfAug2026'],0)} UF/mes", f"[Díptico MOP]({c['source']})")
    row("Fin de la concesión Vespucio Norte", "2033 (inicio 23-04-2003, 30 años)", f"[Díptico MOP]({c['source']})")
    row("Valor social del tiempo urbano (en vehículo)", f"{cl(sp['vstUrbanInVehicleClpPerPaxHour'],0)} CLP/h-pasajero", f"[MDSF Precios Sociales 2026]({sp['source']})")
    row("Valor social del tiempo de la carga", f"{cl(sp['vstFreightClpPerTruckHour'],0)} CLP/h-camión", f"[MDSF Precios Sociales 2026]({sp['source']})")
    row("Recorridos de bus frente a El Cortijo", ", ".join(tr["routesAtFrontStops"]), "Red Movilidad vía Croma")
    row("Buses/h en caletera oriente (zona de obra), punta AM", cl(tr.get("busesPerHourCaleteraEb") or 0, 1), "Red Movilidad vía Croma (PB503)")
    row("Buses/h en caletera poniente, punta AM", cl(tr.get("busesPerHourCaleteraWb") or 0, 1), "Red Movilidad vía Croma (PB519)")
    if tr.get("metro"):
        row("Metro Los Libertadores (L3)", f"a {tr['metro']['distanceM']} m del portón", "Red Movilidad vía Croma")
    row("Sponsor", spn["summary"], ", ".join(f"[fuente]({u})" for u in spn["sources"][:2]))
    if spn.get("mallProject"):
        row("Proyecto mall abierto El Cortijo", "US$ 25,2 M, ingresado a la municipalidad (ene 2026)", ", ".join(f"[fuente]({u})" for u in spn["mallProject"]["sources"][:2]))
    row("IMIV: plazo SEREMITT para IMIV Intermedio/Mayor", "60 días corridos (30 para el informe corregido)", f"[DS 30 MTT]({lg['imivRegulation']['url']})")
    for p in lg["concessionModificationPrecedents"]:
        row(f"Precedente {p['name']} MOP", p["timeline"], f"[bcn.cl]({p['url']})")
    w = lg.get("privateMitigationPrecedent")
    if w:
        row("Precedente obras pagadas por privado (Walmart – Autopista Central)", f"Pago único a la concesionaria: UF {cl(w['privatePaymentToConcessionaireUf'],2)}; {w['timeline']}", f"[{w['name']}]({w['url']})")
    nc = f["contraloria"].get("noCitizenConsultation")
    if nc:
        row(f"Contraloría {nc['id']}", nc["subject"], "Contraloría vía Croma")
    for q in (f.get("officialDiagnosis") or {}).get("quotes", []):
        row("Diagnóstico oficial del sector (EAE Plan Seccional, MINVU 2024)", f"“{q}”", f"[IAC EAE]({f['officialDiagnosis']['source']})")
    L += ["", "## Supuestos NO verificados (no presentarlos como dato duro)", "", "| Supuesto | Valor | Nota |", "|---|---|---|"]
    for sec, items in assumptions_raw().items():
        for k, v in items.items():
            if isinstance(v, dict) and v.get("verified") is False and sec in ("economics", "demand", "construction", "intervention"):
                val = v["value"] if not isinstance(v["value"], dict) else "ver YAML"
                L.append(f"| `{sec}.{k}` | {val} {v.get('unit', '')} | {v.get('source', '')} |")
    L += ["", "## Obras viales reales cercanas", ""] + [f"- [{r['title']}]({r['url']})" for r in f["roadworks"]]
    out = BACKEND.parent / "docs" / "DATOS_VERIFICADOS.md"
    out.write_text("\n".join(L) + "\n")
    print("ok", out)


if __name__ == "__main__":
    main()
