"""Costos de referencia CON FUENTE para las intervenciones del gemelo nud0 (capex y Plan de Refuerzo).

Cada cifra se extrae con una expresión regular del texto de la fuente (vía Croma). Si el patrón no aparece, el script
falla: nunca escribe un número que no esté en la fuente. Las conversiones usan la UF diaria y el dólar observado
promedio mensual que publica el SII (también vía Croma).

Salida: backend/data/cost_benchmarks.json (referencias, rangos por unidad y propuesta por capex).
Todas las llamadas pasan por el caché de disco del cliente (backend/data/cache/croma/): re-ejecutar no gasta créditos.
Uso: python -m backend.scripts.harvest_costs            (usa caché)
     python -m backend.scripts.harvest_costs --refresh  (vuelve a consultar Croma)

NO modifica assumptions.yaml ni el motor: la integración la hace backend.
"""
from __future__ import annotations

import json
import re
import statistics
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import yaml

from backend.app.config import CACHE
from backend.app.integrations.croma import CromaError, client

client.default_timeout = 240
REFRESH = "--refresh" in sys.argv
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "cost_benchmarks.json"
NETWORK = ROOT / "data" / "el_cortijo_network.json"
ASSUMPTIONS = ROOT / "data" / "assumptions.yaml"

REF_DATE = date(2026, 12, 6)  # fecha de referencia para pasar UF → MM CLP
MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]
MP = "https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion="
TL = "https://www.todolicitaciones.cl/licitacion/"

used_cache: set[str] = set()


# ---------------------------------------------------------------- Croma (con caché)
def _post(path: str, payload: dict) -> dict:
    used_cache.add(client._cache_path({"path": path, "payload": payload}).name)
    return client.post(path, payload, use_cache=not REFRESH)


def page(url: str) -> str:
    """Markdown de una página pública, con espacios normalizados."""
    md = _post("/global/extract/markdown/v1", {"url": url, "effort": "standard", "include_metadata": True})["markdown"]
    return " ".join(md.split())


def page_raw(url: str) -> str:
    return _post("/global/extract/markdown/v1", {"url": url, "effort": "standard", "include_metadata": True})["markdown"]


def norm_text(norm_id: str) -> tuple[dict, str]:
    n = _post("/cl/leychile/norm/v1", {"norm_id": norm_id, "offset": 0, "limit": 100})["norm"]
    return n, " ".join(" ".join((a.get("text") or "").split()) for a in n["articles"])


def grab(text: str, pattern: str, what: str) -> re.Match:
    m = re.search(pattern, text, re.I)
    if not m:
        raise SystemExit(f"[harvest_costs] no encontré «{what}» en la fuente (patrón {pattern!r}); no invento la cifra.")
    return m


def snippet(text: str, m: re.Match, before: int = 160, after: int = 160) -> str:
    return text[max(0, m.start() - before): m.end() + after].strip()


def cl(x: float, nd: int = 0) -> str:
    """Formato es-CL: 1.234,5"""
    return f"{x:,.{nd}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def num_cl(s: str) -> float:
    """'1.221.173,08' → 1221173.08 ; '199.094.176' → 199094176."""
    return float(s.replace(".", "").replace(",", "."))


# ---------------------------------------------------------------- UF y dólar (SII)
_uf_pages: dict[int, str] = {}


def uf_on(d: date) -> float:
    if d.year not in _uf_pages:
        _uf_pages[d.year] = page_raw(f"https://www.sii.cl/valores_y_fechas/uf/uf{d.year}.htm")
    md = _uf_pages[d.year]
    month = MONTHS[d.month - 1]
    start = md.find(f"| {month} |")
    if start < 0:
        raise SystemExit(f"[harvest_costs] SII UF {d.year}: no está la tabla de {month}")
    nxt = [md.find(f"| {m} |", start + 5) for m in MONTHS if m != month]
    end = min([i for i in nxt if i > start] or [len(md)])
    for day, val in re.findall(r"\| (\d{1,2}) \| (\d{2}\.\d{3},\d{2}) ", md[start:end]):
        if int(day) == d.day:
            return num_cl(val)
    raise SystemExit(f"[harvest_costs] SII UF: no hay valor para {d.isoformat()}")


def usd_month_avg(year: int, month: int) -> float:
    md = page(f"https://www.sii.cl/valores_y_fechas/dolar/dolar{year}.htm")
    m = grab(md, rf"Promedio {MONTHS[month - 1]}: \$([\d\.]+,\d+)", f"dólar promedio {MONTHS[month - 1]} {year}")
    return num_cl(m.group(1))


