import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { text } = (await req.json()) as { text?: string };
    if (!text?.trim()) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    // Por defecto: "Esteban", voz chilena de narración de la biblioteca de ElevenLabs (alternativa: Olivia, lLsDvdl6OjtZfLJPM2HA)
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "fawH90GsqqfRlrMoVpk5";

    if (!apiKey) {
      return NextResponse.json({ fallback: true, reason: "ELEVENLABS_API_KEY not set" }, { status: 200 });
    }

    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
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
    });

    if (!upstream.ok) {
      return NextResponse.json({ fallback: true, reason: `ElevenLabs ${upstream.status}` }, { status: 200 });
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ fallback: true }, { status: 200 });
  }
}
