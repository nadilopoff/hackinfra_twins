"""Cosecha datos reales vía Croma y los deja como snapshots versionados (la demo corre offline con esto).

Salidas:
- backend/data/cache/croma_snapshot.json : hechos verificados con su fuente (URL / norma / dictamen).
- backend/data/cache/ground_truth_snapshot.json : respuesta de GET /api/ground-truth (forma del contrato 6.3 + extras).

Todas las llamadas pasan por el caché de disco del cliente (backend/data/cache/croma/): re-ejecutar no gasta créditos.
Uso: python -m backend.scripts.harvest_croma            (usa caché)
     python -m backend.scripts.harvest_croma --refresh  (vuelve a consultar Croma)
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone

from backend.app.config import CACHE
from backend.app.contract import GroundTruthResponse, Permit, Roadwork, TagTariff, dump
from backend.app.integrations.croma import CromaError, client

client.default_timeout = 180
REFRESH = "--refresh" in sys.argv
EL_CORTIJO = (-33.36665, -70.69591)

MOP_TARIFF_PDF = "https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/VESPUCIO-NORTE.pdf"
MOP_DIPTICO = "https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf"
MDSF_PRECIOS = "https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf"


def call(fn, *a, **kw):
    if REFRESH:
        client_post = client.post

        def nocache(path, payload, timeout=None, use_cache=True):
            return client_post(path, payload, timeout, use_cache=False)

        client.post = nocache
        try:
            return fn(*a, **kw)
        finally:
            client.post = client_post
    return fn(*a, **kw)


def clp(s: str) -> float:
    return float(s.replace(".", "").replace(",", "."))


def uf_cl(x: float | None) -> str:
    return "s/i" if x is None else f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def article(nid: str, query: str) -> dict | None:
    r = call(client.articles_search, query, nid, per_page=3)
    return r["results"][0] if r.get("results") else None


def norm_meta(nid: str) -> dict:
    n = call(client.norm, nid, limit=1)["norm"]
    return {"normId": n["norm_id"], "name": n["name"], "title": n["title"], "publicationDate": n["publication_date"], "url": n["official_url"]}


def snippet(text: str, n: int = 420) -> str:
    return " ".join((text or "").split())[:n]


def harvest() -> dict:
    prev = CACHE / "croma_snapshot.json"
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if not REFRESH and prev.exists():  # sin --refresh los datos vienen del caché: conservar la fecha real de cosecha
        stamp = json.loads(prev.read_text()).get("harvestedAt", stamp)
    facts: dict = {"harvestedAt": stamp, "provider": "Croma (api.croma.run)"}

    # 1) Tarifas TAG 2026 (MOP, tarifario oficial)
    md = call(client.extract_markdown, MOP_TARIFF_PDF)["markdown"]
    nums = re.findall(r"\d{1,3}(?:\.\d{3})*,\d{2}", md)
    found = {v: (v in nums) for v in ["653,18", "1.306,36", "1.959,54", "412,00", "824,01", "1.236,01"]}
    facts["tagTariffs2026"] = {
        "verified": all(found.values()),
        "source": MOP_TARIFF_PDF,
        "note": "Valores categoría 1 (autos) presentes en el tarifario 2026 de Vespucio Norte publicado por el MOP. La asignación pórtico↔tramo viene del brief.",
        "values": [
            {"gantry": "P8 Ruta 5 Norte – Condell (Km 26,64)", "offPeakClp": 653.18, "peakClp": 1306.36, "saturationClp": 1959.54},
            {"gantry": "P13 Recoleta – Pedro Fontova", "offPeakClp": 412.00, "peakClp": 824.01, "saturationClp": 1236.01},
        ],
        "checks": found,
    }

    # 2) Operación de la concesión (díptico MOP agosto 2026)
    d = call(client.extract_markdown, MOP_DIPTICO)["markdown"]

    def grab(pat, conv=clp):
        m = re.search(pat, d)
        return conv(m.group(1)) if m else None

    facts["concession"] = {
        "source": MOP_DIPTICO,
        "contract": "Sistema Américo Vespucio Nor-Poniente, Av. El Salto – Ruta 78 (DS MOP N°493 de 2002)",
        "concessionaire": "Sociedad Concesionaria Vespucio Norte Express S.A.",
        "startDate": "2003-04-23",
        "termYears": 30,
        "lengthKm": 28.5,
        "investmentUf": 21794860,
        "monthlyTransactionsAug2026": grab(r"sumaron un total de ([\d\.]+)", lambda s: float(s.replace(".", ""))),
        "heavyVehicleSharePct": grab(r"el ([\d,]+)% restante corresponde a vehículos pesados"),
        "billableSharePct": grab(r"representan un ([\d,]+)% del total"),
        "monthlyTollRevenueUfAug2026": grab(r"devengó un total de ([\d\.]+) U\.F", lambda s: float(s.replace(".", ""))),
        "topGantries": "P8, P9, P16 y P17 (Km 26,64; 27,46; 13,00; 8,97) = 38,9% de los ingresos",
        "complementaryAgreements": ["CC1 DS 1321/2005", "CC2 DS 836/2007", "CAR1 DS 270/2016", "CAR2 DS 149/2019", "CAR3 DS 218/2021", "CAR4 DS 130/2023"],
        "assistanceRoadworksSharePct": grab(r"“Trabajos con ocupación de calzada” con un ([\d,]+)%"),
    }

    # 3) Precios sociales 2026 (MDSF)
    p = call(client.extract_markdown, MDSF_PRECIOS)["markdown"]
    vst = re.search(r"Viaje en vehículo \| 1 \| ([\d\.]+)", p)
    carga = re.search(r"\| Camión \| ([\d\.]+) \|", p)
    fuel = re.search(r"Automóvil \| \| (\d+) \|", p)
    facts["socialPrices2026"] = {
        "source": MDSF_PRECIOS,
        "vstUrbanInVehicleClpPerPaxHour": clp(vst.group(1)) if vst else None,
        "vstUrbanWaitWalkClpPerPaxHour": 6676.0,
        "vstFreightClpPerTruckHour": clp(carga.group(1)) if carga else None,
        "fuelCarClpPerLiter": float(fuel.group(1)) if fuel else 760.0,
        "socialDiscountRatePct": 5.5,
    }

    # 4) Marco legal (Ley Chile vía Croma)
    imiv_law, imiv_reg = norm_meta("1095541"), norm_meta("1131679")
    a_mayor = article("1131679", "plazo máximo pronunciarse informe de mitigación")
    a_corr = article("1131679", "plazo pronunciarse informe corregido")
    vne_270, vne_127 = norm_meta("1102702"), norm_meta("1207653")
    wal = norm_meta("1146557")
    wal_art = article("1146557", "Obras de Mitigación Walmart cargo costo")
    wal_txt = " ".join(((wal_art or {}).get("text") or "").split())
    wal_uf = re.search(r"UF ([\d\.]+,\d+)", " ".join(" ".join((a.get("text") or "").split()) for a in call(client.norm, "1146557", limit=60)["norm"]["articles"]))
    facts["legal"] = {
        "imivLaw": imiv_law,
        "imivRegulation": imiv_reg,
        "imivDeadlineArticle": {"article": a_mayor and a_mayor["name"], "text": snippet(a_mayor and a_mayor["text"])},
        "imivCorrectedDeadlineArticle": {"article": a_corr and a_corr["name"], "text": snippet(a_corr and a_corr["text"])},
        "concessionModificationPrecedents": [
            {**vne_270, "what": "Modifica por interés público las obras del contrato VNE y aprueba Convenio Ad-Referéndum N°1 (PID Obras Tramo 6). Cita DS MOP 900/1996 art. 19 y DS MOP 956/1997 art. 69.",
             "timeline": "Oficio Inspector Fiscal 21-09-2016 → decreto 21-12-2016 → toma de razón CGR 03-05-2017 → publicación 12-05-2017 (≈ 8 meses)"},
            {**vne_127, "what": "Modifica obras del contrato VNE (demolición Pasarela Mercurio, Huechuraba): plazo de obra 60 días, multa 5 UTM/día de atraso.",
             "timeline": "Oficio DOM Huechuraba 11-07-2016 → decreto 28-08-2024 (proceso largo)"},
        ],
        "privateMitigationPrecedent": {
            **wal,
            "what": "Autopista Central (Sistema Norte-Sur): se incorporan al contrato las 'Obras de Mitigación Walmart', ejecutadas por Walmart Chile S.A. "
                    "a su entero cargo, costo y responsabilidad (PID aprobado por el Inspector Fiscal). La concesionaria las conserva y opera hasta el fin "
                    "del contrato, y el privado le paga una suma única por ello.",
            "privatePaymentToConcessionaireUf": clp(wal_uf.group(1)) if wal_uf else None,
            "timeline": "Oficio SEREMITT RM 09-04-2015 → RCA 16-12-2016 → conformidad técnica PID 2017 → obras recepcionadas 31-07-2019 → decreto 11-11-2019 → publicación 13-06-2020",
            "evidence": snippet(wal_txt, 600),
        },
    }

    # 5) Contraloría
    dic = call(client.dictamenes_search, "modificación contrato concesión interés público obras adicionales", per_page=10)
    no_consult = next((x for x in dic["results"] if "consultas ciudadanas" in (x.get("subject") or "")), None)
    facts["contraloria"] = {
        "noCitizenConsultation": no_consult and {
            "id": no_consult["id"], "issuedDate": no_consult["issued_date"], "subject": no_consult["subject"],
            "legalSources": no_consult.get("legal_sources"),
        },
    }

    # 6) Transporte público en torno a El Cortijo (Red Movilidad)
    st = call(client.stops_near, *EL_CORTIJO, radius_m=700, per_page=50)["stops"]
    front = [s for s in st if "Cortijo" in s["name"]]
    routes_front = sorted({r for s in front for r in s["route_codes"]})
    routes_all = sorted({r for s in st for r in s["route_codes"]})
    facts["transit"] = {
        "source": "Red Movilidad (DTPM) vía Croma",
        "radiusM": 700,
        "stopsCount": len(st),
        "frontStops": [{"stopId": s["stop_id"], "name": s["name"], "distanceM": s["distance_m"], "routes": s["route_codes"], "lat": s["latitude"], "lon": s["longitude"]} for s in front],
        "routesAtFrontStops": routes_front,
        "routesWithin700m": routes_all,
        "metro": next(({"name": s["name"], "distanceM": s["distance_m"], "lat": s["latitude"], "lon": s["longitude"], "stopId": s["stop_id"]}
                       for s in st if "(M)" in s["name"]), None),
    }
    # Frecuencia real en punta mañana (día hábil 07:00-09:00) en los paraderos frente a El Cortijo
    def buses_per_hour(stop_id: str) -> float:
        r = call(client.post, "/cl/red-movilidad/stop-departures/v1", {"stop_id": stop_id, "date": "2026-12-07", "from_time": "07:00", "limit": 200})
        return len([d for d in r.get("departures", []) if "07:00" <= d["time"] < "09:00"]) / 2.0
    facts["transit"]["busesPerHourCaleteraEb"] = buses_per_hour("PB503")
    facts["transit"]["busesPerHourCaleteraWb"] = buses_per_hour("PB519")
    facts["transit"]["busesSource"] = ("Red Movilidad vía Croma: salidas programadas lunes 07-12-2026 07:00-09:00. PB503 = caletera oriente "
                                       "(zona de obra); PB519 = caletera poniente.")

    # 7) Sponsor / caso
    ws = call(client.web_search, "Centro de Empresas El Cortijo Patagónica Conchalí", limit=6)["results"]
    facts["sponsor"] = {
        "verified": any("elcortijo.cl" in x["url"] for x in ws) and any("Patagónica" in " ".join(x.get("highlights") or []) for x in ws),
        "summary": "Centro de Empresas El Cortijo (Av. Américo Vespucio 2680, Conchalí), desde 1992; Patagónica Holding nace en 1993 con el proyecto El Cortijo.",
        "sources": [x["url"] for x in ws if any(k in x["url"] for k in ("elcortijo.cl", "dkohome.cl", "linkedin.com/company/inmobiliaria-patagonica"))],
    }

    # 7b) Proyecto mall abierto (demanda futura) y diagnóstico oficial del sector
    mall = call(client.web_search, "El Cortijo Conchalí mall Patagónica inversión proyecto 2026", limit=6)["results"]
    facts["sponsor"]["mallProject"] = {
        "summary": "Holding Patagónica proyecta invertir US$ 25,2 millones en un mall abierto en el frontis del parque industrial El Cortijo; "
                   "proyecto ingresado a la Municipalidad de Conchalí, a la espera del permiso de inicio de obras (enero 2026).",
        "investmentMUsd": 25.2,
        "sources": [x["url"] for x in mall if any(k in x["url"] for k in ("df.cl", "adnradio.cl", "radiopolar.com", "laprensaaustral.cl"))],
        "implication": "Un mall en el frontis genera viajes nuevos (peakMultiplier 1,25 en la demo) y probablemente exige IMIV: "
                       "las obras de acceso pueden ser su medida de mitigación, financiadas por el titular (modelo Walmart).",
    }
    eae = "https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf"
    eae_md = call(client.extract_markdown, eae)["markdown"]
    m = re.search(r"el nivel de flujo es tal que supera su capacidad[^.]*\.", eae_md)
    m2 = re.search(r"los vehículos de ca[r]?ga mediana y pesada generan mayor tráfico lo que retrasa el transporte público", eae_md)
    facts["officialDiagnosis"] = {
        "source": eae,
        "document": "Informe Ambiental Complementario, EAE Plan Seccional Zona de Remodelación Sector El Cortijo (SEREMI MINVU RM, abril 2024)",
        "quotes": [q for q in [m and " ".join(m.group(0).split()), m2 and m2.group(0)] if q],
    }

    # 8) Obras / desvíos reales (búsqueda web)
    rw = call(client.web_search, "obras viales Vespucio Norte Conchalí 2026 desvío cierre pistas", limit=6)["results"]
    facts["roadworks"] = [
        {"title": snippet(x["title"], 140), "url": x["url"], "highlight": snippet(" ".join(x.get("highlights") or []), 300)}
        for x in rw if any(k in x["url"] for k in ("transporteinforma", "mop.gob.cl", "obrasavn", "latercera"))
    ]
    return facts


def ground_truth(f: dict) -> GroundTruthResponse:
    legal = f["legal"]
    p270 = legal["concessionModificationPrecedents"][0]
    nc = f["contraloria"]["noCitizenConsultation"]
    permits = [
        Permit(stage="construction", name="Modificación de obras por interés público en la concesión Vespucio Norte (Convenio Ad-Referéndum)",
               authority="DGC MOP / Inspección Fiscal + toma de razón Contraloría",
               legalCitation=f"DS MOP 900/1996 art. 19 y DS MOP 956/1997 art. 69 (citados en {p270['name']} MOP, {p270['url']}). "
                             + (f"Contraloría {nc['id']}: {nc['subject']}" if nc else ""),
               estimatedMonths="6-10 (precedente DS 270: ≈ 8 meses)", riskLevel="high"),
        Permit(stage="construction", name="Obras de mitigación financiadas por el privado e incorporadas a la concesión (modelo Walmart – Autopista Central)",
               authority="Titular privado (Patagónica) + Sociedad Concesionaria + Inspección Fiscal DGC MOP",
               legalCitation=f"Precedente {legal['privateMitigationPrecedent']['name']} MOP ({legal['privateMitigationPrecedent']['url']}): obras ejecutadas por Walmart "
                             f"a su entero cargo e incorporadas al contrato Sistema Norte-Sur; pago único del privado a la concesionaria de UF "
                             + uf_cl(legal['privateMitigationPrecedent']['privatePaymentToConcessionaireUf']) + ".",
               estimatedMonths="24-60 (precedente: 2015 → 2020, incluye RCA y PID)", riskLevel="medium"),
        Permit(stage="construction", name="Informe de Mitigación de Impacto Vial (IMIV Mayor, si el acceso viene con crecimiento del polo El Cortijo)",
               authority="SEREMITT RM, previa consulta a DOM Conchalí",
               legalCitation=f"Ley 20.958 ({legal['imivLaw']['url']}); DS 30 MTT reglamento IMIV art. {legal['imivDeadlineArticle']['article']}: "
                             "plazo máximo de 60 días corridos para IMIV Intermedio o Mayor; 30 días para el informe corregido.",
               estimatedMonths="2-4", riskLevel="medium"),
        Permit(stage="construction", name="Permiso de ocupación de calzada y plan de desvío (faena en caletera)",
               authority="Municipalidad de Conchalí / UOCT / Concesionaria (Plan de Gestión Vial)",
               legalCitation="Ley de Tránsito (DFL 1/2007 MTT) y ordenanza municipal — NO verificado: no está en el dataset de Ley Chile de Croma",
               estimatedMonths="1-2", riskLevel="low"),
        Permit(stage="operation", name="Programación semafórica adaptativa (planes horarios)", authority="UOCT (MTT)",
               legalCitation="Competencia UOCT — NO verificado", estimatedMonths="1", riskLevel="low"),
    ]
    roads = [Roadwork(title=r["title"], location="Región Metropolitana / Vespucio Norte", impact=r["highlight"][:200], url=r["url"]) for r in f["roadworks"]]
    tariffs = [TagTariff(**v, url=f["tagTariffs2026"]["source"]) for v in f["tagTariffs2026"]["values"]]
    return GroundTruthResponse(source="cached_snapshot", fetchedAt=f["harvestedAt"], activeRoadworks=roads, tagTariffs=tariffs, permits=permits,
                               concession=f["concession"], transit=f["transit"], socialPrices=f["socialPrices2026"],
                               sponsor={**f["sponsor"], "officialDiagnosis": f.get("officialDiagnosis")}, legal=legal)


def main():
    try:
        f = harvest()
    except CromaError as e:
        print("Croma falló; se mantiene el snapshot anterior:", e)
        sys.exit(1)
    (CACHE / "croma_snapshot.json").write_text(json.dumps(f, ensure_ascii=False, indent=1))
    gt = ground_truth(f)
    (CACHE / "ground_truth_snapshot.json").write_text(json.dumps(dump(gt), ensure_ascii=False, indent=1))
    print(json.dumps({k: (v if not isinstance(v, (dict, list)) else "…") for k, v in f.items()}, ensure_ascii=False))
    print("tarifas verificadas:", f["tagTariffs2026"]["verified"], "| VST:", f["socialPrices2026"]["vstUrbanInVehicleClpPerPaxHour"],
          "| carga:", f["socialPrices2026"]["vstFreightClpPerTruckHour"], "| pesados %:", f["concession"]["heavyVehicleSharePct"],
          "| rutas frente:", f["transit"]["routesAtFrontStops"], "| obras:", len(f["roadworks"]), "| créditos restantes:", getattr(client, "last_remaining", "?"))


if __name__ == "__main__":
    main()
