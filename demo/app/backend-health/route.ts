// Sonda de salud del backend del lado del servidor: responde siempre 200 ({status:"ok"} o {status:"down"}).
// Así, sin backend (plan C de la mesa), el navegador no registra un 500 del proxy en la consola.
export const dynamic = "force-dynamic";

const API = process.env.NUDOCERO_API ?? "http://localhost:8000/api";

export async function GET() {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), 1200);
  try {
    const r = await fetch(`${API}/health`, { signal: ctl.signal, cache: "no-store" });
    const body = r.ok ? ((await r.json()) as { status?: string }) : null;
    return Response.json({ status: body?.status === "ok" ? "ok" : "down" });
  } catch {
    return Response.json({ status: "down" });
  } finally {
    clearTimeout(id);
  }
}