def uf_src(d: date) -> str:
    return f"https://www.sii.cl/valores_y_fechas/uf/uf{d.year}.htm"


# ---------------------------------------------------------------- referencias
def benchmarks(uf_ref: float) -> list[dict]:
    out: list[dict] = []

    def add(**b):
        cost = b.pop("cost")  # (valor, moneda, fecha)
        val, cur, d = cost
        if cur == "CLP":
            uf_d = uf_on(d)
            cost_uf = val / uf_d
            conv = f"CLP / UF del {d.isoformat()} ({cl(uf_d, 2)}, SII {uf_src(d)})"
        elif cur == "USD":
            fx = usd_month_avg(d.year, d.month)
            uf_d = uf_on(d)
            cost_uf = val * fx / uf_d
            conv = f"USD × dólar observado promedio {MONTHS[d.month - 1].lower()} {d.year} ({cl(fx, 2)}) / UF del {d.isoformat()} ({cl(uf_d, 2)}); ambos SII"
        elif cur == "UF":
            cost_uf, conv = val, "monto original en UF"
        else:
            cost_uf, conv = None, "sin conversión (no hay tabla UF del año en el SII vía Croma)"
        qty = b.get("quantity")
        b.update({
            "costOriginal": {"value": val, "currency": cur, "date": d.isoformat()},
            "costUf": (round(cost_uf, 4 if cost_uf < 100 else 1)) if cost_uf is not None else None,
            "costMClp": round(cost_uf * uf_ref / 1e6, 4 if cost_uf < 100 else 1) if cost_uf is not None else None,
            "unitCostUf": round(cost_uf / qty, 2) if cost_uf is not None and qty else None,
            "unitCostMClp": round(cost_uf / qty * uf_ref / 1e6, 3) if cost_uf is not None and qty else None,
            "year": d.year,
            "conversion": conv,
        })
        out.append(b)

    # --- Pista de desaceleración (Pirque, Mercado Público 2719-47-B226)
    tl = page(TL + "2719-47-B226/const-pista-desaceleracion-av-virg-subercaseax")
    m = grab(tl, r"Monto Unitario \| \$ ([\d\.]+)", "monto adjudicado Pirque")
    mp = page(MP + "2719-47-B226")
    fa = grab(mp, r"Fecha de Adjudicación: (\d{2})-(\d{2})-(\d{4})", "fecha adjudicación Pirque")
    news = page("https://portalpirque.cl/index.php/world/19-noticias/6929-concejo-de-pirque-aprueba-adjudicacion-para-retomar-construccion-de-la-pista-de-des")
    mn = grab(news, r"inversión cercana a \$(\d+) millones", "inversión Pirque (prensa)")
    add(id="pirque_pista_desaceleracion", category="pista_desaceleracion",
        description="Construcción pista de desaceleración Av. Virginia Subercaseaux frente al CESFAM (Pirque), código BIP 40075504; vía local, no autopista",
        unit="pista de desaceleración (largo no publicado en la ficha)", quantity=1,
        cost=(num_cl(m.group(1)), "CLP", date(int(fa.group(3)), int(fa.group(2)), int(fa.group(1)))),
        sourceUrl=TL + "2719-47-B226/const-pista-desaceleracion-av-virg-subercaseax", officialUrl=MP + "2719-47-B226",
        sourceType="Mercado Público (monto neto replicado por todolicitaciones.cl; fecha desde la ficha oficial)", verified=True,
        evidence=snippet(tl, m), notes=f"La prensa local informa una inversión cercana a ${mn.group(1)} millones (incluye ITO): {snippet(news, mn, 60, 60)}")

    # --- Semaforización de intersecciones (Mercado Público, montos adjudicados)
    sem = [
        ("2684-9-LP26", "pp-n84-2025-semaforizacion-en-cruce-madrid-el-mirador-comuna-de-v", "Mejoramiento y semaforización cruce Madrid – El Mirador (Villa Alemana)"),
        ("2684-58-LP25", "pp-no68-2025-mejoramiento-y-semaforizacion-cruce-madrid-con-igna", "Mejoramiento y semaforización cruce Madrid – I. Carrera Pinto (Villa Alemana)"),
        ("3935-131-LP25", "construccion-semaforos-calle-bustos-interseccion-errazuriz-comu", "Construcción semáforos Bustos – Errázuriz (Freire)"),
        ("2732-48-LQ23", "mejoramiento-vial-interseccion-malloquito-con-rosales-penaflor", "Mejoramiento vial intersección Malloquito – Rosales con sistema semaforizado (Peñaflor, RM)"),
    ]
    for lic, slug, desc in sem:
        tl = page(f"{TL}{lic}/{slug}")
        m = grab(tl, r"Monto Unitario \| \$ ([\d\.]+)", f"monto adjudicado {lic}")
        mp = page(MP + lic)
        fa = grab(mp, r"Fecha de Adjudicación: (\d{2})-(\d{2})-(\d{4})", f"fecha adjudicación {lic}")
        add(id=f"semaforo_{lic}", category="semaforo_interseccion", description=desc,
            unit="intersección semaforizada (convencional)", quantity=1,
            cost=(num_cl(m.group(1)), "CLP", date(int(fa.group(3)), int(fa.group(2)), int(fa.group(1)))),
            sourceUrl=f"{TL}{lic}/{slug}", officialUrl=MP + lic,
            sourceType="Mercado Público (monto adjudicado replicado por todolicitaciones.cl; fecha desde la ficha oficial)", verified=True,
            evidence=snippet(tl, m, 120, 40))

    # --- Terceras pistas eje General Velásquez (DGC MOP, 2024): costo por pista-km urbana en concesión
    u = "https://concesiones.mop.gob.cl/mop-inicia-operacion-de-nuevas-terceras-pistas-en-eje-general-velasquez-con-una-inversion-de-us-53-millones/"
    t = page(u)
    m = grab(t, r"inversión aproximada de US\$ ?(\d+,\d) millones", "inversión Velásquez")
    km = grab(t, r"tercera pista en el tramo de (dos) kilómetros", "largo tramo Velásquez")
    lanes = grab(t, r"pasando de 4 a 6", "pistas antes/después Velásquez")
    add(id="mop_terceras_pistas_velasquez", category="pista_km_urbana",
        description="Terceras pistas Autopista Central, eje General Velásquez (Renca), Km 4,4–6,5: una pista más por sentido en 2 km (de 4 a 6 pistas), con iluminación",
        unit="pista-km (2 km × 2 sentidos = 4 pista-km)", quantity=4,
        cost=(num_cl(m.group(1)) * 1e6, "USD", date(2024, 7, 9)),
        sourceUrl=u, sourceType="DGC MOP (nota oficial, 9-jul-2024)", verified=True,
        evidence=snippet(t, m, 80, 120) + " … " + snippet(t, km, 60, 120) + " … " + snippet(t, lanes, 60, 30),
        notes="Inversión «aproximada»; obra dentro de una autopista urbana concesionada en operación (incluye desvíos y faena junto a tránsito).")

    # --- Enlaces (clase "obra con estructura")
    u = "https://www.avn.cl/Content/AVN/pdfs/memorias/AVN_memoria_2022.pdf"
    t = page(u)
    m = grab(t, r"Ferrovial Construcción Chile S\.A\. por un monto de UF\. ([\d\.]+,\d+) neto de IVA", "monto OPT6")
    add(id="vne_opt6_enlace_molino", category="enlace_desnivelado",
        description="Obras Priorizadas Tramo 6 de Vespucio Norte (CAR N°3, DS MOP 118/2021): enlace tipo molino Vespucio Norte – Ruta 68, ingeniería y construcción (contrato EPC Ferrovial)",
        unit="enlace completo", quantity=1, cost=(num_cl(m.group(1)), "UF", date(2022, 12, 31)),
        sourceUrl=u, sourceType="Memoria anual 2022 Sociedad Concesionaria Vespucio Norte", verified=True, evidence=snippet(t, m, 200, 120))

    u = "https://chicureo.com/proyectos/mop/enlace_indep.htm"
    t = page(u)
    m = grab(t, r"costo de la obra estimado para esta primera etapa es de UF ([\d\.]+)", "costo enlace Independencia")
    add(id="enlace_vespucio_independencia", category="enlace_desnivelado",
        description="Enlace Américo Vespucio – Independencia (concesión Santiago–Colina–Los Andes): viaducto de 4 pistas de 140 m y ramales desnivelados; sin expropiaciones",
        unit="enlace completo", quantity=1, cost=(num_cl(m.group(1)), "UF", date(2001, 4, 17)),
        sourceUrl=u, sourceType="Minuta técnica MOP (17-abr-2001) reproducida por chicureo.com (fuente secundaria)", verified=False,
        evidence=snippet(t, m, 60, 160), notes="Valor de 2001 en UF: la UF corrige por IPC, no por el costo de construcción.")

    # --- Estacionamientos / patios de camiones
    t = page("https://planeamiento.mop.gob.cl/uploads/sites/12/2026/04/Contratos-Iniciados-marzo-de-2026.pdf")
    m = grab(t, r"CONSTRUCCION DE ESTACIONAMIENTO PARA CAMIONES SECTOR DE CUYA 13-mar-26 .{0,120}? ([\d\.]{9,})", "monto Cuya")
    n = page("https://vilasradio.cl/vialidad-fiscaliza-en-terreno-las-obras-y-la-calidad-del-pavimento-en-el-nuevo-estacionamiento-de-camiones-de-cuya/")
    cap = grab(n, r"albergar de manera segura a (\d+) camiones", "capacidad Cuya")
    add(id="mop_estacionamiento_camiones_cuya", category="patio_camiones",
        description="Construcción de estacionamiento para camiones sector Cuya, Ruta A-306 (Dirección de Vialidad, Arica y Parinacota), BIP 40063221-0; pavimentado, incluye acceso desde la ruta",
        unit="camión estacionado (capacidad 40)", quantity=int(cap.group(1)),
        cost=(num_cl(m.group(1)), "CLP", date(2026, 3, 13)),
        sourceUrl="https://planeamiento.mop.gob.cl/uploads/sites/12/2026/04/Contratos-Iniciados-marzo-de-2026.pdf",
        officialUrl=MP + "687236-18-O124", sourceType="MOP Planeamiento, contratos iniciados marzo 2026 (monto adjudicado)", verified=True,
        evidence=snippet(t, m, 20, 10) + " … capacidad: " + snippet(n, cap, 60, 20),
        notes="Capacidad informada por prensa regional (vilasradio.cl, 21-jul-2026). Obra rural con su propio acceso: cota alta para una bahía dentro de un predio.")

    t = page("https://epi.cl/tres-empresas-presentaron-ofertas-para-construir-parqueadero-de-camiones-en-el-puerto-de-iquique/")
    m = grab(t, r"inversión aproximada de \$(\d+) millones", "inversión Iquique")
    a = grab(t, r"área aproximada de ([\d\.]+) m2", "superficie Iquique")
    add(id="epi_parqueadero_camiones_iquique", category="patio_camiones_m2",
        description="Parqueadero de camiones ex Astillero, Puerto de Iquique: carpeta de estabilizado de ~11.800 m² (sin pavimento de hormigón)",
        unit="m² de patio estabilizado", quantity=num_cl(a.group(1)),
        cost=(num_cl(m.group(1)) * 1e6, "CLP", date(2019, 9, 25)),
        sourceUrl="https://epi.cl/tres-empresas-presentaron-ofertas-para-construir-parqueadero-de-camiones-en-el-puerto-de-iquique/",
        sourceType="Empresa Portuaria Iquique (empresa del Estado), nota del 25-sep-2019; inversión estimada antes de adjudicar", verified=True,
        evidence=snippet(t, m, 40, 60) + " … " + snippet(t, a, 80, 40))

    # --- Precios unitarios SERVIU Valparaíso 2025 (pavimento para patio y pista auxiliar; señalización provisoria)
    u = "https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf"
    t = page(u)
    rows = {
        "hcv25": (r"\| 8\.14 \| Calzada H\.C\.V\. e= 0,25 m\. \| m2 \| [\d,]+ \| ([\d,]+) \|", "calzada de hormigón e=0,25 m"),
        "base20": (r"\| 5\.5 \| Base Granular\. CBR ≥\( 100 % \) e= 0,20m\. \| m2 \| [\d,]+ \| ([\d,]+) \|", "base granular CBR 100% e=0,20 m"),
        "asf05": (r"\| 8\.2 \| Carpeta Asfáltica e= 0,05 m\. \| m2 \| [\d,]+ \| ([\d,]+) \|", "carpeta asfáltica e=0,05 m"),
    }
    pu = {}
    for k, (p, label) in rows.items():
        mm = grab(t, p, label)
        pu[k] = (num_cl(mm.group(1)), snippet(t, mm, 0, 0))
    fac = grab(t, r"Factor total \| ([\d,]+)", "factor total SERVIU")
    senal = grab(t, r"Señalizaciones provisorias\. \| \| ([\d,]+)%", "% señalización provisoria")
    common = dict(sourceUrl=u, sourceType="SERVIU Región de Valparaíso, Res. Ex. 3803 del 17-04-2025 (precios unitarios referenciales, UF al 28-02-2025)",
                  verified=True)
    add(id="serviu_patio_hormigon_m2", category="pavimento_m2",
        description="Pavimento para patio de camiones: calzada de hormigón (HCV) e=0,25 m + base granular CBR 100% e=0,20 m (P.U. con GG, utilidad e IVA)",
        unit="m² pavimentado", quantity=1, cost=(round(pu["hcv25"][0] + pu["base20"][0], 4), "UF", date(2025, 2, 28)),
        evidence=f"{pu['hcv25'][1]} + {pu['base20'][1]}; factor total {fac.group(1)}", **common)
    add(id="serviu_pista_auxiliar_asfalto_m2", category="pavimento_m2",
        description="Pista auxiliar temporal: carpeta asfáltica e=0,05 m + base granular CBR 100% e=0,20 m (P.U. con GG, utilidad e IVA)",
        unit="m² pavimentado", quantity=1, cost=(round(pu["asf05"][0] + pu["base20"][0], 4), "UF", date(2025, 2, 28)),
        evidence=f"{pu['asf05'][1]} + {pu['base20'][1]}", **common)
    signage_pct = num_cl(senal.group(1))

    # --- Ingeniería: PID Obras Tramo 6 (DS MOP 270/2016) vs construcción OPT6
    n270, t270 = norm_text("1102702")
    m = grab(t270, r"\"PID Obras Tramo 6\" se fija en la cantidad de UF ([\d\.]+)", "monto máximo PID Obras Tramo 6")
    add(id="ds270_pid_obras_tramo6", category="ingenieria",
        description="Monto máximo que reconoce el MOP por el proyecto de ingeniería de detalle «PID Obras Tramo 6» de Vespucio Norte",
        unit="proyecto de ingeniería", quantity=1, cost=(num_cl(m.group(1)), "UF", date(2016, 12, 21)),
        sourceUrl=n270["official_url"], sourceType=f"Ley Chile vía Croma: {n270['name']} MOP", verified=True, evidence=snippet(t270, m, 120, 60))

    # --- Precedentes de financiamiento privado (contexto, no son capex unitarios)
    n133, t133 = norm_text("1146557")
    m = grab(t133, r"suma única y total de UF ([\d\.]+,\d+)", "pago Walmart DS 133")
    add(id="ds133_walmart_pago_concesionaria", category="precedente_financiamiento",
        description="Walmart Chile paga a Autopista Central una suma única por conservar y operar las «Obras de Mitigación Walmart» incorporadas al contrato (las obras las ejecutó Walmart a su cargo)",
        unit="pago único (no es el costo de construcción)", quantity=None, cost=(num_cl(m.group(1)), "UF", date(2019, 11, 11)),
        sourceUrl=n133["official_url"], sourceType=f"Ley Chile vía Croma: {n133['name']} MOP", verified=True, evidence=snippet(t133, m, 200, 80))

    u = "https://www.df.cl/empresas/retail/el-millonario-costo-para-cencosud-que-tuvo-la-paralizacion-del"
    t = page(u)
    m = grab(t, r"54 mitigaciones viales con un costo estimado de hasta US\$ (\d+) millones", "costo mitigaciones Costanera Center")
    add(id="cencosud_54_mitigaciones", category="precedente_financiamiento",
        description="Plan de mitigación vial de Costanera Center autorizado por la SEREMITT: 54 medidas a cargo de Cencosud",
        unit="medida de mitigación", quantity=54, cost=(float(m.group(1)) * 1e6, "USD", date(2019, 3, 29)),
        sourceUrl=u, sourceType="Diario Financiero, 29-mar-2019 (prensa)", verified=False, evidence=snippet(t, m, 40, 120),
        notes="Monto «hasta»: es un tope estimado, no un costo ejecutado.")

    u = "https://www.diarioeldia.cl/noticias/2012/10/18/26099-autoridades-colocan-primera-piedra-de-enlace-penuelas"
    t = page(u)
    m = grab(t, r"inversión de ([\d\.]+) millones de pesos", "inversión enlace Peñuelas")
    add(id="enlace_penuelas_2012", category="enlace_desnivelado",
        description="Enlace Peñuelas (Ruta 5 Norte, Coquimbo): paso superior sobre la calzada oriente",
        unit="enlace completo", quantity=1, cost=(num_cl(m.group(1)) * 1e6, "CLP_2012", date(2012, 10, 18)),
        sourceUrl=u, sourceType="Diario El Día, 18-oct-2012 (prensa)", verified=False, evidence=snippet(t, m, 60, 80))

    return out, signage_pct, pu


