# nud0 · Checklist de mesa (domingo 6-dic, una página)

> Guion completo y cifras: `docs/GUION_DEMO_JUEZ.md`. Calibración: `docs/CALIBRACION.md`.
> Lema: **«No elijas una obra, elige una secuencia.»**

## Horario (no negociable)

| Hora | Qué |
| --- | --- |
| ~8:00–9:00 | Publicar el post de LinkedIn (`docs/POST_LINKEDIN.md`): video `demo/screenshots/nud0_resumen_demo_linkedin.mp4` (57 s) subido nativo, links en el primer comentario y etiquetas al equipo, Hack Infra Futuro, Patagónica y los sponsors (Velum, Mistral, ElevenLabs, Kapso, Croma). |
| ~11:00 | Ensayo completo de 3 min con el QR real y prueba de los planes B y C (abajo). |
| **12:00** | **Congelamiento:** no más merges ni deploys a producción. Lo que esté en `nudocero.vercel.app` es lo que se muestra. |
| 12:05 | Reconstruir el plan B local (`REBUILD=1 bash scripts/mesa_local.sh`) y abrir `localhost:3000` para confirmar que muestra lo mismo que producción. Con internet: `cd demo && npm ci && npm run build` (respaldo `demo/`). |
| **antes de 13:00** | **Entrega en platform.hackinfrafuturo.cl**: repo, demo `https://nudocero.vercel.app`, presentación `https://nudocero.vercel.app/nud0/presentacion?escenario` (link público del pitch; la versión completa de 18 secciones es `/nud0/presentacion`), video y **link del post de LinkedIn** (es la evidencia online que se exige). No dejarla para las 12:55. |
| 13:45–15:45 | Mesas: el juez evalúa con el software corriendo. |

## Qué abrir y en qué orden (pestañas del notebook)

1. `https://nudocero.vercel.app/nud0/presentacion?escenario`, en pantalla completa (tecla `F`). Abre los 3 min (pitch con presentación de apoyo).
2. `https://nudocero.vercel.app`, en el paso **A · Hoy** (tecla `A`). Se cambia a esta pestaña en la sección «Demo en vivo» de la presentación.
3. `https://nudocero-api.vercel.app/api/health` debe decir `ok`. `/api/whatsapp/info` debe decir `enabled: true`.
4. `demo/screenshots/tour.mp4` abierto en el reproductor y en pausa (plan C).
5. Celular de respaldo del equipo con `https://nudocero.vercel.app/juez` abierto y con datos móviles.
6. Volumen al ~85 %, «No molestar» activado y cargador conectado.

Teclas del gemelo: `A`/`B`/`C` o `1`/`2`/`3` cambian de acto, `Espacio` pausa, `P` activa el modo proyector y `Esc` cierra los modales.

## Cómo partir el QR

1. Al minuto ~1:25 del guion, apretar **«QR Juez»** (botón morado arriba a la derecha).
2. El juez escanea el QR. Si no puede, abre `nudocero.vercel.app/juez` y escribe el **código de 6 letras** que muestra el modal.
3. Apenas el juez tenga la página abierta en su celular, cerrar el modal con `Esc` (el modal no avisa la conexión; el botón verde `QR <código>` solo indica que la sesión existe). Si se olvida, el modal se cierra solo con la primera elección del juez.
4. El juez elige qué le importa, activa opcionalmente el acceso o el mall y aprieta **APLICAR**. La pantalla grande muestra el suspenso con las 192 combinaciones y el resultado.

## Si algo falla

| Falla | Qué hacer (en ese orden) |
| --- | --- |
| **Red de la sede** (plan B) | Conectar el notebook al hotspot de un celular del equipo y recargar. El juez usa sus propios datos. |
| **El QR no conecta** | (1) Escribir el código de 6 letras a mano. (2) Generar un nuevo código en el modal. (3) Usar el celular de respaldo. (4) Sin QR: el juez decide en el notebook con los presets y el optimizador → «Aplicar». |
| **La voz no suena** | Cae sola a la voz del navegador (`es-CL`). Si tampoco suena, leer en voz alta la frase del veredicto o abrir la **Ficha Breve**. |
| **WhatsApp / Kapso** | Usar «compartir por WhatsApp» sin Kapso. Si tampoco funciona, mostrar la Ficha Breve en pantalla (Ficha / PDF). |
| **Sin internet** (plan C) | Ver abajo. |

## Plan C: sin internet

1. **Local:** `REBUILD=1 bash scripts/mesa_local.sh` una vez, después del congelamiento de las 12:00 y con internet. En la mesa, si cae todo: `bash scripts/mesa_local.sh`, que reutiliza ese build y abre `localhost:3000`. Si no encuentra la API, cae solo a `MOTOR LOCAL DEMO`. Sin internet no hay QR ni `/juez` (la sesión del control remoto vive en la API pública): el juez decide en el mismo notebook con los presets, el optimizador → «Aplicar» o el panel «Prueba rápida».
2. **Front de respaldo `demo/`:** **antes, con internet:** `cd demo && npm ci && npm run build`. **Sin conexión:** `cd demo && npx next start -p 3100` y abrir `localhost:3100/?tour=1&proyector=1`. Funciona sin backend ni internet; ← → mueve el tour. Si no se hizo el build antes, ir directo al video.
3. **Último recurso:** el video `demo/screenshots/tour.mp4` (1:47, sin audio), narrado en vivo con el guion.

## Si preguntan «¿está calibrado?»

La troncal está contrastada con los pórticos P10 y P11 del MOP: tarifa de saturación de 8 a 9 hacia el oriente, justo donde el gemelo forma la cola, y 12 % de pesados como reporta la concesionaria. La Ruta 5 está subcargada, así que el modelo es conservador. El Cortijo no tiene dato público; **el primer dato a pedirle a Patagónica es el registro horario de portería.**
