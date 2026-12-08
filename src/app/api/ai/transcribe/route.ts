import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;

  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!groqKey && !openaiKey) {
    return NextResponse.json(
      {
        error:
          "Add GROQ_API_KEY (free at console.groq.com/keys) or OPENAI_API_KEY to .env to enable universal Whisper voice transcription in every browser.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "No audio recording received." }, { status: 400 });
    }

    const useGroq = Boolean(groqKey);
    const endpoint = useGroq
      ? "https://api.groq.com/openai/v1/audio/transcriptions"
      : "https://api.openai.com/v1/audio/transcriptions";
    const apiKey = useGroq ? groqKey! : openaiKey!;
    const model = useGroq ? "whisper-large-v3" : "whisper-1";

    const upstream = new FormData();
    upstream.append("file", audio, audio.name || "recording.webm");
    upstream.append("model", model);
    upstream.append("language", "en");
    upstream.append("temperature", "0");
    upstream.append(
      "prompt",
      "Dr. Joe Asamoah, Wealth Wednesday, Section 8, HUD NSPIRE, HAP voucher, Emerald Oaks, Capitol View, Silver Spring, Harbor Point, Maplewood, rent roll, tenants, properties, CSV, PDF, Company Drive, File Sharing, bulk email, maintenance."
    );
    upstream.append("response_format", "json");

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstream,
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[TRANSCRIBE ERROR]", res.status, errText);
      return NextResponse.json({ error: "Whisper transcription failed. Check your API key." }, { status: 502 });
    }

    const data = await res.json();
    const rawText = String(data.text || "").trim();
    const cleaned = rawText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    const SILENCE_HALLUCINATIONS = new Set([
      "",
      "thank you",
      "thanks for watching",
      "you",
      "bye",
      "subtitles by the amaraorg community",
    ]);
    if (SILENCE_HALLUCINATIONS.has(cleaned) && audio.size < 18000) {
      return NextResponse.json({ text: "", ignoredNoise: true, provider: useGroq ? "groq" : "openai" });
    }
    return NextResponse.json({ text: rawText, provider: useGroq ? "groq" : "openai" });
  } catch (err) {
    console.error("[TRANSCRIBE ERROR]", err);
    return NextResponse.json({ error: "Failed to transcribe recording." }, { status: 500 });
  }
}
