# Traspaso para Nahum y Matías (domingo 6-dic, mañana)

Seba se fue a dormir. Este documento tiene todo lo que necesitan para el **pitch** y la **entrega**. Lo técnico ya está
hecho y en producción. Si algo se rompe, despierten a Seba.

## Horario (oficial, hackinfrafuturo.cl/programa)
| Hora | Qué | Quién |
|---|---|---|
| 8:00–9:00 | Publicar el post en LinkedIn (ver abajo) | Nahum o Mati |
| ~9:30 | Seba/Claude integra las últimas mejoras (/santiago v2, README, ficha PDF) | automático |
| ~10:00 | QA final automático de todo el sitio | automático |
| ~11:00 | **Ensayo real**: uno hace de juez con su celular por el wifi del evento, el otro presenta | Nahum + Mati |
| **12:00** | **Congelamiento**: no se toca nada más, salvo algo roto | todos |
| **antes de 13:00** | **Entrega en platform.hackinfrafuturo.cl** (login con Discord) | Nahum o Mati |
| 13:45–15:45 | Jurado en las mesas: pitch + demo en vivo (torneo por mesas) | Nahum + Mati |
| 16:15 | Si clasificamos: final en escenario | Nahum + Mati |

## Links (lo oficial es nudocero.vercel.app)
- Demo / gemelo: https://nudocero.vercel.app
- Celular del juez: se abre solo con el QR (botón **QR Juez**). Para probar: https://nudocero.vercel.app/juez
- Presentación: https://nudocero.vercel.app/nud0/presentacion · **versión de 3 min para la final:** `…/nud0/presentacion?escenario`
  (F = pantalla completa, ← → = siguiente/anterior)
- Otros nudos de Santiago: https://nudocero.vercel.app/santiago
- Agente Velum: https://nudocero.vercel.app/agente
- Repo (público): https://github.com/nadilopoff/hackinfra_twins (rama `feat/frontend-ui`)

## Documentos que valen (los demás de pitch están marcados OBSOLETO)
- `docs/CHECKLIST_MESA.md`: qué abrir, en qué orden, qué hacer si falla algo. **Léanlo antes del ensayo.**
- `docs/GUION_DEMO_JUEZ.md`: guion de 3 min + 6 preguntas difíciles con respuesta honesta (incluidas la de calibración y la del modelo de negocio).
- `docs/POST_LINKEDIN.md`: texto del post + primer comentario con links.
- `docs/FICHA_BREVE.pdf`: ficha de 1 página (requisito del track) para adjuntar en la entrega (si aún no está, llega ~9:30).
- `docs/CALIBRACION.md`, `docs/COSTOS_REFERENCIA.md`, `docs/OTROS_NUDOS.md`: respaldo si el jurado pregunta.

## Post de LinkedIn (8–9 am)
1. Video: `demo/screenshots/nud0_resumen_demo_linkedin.mp4` (57 s, con música). Descárguenlo desde GitHub (botón de descarga).
   Súbanlo directo a LinkedIn, no como link de YouTube.
2. Texto: copiar de `docs/POST_LINKEDIN.md`. Los links van en el **primer comentario**.
3. Etiquetar a los 3, a Hack Infra Futuro, Patagónica, Velum Labs, Mistral AI, ElevenLabs, Kapso y Croma.
4. **Guardar el link del post**: es la "evidencia pública" que pide la entrega.

## Entrega (antes de las 13:00)
En platform.hackinfrafuturo.cl (Discord). Lo que probablemente pida, y qué poner:
- Repo: https://github.com/nadilopoff/hackinfra_twins
- Demo: https://nudocero.vercel.app
- Evidencia pública: link del post de LinkedIn
- Video: el de LinkedIn o `demo/screenshots/tour.mp4`
- Ficha breve: `docs/FICHA_BREVE.pdf`
- Descripción corta: "nud0: gemelo digital que prueba obras viales antes de construirlas, en cualquier nudo con congestión.
  Dice si una obra mueve el taco a otra calle, cuánto cuesta mientras se construye y en qué orden conviene hacerla.
  Caso piloto: El Cortijo / Vespucio Norte."

## Rúbrica (cómo se evalúa)
Impacto 35 % · Creatividad 25 % · Funcionalidad 25 % (que funcione de punta a punta) · Complejidad técnica 15 %.
- **Impacto:** la gente pierde horas (125 h/conductor en punta en 2025, TomTom); el costo de la obra nadie lo mide; sirve
  para cualquier nudo (12 nudos de Santiago en /santiago). **Consigan la frase de un mentor de Patagónica** que vea la
  demo (textual, con su permiso) y díganla en el pitch.
