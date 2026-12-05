# Guía Operativa — Integrante 3 (Terreno, Negocio, Perks, QA & Pitch)

> **Proyecto:** NudoCero · Hack Infra Futuro 2026 (Track 02 Patagónica — El Cortijo / Vespucio Norte)  
> **Cómo usar este documento:** Todo está escrito sin jerga técnica y listo para copiar y pegar directo en Slack (`#general`, `#keys-y-perks` y `#terreno-y-pitch`).

---

## 0. Mensaje de Arranque (Copiar y pegar en Slack `#general`)

```text
¡Equipo! Ya tengo mi hoja de ruta para las próximas 24h en NudoCero:
1. Primeros 45 min: Canjeo los 6 perks del evento y subo las claves a #keys-y-perks para que Seba y Nahum conecten todo.
2. En el salón (Sábado): Entrevisto a mentores de Patagónica (El Cortijo) y de movilidad/concesiones para validar costos, permisos y dolores reales.
3. Noche / Mañana temprano: Actualizo la tabla de costos/TAG/obras reales en #terreno-y-pitch y pulo los textos ejecutivos.
4. Domingo 09:00 AM (Freeze): Hago el QA "Juez Escéptico" (incluyendo prueba sin WiFi y PDF impreso) y ensayamos el pitch de 110 segundos para el Torneo por Mesas.
```

---

## 1. Misión Urgente (Primeros 45 min): Canje de los 6 Perks

Mientras Seba y Nahum arman el motor y el mapa, tu primera victoria es activar los **6 beneficios oficiales de la hackathon** y dejar las claves en el canal privado `#keys-y-perks`.

> **Regla de seguridad:** Las claves (API Keys) se pegan **SOLO** en `#keys-y-perks`. Nunca en canales públicos, ni en documentos compartidos externos, ni en GitHub.

### Paso a paso de cada perk

| # | Herramienta | Qué hace en NudoCero (en simple) | Qué tienes que hacer para canjearla | Nombre del dato que esperan Seba y Nahum |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Velum Labs** *(tokens ilimitados 24h)* | Es el "piloto automático" que prueba decenas de combinaciones de obra y elige la mejor sin mover el taco. | Entrar al link/código de Velum entregado por la organización → crear cuenta → ir a *API Keys* → generar una nueva clave y copiar también la URL base si la muestran. | `VELUM_API_KEY` y `VELUM_BASE_URL` |
| **2** | **Croma** *(20K créditos datos públicos)* | Busca normativa chilena real (Ley de Concesiones, IMIV, Contraloría) para respaldar nuestros permisos. | Canjear cupón de la hackathon en la plataforma Croma → sección *API / Developer* → crear API Key. | `CROMA_API_KEY` |
| **3** | **Firecrawl** *(5K créditos)* | Lee páginas oficiales de Chile (`transporteinforma.cl`, `vespucionorte.cl`, `red.cl`) para traer obras vigentes y tarifas TAG reales. | Entrar a firecrawl.dev → canjear código del evento en *Billing / Credits* → copiar la clave en *API Keys*. | `FIRECRAWL_API_KEY` |
| **4** | **Mistral AI** *($40 USD créditos)* | Entiende preguntas en español del jurado ("¿qué pasa si la obra dura 6 meses de noche?") y redacta la Ficha Breve ejecutiva. | Entrar a `console.mistral.ai` → aplicar código promocional en *Billing* → ir a *API Keys* → crear nueva clave. | `MISTRAL_API_KEY` |
| **5** | **ElevenLabs** *(131K caracteres)* | Genera la voz ejecutiva de 15 segundos que narra el veredicto en vivo frente al jurado. | Entrar a `elevenlabs.io` → canjear cupón de la hackathon → ir a *Profile / API Keys* → crear clave (permisos de *Text-to-Speech*). | `ELEVENLABS_API_KEY` |
| **6** | **Wispr Flow** *(3 meses Pro)* | App para dictar con tu voz en vez de escribir a mano. Ideal para tomar notas rápidas de mentores y redactar el pitch. | Instalar en tu notebook o celular con el cupón del evento. Esta es para tu uso personal y del equipo; **no necesita API Key**. | *(No requiere clave)* |

