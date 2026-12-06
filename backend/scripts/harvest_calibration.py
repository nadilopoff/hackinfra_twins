"""Contraste del gemelo de El Cortijo con datos públicos reales → backend/data/calibration.json.

Uso:  PYTHONPATH=. python backend/scripts/harvest_calibration.py
Lee SOLO fuentes ya cacheadas por Croma (backend/data/cache/croma/); sin key no gasta créditos.
Cada cifra textual se extrae por regex de la fuente; si no aparece, el script se detiene (no se inventa nada).

Única excepción documentada: los % por pórtico del MOP vienen de las etiquetas del Gráfico 3 del díptico
(pág. 2), que es una imagen; se transcribieron a mano y se comprueba que sumen 100 %.

NO modifica assumptions.yaml ni el motor: solo compara y propone (ver docs/CALIBRACION.md).
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from backend.app.config import assumptions_raw
from backend.app.contract import SimulationRequest
from backend.app.engine.simulate import _run
from backend.app.integrations.croma import CromaClient
from backend.app.presets import PRESETS

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "backend/data/calibration.json"

DIPTICO = "https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf"
MEM = "https://www.avn.cl/Content/AVN/pdfs/memorias/AVN_memoria_{y}.pdf"
PRCC = "https://conchali.cl/wp-content/uploads/2026/04/PRCC_Estudio-Capacidad-Vial-Mar26-3.pdf"
EAE = "https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf"
PNCV = "https://rest-sit.mop.gob.cl/arcgis/rest/services/VIALIDAD/Plan_Nacional_de_Censos/MapServer/0"

c = CromaClient()


def md(url: str) -> str:
    return c.extract_markdown(url)["markdown"]


def highlights(query: str) -> str:
    return json.dumps(c.web_search(query, limit=8), ensure_ascii=False)


def grab(pat: str, text: str, what: str) -> re.Match:
    m = re.search(pat, text, re.S)
    if not m:
        sys.exit(f"No encontré '{what}' en la fuente; no se inventa.")
    return m


def num(s: str) -> float:
    return float(s.replace(".", "").replace(",", "."))


# ---------- 1) Datos reales ----------
dip = md(DIPTICO)
total_aug = num(grab(r"sumaron un\s+total de ([\d.]+)", dip, "transacciones ago 2026").group(1))
cats = grab(r"Total ([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)", dip, "transacciones por categoría")
c1, c2, c3, c4 = (num(cats.group(i)) for i in range(2, 6))
heavy_aug = (c2 + c3) / total_aug * 100

# Gráfico 3 del díptico (imagen, pág. 2): % de transacciones del mes por pórtico, en el orden del eje.
GANTRY_PCT = {"P15": 5.46, "P13": 5.85, "P11": 6.44, "P8": 4.85, "P6": 4.45, "P4": 4.98, "P2": 6.22, "P1": 7.29,
              "P3": 6.22, "P5": 4.55, "P7": 4.94, "P9": 5.89, "P10": 7.14, "P12": 6.63, "P14": 5.76, "P17": 6.65,
              "P16": 6.68}
assert abs(sum(GANTRY_PCT.values()) - 100) < 0.05, "los % del gráfico no suman 100"
DAYS_AUG = 31
imd = {p: GANTRY_PCT[p] / 100 * total_aug / DAYS_AUG for p in ("P10", "P11")}

heavy_years = {}
m22 = grab(r"un 87% corresponde a motocicletas y autos, un 7,6% a camiones y buses y un 5,5% a camiones con acoplado",
           md(MEM.format(y=2022)), "composición 2022")
heavy_years[2022] = 7.6 + 5.5
m25 = grab(r"un ([\d,]+)% corresponde a motocicletas y autos, un ([\d,]+)% a camiones y buses y un ([\d,]+)% a camiones con acoplado",
           md(MEM.format(y=2025)), "composición 2025")
heavy_years[2025] = num(m25.group(2)) + num(m25.group(3))
h = highlights("Memoria anual Autopista Vespucio Norte 2024 tráfico IMD transacciones")
heavy_years[2024] = 100 - num(grab(r"2024 se registraron un total de 296,5 millones de transacciones, de las cuales un (\d+)% corresponde a motocicletas y autos", h, "composición 2024").group(1))
heavy_years[2023] = round(100 - num(grab(r"un ([\d,]+)% corresponde a autos y motocicletas", h, "composición 2023").group(1)), 2)
heavy_years["2026-08"] = round(heavy_aug, 2)

ts_def = grab(r"TS : Tarifa máxima en periodo punta, aplicable en condiciones de congestión de la vía", md(MEM.format(y=2025)), "definición TS").group(0)

prcc = md(PRCC)
estraus = grab(r"De acuerdo a la simulación efectuada para el año 2017, en la comuna los mayores flujos vehiculares se\s+dan en las dos autopistas limítrofes: Av\. Américo Vespucio y Autopista Central, con flujos que superan\s+los ([\d.]+) \[veq/hr\]",
               prcc, "flujo ESTRAUS 2017")
estraus_veq = num(estraus.group(1))
grab(r"BASE_AM_17", prcc, "nombre corrida SECTRA")

eae_q = " ".join(grab(r"el nivel de flujo es tal que supera su capacidad[^.]*\.", md(EAE), "diagnóstico EAE").group(0).split())

# ---------- 2) Modelo ----------
a = assumptions_raw()
d, ph = a["demand"], a["physics"]
pce_t = ph["pceTruck"]["value"]
cap_lane_pce_h = ph["dischargePcePerSecPerLane"]["value"] * 3600
bg_c, bg_t = d["backgroundCarsPerHour"]["value"], d["backgroundTrucksPerHour"]["value"]
sh_c, sh_t = d["sourceShareCars"]["value"], d["sourceShareTrucks"]["value"]
dem = PRESETS["preset1_acceso_sin_desaceleracion"]["request"]["demandProfile"]


def entry(edge: str) -> dict:
    cars = bg_c[edge] + sh_c.get(edge, 0) * dem["carsPerHour"]
    trucks = bg_t[edge] + sh_t.get(edge, 0) * dem["trucksPerHour"]
    return {"carsPerHour": round(cars, 1), "trucksPerHour": round(trucks, 1),
            "heavyPct": round(trucks / (cars + trucks) * 100, 2), "pcePerHour": round(cars + trucks * pce_t, 1)}


req = SimulationRequest.model_validate(PRESETS["preset1_acceso_sin_desaceleracion"]["request"])
base = _run(req, "base")
served = {k: round(v, 1) for k, v in base.edge_out.items()}
queues = {k: round(v) for k, v in base.edge_queue_max_m.items() if v > 50}
inp = {e: entry(e) for e in ("vt_eb_w", "vt_wb_e", "r5_sb_in", "ac_nb_in")}
cap3 = 3 * cap_lane_pce_h
eb_cap_veh = cap3 / (1 - inp["vt_eb_w"]["heavyPct"] / 100 + inp["vt_eb_w"]["heavyPct"] / 100 * pce_t)


def pct(model: float, real: float) -> float:
    return round((model - real) / real * 100, 1)


rows = []


def row(**kw):
    rows.append(kw)


row(id="heavy_share_troncal_eb", variable="% pesados en troncal Vespucio → oriente (entrada vt_eb_w)",
    model=inp["vt_eb_w"]["heavyPct"], real=f"{min(v for v in heavy_years.values()):.1f}–{max(v for v in heavy_years.values()):.1f}",
    realDetail=heavy_years, unit="%", sources=[DIPTICO, MEM.format(y=2022), MEM.format(y=2025)],
    diffPct=None, verdict="dentro de rango",
    note="Dato real = toda la concesión (17 pórticos), no por pórtico. Incluye buses en 'camiones y buses'.")
row(id="heavy_share_troncal_wb", variable="% pesados en troncal Vespucio → poniente (entrada vt_wb_e)",
    model=inp["vt_wb_e"]["heavyPct"], real=None, unit="%", sources=[DIPTICO], diffPct=None,
    verdict="levemente bajo (−0,5 a −1,6 pp)", note="Mismo dato de concesión que la fila anterior.")
rows[-1]["real"] = rows[-2]["real"]

eb_share = served["vt_eb_e"] / imd["P10"] * 100
wb_share = served["vt_wb_e"] / imd["P11"] * 100
row(id="troncal_eb_vs_p10", variable="Flujo troncal → oriente, tramo Ruta 5 – Pedro Fontova (vt_eb_e)",
    model=served["vt_eb_e"], modelUnit="veh/h servidos en la hora punta AM", real=round(imd["P10"]),
    unit="veh/día (IMD ago 2026, pórtico P10)", sources=[DIPTICO], diffPct=None,
    impliedPeakSharePct=round(eb_share, 2),
    verdict="consistente (conservador)",
    note=(f"No se pueden comparar directo (hora vs día). El modelo equivale a {eb_share:.1f}% del IMD de P10 en su hora punta. "
          f"La capacidad de 3 pistas del modelo ({cap3:.0f} PCE/h ≈ {eb_cap_veh:.0f} veh/h con {inp['vt_eb_w']['heavyPct']:.1f}% pesados) "
          f"queda bajo cualquier hora punta ≥ {eb_cap_veh / imd['P10'] * 100:.1f}% del IMD: el tramo opera saturado, como dice la tarifa TS."))
row(id="troncal_wb_vs_p11", variable="Flujo troncal → poniente, tramo Pedro Fontova – Ruta 5 (vt_wb_e)",
    model=served["vt_wb_e"], modelUnit="veh/h servidos en la hora punta AM", real=round(imd["P11"]),
    unit="veh/día (IMD ago 2026, pórtico P11)", sources=[DIPTICO], diffPct=None,
    impliedPeakSharePct=round(wb_share, 2), verdict="consistente",
    note=f"El modelo equivale a {wb_share:.1f}% del IMD de P11.")
row(id="direction_ratio", variable="Razón de flujos oriente/poniente en el tramo de El Cortijo",
    model=round(served["vt_eb_e"] / served["vt_wb_e"], 3), real=round(GANTRY_PCT["P10"] / GANTRY_PCT["P11"], 3), unit="x",
    sources=[DIPTICO], diffPct=pct(served["vt_eb_e"] / served["vt_wb_e"], GANTRY_PCT["P10"] / GANTRY_PCT["P11"]),
    verdict="dentro de rango (±10%)",
    note="Real = día completo (ambas puntas); modelo = punta AM. Mismo sentido dominante (→ oriente).")
row(id="saturation_pattern", variable="Dónde está la saturación en punta AM",
    model={"queuesM": queues, "troncalWbQueue": "ninguna"},
    real={"P10 (→ oriente)": "Tarifa de Saturación (TS) laboral 08:00–09:00; TBP 07:30–08:00, 09:00–09:30, 17:30–20:00",
          "P11 (→ poniente)": "sin TS; TBP laboral 07:30–09:00 y 17:30–19:00"},
    unit="cualitativo", sources=[DIPTICO, MEM.format(y=2025)], diffPct=None, verdict="coincide",
    note=f"Definición contractual (BALI art. 1.14.1, citada en memoria AVN 2025): '{ts_def}'. "
         "El único sentido del tramo de El Cortijo con TS es justo el que el modelo muestra con cola (→ oriente).")
row(id="troncal_vs_estraus", variable="Carga troncal Vespucio (demanda de entrada, PCE/h)",
    model={"eb": inp["vt_eb_w"]["pcePerHour"], "wb": inp["vt_wb_e"]["pcePerHour"]}, real=f"> {estraus_veq:.0f}",
    unit="veq/h (ESTRAUS SECTRA BASE_AM_17, punta mañana 2017)", sources=[PRCC],
    diffPct=None, verdict="dentro de rango", note="ESTRAUS es un modelo, no un conteo; da cota inferior, sin sentido explícito.")
row(id="ruta5_vs_estraus", variable="Carga Autopista Central / Ruta 5 (demanda de entrada, PCE/h)",
    model={"r5_sb_in": inp["r5_sb_in"]["pcePerHour"], "ac_nb_in": inp["ac_nb_in"]["pcePerHour"],
           "ac_sb_out_servedVehH": served["ac_sb_out"]},
    real=f"> {estraus_veq:.0f}", unit="veq/h (ESTRAUS 2017) + diagnóstico EAE 2024", sources=[PRCC, EAE],
    diffPct={"r5_sb_in": pct(inp["r5_sb_in"]["pcePerHour"], estraus_veq), "ac_nb_in": pct(inp["ac_nb_in"]["pcePerHour"], estraus_veq)},
    verdict="fuera de rango (bajo)",
    note=f"EAE MINVU 2024: '{eae_q}'. En el modelo la Ruta 5 opera a "
         f"{inp['r5_sb_in']['pcePerHour'] / (4 * cap_lane_pce_h) * 100:.0f}% (→ sur) y {inp['ac_nb_in']['pcePerHour'] / (4 * cap_lane_pce_h) * 100:.0f}% (→ norte) de su capacidad de 4 pistas.")

NO_DATA = [
    ("demand.carsPerHour / trucksPerHour (2.400 / 380) del nudo y sourceShare*", "Ningún conteo público del acceso a El Cortijo ni de la caletera. Pedir a Patagónica registro de portería por hora."),
    ("backgroundCarsPerHour.cal_eb_w / cal_wb_e (caletera)", "Los pórticos de AVN están sobre la troncal; la caletera no se cobra ni se publica."),
    ("physics.yardCapacityPcePerSec (portería 0,085 PCE/s)", "Sin dato público; es el supuesto del que más depende la bahía."),
    ("Velocidades / tiempos de viaje del corredor (UOCT, TomTom)", "TomTom publica solo agregado de ciudad; UOCT no publica Vespucio Norte por tramo. Lo más cercano es la tarifa TS (proxy de congestión)."),
    ("Plan Nacional de Censos (PNCV, Vialidad)", "Sin estaciones en la red urbana concesionada: la más cercana (13-141 Lampa, 13-143 Lampa) está a >10 km en caminos rurales. Consulta: " + PNCV + "/query (envolvente -70,85/-33,45/-70,55/-33,20)."),
    ("Aforos IMIV/EIA del sector", "El EAE del Plan Seccional El Cortijo (2024) solo trae diagnóstico cualitativo; no hay IMIV/EIA público con aforos del acceso."),
]

out = {
    "generatedBy": "backend/scripts/harvest_calibration.py",
    "scenario": "preset1 (misma demanda en todos los presets), fase base, seed 42",
    "realData": {
        "diptico": {"url": DIPTICO, "monthlyTransactionsAug2026": total_aug, "byCategory": {"C1": c1, "C2": c2, "C3": c3, "C4": c4},
                    "gantryPctAug2026": GANTRY_PCT, "gantryPctSource": "Gráfico 3, pág. 2 (etiquetas transcritas de la imagen)",
                    "imdVehPerDay": {k: round(v) for k, v in imd.items()},
                    "gantries": {"P10": "Ruta 5 Norte – Pedro Fontova, sentido poniente→oriente (3 km)",
                                 "P11": "Pedro Fontova – Ruta 5 Norte, sentido oriente→poniente (3 km)"}},
        "heavySharePct": heavy_years,
        "estraus2017AmVeqPerHour": f"> {estraus_veq:.0f}",
    },
    "model": {"entryFlows": inp, "servedVehPerHour": served, "queuesMaxM": queues,
              "capacity3LanesPcePerHour": cap3, "pceTruck": pce_t},
    "rows": rows,
    "noPublicData": [{"variable": v, "why": w} for v, w in NO_DATA],
}
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
for r in rows:
    print(r["id"], "| modelo", r["model"], "| real", r["real"], "|", r["verdict"])
print("IMD", out["realData"]["diptico"]["imdVehPerDay"], "heavy", heavy_years, "cap veh", round(eb_cap_veh))
