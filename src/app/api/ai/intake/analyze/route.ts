import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireApiAuth } from "@/lib/auth";
import {
  AnalyzedIntakeItem,
  classifyIntakeFileWithAI,
  extractFileContent,
  INTAKE_DESTINATIONS,
  saveToStaging,
} from "@/lib/ai/intake";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const formData = await request.formData();
    const files = formData.getAll("files");
    const paths = formData.getAll("paths").map((p) => String(p || ""));
    const instruction = String(formData.get("instruction") || "").trim();

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "Please select at least one file or folder." }, { status: 400 });
    }

    const items: AnalyzedIntakeItem[] = [];

    for (let i = 0; i < files.length; i++) {
      const entry = files[i];
      if (!(entry instanceof File)) continue;
      if (entry.size === 0 || entry.size > MAX_FILE_BYTES) continue;

      const relativePath = paths[i] || entry.name;
      // Skip hidden OS metadata files like .DS_Store or Thumbs.db
      const baseName = entry.name;
      if (baseName.startsWith(".") || baseName.toLowerCase() === "thumbs.db") continue;

      const buffer = Buffer.from(await entry.arrayBuffer());
      const stagingKey = await saveToStaging(user.organizationId, baseName, buffer);
      const extracted = await extractFileContent(baseName, entry.type, buffer);
      const classified = await classifyIntakeFileWithAI({
        fileName: baseName,
        relativePath,
        mimeType: entry.type,
        extracted,
        userInstruction: instruction || undefined,
      });

      items.push({
        id: crypto.randomUUID(),
        stagingKey,
        fileName: baseName,
        relativePath,
        mimeType: entry.type || "application/octet-stream",
        sizeBytes: entry.size,
        selected: true,
        ...classified,
      });
    }

    if (items.length === 0) {
      return NextResponse.json({ error: "No supported files were found in your upload." }, { status: 400 });
    }

    const confused = items.filter((it) => it.needsClarification || it.destination === "NEEDS_CLARIFICATION");
    const ready = items.filter((it) => !it.needsClarification && it.destination !== "NEEDS_CLARIFICATION");

    const destLabel = (d: string) =>
      INTAKE_DESTINATIONS.find((opt) => opt.value === d)?.label || d;

    const lines: string[] = [];
    lines.push(
      `I scanned ${items.length} file${items.length === 1 ? "" : "s"} and sorted ${ready.length} automatically.`
    );

    if (ready.length > 0) {
      const summaryParts = ready
        .slice(0, 6)
        .map(
          (r) =>
            `• ${r.fileName} → ${destLabel(r.destination)}${r.recordCount > 0 ? ` (${r.recordCount} record${r.recordCount === 1 ? "" : "s"} detected` : ""}${r.extractedImages && r.extractedImages.length > 0 ? `${r.recordCount > 0 ? " + " : " ("}${r.extractedImages.length} photo${r.extractedImages.length === 1 ? "" : "s"} extracted)` : r.recordCount > 0 ? ")" : ""}`
        );
      lines.push(summaryParts.join("\n"));
      if (ready.length > 6) {
        lines.push(`...and ${ready.length - 6} more ready in the sorting queue.`);
      }
    }

    if (confused.length > 0) {
      lines.push(
        `\nI need your input on ${confused.length} file${confused.length === 1 ? "" : "s"} before uploading:`
      );
      confused.forEach((c) => {
        lines.push(
          `• ${c.fileName}: ${c.clarificationQuestion || "Where should I place this file?"}`
        );
      });
      lines.push(
        `\nTell me by voice or text where to put ${confused.length === 1 ? "it" : "them"} (or pick from the dropdown), and say "Approve and sort all" when ready!`
      );
    } else {
      lines.push(
        `\nEverything looks clear! Review the queue on the left and click "Approve & Sort All" (or tell me if you want to move anything first).`
      );
    }

    return NextResponse.json({
      items,
      aiMessage: lines.join("\n"),
    });
  } catch (err) {
    console.error("[AI INTAKE ANALYZE ERROR]", err);
    return NextResponse.json({ error: "Failed to analyze uploaded files." }, { status: 500 });
  }
}
