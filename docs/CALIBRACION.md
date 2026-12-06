# Calibración: el gemelo de El Cortijo frente a datos públicos reales

> Generado con `PYTHONPATH=. python backend/scripts/harvest_calibration.py` → `backend/data/calibration.json`.
> El script solo lee fuentes ya guardadas en el caché de Croma. Extrae cada cifra de texto con una regex y se detiene si no la encuentra.
> Escenario del modelo: fase `base`, seed 42, demanda de los presets (2.400 autos/h y 380 camiones/h en el nudo, más el tráfico de paso de `assumptions.yaml`).
> **No se cambió `assumptions.yaml` ni el motor.** Los ajustes van como propuesta en la sección 4.

## 1. Resumen honesto

- **Troncal de Vespucio Norte: contrastada.** Coincide en el porcentaje de pesados, en el orden de magnitud del flujo y, sobre todo, en *dónde* está la saturación. El único sentido del tramo de El Cortijo con Tarifa de Saturación del MOP es hacia el oriente, que es justo el sentido donde el modelo forma cola.
- **Ruta 5 / Autopista Central: subcargada.** El modelo la deja bajo 4.500 PCE/h, mientras que ESTRAUS (SECTRA) y el EAE del MINVU la describen sobre ese valor y saturada.
- **Demanda propia de El Cortijo (camiones, portería, caletera): sin ningún dato público.** De esos supuestos depende la conclusión de la bahía, y siguen sin validar.

## 2. Tabla de contraste