- **Creatividad:** "No elijas una obra, elige una secuencia"; el juez decide con QR; Velum agente ingeniero.
- **Funcionalidad:** que el juez escanee y vea el mapa cambiar. Ensáyenlo.
- **Complejidad:** motor de tráfico propio, 192 combinaciones, calibración con datos del MOP, LLM con controles de cifras.

## Formato oficial de la Fase 1 (plataforma del evento): 3 minutos con el juez en la mesa
1. **Pitch con presentación de apoyo (link público):** https://nudocero.vercel.app/nud0/presentacion?escenario
   (8 secciones con tiempos: portada 10 s · problema 15 · hoy vs nud0 15 · la trampa y la obra 25 ·
   **demo en vivo 70** · **por qué es complejo 30** · cualquier nudo 10 · gracias 5).
2. **Flujo principal de punta a punta, en vivo** (dura menos de 1 min): en la sección "Demo en vivo", cambiar a la pestaña
   del gemelo → botón QR Juez → el juez escanea, elige y aprieta APLICAR → mapa cambia → "¿Y para la gente?" → WhatsApp.
3. **Por qué es técnicamente complejo** (sección "Por dentro"): motor de tráfico propio (no SUMO), 4 fases, 192
   combinaciones, calibración con datos del MOP, LLM con controles de cifras (Velum propone, el gemelo evalúa), QR + Redis,
   WhatsApp firmado. Los 3 mejores de cada track repiten esto mismo en el escenario.

## La demo en la mesa (resumen de CHECKLIST_MESA)
1. Abrir https://nudocero.vercel.app en el notebook, pantalla completa. Hacer un clic en la página (para que suene la voz).
2. Contar A → B → C (fila de 1,1 km → el costo de la obra → la decisión).
3. Botón **QR Juez** → el juez escanea → elige qué le importa → **APLICAR** → mira la pantalla (suspenso 192,
   zoom a El Cortijo, frase de Velum con voz) → "¿Y para la gente?" → botón verde de WhatsApp: le llega la ficha,
   una nota de voz y 3 botones; puede seguir preguntándole al bot.
4. Cerrar con "sirve para cualquier nudo" (/santiago) si hay tiempo.

**Si falla:**
- Si falla el wifi: datos móviles del celular. Si cae todo: `bash scripts/mesa_local.sh` (sitio local) o el video `tour.mp4`.
- Si la voz no suena: hacer clic en la página primero, o seguir sin voz.

## Cifras que se pueden decir (siempre "según el gemelo, con la misma demanda")
| Cifra | Qué es |
|---|---|
| 1,1 km | fila hoy |
| 3 min 53 s | caletera |
| 49 → 20 s | demora de la red |
| 25 → 290 s | la trampa: acceso sin pista de desaceleración |
| 481.796 → 12.096 h-persona | perdidas en obra (−97 % con plan) |
| 14.600 h-persona/mes | ahorradas al mes |
| 192 / 96 | combinaciones evaluadas / que mueven el taco |
| −69 % | bahía sola |
| +18 % vs +271 % | demora durante la obra, con acceso: menos molestia vs menos plata |
| 738–1.850 MM CLP | costos con rango y fuente, por validar |

- **No decir** "se paga en X" hablando de plata, ni "ahorro de $X millones".
- **Si preguntan por calibración:** la autopista está contrastada con datos públicos (pórtico P10 del MOP, 12 % de
  camiones, tarifa de saturación de 08 a 09 solo hacia el oriente, que es donde el gemelo forma la fila). La demanda
  propia de El Cortijo es supuesta. El primer dato que pediríamos a Patagónica: el registro horario de su portón.
- **Si preguntan por el modelo de negocio (15 s, es hipótesis):** "Lo paga quien hoy arriesga el error: el desarrollador
  que debe mitigar y la concesionaria que protege su nivel de servicio. Por nudo o por suscripción; el precio lo
  validaríamos con Patagónica, nuestro primer cliente natural." No inventar precios ni tamaño de mercado. Está en la
  sección «Cómo se sostiene» de la presentación completa (no en el modo escenario).

## No tocar
- No desplegar ni pushear sin hacer `git pull` antes. No cambiar `backend/` ni las cifras.
- El sitio oficial es nudocero.vercel.app (Vercel de Seba). Si cambian algo visual, avísenle a Seba para correr el QA.
- Keys: están en Vercel. Si necesitan una, se la piden a Seba (no las peguen en el repo ni en Discord).
