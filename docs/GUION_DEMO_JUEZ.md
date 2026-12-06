# nud0 · Guion de mesa para el juez (3 minutos)

> **«No elijas una obra, elige una secuencia.»**
> Orden: primero la solución de ingeniería, después la social. El juez decide en su celular.

> **Orden oficial:** los 3 min abren con `https://nudocero.vercel.app/nud0/presentacion?escenario` (portada 10 s · problema 15 ·
> hoy vs nud0 15 · trampa y obra 25). En «Demo en vivo» (70 s) se cambia a la pestaña del gemelo y se sigue desde el Acto A
> de este guion. Luego se vuelve a «Por qué es complejo» (30 s). Los tiempos [m:ss] de abajo son de referencia dentro de esa sección.

**Cifras:** todas salen de la API de `feat/backend-sim` (commit 7764421, semilla 42) o de sus JSON:
- `POST /api/simulate/compare` con el preset 3 (`preset3_nudocero_refuerzo`); la trampa de la troncal sale del preset 1.
- El optimizador: `backend/data/cache/optimize_table.json` con `pick()`.
- `GET /api/sector`, `POST /api/sequence`, `GET /api/sensitivity` y `assumptions.costRanges`.

**Si cambia el motor, hay que volver a sacar las cifras. No se dicen de memoria.**

---

## 0. Antes de que llegue el juez (checklist de 30 s)

- [ ] Pestaña 1: presentación `?escenario` en pantalla completa; pestaña 2: gemelo `https://nudocero.vercel.app` en **A · Hoy**.
- [ ] `https://nudocero-api.vercel.app/api/health` responde. `/api/whatsapp/info` dice `enabled: true` y muestra el número de Kapso.
- [ ] Volumen arriba: la voz de Velum sale por ElevenLabs y, si falla, por la voz del navegador en `es-CL`.
- [ ] Celular de respaldo del equipo con `/juez` abierto, por si el juez no quiere sacar el suyo.

---

## 1. Guion cronometrado

### Apertura `[0:00 – 0:15]`

> «Esto es **nud0**, un gemelo digital del nudo Vespucio Norte con El Cortijo, en Conchalí. El reto pregunta si un acceso
> nuevo desde Vespucio alivia el nudo o traslada la fila. Le respondemos con un modelo de tránsito, no con una opinión.»

### Acto A · Hoy `[0:15 – 0:45]` (ingeniería)

**Pantalla:** paso A, mapa del nudo con la fila en rojo sobre la caletera.

> «Hoy, en hora punta, la fila para entrar a El Cortijo llega a **1,1 km** y se come la caletera. Cada auto pierde
> **3 minutos 53 segundos** solo en ese tramo, y la red completa promedia **49 segundos** de demora por vehículo.»
>
> «La respuesta obvia es hacer un acceso directo desde la troncal. Pero si se hace sin pista de desaceleración, el
> frenazo pasa a la autopista: la troncal sube de **25 a 290 segundos** por vehículo. La caletera queda libre y el taco se
> muda a Vespucio. Eso es exactamente lo que el reto pide evitar.»

*(Si el juez quiere verlo: celular → «Acceso sin pista de desaceleración». Esa cifra es del preset 1.)*

### Acto B · La obra `[0:45 – 1:10]` (ingeniería)

**Pantalla:** paso B, obra con Plan de Refuerzo, comparada con la obra sin plan.

> «Hacer bien el acceso también cuesta mientras se construye. Si la obra se hace de día y sin plan, la gente pierde
> **481.796 horas** en el período de obra y recuperarlas toma **33 meses** después de terminada.»
>
> «Con el **Plan de Refuerzo** de nud0 (faena pesada de noche, 35% de los camiones fuera de punta, un desvío temporal
> y semáforos de contingencia) la pérdida baja a **12.096 horas** y se recupera en **menos de un mes**.»

### Acto C · nud0 terminado `[1:10 – 1:25]` (ingeniería)

**Pantalla:** paso C, mapas antes y después.

> «Con la obra terminada (acceso, pista de desaceleración, bahía de camiones y semáforos adaptativos), la demora media de
> la red baja de **49 a 20 segundos** y el gemelo confirma que **no mueve el taco a otra calle**.»

### El momento del juez · QR `[1:25 – 2:15]`

> «Ahora decida usted. Escanee el QR.»

