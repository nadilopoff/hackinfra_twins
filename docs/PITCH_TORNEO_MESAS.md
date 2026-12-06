> ⚠️ **OBSOLETO (6-dic, 06:00):** este documento tiene cifras y nombres antiguos. Usar `docs/GUION_DEMO_JUEZ.md`, `docs/CHECKLIST_MESA.md` y la presentación `/nud0/presentacion`.

# nud0 — Guion Oficial Torneo por Mesas (110s · Estructura de 3 Bloques)

> **Evento:** Hack Infra Futuro 2026 · Track 02 (Digital Twins · Sponsor: **Patagónica**)  
> **Estructura oficial del equipo (alineada al 35% de Impacto en la rúbrica):**  
> **1) Problemática Social** → **2) Solución Ingenieril (Demo A · B · C + CTM + Velum 192 comb. + QR Juez)** → **3) Impacto (enfoque principal en Impacto Social + overview breve empresarial/terreno)**.  
> **Lema:** *"No elijas una obra, elige una secuencia."*  
> **Regla Cero Humo (`docs/FRONT_ABC.md`):** Nunca mezclar resultados del modelo con datos duros verificados, nunca presentar CAPEX/refuerzo en grande ni como dato duro, y presentar siempre el monto MDSF 2026 como **valor social del tiempo, no flujo de caja**.

---

## 0. Tabla de Honestidad y Cifras Exactas (Chuleta para la Mesa)

| Cifra exacta | Cómo decirla obligatoriamente | Naturaleza |
| :--- | :--- | :--- |
| **`20 buses/h`** (PB503), **`11 recorridos`**, **Metro L3 a `333 m`** | *"Dato duro verificado de Red Movilidad"* | **Verificado (Croma)** |
| **TAG P8 2026** (`$653 / $1.306 / $1.960`), **VNE vence `2033`**, **MDSF 2026 `$3.338 CLP/h-pax`** (`$12.954/h-camión`) | *"Dato duro oficial MOP / MDSF 2026"* | **Verificado (Croma)** |
| **DS MOP 133 Walmart (`UF 98.483`)**, **DS 270**, **IMIV `60 días`** (DS 30), **Contraloría `OF144352N26`** | *"Precedente legal verificado en bcn.cl / CGR"* | **Verificado (Croma)** |
| **Mall Abierto `US$ 25,2M`** (ene 2026) · **EAE MINVU 2024** | *"Antecedente público verificado"* | **Verificado (Croma)** |
| **`1,2 km` de fila** (`1.196 m`), **`4 min 16 s`** caletera (`256 s`), **`51 s → 20 s`** (Solo Bahía **`51 s → 15 s`**), **`15.700 h-persona/mes`**, **`472.598 → 11.582 h`** (`-98%`), payback **`30m → <1 mes`** (`0,7m`) | *"Según el gemelo CTM, con la misma demanda (`seed #42`)"* | **Resultado modelo CTM** |
| **`$856M CLP/año`** (sobre `15.700 h-persona/mes`) | *"Valor social del tiempo (MDSF 2026: $3.338/h pax), **no flujo de caja**"* | **Valor social, no caja** |
| **CAPEX / costo de refuerzo** | **No poner en grande**; solo si preguntan: *"estimación por validar con Patagónica"* | **Supuesto calibrable** |

---

## 1. Setup Pre-Mesa (15 segundos)

- **Corriendo local en el notebook** (backend FastAPI + front local para latencia ~20 ms, con respaldos precalculados y `demo/screenshots/tour.mp4` como Plan C).
- Pantalla completa (`F11`), zoom `100%`, vista **A · B · C** iniciando en **Acto A (`HOY`)**, volumen `85%`, *No Molestar* activo. Tecla **`G`** disponible para abrir/ocultar `DemoGuideOverlay` al instante.
- **Roles:** **Matías** narra mirando al juez · **Nahum** opera los 3 actos (`A → B → C`), interruptor de refuerzo, QR y Ficha · **Seba** respalda preguntas técnicas CTM/Velum/Croma.