| Variable | Modelo | Dato real | Fuente | Diferencia | Veredicto |
| --- | --- | --- | --- | --- | --- |
| % pesados, troncal → oriente (entrada `vt_eb_w`) | 12,1 % | 12,0–13,1 % (concesión completa: 13,1 % en 2022; 12,2 % en 2023; 12,0 % en 2024; 12,3 % en 2025; 12,4 % en ago 2026) | [Díptico MOP ago 2026](https://concesiones.mop.gob.cl/uploads/sites/4/2026/10/Diptico_VNE_2026_08.pdf), [Memoria AVN 2022](https://www.avn.cl/Content/AVN/pdfs/memorias/AVN_memoria_2022.pdf), [Memoria AVN 2025](https://www.avn.cl/Content/AVN/pdfs/memorias/AVN_memoria_2025.pdf) | dentro del rango | **Dentro de rango** |
| % pesados, troncal → poniente (entrada `vt_wb_e`) | 11,5 % | 12,0–13,1 % | ídem | −0,5 a −1,6 pp | **Levemente bajo** |
| Flujo troncal → oriente, tramo Ruta 5 – Pedro Fontova (`vt_eb_e`) | 4.139 veh/h servidos en la punta AM | **61.799 veh/día** en el pórtico **P10** (IMD de ago 2026 = 7,14 % × 26.831.290 / 31) | Díptico MOP, Gráfico 3 (pág. 2) | no comparable directo: el modelo equivale al 6,7 % del IMD en una hora | **Consistente** (ver nota A) |
| Flujo troncal → poniente, tramo Pedro Fontova – Ruta 5 (`vt_wb_e`) | 4.022 veh/h | **55.740 veh/día** en el pórtico **P11** (6,44 %) | ídem | equivale al 7,2 % del IMD | **Consistente** |
| Razón oriente / poniente en el tramo | 1,029 | 1,109 (P10 / P11) | ídem | −7,2 % | **Dentro de ±10 %**. Real = día completo; modelo = punta AM |
| Dónde está la saturación en la punta AM | Cola en la troncal → oriente (`vt_eb_w` 328 m), la caletera → oriente (1.121 m) y el acceso; ninguna cola en la troncal → poniente | P10 (→ oriente): **Tarifa de Saturación de 08:00 a 09:00 en días hábiles**. P11 (→ poniente): sin TS, solo TBP de 07:30 a 09:00 | Díptico MOP, Cuadro tarifario N°2; definición de TS en la memoria AVN 2025 (BALI art. 1.14.1: «aplicable en condiciones de congestión de la vía») | — | **Coincide** |
| Carga de la troncal Vespucio (demanda, PCE/h) | 5.192 (→ oriente) / 4.912 (→ poniente) | «superan los 4.500 [veq/hr]» en la punta mañana de 2017 | [Estudio de Capacidad Vial, PRC Conchalí, mar 2026](https://conchali.cl/wp-content/uploads/2026/04/PRCC_Estudio-Capacidad-Vial-Mar26-3.pdf) (corrida ESTRAUS de SECTRA «BASE_AM_17») | sobre la cota | **Dentro de rango** |
| Carga de Ruta 5 / Autopista Central (demanda, PCE/h) | 3.885 (`r5_sb_in`) / 3.301 (`ac_nb_in`); ~54 % y ~46 % de 4 pistas | «superan los 4.500 [veq/hr]» (ESTRAUS 2017). EAE MINVU 2024 sobre la Ruta 5: «el nivel de flujo es tal que supera su capacidad» | PRC Conchalí; [IAC EAE El Cortijo](https://eae.mma.gob.cl/storage/documents/02_IAC%20PS_El%20Cortijo_Conchal%C3%AD.pdf.pdf) | −13,7 % y −26,6 % bajo la cota | **Fuera de rango (bajo)** |

**Nota A (P10).** Un día no se compara con una hora sin un factor de hora punta, y no hay perfil horario público del pórtico P10.

1. La capacidad que el modelo le da a la troncal es de 3 pistas × 1.800 = 5.400 PCE/h, o unos 4.433 veh/h con 12,1 % de pesados. Esa capacidad cubre la demanda solo si la hora punta lleva menos del 7,2 % del IMD de P10.
2. Como referencia (práctica de diseño de EE.UU., no chilena), [CED Engineering](https://www.cedengineering.com/userfiles/Practical%20Geometric%20Design%20of%20Roadways.pdf) da para vías urbanas un factor K del 8 al 12 % del tránsito diario.
3. Si ese rango vale aquí, la demanda punta de P10 supera la capacidad, el tramo opera saturado (lo que confirma la tarifa TS) y el modelo **no exagera** el flujo de la troncal: queda en el lado conservador.

Para cerrarlo hace falta el perfil horario del pórtico (reportes SICE del MOP, que se pueden pedir por Transparencia).

**Los % por pórtico** (P15 5,46; P13 5,85; P11 6,44; P8 4,85; P6 4,45; P4 4,98; P2 6,22; P1 7,29; P3 6,22; P5 4,55; P7 4,94; P9 5,89; **P10 7,14**; P12 6,63; P14 5,76; P17 6,65; P16 6,68) se transcribieron de las etiquetas del Gráfico 3, que es una imagen, y suman 100,0 %. Cualquiera puede verificarlos abriendo la página 2 del PDF.

## 3. Lo que NO tiene dato público (se dice, no se inventa)

| Supuesto | Por qué no hay dato |
| --- | --- |
| `demandProfile` 2.400 autos/h y 380 camiones/h, y los `sourceShare*` | No existe un conteo público del acceso a El Cortijo. Habría que pedirle a Patagónica el registro horario de portería. |
| Caletera (`backgroundCarsPerHour.cal_eb_w` 650, `cal_wb_e` 400) | Los pórticos de AVN están sobre la troncal. La caletera no se cobra y no se publica. |
| `yardCapacityPcePerSec` 0,085 (portería) | Sin dato público. **Es el supuesto del que más depende la bahía de camiones.** |
| Velocidades o tiempos de viaje del corredor | TomTom solo publica el agregado de la ciudad y la UOCT no publica Vespucio Norte por tramo. El proxy citable es la tarifa TS del MOP. |
| Plan Nacional de Censos (Vialidad) | No tiene estaciones en la red urbana concesionada. Las más cercanas (13-141 y 13-143, en Lampa) están a más de 10 km, en caminos rurales. Consulta hecha a [la capa PNCV 2024-2025](https://rest-sit.mop.gob.cl/arcgis/rest/services/VIALIDAD/Plan_Nacional_de_Censos/MapServer/0). |
| Aforos de un IMIV o EIA del sector | El EAE del Plan Seccional (2024) solo trae un diagnóstico cualitativo. No se encontró un IMIV ni un EIA público con aforos del acceso. |

## 4. Ajustes propuestos (NO aplicados: los decide el equipo)

1. **Ruta 5 / Autopista Central.** Subir `backgroundCarsPerHour.r5_sb_in` y `ac_nb_in` hasta que la demanda de entrada llegue a ≥ 4.500 PCE/h (hoy está en 3.885 y 3.301), y correr `sensitivity` y los 3 presets.
   - **Efecto esperable:** entra más flujo por `ramp_r5_vt` a la troncal → oriente. Eso refuerza el hallazgo de que el acceso directo carga la troncal.
   - **Riesgo:** puede cambiar cifras ya citadas en el guion y la presentación. Hay que regenerar todo con `regenerate_all.sh` antes de cambiarlo.
2. **% pesados hacia el poniente.** Subir `backgroundTrucksPerHour.vt_wb_e` de 400 a unos 445 lleva la entrada al ~12,5 %, dentro del rango de AVN. El efecto es menor porque ese sentido no está saturado.
3. **No tocar la troncal → oriente.** Sus cifras están dentro de rango o son conservadoras.
4. **Para pasar de «contrastado» a «calibrado»:**
   - perfil horario de P10 y P11 (SICE MOP, por Transparencia);
   - registro de portería de El Cortijo (Patagónica);
   - un aforo de 1 h en la caletera, de 07:30 a 08:30, que puede hacer una persona con un contador.

## 5. Cómo decirlo en la mesa

> «La troncal del gemelo está contrastada con datos del MOP: el mismo porcentaje de camiones que reporta la concesionaria (12 %), y el único sentido con tarifa de saturación frente a El Cortijo —hacia el oriente, de 8 a 9— es exactamente donde el modelo forma la cola. Lo que todavía es supuesto es la portería de El Cortijo, y por eso lo pedimos como primer dato a Patagónica.»
