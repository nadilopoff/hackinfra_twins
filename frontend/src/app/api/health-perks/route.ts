import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const elevenlabsConfigured = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
  const elevenlabsVoiceConfigured = Boolean(process.env.ELEVENLABS_VOICE_ID?.trim());
  const defaultApiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

  return NextResponse.json(
    {
      ok: true,
      elevenlabsConfigured,
      elevenlabsVoiceConfigured,
      perks: {
        elevenlabs: {
          configured: elevenlabsConfigured,
          mode: elevenlabsConfigured ? "live" : "web_speech_fallback",
          voiceIdCustom: elevenlabsVoiceConfigured,
        },
      },
      defaultApiUrl,
      checkedAt: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
