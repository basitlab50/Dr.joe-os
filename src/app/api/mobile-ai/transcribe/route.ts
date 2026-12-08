import { NextRequest, NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const HALLUCINATIONS = new Set([
  "thank you",
  "thank you.",
  "thanks",
  "thanks.",
  "thanks for watching",
  "thanks for watching.",
  "thank you for watching",
  "thank you for watching.",
  "you",
  "you.",
  "bye",
  "bye.",
  "...",
]);

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY not configured on server." },
        { status: 503, headers: CORS_HEADERS }
      );
    }

    const formData = await request.formData();
    const audio = formData.get("file");
    if (!audio || !(audio instanceof Blob)) {
      return NextResponse.json({ error: "Audio file is required" }, { status: 400, headers: CORS_HEADERS });
    }

    const upstream = new FormData();
    upstream.append("file", audio, "voice.webm");
    upstream.append("model", "whisper-large-v3");
    upstream.append("language", "en");
    upstream.append("temperature", "0");
    upstream.append(
      "prompt",
      "Dr. Joe Asamoah, Wealth Wednesday, Section 8, Housing Choice Voucher, NSPIRE, BRRRR, landlord, tenant screening, rental property, real estate investment, Joint Venture, Instant Investor, consultation."
    );
    upstream.append("response_format", "verbose_json");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: upstream,
    });

    if (!res.ok) {
      const errTxt = await res.text();
      console.error("[MOBILE WHISPER ERROR]", res.status, errTxt);
      return NextResponse.json({ error: "Transcription failed" }, { status: 502, headers: CORS_HEADERS });
    }

    const data = await res.json();
    const rawText = String(data.text || "").trim();
    const lower = rawText.toLowerCase();

    const segs = Array.isArray(data.segments) ? data.segments : [];
    const avgNoSpeech =
      segs.length > 0
        ? segs.reduce((s: number, g: { no_speech_prob?: number }) => s + Number(g.no_speech_prob || 0), 0) /
          segs.length
        : 0;

    if (!rawText || HALLUCINATIONS.has(lower) || avgNoSpeech > 0.72) {
      return NextResponse.json({ text: "" }, { headers: CORS_HEADERS });
    }

    return NextResponse.json({ text: rawText }, { headers: CORS_HEADERS });
  } catch (err) {
    console.error("[MOBILE TRANSCRIBE ERROR]", err);
    return NextResponse.json({ error: "Transcription error" }, { status: 500, headers: CORS_HEADERS });
  }
}
