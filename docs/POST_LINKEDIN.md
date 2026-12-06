# Post de LinkedIn (publicar ~8–9 am, domingo 6-dic)

**Adjuntar (recomendado):** `demo/screenshots/nud0_resumen_demo_linkedin.mp4` (57 s; también en el iCloud de Seba), que muestra al equipo y la demo. Alternativa: `demo/screenshots/tour.mp4` (1:47).
En ambos casos, el video va subido directo a LinkedIn, no como link de YouTube, porque el video nativo llega a más gente. Si no se puede, una captura del momento del juez.
**Links:** van en el primer comentario. LinkedIn muestra menos los posts que llevan links en el cuerpo.
**Etiquetas:** desde LinkedIn, etiquetar a los integrantes, a Hack Infra Futuro, a Patagónica y a los sponsors que usamos
(Velum Labs, Mistral AI, ElevenLabs, Kapso, Croma).

---

## Texto del post

¿Y si una obra vial se pudiera probar antes de construirla?

En Santiago perdimos 125 horas por conductor en hora punta durante 2025 (TomTom). Muchas veces la solución que se propone es "hagamos un acceso", "pongamos un semáforo", "una pista más". La pregunta incómoda es si eso alivia el nudo o solo traslada el taco a la calle de al lado, y cuánto le cuesta a la gente mientras se construye.

En Hack Infra Futuro 2026 (track Digital Twins, Patagónica) armamos nud0: un gemelo digital que compara alternativas con la misma demanda y responde tres cosas:
1. ¿Mueve el taco a otra calle?
2. ¿Cuántas horas-persona se pierden durante la obra?
3. ¿En qué orden conviene construir?

Caso piloto: el acceso al sector El Cortijo desde Vespucio Norte (Conchalí). Lo que encontramos, según el gemelo:
• Un acceso directo sin pista de desaceleración saca la fila de la caletera… y la tira a la autopista: de 25 a 290 segundos por vehículo.
• La misma obra, construida con plan (faena nocturna, camiones fuera de punta, desvío), reduce un 97 % las horas-persona perdidas durante la obra.
• Y lo que no esperábamos: una bahía interna para camiones, sin obra vial, baja la demora un 69 %. El gemelo nos contradijo.

En la demo, el que decide eres tú: escaneas un QR, eliges qué te importa (menos taco, menos plata o menos molestia en la obra) y el gemelo revisa 192 combinaciones, descarta las que mueven el taco y te muestra la mejor en el mapa. Después te llega la ficha por WhatsApp, con una nota de voz.

No es solo El Cortijo: el motor sirve para cualquier cruce, corredor o acceso con congestión. Ya mapeamos otros 11 nudos de Santiago con decisiones pendientes, como el cruce Chicureo, Lo Aguirre, Lo Saldes y AVO II.

Somos honestos con los límites: es un modelo calibrado con supuestos (están todos a la vista) y los costos están por validar. Por eso queremos su opinión, sobre todo si trabajan en tránsito, obras, concesiones o municipios:
→ ¿Qué dato les faltaría para confiar en un resultado así?
→ ¿Qué nudo de su ciudad les gustaría ver modelado?

Hecho en 24 horas por Nahum Díaz, Matías Ugarte y Sebastián Vargas. Los links a la demo, la presentación y el código van en el primer comentario 👇

#GemeloDigital #Movilidad #Infraestructura #Santiago #HackInfraFuturo

---

## Primer comentario (publicarlo apenas salga el post)

🔗 Demo en vivo: https://nudocero.vercel.app
🗺️ Otros nudos de Santiago: https://nudocero.vercel.app/santiago
🎞️ Presentación: https://nudocero.vercel.app/nud0/presentacion
💻 Código abierto: https://github.com/nadilopoff/hackinfra_twins

---

## Notas para que no se cuele humo
- Las cifras son del gemelo con la misma demanda: 25 → 290 s, −97 % y −69 %. El texto las dice así ("según el gemelo").
- No usar "ahorra $X millones": el valor social del tiempo no es plata que alguien recibe.
- Los otros nudos no tienen cifras propias. Chicureo y Lo Aguirre son exploratorios y tienen confianza baja: si alguien pregunta,
  decirlo tal cual.
