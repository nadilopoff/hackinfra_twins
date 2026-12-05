# NudoCero — Digital Twin Anti-Spillback para Movilidad Urbana

**Hack Infra Futuro 2026 · Track 02: Digital Twins para la movilidad urbana (Sponsor: Patagónica)**  
Caso principal: **Centro de Empresas El Cortijo / Autopista Vespucio Norte – Ruta 5 Norte (Conchalí, Santiago)**

## Estructura del Monorepo
- `frontend/` — **Nahum** (Next.js 15 + TypeScript + Tailwind CSS + MapLibre GL + Recharts)
- `backend/` — **Seba Vargas** (FastAPI + Python + Motor determinista + Perks)
- `docs/` — Especificación y contrato compartido ([BRIEF_SEBA_NUDOCERO.md](./docs/BRIEF_SEBA_NUDOCERO.md))

## Correr Frontend localmente
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
Abre `http://localhost:3000`.  
Si el backend FastAPI de Seba está corriendo en `http://localhost:8000`, la app se conecta automáticamente en modo **`FASTAPI LIVE`**. Si aún no está encendido, funciona al 100% en modo **`MOTOR LOCAL DEMO`** respetando exactamente el mismo contrato (`frontend/src/types/contract.ts`).