---

## 2. Guion Cronometrado — Fase 1: Torneo por Mesas (110 segundos exactos)

> **Regla Pairwise (Platanus Hack):** Cero presentación de relleno. En el **segundo `0:00`** abrimos directo con el problema real de las personas en la calle.

### BLOQUE 1 · PROBLEMÁTICA SOCIAL `[0:00 – 0:20]` (20s)
- **En pantalla:** **Acto A (`HOY`)** — mapa en fase `base` con la fila roja en la caletera frente a El Cortijo (`1,2 km` / `1.196 m`).
- **Tú dices:**
  > *"En Conchalí, frente al Centro de Empresas El Cortijo y a solo **333 metros de Metro Los Libertadores**, el taco no está en la autopista: está en la puerta.  
  > Es un dato duro de **Red Movilidad**: **20 buses por hora de 11 recorridos** quedan atrapados ahí cada mañana —el propio **MINVU (EAE 2024)** ya advirtió que la carga pesada retrasa al transporte público.  
  > Según nuestro gemelo CTM con la misma demanda, hoy se arman **1,2 kilómetros de fila** y más de **4 minutos de demora** en la caletera, y viene un **Mall Abierto de US$ 25,2 millones**. Si abres un acceso mal diseñado empujas el taco a la autopista; y si construyes sin plan, castigas a vecinos y pasajeros de bus durante **8 meses de faena**."*

### BLOQUE 2 · SOLUCIÓN INGENIERIL `[0:20 – 1:10]` (50s)
- **Acción (Nahum):**
  1. **`[0:20 – 0:36]` Acto B — La Trampa (`Preset 1`) + Interruptor `Sin plan / Con Plan de Refuerzo`:** Mostrar primero la trampa (acceso sin pista de desaceleración → troncal salta `25 s → 290 s`, chip rojo **`¿Movió el taco? SÍ`**), y luego alternar el interruptor de obra (`Sin plan` vs `Con Plan de Refuerzo`: **`472.598 → 11.582 h`**).
  2. **`[0:36 – 0:56]` Acto C — La Decisión + Optimizador 192 combinaciones (Velum):** Mostrar fase `post_construction` (`51 s → 20 s`, **`¿Movió el taco? NO`**) y el barrido del optimizador **Velum** de **192 combinaciones**.
  3. **`[0:56 – 1:10]` QR Juez + Prueba Viva:** Mostrar el **QR reproducible** (hash determinista) y los botones de prueba en vivo (*Quitar pista de desaceleración*, *Obra de día sin plan*, *Mall abierto +25%* y *What-If* Mistral).
- **Tú dices:**
  > *"Para resolverlo sin humo construimos **nud0**: un **gemelo digital CTM determinista** que corre en milisegundos con **exactamente la misma demanda y semilla (`#42`)**, acoplado a un **optimizador con Velum que barre las 192 combinaciones posibles** de diseño y plan de obra.  
  > Mira lo que demuestra en 3 actos:  
  > **En obra (Acto B):** primero, la trampa clásica —un acceso sin pista de desaceleración limpia la caletera, pero tira la fila a Vespucio Troncal (`25` a `290 segundos`) y prende **`¿Movió el taco? SÍ`**. Segundo, lo que nadie mide: construir sin plan destruye **`472.598 horas-persona`** en 8 meses (`30 meses` de payback). Al activar nuestro **Plan de Refuerzo** (faena nocturna, camiones fuera de punta, desvío y semáforos de contingencia), el daño cae a **`11.582 horas`** (**`-98%`**) y el payback baja a **menos de 1 mes (`0,7 meses`)**.  
  > **En la decisión (Acto C):** al barrer las **192 combinaciones**, el optimizador descarta 96 que mueven el taco y revela nuestra tesis: **'No elijas una obra, elige una secuencia.'** Incluso habilitar primero la bahía interna de camiones baja la demora de **`51` a `15 segundos`** sin romper la calle, y el enlace completo con plan deja la red en **`20 segundos`** con **`¿Movió el taco? NO`**.  
  > Y no tienes que creernos: aquí está el **QR del Juez** con el hash reproducible —mismo escenario, mismo resultado— y puedes probar un cambio en vivo ahora mismo."*