### Plantilla lista para pegar en Slack `#keys-y-perks`

```text
Claves de Perks listas para .env (NO compartir fuera de este canal):

VELUM_API_KEY=pegar_aqui
VELUM_BASE_URL=pegar_aqui_si_aplica
CROMA_API_KEY=pegar_aqui
FIRECRAWL_API_KEY=pegar_aqui
MISTRAL_API_KEY=pegar_aqui
ELEVENLABS_API_KEY=pegar_aqui

Wispr Flow: activado en mi equipo para notas y redacción rápida.
Estado: [6/6 listas | faltan X por aprobación del stand]
```

---

## 2. Misión en Terreno (Salón): Preguntas Exactas para Mentores

Objetivo: Conseguir **2 o 3 frases reales y datos validados** del sponsor (**Patagónica**) y de mentores de transporte/infraestructura. Citar una validación real del salón frente al jurado suma puntos gigantes en **Impacto (35%)**.

### Cómo abrir la conversación (15 segundos)
> *"Hola, somos NudoCero del Track 02. Estamos construyendo un gemelo digital del nudo El Cortijo con Vespucio Norte. Además de probar si un nuevo acceso alivia el cruce o mueve el taco a la autopista, modelamos qué pasa **durante los meses de construcción** y cómo un Plan de Refuerzo acorta el retorno vial. ¿Te puedo hacer 4 preguntas rápidas para aterrizarlo a la realidad de terreno?"*

### Bloque A — Preguntas exactas para Mentores de Patagónica (El Cortijo)

1. **El dolor diario real:** *"Hoy en el Centro de Empresas El Cortijo, ¿en qué horario exacto y en qué punto se arma la peor fila: entrando desde la caletera de Vespucio Norte, saliendo hacia Ruta 5, o en la puerta de camiones?"*
2. **Camiones vs. Autos y expansión comercial:** *"Con la mezcla actual de bodegas/camiones pesados y la expansión comercial que proyectan (tipo mall abierto), ¿qué porcentaje aproximado de la carga pesada creen que podría aceptar ventanas de ingreso fuera de hora punta (por ejemplo 05:30–07:00 AM) si se coordina con los arrendatarios?"*
3. **El miedo a la obra:** *"Si mañana se aprueba una obra de acceso de 7 a 9 meses, ¿qué les preocupa más: el costo de la obra civil o la pérdida de operación y reclamos de clientes/vecinos mientras están cerradas las pistas?"*
4. **Relación con la concesionaria:** *"Cuando han conversado mejoras de acceso con Vespucio Norte o el MOP, ¿dónde se tranca más la conversación: en la aprobación técnica (que no frene la autopista), en los permisos (IMIV / DS 900) o en quién financia qué porcentaje?"*
5. **La prueba de oro para el lunes:** *"Si el lunes tuvieras que llevar una ficha de una página a directorio o a una reunión con Vespucio Norte/MOP, ¿qué número o gráfico te haría decir 'esto sí nos destraba la conversación'?"*

### Bloque B — Preguntas exactas para Mentores de Movilidad / Concesiones / MOP / UOCT

1. **Trampa del derrame (Spillback):** *"En un enlace sobre Vespucio Norte cerca de Nudo Quilicura, ¿cuál es el error de diseño típico que alivia el acceso privado pero termina generando frenazos y colas hacia la autopista troncal?"*
2. **Viabilidad del Plan de Refuerzo en Obra:** *"Para una obra en caletera/acceso de Vespucio Norte en Conchalí, ¿ven realista combinar faena pesada nocturna + desvío señalizado + ajuste semafórico temporal UOCT + desplazamiento de 35% de camiones fuera de punta?"*
3. **Incentivo de la Concesionaria:** *"¿Qué argumento económico pesa más para que una concesionaria urbana (como Vespucio Norte) cofinancie o agilice un acceso: mayor flujo pagado en pórticos TAG o evitar caídas de velocidad / incumplimiento de niveles de servicio en punta?"*
4. **Ojo de jurado escéptico:** *"Cuando evalúas una demo de tráfico en una hackathon, ¿qué detalle técnico te hace sospechar que es humo y qué evidencia te convence de que la simulación es seria?"*

