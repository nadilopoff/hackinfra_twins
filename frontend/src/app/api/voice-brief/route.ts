import { NextRequest, NextResponse } from "next/server";

const MAX_TEXT_LENGTH = 600;
const RATE_LIMIT_MAX = 12;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_TRACKED_IPS = 1000;
const UPSTREAM_TIMEOUT_MS = 10_000;

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://nudocero.vercel.app",
  "https://nudocero-web.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

const ipBuckets = new Map<string, number[]>();

function getAllowedOrigins(req: NextRequest): Set<string> {
  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  const envRaw = (process.env.NUD0_ALLOWED_ORIGINS || "").trim();
  if (envRaw) {
    for (const item of envRaw.split(",")) {
      const cleaned = item.trim().replace(/\/+$/, "");
      if (cleaned && cleaned !== "*") allowed.add(cleaned);
    }
  }
  const host = req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") || "https";
    allowed.add(`${proto}://${host}`);
  }
  return allowed;
}

function isAllowedOrigin(req: NextRequest): boolean {
  const allowed = getAllowedOrigins(req);
  const origin = req.headers.get("origin")?.trim().replace(/\/+$/, "");
  if (origin) {
    return allowed.has(origin);
  }
  const referer = req.headers.get("referer")?.trim();
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }
  // Bloquear llamadas directas sin Origin/Referer en producción (salvo desarrollo local)
  return process.env.NODE_ENV !== "production";
}

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return (req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  if (ipBuckets.size >= MAX_TRACKED_IPS && !ipBuckets.has(ip)) {
    for (const [k, hits] of ipBuckets.entries()) {
      const active = hits.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        ipBuckets.delete(k);
      } else {
        ipBuckets.set(k, active);
      }
    }
    if (ipBuckets.size >= MAX_TRACKED_IPS) {
      const oldestKey = ipBuckets.keys().next().value;
      if (oldestKey !== undefined) ipBuckets.delete(oldestKey);
    }
  }

  const hits = (ipBuckets.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (hits.length >= RATE_LIMIT_MAX) {
    ipBuckets.set(ip, hits);
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - hits[0])) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  hits.push(now);
  ipBuckets.set(ip, hits);
  return { allowed: true, remaining: Math.max(0, RATE_LIMIT_MAX - hits.length), retryAfterSec: 0 };
}

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden origin" },
      { status: 403, headers: { "X-Content-Type-Options": "nosniff" } }
    );
  }

  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes de voz. Intenta en unos segundos." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSec),
          "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
          "X-RateLimit-Remaining": "0",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  try {
    const payload = (await req.json()) as { text?: unknown };
    const text = typeof payload?.text === "string" ? payload.text.trim() : "";
    if (!text) {
      return NextResponse.json(
        { error: "Missing text" },
        { status: 400, headers: { "X-Content-Type-Options": "nosniff" } }
      );
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `El texto supera el máximo permitido (${MAX_TEXT_LENGTH} caracteres).` },
        { status: 400, headers: { "X-Content-Type-Options": "nosniff" } }
      );
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    // Por defecto: "Esteban", voz chilena de narración de la biblioteca de ElevenLabs (alternativa: Olivia, lLsDvdl6OjtZfLJPM2HA)
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "fawH90GsqqfRlrMoVpk5";

    if (!apiKey) {
      return NextResponse.json(
        { fallback: true, reason: "voice_unavailable" },
        { status: 200, headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } }
      );
    }

    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.8,
        },
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { fallback: true, reason: `ElevenLabs ${upstream.status}` },
        { status: 200, headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } }
      );
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
        "X-RateLimit-Remaining": String(rl.remaining),
      },
    });
  } catch {
    return NextResponse.json(
      { fallback: true },
      { status: 200, headers: { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } }
    );
  }
}
