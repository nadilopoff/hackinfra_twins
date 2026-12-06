# nud0 sirve para cualquier nudo con congestión

**El Cortijo / Vespucio Norte es el caso piloto, no el producto.** nud0 responde la misma pregunta en cualquier cruce,
corredor o acceso de una ciudad: *¿esta obra alivia el nudo o traslada el taco a otra calle? ¿cuánto cuesta mientras se
construye? ¿en qué orden conviene hacerla?*

## Qué es genérico y qué cambia por caso (revisado en el código)

| Pieza | ¿Genérica? | Dónde está |
|---|---|---|
| Motor de tráfico (Cell Transmission Model multiclase: autos y camiones, filas que se devuelven, semáforos, destinos con capacidad) | **Sí, 100 %.** No conoce El Cortijo: recibe arcos, nodos y demanda | `backend/app/engine/ctm.py` |
| Auditoría "¿movió el taco?" (compara cada corredor contra hoy con la misma demanda) | **Sí.** El caso solo dice qué corredores mirar | `backend/app/engine/kpis.py` (`CORRIDORS`, `INTERVENED`) |
| Las 4 fases: hoy, obra sin plan, obra con plan, obra terminada | **Sí** | `backend/app/engine/simulate.py` |
| Horas-persona, valor social del tiempo (MDSF), recuperación de horas | **Sí** (los precios sociales son nacionales) | `backend/app/engine/payback.py` |
| Optimizador (192 combinaciones, descarta las que mueven el taco y elige según la prioridad del juez) | **Sí.** Las combinaciones salen del menú de intervenciones del caso | `backend/app/engine/optimize.py` |
| Velum (narrativa), Mistral ("¿y si…?"), ElevenLabs (voz), Kapso (WhatsApp), control por QR | **Sí** | `backend/app/ai.py`, `remote.py`, `whatsapp.py` |
| Cosecha de datos públicos con fuente (Croma: Ley Chile, Contraloría, Red Movilidad, Mercado Público, MOP) | **Sí.** Cambian las búsquedas | `backend/scripts/harvest_croma.py`, `harvest_costs.py` |
| **Red del nudo** (arcos y geometría) | Por caso: se baja de OpenStreetMap y se corrige a mano lo que falta | `backend/scripts/build_network.py` → `el_cortijo_network.json` |
| **Demanda** (autos y camiones por hora, giros) | Por caso: aforos de la concesionaria, la UOCT o conteos propios | `backend/data/assumptions.yaml` |
| **Menú de intervenciones** (qué arcos toca cada obra y cómo cambia su capacidad) | Por caso: unas 20 líneas | `backend/app/engine/phases.py` |
| **Costos** | Por caso: rangos con fuente (Mercado Público, MOP, SERVIU) | `assumptions.yaml` → `costRanges` |

## Cómo se replica en otro nudo

1. **Red:** se elige el área en el mapa y se baja de OpenStreetMap. En El Cortijo son 23 arcos: 22 salen de OSM y solo la rampa
   propuesta se dibujó a mano. Tomó horas, no semanas.
2. **Demanda:** se cargan los aforos de punta. Fuentes: la concesionaria, la UOCT (vía Ley de Transparencia) o un conteo de
   un día. Sin aforos, el gemelo funciona con supuestos marcados como "por verificar", igual que hoy.
3. **Intervenciones:** se definen las obras candidatas (acceso, pista, semáforos, bahía, plan de obra) y qué arcos toca cada una.
4. **Costos:** se corre la cosecha de costos con fuente para obras parecidas.
5. **Listo:** el mismo front, el mismo QR, el mismo optimizador y el mismo WhatsApp. El juez o el MOP deciden en el nuevo nudo.

## Cómo decirlo en el pitch (sin vender humo)

- ✅ "El motor, la auditoría anti-traslado y el optimizador son genéricos. El Cortijo es el piloto."
- ✅ "Replicarlo en otro nudo es cambiar la red, la demanda y el menú de obras: datos, no código nuevo."
- ✅ "Lo que más cuesta en un caso nuevo es conseguir aforos reales, no el modelo."
- ❌ No decir "funciona automático en cualquier ciudad": la red se revisa a mano y la demanda se calibra.
- ❌ No mostrar cifras de otro nudo: solo El Cortijo está modelado.

Candidatos reales para el siguiente caso: ver `docs/OTROS_NUDOS.md`.