### Plantilla para volcar insights en Slack `#terreno-y-pitch`

```text
INSIGHTS DE SALÓN — Mentor: [Nombre / Cargo / Organización]
• Dolor principal confirmado: ...
• Dato o cifra real que nos dio: ...
• Ajuste recomendado a nuestra tabla de costos/permisos: ...
• Frase textual potente para citar en el pitch: "..."
```

---

## 3. Tabla Editable de Costos, Tarifas TAG, Permisos y Obras Reales

Estos son los **valores base** que ya tiene cargados NudoCero. Si un mentor o un sitio oficial te da un número mejor, edita la columna **"Valor actualizado"** y avisa en `#terreno-y-pitch` para que Seba y Nahum lo ajusten si corresponde.

### 3.1 Costos Estimados de Obra Civil (CAPEX) y Plan de Refuerzo

| Ítem | Valor base cargado en NudoCero | Valor actualizado (editar) | Fuente / Validación |
| :--- | :---: | :---: | :--- |
| Ingeniería de detalle, demarcación y señalética base | `$180M CLP` | | Estimación base urbana RM |
| Ramal de acceso directo Vespucio Norte → El Cortijo | `$1.150M CLP` | | Referencia enlace urbano menor MOP |
| Pista de desaceleración dedicada en Vespucio Norte | `$460M CLP` | | Referencia ampliación pista concesionada |
| Semáforos adaptativos (controladores integrados UOCT) | `$145M CLP` | | Referencia cruce semaforizado UOCT |
| Bahía interna de pre-acumulación de camiones (El Cortijo) | `$290M CLP` | | Obra vial interna logística |
| **Total CAPEX solución completa** | **`$2.225M CLP`** | | Suma de los 5 ítems anteriores |
| Plan Refuerzo — Base gestión de tránsito y difusión | `$25M CLP` | | Base operativa |
| Plan Refuerzo — Sobrecosto faena nocturna | `$14M CLP / mes` | | Turnos noche + iluminación/seguridad |
| Plan Refuerzo — Incentivo/gestión slots camiones fuera punta | `~$3,2M CLP / cada 10% / mes` | | Coordinación operadores logísticos |
| Plan Refuerzo — Habilitación desvío temporal (Av. El Cortijo Sur) | `$55M CLP` | | Bacheo, señalización, bandereros |
| Plan Refuerzo — Semaforización de contingencia UOCT | `$38M CLP` | | Programación temporal de planes |
| **Total Plan de Refuerzo (7 meses · 35% camiones)** | **`~$294M CLP`** | | ~13% del CAPEX, recorta Payback a <3 meses |
| Valor social del tiempo (monetización ahorro horario) | `$7.200 CLP / hora-persona` | | Referencia MDS Chile (~USD 6–9/h) |

### 3.2 Tarifas TAG Reales — Autopista Vespucio Norte (`vespucionorte.cl`)

| Pórtico cercano a El Cortijo | Tarifa Base Fuera Punta (TBFP) | Tarifa Base Punta (TBP) | Tarifa Saturación (TS) | Valor verificado hoy (editar) |
| :--- | :---: | :---: | :---: | :---: |
| **P8 · Ruta 5 Norte – Condell** *(clave El Cortijo)* | `$653` | `$1.306` | `$1.959` | |
| **P13 · Recoleta – Pedro Fontova** | `$412` | `$824` | `$1.236` | |
| **P15 · El Salto – Recoleta** | `$141` | `$281` | `$422` | |

### 3.3 Permisos Clave en Terreno (Chile)