def factors() -> dict:
    """Recargos que no son capex: faena nocturna e incentivo a camiones fuera de punta."""
    ref = {}
    t = page("https://chirgwin.cl/wp-content/uploads/2026/03/Costo-Laboral-2026-Final-febrero.pdf")
    m = grab(t, r"Chile\.- No hay recargo por trabajar de noche[^.]*\.", "recargo nocturno Chile")
    ref["nightLaborLawChile"] = {"value": 0, "unit": "% recargo legal", "evidence": m.group(0),
                                 "sourceUrl": "https://chirgwin.cl/wp-content/uploads/2026/03/Costo-Laboral-2026-Final-febrero.pdf",
                                 "sourceType": "Andersen Chile, «Costo Laboral 2026» (feb-2026)", "verified": True}
    t = page("https://idot.illinois.gov/about-idot/stay-connected/idot-blog/nighttime-the-right-time-for-construction.html")
    m = grab(t, r"night work generally adding a (\d+)% to (\d+)% increase compared to the day", "recargo nocturno IDOT")
    ref["nightWorkCostPremiumIdot"] = {"min": float(m.group(1)), "max": float(m.group(2)), "unit": "% sobre el costo diurno", "evidence": snippet(t, m, 60, 60),
                                       "sourceUrl": "https://idot.illinois.gov/about-idot/stay-connected/idot-blog/nighttime-the-right-time-for-construction.html",
                                       "sourceType": "Illinois DOT (EE.UU.), 13-nov-2025 — referencia internacional", "verified": True}
    t = page("https://www.gob.cl/noticias/peaje-luca-fin-semana-largo-medidas-feriados-iglesias-evangelicas-todos-santos/")
    m = grab(t, r"rebaja del (\d+)% en la tarifa para este tipo de transporte de dos o más ejes, exclusivamente en horario de madrugada \(00:00 a 07:00 hrs\)", "rebaja peaje camiones")
    ref["truckOffPeakTollDiscountPrecedent"] = {"value": float(m.group(1)), "unit": "% de rebaja del peaje (camiones 2+ ejes, 00:00–07:00)", "evidence": snippet(t, m, 120, 20),
                                                "sourceUrl": "https://www.gob.cl/noticias/peaje-luca-fin-semana-largo-medidas-feriados-iglesias-evangelicas-todos-santos/",
                                                "sourceType": "Gobierno de Chile (gob.cl), fin de semana largo de noviembre 2025 — rutas interurbanas concesionadas", "verified": True}
    return ref


