import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { AnalyzedIntakeItem, INTAKE_DESTINATIONS, IntakeDestination } from "@/lib/ai/intake";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const message = String(body.message || "").trim();
    const items: AnalyzedIntakeItem[] = Array.isArray(body.items) ? body.items : [];
    const history: Array<{ role: string; content: string }> = Array.isArray(body.history) ? body.history : [];

    if (!message) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const groqKey = process.env.GROQ_API_KEY;
    const validDests = INTAKE_DESTINATIONS.map((d) => `${d.value} (${d.label})`).join(", ");
    const validDestSet = new Set(INTAKE_DESTINATIONS.map((d) => d.value));

    if (!groqKey) {
      return NextResponse.json({
        reply:
          "You can adjust any file's destination using its dropdown in the queue, or click Approve & Sort All when ready.",
        updates: [],
        shouldCommit: /\b(approve|commit|upload all|sort all|go ahead|save all)\b/i.test(message),
      });
    }

    const queueSnapshot = items.map((it) => ({
      id: it.id,
      fileName: it.fileName,
      relativePath: it.relativePath,
      destination: it.destination,
      needsClarification: it.needsClarification,
      summary: it.summary,
      recordCount: it.recordCount,
      selected: it.selected,
    }));

    const systemPrompt = `You are Dr. Joe's AI Smart Intake Assistant helping ${user.fullName} sort uploaded folders and files into the right modules of the Admin OS.

Valid destinations: ${validDests}

Current upload queue:
${JSON.stringify(queueSnapshot, null, 2)}

Your job:
1. If the user tells you where to put one or more files (by filename, folder name, or "that file" / "the confused one" / "put all PDFs in Company Drive"), return the exact updates in the "updates" array.
2. If the user asks to skip/exclude/remove a file, set "selected": false in its update.
3. If the user says to proceed, approve, upload, save, or sort everything now (e.g., "go ahead", "upload all", "approve and sort"), set "shouldCommit": true (ONLY if there are no remaining NEEDS_CLARIFICATION items that are still selected; if any remain unclear, ask about them instead and set "shouldCommit": false).
4. Keep "reply" warm, sharp, concise plain English (no Markdown symbols like ** or ###).

Return STRICT JSON:
{
  "reply": "Your concise conversational response",
  "updates": [
    {
      "id": "exact item id from queue",
      "destination": "VALID_DESTINATION_ENUM (optional)",
      "needsClarification": false,
      "selected": true,
      "linkedPropertyHint": "optional property name"
    }
  ],
  "shouldCommit": boolean
}`;

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        temperature: 0.2,
        max_tokens: 1024,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          ...history.slice(-6).map((h) => ({
            role: h.role === "user" ? "user" : "assistant",
            content: h.content,
          })),
          { role: "user", content: message },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        reply: "I couldn't reach the AI router right now. You can pick destinations directly from the dropdowns on the left.",
        updates: [],
        shouldCommit: false,
      });
    }

    const json = await res.json();
    const parsed = JSON.parse(json.choices?.[0]?.message?.content || "{}");
    const rawUpdates = Array.isArray(parsed.updates) ? parsed.updates : [];
    const safeUpdates = rawUpdates
      .filter((u: Record<string, unknown>) => typeof u.id === "string")
      .map((u: Record<string, unknown>) => ({
        id: String(u.id),
        ...(u.destination && validDestSet.has(u.destination as IntakeDestination)
          ? { destination: u.destination as IntakeDestination, confidence: "HIGH", needsClarification: false }
          : {}),
        ...(typeof u.selected === "boolean" ? { selected: u.selected } : {}),
        ...(typeof u.linkedPropertyHint === "string" ? { linkedPropertyHint: u.linkedPropertyHint } : {}),
      }));

    return NextResponse.json({
      reply: String(parsed.reply || "Got it! I've updated the sorting queue."),
      updates: safeUpdates,
      shouldCommit: Boolean(parsed.shouldCommit),
    });
  } catch (err) {
    console.error("[AI INTAKE CHAT ERROR]", err);
    return NextResponse.json({ error: "Failed to process AI intake instruction." }, { status: 500 });
  }
}
