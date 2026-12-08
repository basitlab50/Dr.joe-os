import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

export async function POST() {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      mode: "browser_voice",
      configured: false,
      message:
        "OPENAI_API_KEY is not configured yet. Using interactive Browser Speech Recognition + Voice Synthesis backed by your live PostgreSQL operational tools.",
    });
  }

  try {
    const res = await fetch("https://api.openai.com/v1/realtime/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-realtime-preview",
        voice: "alloy",
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        mode: "browser_voice",
        configured: false,
        message: "OpenAI Realtime session could not be created; falling back to Browser Voice mode.",
      });
    }

    const session = await res.json();
    return NextResponse.json({
      mode: "openai_realtime",
      configured: true,
      clientSecret: session.client_secret?.value,
    });
  } catch {
    return NextResponse.json({
      mode: "browser_voice",
      configured: false,
      message: "Falling back to Browser Voice mode.",
    });
  }
}