1. El juez escanea el QR, o escribe el código de 6 letras, en `/juez`.
2. Elige **qué le importa más**: *Menos taco*, *Menos plata* o *Menos molestia en la obra*. Opcionalmente activa
   «Quiero el acceso directo desde Vespucio» o «Con el mall abierto». También puede escribirlo con sus palabras
   («me importa más el taco que la plata»).
3. Aprieta **APLICAR**.
4. **Suspenso (unos 3 s) en la pantalla grande:** se revelan las **192 combinaciones** ya evaluadas en el gemelo, y
   **96 quedan en rojo porque mueven el taco**.
   > «Cada cuadrito es una combinación simulada con la misma demanda. La mitad traslada la fila a otra calle y se descarta sola.»
5. **Zoom a El Cortijo:** banner antes y después, y el panel grande con la combinación ganadora.
6. **Voz:** Velum redacta una frase solo con las cifras del gemelo y ElevenLabs la lee con voz chilena. Ejemplo real del
   caché para *Menos taco* sin condiciones:
   > «Gana la opción sin acceso directo y con bahía de camiones: baja el taco 69% frente a 60%, no tiene obra vial y cuesta
   > 260 millones, no 2.687. La alternativa da acceso directo, pero empeora 18% durante la obra, mejora menos y sale más cara.»

   El texto puede variar, pero las cifras no: si Velum inventa una cifra o se demora más de 6 s, sale la plantilla determinista.

**Qué va a pasar según lo que elija** (`pick()` sobre `optimize_table.json`, demanda de hoy):

| Elige | Gana | Demora de la red | Demora en obra | Costo estimado |
| --- | --- | ---: | ---: | ---: |
| Cualquier prioridad, **sin** exigir acceso | Bahía de camiones sola, sin obra vial | **−69%** | sin obra vial | 260 MM CLP |
| *Menos taco* o *Menos molestia* **con** acceso | Acceso + pista + bahía, con Plan de Refuerzo | −60% | **+18%** | ≈ 2.687 MM CLP (por validar) |
| *Menos plata* **con** acceso | Acceso + pista + bahía, **sin** refuerzo | −60% | **+271%** | ≈ 2.530 MM CLP (por validar) |

> Remate: «Fíjese en que la combinación más barata con acceso es la que más castiga a la gente durante la obra: +271%.
> Ahorrarse el plan de refuerzo sale caro.»

Con el mall abierto (+25% de autos) la bahía sigue ganando con −25%. Con acceso, la versión con refuerzo da −22% en la red y
**−10%** durante la obra.

### «¿Y para la gente?» `[2:15 – 2:40]` (social)

El juez aprieta **«¿Y para la gente?»** en su celular.

> «Con nud0, la gente ahorra **14.600 horas-persona al mes**. Según el gemelo, en valor social (tiempo de
> pasajeros a $3.338/h y de la carga, MDSF 2026, más un supuesto de combustible) son unos **797 millones de pesos al año**:
> no es plata que alguien recibe.»
>
> «En la caletera frente a El Cortijo pasan **20 buses por hora** en punta (Red Movilidad, paradero PB503). Hoy quedan
> atrapados en esa fila.»
>
> «Y esto se va a poner peor: Patagónica proyecta un mall abierto en el frontis. Si suma 25% de autos con la red de hoy,
> la demora pasa de **49 a 265 segundos** y la fila de **1,1 a 2,9 km**. Por eso conviene decidir ahora y en secuencia:
> la **bahía primero** rinde desde el **mes 3**; hacer todo junto recién desde el **mes 11**.»

### Cierre · WhatsApp `[2:40 – 3:00]`

> «Llévese la decisión.»

El juez toca **«Recibe la ficha en tu WhatsApp»**. Se abre WhatsApp con el texto **`nud0 CÓDIGO`** (el código de su sesión),
lo envía y Kapso le responde con la ficha: la decisión y sus cifras. El webhook está firmado y no guardamos su número.
Desde ahí puede reenviarla al encargado de la obra.

> «No elijas una obra, elige una secuencia. Gracias.»

---

## 2. Cómo decir cada cifra sin vender humo

