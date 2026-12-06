# Benchmark de Mercado, Hackatones y Lineamientos UX ("Poco pero Preciso")

Investigación aplicada al rediseño final de **NudoCero** (Hack Infra Futuro 2026 · Track 02 Patagónica · Deploy público en `https://nudocero.vercel.app`).

---

## 1. Benchmark de Líderes de Mercado en Movilidad y Mapas Web

| Referente de Mercado | Qué hace extraordinariamente bien | Qué adoptamos en **NudoCero** |
| :--- | :--- | :--- |
| **Google Project Green Light** | Interfaz minimalista orientada a **1 recomendación accionable + impacto medido** (sin abrumar con telemetría cruda). | Encabezar siempre con **1 veredicto inequívoco** (*"Sin traslado de fila"* / *"Traslada el taco"*) + **1 recomendación de secuencia** antes que tablas densas. |
| **Felt (felt.com)** | El mapa ocupa el **70%+ del viewport**; controles flotantes livianos, cero barras duplicadas y cartografía limpia por defecto. | Eliminar barras redundantes sobre el mapa; unificar título + velocidad en 1 pill discreto y **no duplicar leyendas/controles** en la vista dividida. |
| **Replica HQ & StreetLight Data** | **Summary-first metrics** + **Progressive Disclosure**: los KPIs clave siempre visibles; matrices O-D, filtros y supuestos profundos se despliegan solo al pedirlos. | Mostrar arriba solo los **4 KPIs obligatorios del brief** en una franja limpia y plegar en acordeones bajo demanda los controles de ingeniería, la matriz 5×5 de sensibilidad y los detalles legales. |
| **PTV Flows / Aimsun** | **Parameter gating** (defaults calibrados listos en 1 clic; parámetros avanzados ocultos bajo "Ajustar") y comparación A/B con deltas explícitos (`Δ%`), nunca obligando al usuario a restar mentalmente. | 3 escenarios calibrados accesibles en 1 clic (`1` / `2` / `3`) con deltas directos frente a Base y **un solo gráfico principal visible a la vez** (switch limpio entre *Secuencia* y *Payback*). |

### Anti-patrones de Digital Twins que eliminamos
1. **“El Árbol de Navidad de Sala de Control”:** demasiados badges brillantes, etiquetas en mayúsculas y 2 gráficos enormes compitiendo simultáneamente por atención.
2. **Complejidad prematura:** mostrar 10 toggles/sliders + tablas legales completas apenas se abre la URL pública desde redes sociales.
3. **Controles duplicados en Split-Screen:** repetir leyendas y botones de cámara en ambos mapas quita espacio útil en notebooks `1366×768`.

---

## 2. Lecciones de Hackatones Ganadoras (Platanus Hack Chile & Pairwise Table Judging)

En formatos de **Torneo por Mesas (comparación directa 1 vs 1)** y evaluación con demo pública:
1. **Regla de los 3 segundos:** el juez (o cualquier persona desde redes sociales) debe entender **qué problema resuelve y cuál es el veredicto** en 3 segundos sin leer un párrafo.
2. **Cero relleno, una sola historia imparable:** no demostrar 10 features desconectadas; guiar un arco único de 3 clics:
   - *Clic 1 (`1`)* — **Trampa:** abrir acceso simple empeora Vespucio Troncal (`moved = true`, payback `>60 m`).
   - *Clic 2 (`2`)* — **Valle de la Muerte:** obra diurna sin refuerzo tarda `35,9 meses` en pagarse.
   - *Clic 3 (`3`)* — **Secuencia Óptima NudoCero:** bahía primero (`51,1 s → 15,2 s`), plan de refuerzo (`Payback 0,7 m`), cero spillback y precedente legal real **Walmart DS 133 (UF 98.483)**.
3. **Datos creíbles + prueba en vivo + respaldo offline:** sin inputs de juguete; motor CTM real determinista (`~60 ms`), datos verificados Croma/MOP/MDSF 2026 y fallback instantáneo.
4. **Enfoque negocio y escalabilidad:** cerrar siempre con viabilidad en terreno (incentivos TAG Vespucio Norte + cofinanciamiento Patagónica–Concesión–IMIV).

---

## 3. Reglas UX “Poco pero Preciso” aplicadas en Ola 5
1. **Proporción 68 / 32 a favor del mapa:** header limpio de 1 línea, 0 barras duplicadas.
2. **Un solo gráfico principal visible a la vez:** selector limpio *Secuencia* vs *Payback* (jamás 2 gráficos apilados).
3. **3 pestañas en vez de 4:** `Resumen` · `Secuencia y obra` · `Terreno e IA`.
4. **Divulgación progresiva real:** los controles avanzados (diseño vial, plan de refuerzo, robustez 5 semillas, permisos detallados) viven en acordeones limpios cerrados por defecto — **100% vivos a 1 clic, 0 sobrecarga visual al entrar**.
5. **HUD cartográfico minimalista (estilo Felt):** leyenda única en el mapa base, controles `2D/3D` y `Centrar` solo en el mapa activo, etiquetas discretas sin colisión en `1366×768`.
6. **Card OpenGraph 1200×630** + conexión automática a `https://nudocero-api.vercel.app` para publicación en redes sociales.