### BLOQUE 3 · IMPACTO `[1:10 – 1:50]` (40s — Enfoque Principal: Impacto Social + Overview Breve Empresarial)
- **Acción (Nahum):** Mantener **Acto C** visible (`15.700 h-persona/mes`, `¿Movió el taco? NO`) y abrir brevemente la **Ficha Breve de 1 página** (papel blanco auditable) + opcional **`Veredicto Voz (15s)`** al cerrar.
- **Tú dices:**
  > *"¿Por qué esto importa de verdad? Por el **impacto social directo sobre las personas**:  
  > Según el gemelo CTM con la misma demanda, esta secuencia **devuelve `15.700 horas-persona cada mes`** a trabajadores y vecinos del sector, **recorta en `98%` el daño social durante la construcción** (`472.598` a `11.582 horas`, pasando de `30 meses` a **menos de 1 mes** de retorno vial) y **libera los `20 buses por hora` de Red Movilidad** (11 recorridos) **sin mover el taco a otra calle**.  
  > Valorado con el dato oficial del **MDSF 2026 (`$3.338 pesos por hora-pasajero`)**, eso equivale a **`$856 millones de pesos al año` en valor social del tiempo** —bienestar ciudadano real, no flujo de caja.  
  > Y en lo empresarial es ejecutable: existe el precedente legal real del **Decreto MOP 133** (en `bcn.cl`), donde Walmart financió obras en Autopista Central (`UF 98.483`). La mitigación vial del nuevo **Mall de Patagónica** (IMIV con plazo SEREMITT de 60 días) y la protección del servicio de **Vespucio Norte** (tarifas TAG 2026 verificadas) hacen viable financiarlo en secuencia —con estimaciones de obra listas para validar el lunes con Patagónica.  
  > ¿Qué escenario quieres probar en vivo: **quitar la pista de desaceleración**, **obra de día sin plan** o **Mall abierto +25%**?"*

---

## 3. El Juez Decide — Jugadas Rápidas de 5 Segundos

| Si el juez pide... | Acción inmediata (Nahum) | Qué respondemos (regla cero humo) |
| :--- | :--- | :--- |
| **Quitar pista de desaceleración** | Botón rápido `Quitar pista` | Recalcula en vivo (~20 ms): Vespucio Troncal salta `25 → 290 s`, prende **`¿Movió el taco? SÍ`**, payback `>60 meses (No recupera)`. |
| **Obra de día sin plan** | Botón rápido `Obra de día sin plan` | Muestra el Valle de la Muerte: `472.598 h` perdidas en obra (y `563.569 h` / `35,9m` con 2 pistas), castigando a los 20 buses/h. |
| **Mall abierto +25%** | Botón rápido `Mall abierto +25%` | En `1,25×` según el gemelo CTM: Base explota a `267 s`, sin desaceleración colapsa a `469 s`, solución con refuerzo lo contiene en `207 s` (`¿Movió el taco? NO`). |
| **Escenario libre en español** | Cuadro `What-If` (Mistral) | Traduce la pregunta del juez a JSON estricto → corre el CTM real → nuevo hash reproducible en el QR. |
| **¿De dónde salió el CAPEX?** | Abrir Ficha Breve (bloque estimaciones) | *"Lo marcamos explícitamente como **estimación por validar con Patagónica**; en cambio los 20 buses/h, tarifas TAG 2026, MDSF `$3.338/h` y DS MOP 133 (`UF 98.483`) son datos duros verificados vía Croma."* |

---