| Cifra | Dila así | No digas |
| --- | --- | --- |
| Fila de 1,1 km; 3 min 53 s; red de 49 s | «En el gemelo, con nuestra demanda de punta…» | «Medimos en terreno…» (no hay aforos propios; la demanda es un supuesto de orden de magnitud) |
| Troncal de 25 a 290 s | «Si el acceso no tiene pista de desaceleración, el modelo predice…» | «El acceso colapsa Vespucio» como hecho observado |
| 481.796 → 12.096 horas-persona | «Horas-persona perdidas durante el período de obra, estimadas por el gemelo» | «Ahorramos 470 mil horas» como si ya hubiera pasado |
| Payback de 33 meses contra menos de 1 | «Meses para recuperar las horas perdidas en la obra» | «Retorno de la inversión» (no es payback financiero del capex) |
| Red de 49 a 20 s | «Demora media de la red simulada, misma demanda, después de la obra» | «Se acaba el taco» (la troncal sube 30% y queda bajo el umbral de riesgo) |
| −69% con la bahía | «La mejor de 192 combinaciones para ese objetivo» | «La solución definitiva» |
| 192 y 96 | «Evaluadas en el gemelo; 96 se descartan porque mueven el taco» | «Probamos todas las opciones posibles» |
| 14.600 h‑p/mes y 797 MM CLP/año | «Valor social del tiempo con el precio MDSF 2026» | «Plata que gana alguien» (es valor social, no caja) |
| 20 buses/h | «Salidas programadas en el paradero PB503 (Red Movilidad)» | «20 buses llenos» (la ocupación por bus es un supuesto) |
| Mall: 49 → 265 s; 1,1 → 2,9 km | «Si el mall suma 25% de autos (supuesto: no hay IMIV público)» | «El mall va a generar…» como dato |
| Costos (tabla 4) | «Rango con fuentes públicas, por validar con Patagónica» | Un número único como si fuera presupuesto |
| Bahía primero: mes 3; todo junto: mes 11 | «Primer mes en que la secuencia acumula más ahorro que pérdida» | «Se paga en 3 meses» (no es plata) |

---

## 3. Las 6 preguntas difíciles (respuesta corta y honesta)

**1. ¿Está calibrado?**
> «La autopista sí está contrastada con datos públicos. El acceso de El Cortijo todavía no, porque no hay datos públicos.
> - **Pórticos del MOP frente a El Cortijo:** P10 (hacia el oriente) registra 61.799 vehículos al día y P11 (hacia el poniente)
>   55.740 (agosto 2026). El gemelo pone unos 4.100 veh/h en la punta: no exagera la autopista, queda conservador.
> - **La saturación está donde el MOP la cobra:** P10 tiene tarifa de saturación de 8 a 9 en días hábiles; P11 no.
>   El gemelo forma la cola justo hacia el oriente y no forma cola hacia el poniente.
> - **Camiones:** usamos 12 % de pesados en la autopista y la concesionaria reporta entre 12,0 y 13,1 % (2022–2026).
> - **Límite conocido:** el modelo subcarga la Ruta 5 / Autopista Central frente al modelo ESTRAUS de SECTRA (más de 4.500
>   veq/h). Eso lo hace conservador respecto del efecto sobre la autopista.
> - **Sin dato público:** los camiones que llegan a El Cortijo, la caletera y la capacidad de la portería, que es el supuesto
>   del que más depende la bahía. **El primer dato que le pediríamos a Patagónica es el registro horario de portería.**
> - El veredicto es estable en 5 semillas y 5 niveles de demanda. Todo está en `docs/CALIBRACION.md`.»

**2. ¿Por qué gana la bahía, si el reto pregunta por el acceso?**
> «Porque el problema de hoy es la fila de camiones esperando entrar al predio, no la capacidad de Vespucio. Un patio de
> pre-acumulación adentro de El Cortijo saca esa fila de la caletera sin cerrar una sola pista: −69% de demora, unos 260
> millones y ninguna obra vial. El acceso igual sirve, con pista de desaceleración y Plan de Refuerzo, cuando crezca la
> demanda (−60%). Por eso la recomendación es una secuencia: bahía primero, acceso después.»

**3. ¿De dónde salen los costos?**
> «De obras parecidas, públicas y con link, buscadas con Croma:
> - Licitaciones adjudicadas en Mercado Público: 4 semaforizaciones y una pista de desaceleración.
> - MOP: terceras pistas de General Velásquez y un estacionamiento de camiones.
> - Precios unitarios del SERVIU.
> - Decretos MOP en Ley Chile.
>
> Con eso damos rangos, no un presupuesto. El techo del acceso (1.850 millones) todavía es estimación del equipo. Está todo
> en `docs/COSTOS_REFERENCIA.md`.»

