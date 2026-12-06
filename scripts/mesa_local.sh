#!/usr/bin/env bash
# Plan B de la mesa: levanta backend y frontend de nud0 en este notebook (sin depender de Vercel).
#   bash scripts/mesa_local.sh        → http://localhost:3000  (API en http://localhost:8000)
# Notas:
# - El QR del juez apunta a la web pública (el celular no alcanza el notebook). Si no hay internet,
#   usa los 3 presets y el botón "Prueba rápida" en la pantalla (todo precalculado).
# - Requiere .venv en la raíz (pip install -r requirements.txt) y frontend/node_modules (npm install).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -x .venv/bin/uvicorn ] || { echo "Falta .venv (python -m venv .venv && .venv/bin/pip install -r requirements.txt)"; exit 1; }
[ -d frontend/node_modules ] || { echo "Falta frontend/node_modules (cd frontend && npm install)"; exit 1; }
lsof -ti:8000,3000 | xargs kill 2>/dev/null || true
[ -f .env ] && set -a && . ./.env && set +a
.venv/bin/uvicorn backend.app.main:app --port 8000 > /tmp/nud0_api.log 2>&1 &
echo "API: http://localhost:8000 (log /tmp/nud0_api.log)"
cd frontend
if [ -f .next/BUILD_ID ] && [ "${REBUILD:-0}" != "1" ] && [ "$(git log -1 --format=%ct)" -gt "$(stat -f %m .next/BUILD_ID 2>/dev/null || echo 0)" ]; then
  echo "AVISO: el build es anterior al último commit; corre REBUILD=1 bash scripts/mesa_local.sh"
fi
if [ ! -f .next/BUILD_ID ] || [ "${REBUILD:-0}" = "1" ]; then NEXT_PUBLIC_API_URL=http://localhost:8000 npx next build; fi
NEXT_PUBLIC_API_URL=http://localhost:8000 npx next start -p 3000 > /tmp/nud0_front.log 2>&1 &
ok=0
for i in $(seq 1 60); do
  if curl -sf localhost:8000/api/health >/dev/null && curl -sf -o /dev/null localhost:3000/; then ok=1; break; fi
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "No arrancó. Últimas líneas:"
  tail -n 20 /tmp/nud0_api.log /tmp/nud0_front.log
  exit 1
fi
echo "Listo: http://localhost:3000  ·  presentación: http://localhost:3000/nud0/presentacion?escenario"
(command -v open >/dev/null && open "http://localhost:3000") || true