## 4. Respuestas a las 7 Preguntas Más Duras del Jurado (Q&A Cero Humo)

1. ***"¿Esto es simulación real o números inventados por una IA?"***  
   > *"Es **100% simulación física determinista (Cell Transmission Model / CTM)** en Python/NumPy sobre grafo real OSM, con autos (`1,0 PCE`), camiones (`2,8 PCE`), **20 buses Red/h** verificados y propagación física de colas (`spillback`). Validamos estabilidad en **5 semillas** y **5 demandas**. **Velum** solo barre las **192 combinaciones** contra el CTM real, **Mistral** traduce el What-If a JSON y **Croma** cosecha fuentes oficiales."*

2. ***"¿Por qué insisten tanto en la diferencia entre valor social y caja?"***  
   > *"Porque en infraestructura pública y urbana mezclar ambos es vender humo. Los **`$856M CLP/año`** salen del precio social oficial **MDSF 2026 (`$3.338 CLP/h-pasajero`)** sobre las **`15.700 h-persona/mes`** del gemelo CTM: es **valor social del tiempo** para la ciudad y los pasajeros de bus, no plata en la caja de Patagónica ni de Vespucio Norte."*

3. ***"¿Y cuánto cuesta construirlo? ¿Ese CAPEX es real?"***  
   > *"Somos totalmente transparentes: los montos de obra civil y refuerzo son **estimaciones por validar con Patagónica** (por eso ni siquiera los ponemos como cifra hero). Lo que sí es dato duro verificado es el precedente legal **DS MOP 133 (bcn.cl)**, donde Walmart pagó **`UF 98.483`** por obras en Autopista Central, demostrando que el mecanismo de financiamiento privado + mitigación IMIV existe en Chile."*

4. ***"Si mueven 35% de camiones fuera de punta en obra, ¿no están haciendo trampa con la demanda?"***  
   > *"La demanda diaria total de El Cortijo es **exactamente la misma** (`2.400 autos/h`, `380 camiones/h` en Base vs Post-Obra). Solo durante los 8 meses de faena modelamos ventanas tempranas coordinadas con bodegas. Y además, el barrido de **192 combinaciones** mostró que habilitar **Solo la Bahía Interna** ya baja la demora de **`51` a `15 s`** con **`0%`** de desplazamiento de camiones."*

5. ***"Un convenio MOP tarda años (ustedes citan Walmart). ¿De qué sirve optimizar 8 meses de obra?"***  
   > *"Precisamente por eso nuestro lema es **'No elijas una obra, elige una secuencia.'** El precedente **DS MOP 133** tomó ~5 años (2015–2020), mientras un **IMIV** tiene plazo SEREMITT de **60 días** (DS 30) y **Contraloría `OF144352N26`** aclara que modificar concesión no requiere consulta ciudadana obligatoria. La secuencia permite aliviar hoy con la bahía interna y ejecutar la obra definitiva sin destruir **`472.598 horas-persona`** en faena (`-98%`, payback `<1 mes`)."*

6. ***"¿Por qué Vespucio Norte aprobaría o acompañaría esto?"***  
   > *"Con tarifas TAG 2026 verificadas (P8 `$653 / $1.306 / $1.960`) y concesión vigente hasta **2033**, el incentivo crítico de Vespucio Norte es proteger su nivel de servicio y no comerse un derrame en troncal (`25 → 290 s` en el Preset 1). nud0 entrega evidencia reproducible con hash y QR de que la solución elegida marca **`¿Movió el taco? NO`**."*

7. ***"¿Esto solo sirve para El Cortijo o escala a otras comunas y ciudades?"***  
   > *"El motor CTM, el optimizador de **192 combinaciones (Velum)**, el **QR reproducible** y el cosechador **Croma** son completamente agnósticos al lugar: cargas cualquier grafo OSM + demanda + precios MDSF 2026 y en segundos evalúas el impacto social real de cualquier acceso, obra pública o corredor de buses en Chile."*