**4. ¿Qué es El Cortijo?**
> «Es el parque industrial y Centro Empresarial El Cortijo, en Av. Américo Vespucio 2680, Conchalí, de Patagónica: bodegas,
> oficinas y centros de distribución con calles internas privadas. El gemelo modela sus accesos desde la caletera de Vespucio
> Norte, que es donde se forma la fila. El sitio (elcortijo.cl) y OpenStreetMap son las fuentes del polígono.»

**5. ¿Qué tan real es el mall?**
> «El proyecto existe: la prensa (Diario Financiero, ADN, enero de 2026) informa US$ 25,2 millones para un mall abierto en el
> frontis, ingresado a la Municipalidad de Conchalí y a la espera del permiso de obras. El 25% de autos extra es nuestro
> supuesto, porque no hay un IMIV público. Lo mostramos como escenario de estrés, no como pronóstico.»

**6. ¿Cuál es el modelo de negocio?** (15 s; es hipótesis, no validada)
> «Lo paga quien hoy arriesga el error: el desarrollador que debe mitigar y la concesionaria que protege su nivel de
> servicio. Por nudo o por suscripción: el desarrollador compra la ficha antes de encargar el IMIV, la concesionaria se
> suscribe para evaluar obras y desvíos. El precio lo validaríamos con Patagónica, nuestro primer cliente natural.»
>
> Si preguntan más: las consultoras podrían licenciarla como primera respuesta antes de la microsimulación, y los
> municipios y el MOP la tendrían gratis o a bajo costo para revisar IMIV. No damos precios ni tamaño de mercado:
> no los tenemos validados. Detalle en la sección «Cómo se sostiene» de `/nud0/presentacion`.

---

## 4. Costos con fuente (para responder, no para el pitch)

| Intervención | Rango (MM CLP, UF del 06‑12‑2026) | Base |
| --- | --- | --- |
| Acceso directo | 738 – 1.850 | Piso: rampa a nivel de 506 m × UF 33.034 por pista‑km (terceras pistas MOP 2024) + 6,6% de ingeniería. Techo: estimación del equipo. Con estructura, sería un enlace de UF 322 mil a 1,22 millones |
| Pista de desaceleración | 200 – 420 | Pirque 2026 (Mercado Público, $199 millones, vía local). 420 equivale a unos 307 m de pista de autopista |
| Semáforos adaptativos (2 intersecciones) | 124 – 255 | 4 semaforizaciones adjudicadas 2024–2026. El extra adaptativo no tiene fuente |
| Bahía de camiones | 260 (estimación) | Equivale a unos 2.645 m² de patio de hormigón (SERVIU 2025) o a 4,4 camiones al costo del estacionamiento MOP de Cuya |
| Faena nocturna | +10% a +25% de la obra nocturna | Illinois DOT. En Chile no hay recargo legal nocturno |

---

## 5. Si falla la red

**Plan B: sin wifi de la sede, pero con datos móviles.**
- El QR necesita internet: la sesión vive en `nudocero-api.vercel.app` y el celular del juez no ve el notebook.
- Conectar el notebook al hotspot de un celular del equipo y recargar. El juez usa sus propios datos para `/juez`.
- Si el juez no tiene señal, que use el celular de respaldo del equipo (ver checklist).
- Si WhatsApp o Kapso no responden, el mismo botón tiene «compartir por WhatsApp» sin Kapso, con el resumen escrito.
  Si tampoco, mostrar la Ficha Breve en pantalla (botón Ficha / PDF).

**Plan C: sin internet.**
- Correr local: backend en `uvicorn backend.app.main:app --port 8000` y front en `localhost:3000`. El front cae solo a
  `MOTOR LOCAL DEMO` si no encuentra la API.
- No hay QR. El juez decide en el mismo notebook con los controles del gemelo (presets, optimizador → «Aplicar» o
  «Prueba rápida»). `/juez` no funciona sin internet.
- Último recurso: el front de respaldo `demo/` (rama `feat/demo-fallback`) funciona sin backend ni internet, con
  `?tour=1&proyector=1` (tour de 6 pasos con ← →).
- Si tampoco funciona, mostrar el video `demo/screenshots/tour.mp4` (1:47).
- Los mocks de `demo/public/mock/` ya están actualizados a las cifras de este guion (demora base 49 s). Si el motor cambia,
  volver a copiarlos desde `public/mock/` y `backend/data/cache/`.