| Etapa | Permiso | Autoridad responsable | Marco legal real | Plazo estimado | Validado (editar) |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **Faena** | Ocupación de Calzada y Plan de Desvíos | Municipalidad de Conchalí · SEREMI Transportes RM | Ley de Tránsito (DFL 1) Arts. 96–101 · Manual Señalización Cap. 5 | 1 – 2 meses | |
| **Faena** | Programación Semafórica de Contingencia | UOCT | Protocolo integración controladores SCATS/UOCT | 1 – 3 meses | |
| **Operación** | Informe de Mitigación de Impacto Vial (IMIV) | SEIM · SEREMI TT RM | Ley 20.958 (Aportes al Espacio Público) · DS 30/2017 MTT | 6 – 10 meses | |
| **Operación** | Convenio Ad-Referéndum Conexión a Faja Concesionada | Dirección General de Concesiones (MOP) · Vespucio Norte | DS 900/1996 MOP (Arts. 19–20) · Dictámenes CGR | 12 – 18 meses | |

### 3.4 Obras Viales Vigentes Zona Norte (`transporteinforma.cl` / `mop.gob.cl` / `red.cl`)

| Obra vigente detectada | Ubicación | Efecto real en nuestro nudo | Vigente hoy (Sí/No + notas) |
| :--- | :--- | :--- | :--- |
| Modificación Nudo Quilicura / Túnel Lo Ruiz | Enlace Ruta 5 Norte × Américo Vespucio | Angostamientos intermitentes en lazos poniente (~-12% capacidad punta) | |
| Mantención de calzada y señalización Zona Norte | Caletera Vespucio entre Ruta 5 e Independencia | Reducción puntual pista derecha diurna, fricción con paraderos | |
| Desvíos preventivos buses Red Movilidad | Eje Av. Independencia / Metro Los Libertadores (L3) | Mayor presión de buses articulados compartiendo caletera con camiones | |

---

## 4. Checklist de QA "Juez Escéptico" (Domingo 09:00 AM — Obligatorio)

Ponte en los zapatos del jurado más duro y exigente. **No aprobamos la demo hasta que TODOS los casilleros estén en verde.** Si algo falla, anótalo en `#general` con foto/captura inmediata.

### Bloque 1 — Reproducibilidad y "Misma Demanda" (Mandato del Brief)
- [ ] Al abrir la app, arriba se ve visible el número de semilla (`SEED #42`) y un código verificable (`NC-...`).
- [ ] Al cambiar entre **Preset 1**, **Preset 2** y **Preset 3**, la barra inferior dice exactamente la **MISMA DEMANDA** (`2450 autos/h · 390 camiones/h`).
- [ ] Si vuelves a hacer clic en el mismo preset dos veces, los 4 números principales (**Demora Promedio**, **Fila Máxima**, **Viajes Completados**, **Viajes Pendientes**) salen **idénticos** (no cambian al azar).

### Bloque 2 — Los 3 Presets de 1 Clic (La Historia Ganadora)
- [ ] **Preset 1 (Rojo — Trampa Clásica: Acceso Directo Simple):**
  - El mapa dividido muestra Base vs. Post-Obra moviéndose en sincronía.
  - En la pestaña **Anti-Spillback**, aparece el banner **ROJO**: `¿Movió el taco a otra calle? SÍ · DERRAME DETECTADO`.
  - Se ve claramente que *Acceso El Cortijo* mejora (verde), pero *Vespucio Norte Troncal* y *Enlace Ruta 5* empeoran (rojo).
- [ ] **Preset 2 (Ámbar — Valle de la Muerte: Sin Plan en Obra):**
  - Cambia automáticamente a la pestaña **Obra & Payback** y fase **En Obra (Sin Refuerzo)**.
  - El gráfico **Valle de la Muerte** muestra claramente la caída profunda en horas perdidas durante los 9 meses de obra (línea roja) y un Payback alto.
- [ ] **Preset 3 (Verde — Óptimo NudoCero: Acceso + Pista + Plan Refuerzo):**
  - En fase **En Obra (Con Refuerzo)** la congestión en faena está contenida.
  - Al hacer clic en la fase **Post-Obra**, el banner se pone **VERDE**: `NO · CERO SPILLBACK` y los 4 corredores mejoran o quedan estables.
  - El **Payback con Refuerzo** baja drásticamente (menos de 3 meses).