def contraloria_check() -> list[dict]:
    """Se consultó Contraloría por montos de pistas/mitigaciones: queda registro de lo revisado (no trae montos unitarios)."""
    rows = []
    for q in ["pista de desaceleración", "obras de mitigación vial costo concesionaria"]:
        r = _post("/cl/contraloria-cl/dictamenes-search/v1", {"query": q, "per_page": 8})
        rows.append({"query": q, "results": [{"id": x.get("id"), "date": x.get("issued_date"), "subject": (x.get("subject") or "")[:200]} for x in r.get("results", [])]})
    return rows


# ---------------------------------------------------------------- resumen y propuesta
def stats(vals: list[float]) -> dict | None:
    vals = sorted(v for v in vals if v is not None)
    if not vals:
        return None
    return {"n": len(vals), "min": round(vals[0], 2), "p50": round(statistics.median(vals), 2), "max": round(vals[-1], 2)}


def build() -> dict:
    uf_ref = uf_on(REF_DATE)
    bm, signage_pct, pu = benchmarks(uf_ref)
    fx = factors()
    by = lambda cat: [b for b in bm if b["category"] == cat]
    mclp = lambda uf: round(uf * uf_ref / 1e6, 1)

    net = json.loads(NETWORK.read_text())
    edges = {e["id"]: e for e in net["edges"]}
    ramp_m = edges["acc_direct_ramp"]["lengthM"]
    work_m = edges["cal_eb_nudo"]["lengthM"]
    signalized = [e["id"] for e in net["edges"] if e.get("hasSignal")]
    econ = yaml.safe_load(ASSUMPTIONS.read_text())["economics"]
    cur = {k: econ[k]["value"] for k in econ if k.startswith(("capex", "reinforcement"))}

    lane_km_uf = by("pista_km_urbana")[0]["unitCostUf"]
    eng_ratio = by("ingenieria")[0]["costUf"] / next(b for b in bm if b["id"] == "vne_opt6_enlace_molino")["costUf"]
    sem = stats([b["unitCostUf"] for b in by("semaforo_interseccion")])
    pista = by("pista_desaceleracion")[0]
    yard_m2 = next(b for b in bm if b["id"] == "serviu_patio_hormigon_m2")["costUf"]
    aux_m2 = next(b for b in bm if b["id"] == "serviu_pista_auxiliar_asfalto_m2")["costUf"]
    cuya = by("patio_camiones")[0]["unitCostUf"]
    iqq = by("patio_camiones_m2")[0]["unitCostUf"]
    night = fx["nightWorkCostPremiumIdot"]

    access_uf = lane_km_uf * ramp_m / 1000 * (1 + eng_ratio)
    proposals = {
        "capexAccessMClp": {
            "current": cur["capexAccessMClp"],
            "proposed": {"min": mclp(access_uf), "p50": mclp(access_uf), "max": None},
            "basis": (f"Rampa a nivel de {ramp_m:.0f} m y 1 pista (arco acc_direct_ramp de la red) × UF {cl(lane_km_uf)}/pista-km (terceras pistas MOP "
                      f"General Velásquez 2024) + {cl(eng_ratio * 100, 1)}% de ingeniería (PID Tramo 6 / OPT6 de Vespucio Norte)."),
            "caveat": ("No hay referencia directa de una rampa de acceso a un predio. Si la rampa necesita estructura (paso desnivelado o muros altos), "
                       "la clase de obra pasa a «enlace», con referencias de UF 322.000 (Vespucio–Independencia, 2001) a UF 1,22 millones (OPT6 Vespucio Norte, 2022). "
                       "Expropiaciones y cambios de servicios no están incluidos."),
        },
        "capexDecelLaneMClp": {
            "current": cur["capexDecelLaneMClp"],
            "proposed": {"min": pista["costMClp"], "p50": None, "max": None},
            "basis": (f"Pista de desaceleración adjudicada en Pirque (2026): {cl(pista['costMClp'], 1)} MM CLP en vía local. Para una pista de autopista, "
                      f"el costo por largo es UF {cl(lane_km_uf)}/pista-km ⇒ {cl(mclp(lane_km_uf / 10))} MM CLP cada 100 m. "
                      f"El valor actual ({cur['capexDecelLaneMClp']} MM CLP) equivale a ≈ {cl(cur['capexDecelLaneMClp'] / mclp(lane_km_uf) * 1000)} m de pista a ese costo."),
            "caveat": "El largo de la pista de desaceleración no está en la red del modelo ni en una fuente: lo debe fijar el diseño (Manual de Carreteras / Patagónica).",
        },
        "capexAdaptiveSignalsMClp": {
            "current": cur["capexAdaptiveSignalsMClp"],
            "proposed": {k: mclp(sem[k] * len(signalized)) for k in ("min", "p50", "max")},
            "basis": (f"{len(signalized)} intersecciones semaforizadas en el modelo ({', '.join(signalized)}) × costo por intersección de "
                      f"{sem['n']} licitaciones adjudicadas 2024–2026 (UF {cl(sem['min'])} – {cl(sem['p50'])} – {cl(sem['max'])})."),
            "caveat": "Son semáforos convencionales (obra civil + controlador). No encontré un costo chileno con fuente del extra por control adaptativo (detectores y software).",
        },
        "capexTruckBayMClp": {
            "current": cur["capexTruckBayMClp"],
            "proposed": None,
            "unitCosts": {
                "pavimentoHormigonUfPorM2": round(yard_m2, 3), "pavimentoHormigonMClpPorM2": round(yard_m2 * uf_ref / 1e6, 4),
                "estabilizadoUfPorM2": round(iqq, 3), "estabilizadoMClpPorM2": round(iqq * uf_ref / 1e6, 4),
                "estacionamientoMopUfPorCamion": round(cuya, 0), "estacionamientoMopMClpPorCamion": round(cuya * uf_ref / 1e6, 1),
            },
            "basis": (f"Con {cur['capexTruckBayMClp']} MM CLP se pavimentan ≈ {cl(cur['capexTruckBayMClp'] * 1e6 / uf_ref / yard_m2)} m² de patio de hormigón (SERVIU 2025) "
                      f"o ≈ {cl(cur['capexTruckBayMClp'] * 1e6 / uf_ref / iqq)} m² de estabilizado (Iquique 2019); al costo por camión del estacionamiento MOP de Cuya "
                      f"alcanza para ≈ {cl(cur['capexTruckBayMClp'] * 1e6 / uf_ref / cuya, 1)} camiones."),
            "caveat": "El tamaño de la bahía (m² o número de camiones) no está definido en el modelo: el total depende de esa cifra.",
        },
        "reinforcementNightWorkMClp": {
            "current": cur["reinforcementNightWorkMClp"],
            "proposedPctOfWorks": {"min": night["min"], "max": night["max"]},
            "basis": (f"En Chile no hay recargo legal por trabajo nocturno (Andersen 2026); el sobrecosto viene de iluminación, logística y productividad. "
                      f"Referencia internacional: +{cl(night['min'])}% a +{cl(night['max'])}% sobre el costo de la faena diurna (IDOT 2025). "
                      f"Sobre la rampa a nivel derivada arriba ({cl(mclp(access_uf))} MM CLP) da {cl(mclp(access_uf * night['min'] / 100))}–{cl(mclp(access_uf * night['max'] / 100))} MM CLP; "
                      f"sobre el capex actual del acceso ({cl(cur['capexAccessMClp'])} MM CLP), {cl(cur['capexAccessMClp'] * night['min'] / 100)}–{cl(cur['capexAccessMClp'] * night['max'] / 100)} MM CLP."),
            "caveat": "El % aplica solo a la parte de la obra que se hace de noche.",
        },
        "reinforcementDetourMClp": {
            "current": cur["reinforcementDetourMClp"],
            "unitCosts": {"pistaAuxiliarUfPorM2": round(aux_m2, 3), "senalizacionProvisoriaPctCostoDirecto": signage_pct},
            "example": {
                "lengthM": work_m, "widthM": None,
                "note": (f"Por cada m de pista auxiliar de ancho w (m): {cl(aux_m2, 3)} UF/m² × w. El tramo en obra del modelo (cal_eb_nudo) mide {work_m:.0f} m; "
                         f"el ancho de pista no viene de una fuente en este informe."),
            },
            "basis": f"SERVIU Valparaíso 2025: carpeta asfáltica 5 cm + base 20 cm; señalización provisoria = {cl(signage_pct)}% del costo directo de la obra.",
        },
        "reinforcementTempSignalsMClp": {
            "current": cur["reinforcementTempSignalsMClp"], "proposed": None,
            "basis": "Sin fuente: no encontré costos publicados de reprogramar semáforos de contingencia. Se mantiene como supuesto.",
        },
        "reinforcementTruckShiftMClpPerPct": {
            "current": cur["reinforcementTruckShiftMClpPerPct"], "proposed": None,
            "mechanismPrecedent": fx["truckOffPeakTollDiscountPrecedent"],
            "basis": ("Sin fuente para el costo por punto porcentual. Hay un precedente del mecanismo: el Gobierno rebajó un 50% el peaje a camiones de 2+ ejes "
                      "de 00:00 a 07:00 (nov-2025). El costo sería 50% × peaje camión × camiones desplazados × días; las tarifas de categorías 2 y 3 están en el "
                      "tarifario MOP 2026 de Vespucio Norte, pero su asignación por pórtico requiere revisión manual."),
        },
    }
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "provider": "Croma (api.croma.run): web-extract, Ley Chile, Contraloría",
        "reference": {"ufDate": REF_DATE.isoformat(), "ufClp": uf_ref, "ufSource": uf_src(REF_DATE),
                      "note": "MM CLP = UF × UF de la fecha de referencia / 1.000.000. Montos en CLP se pasan a UF con la UF del día de adjudicación o publicación."},
        "benchmarks": bm,
        "unitRanges": {
            "semaforoInterseccionUf": sem,
            "pistaKmUrbanaUf": stats([lane_km_uf]),
            "patioCamionesUfPorM2": stats([yard_m2, iqq]),
        },
        "factors": fx,
        "proposals": proposals,
        "contraloriaChecked": contraloria_check(),
        "notFound": [
            "Mercado Público no es un dataset de Croma: las licitaciones se leen con web-extract de la ficha pública (mercadopublico.cl) y de todolicitaciones.cl.",
            "BIP (MDSF): las fichas no se pudieron leer vía Croma; se citan los códigos BIP que aparecen en las licitaciones.",
            "SEIA: no encontré inversión declarada por obra vial de un mall (solo totales del proyecto).",
            "Costo extra del control adaptativo de semáforos en Chile.",
            "Costo de programar semáforos de contingencia.",
            "Costo por punto porcentual de camiones movidos fuera de punta.",
        ],
        "cacheFiles": sorted(used_cache),
    }


def main():
    try:
        res = build()
    except CromaError as e:
        print("Croma falló; se mantiene el archivo anterior:", e)
        sys.exit(1)
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print(f"{len(res['benchmarks'])} referencias → {OUT.relative_to(ROOT.parent)} | UF ref {cl(res['reference']['ufClp'], 2)}")
    for k, p in res["proposals"].items():
        print(f"  {k}: actual {p['current']} | propuesta {p.get('proposed') or p.get('proposedPctOfWorks') or p.get('unitCosts')}")


if __name__ == "__main__":
    main()