### Bloque 3 — Interacción en Vivo (Cuando el Juez Pide "Mueve Eso")
- [ ] Al arrastrar o hacer zoom en el mapa izquierdo (Base), el mapa derecho (Propuesta) **se mueve exactamente igual** (cámara sincronizada).
- [ ] El botón **Play / Pausa**, el selector de velocidad (`1x / 2x / 5x`) y la barra de hora (`07:30 AM – 08:30 AM`) responden sin trabarse.
- [ ] En **Anti-Spillback**, activar el checkbox `Simular demanda futura (+25% Mall Abierto Patagónica)` recalcula en menos de 1 segundo y actualiza la demanda mostrada.
- [ ] En **Obra & Payback**, mover el slider `Camiones Fuera Punta` (de 0% a 50%) cambia inmediatamente la curva del gráfico y el Payback.
- [ ] En **En Terreno**, se ven la barra de cofinanciamiento (Patagónica / Vespucio Norte / IMIV), las tarifas TAG reales, los 4 permisos con cita legal y las obras Zona Norte.
- [ ] En **IA Copilot**, probar un chip de **What-If** (ej. *"Quita la pista de desaceleración"*) → el simulador recalcula y detecta spillback. Probar el botón **Buscar Óptimo Anti-Spillback & Obra** → muestra la tabla de alternativas y el botón `Aplicar` funciona.

### Bloque 4 — Voz, Ficha Breve y Prueba Sin WiFi (Cero Humo en Mesa)
- [ ] **Botón `Veredicto Voz (15s)`:** suena claro, sin cortes, y el botón `Detener Voz` lo calla al instante. *(Probar con el volumen del notebook al 85% con ruido de ambiente).*
- [ ] **Botón `Ficha Breve` → `Imprimir / PDF`:**
  - En la vista previa de impresión, el fondo es **blanco limpio** (no sale una hoja negra gigante).
  - Todo el texto, la tabla de las 4 fases, el veredicto Anti-Spillback, los costos y los permisos se leen con **alto contraste** y sin cortes raros.
  - No aparecen botones ni barras del dashboard detrás.
- [ ] **Prueba "Apagón de WiFi" (CRÍTICA):**
  - Desconectar el WiFi del computador durante 60 segundos.
  - Hacer clic en los 3 presets, abrir la Ficha Breve y apretar Veredicto Voz.
  - **Resultado esperado:** Todo sigue funcionando en milisegundos sin pantallas de error (el indicador cambia a `MOTOR LOCAL DEMO` y la voz usa respaldo local si ElevenLabs no responde).

---

## 5. Cronograma Simple de Integrante 3 (Sábado → Domingo)

| Bloque horario | Qué haces tú | Entregable concreto en Slack |
| :--- | :--- | :--- |
| **Sáb 18:30 – 19:15** | Canjear los 6 perks del evento. | Claves pegadas en `#keys-y-perks`. |
| **Sáb 19:30 – 21:30** | Hablar con mentores de Patagónica y de transporte/concesiones en el salón. | 2–3 bloques de insights en `#terreno-y-pitch`. |
| **Sáb 21:30 – 23:30** | Completar columna "Valor actualizado" de la tabla de costos, TAG y permisos. | Tabla validada en `#terreno-y-pitch`. |
| **Dom 00:00 – 02:00** | Redactar/afinar textos del Plan de Refuerzo y argumentos de cofinanciamiento + descansar turnos. | Revisión de textos con Nahum. |
| **Dom 08:30 – 09:30** | Ejecutar completo el **Checklist QA "Juez Escéptico"** (incluyendo prueba sin WiFi y PDF). | Lista de bugs o OK final en `#general`. |
| **Dom 09:30 – 11:00** | Ensayar 3 veces con cronómetro el **Pitch de 110 segundos** (`docs/PITCH_TORNEO_MESAS.md`) y Q&A duro. | Equipo aceitado antes de que pasen los jueces. |
