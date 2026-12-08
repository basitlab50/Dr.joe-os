import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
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

      // Check PostgreSQL for duplicate files or duplicate entity records!
      const dupReasons: string[] = [];
      const [existingDoc, existingShared] = await Promise.all([
        prisma.documentRecord.findFirst({
          where: { organizationId: user.organizationId, name: { equals: baseName, mode: "insensitive" } },
          select: { id: true, name: true },
        }),
        prisma.sharedFile.findFirst({
          where: { organizationId: user.organizationId, name: { equals: baseName, mode: "insensitive" } },
          select: { id: true, name: true },
        }),
      ]);
      if (existingDoc) dupReasons.push(`File "${existingDoc.name}" was already uploaded to Company Drive`);
      if (existingShared) dupReasons.push(`File "${existingShared.name}" already exists in Staff File Sharing`);

      if (classified.destination === "PROPERTIES" && classified.extractedRecords.length > 0) {
        const names = classified.extractedRecords
          .map((r) => String(r.name || r.property || r.propertyName || "").trim())
          .filter(Boolean);
        if (names.length > 0) {
          const existingProps = await prisma.property.findMany({
            where: {
              organizationId: user.organizationId,
              OR: names.map((n) => ({ name: { equals: n, mode: "insensitive" } })),
            },
            select: { name: true },
          });
          if (existingProps.length > 0) {
            dupReasons.push(
              `Property already exists: ${existingProps.map((p) => `"${p.name}"`).join(", ")}`
            );
          }
        }
      } else if (classified.destination === "TENANTS" && classified.extractedRecords.length > 0) {
        const names = classified.extractedRecords
          .map((r) => String(r.fullName || r.name || r.tenant || "").trim())
          .filter(Boolean);
        if (names.length > 0) {
          const existingTenants = await prisma.tenant.findMany({
            where: {
              organizationId: user.organizationId,
              OR: names.map((n) => ({ fullName: { equals: n, mode: "insensitive" } })),
            },
            select: { fullName: true },
          });
          if (existingTenants.length > 0) {
            dupReasons.push(
              `Tenant already exists: ${existingTenants.slice(0, 3).map((t) => `"${t.fullName}"`).join(", ")}`
            );
          }
        }
      } else if (classified.destination === "WEALTH_WEDNESDAY" && classified.extractedRecords.length > 0) {
        const topics = classified.extractedRecords
          .map((r) => String(r.topic || r.title || "").trim())
          .filter(Boolean);
        if (topics.length > 0) {
          const existingEps = await prisma.worldWednesdaySession.findMany({
            where: {
              organizationId: user.organizationId,
              OR: topics.map((t) => ({ topic: { equals: t, mode: "insensitive" } })),
            },
            select: { topic: true },
          });
          if (existingEps.length > 0) {
            dupReasons.push(`Wealth Wednesday topic already scheduled: "${existingEps[0].topic}"`);
          }
        }
      } else if (classified.destination === "EMAIL_CONTACTS" && classified.extractedRecords.length > 0) {
        const emails = classified.extractedRecords
          .map((r) => String(r.email || r.emailAddress || "").trim().toLowerCase())
          .filter((e) => e.includes("@"));
        if (emails.length > 0) {
          const dupCount = await prisma.emailContact.count({
            where: { organizationId: user.organizationId, email: { in: emails } },
          });
          if (dupCount > 0) {
            dupReasons.push(`${dupCount} of ${emails.length} email contact(s) already exist in Email Campaigns`);
          }
        }
      }

      const isDuplicate = dupReasons.length > 0;

      items.push({
        id: crypto.randomUUID(),
        stagingKey,
        fileName: baseName,
        relativePath,
        mimeType: entry.type || "application/octet-stream",
        sizeBytes: entry.size,
        selected: true,
        isDuplicate,
        duplicateReason: isDuplicate ? dupReasons.join(" • ") : null,
        duplicateAction: isDuplicate ? "SKIP" : "KEEP_BOTH",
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

    const duplicates = items.filter((it) => it.isDuplicate);
    if (duplicates.length > 0) {
      lines.push(
        `\n⚠️ Duplicate Alert (${duplicates.length} file${duplicates.length === 1 ? "" : "s"} already in your system):`
      );
      duplicates.forEach((d) => {
        lines.push(`• ${d.fileName}: ${d.duplicateReason}`);
      });
      lines.push(
        `Choose "Skip Duplicate", "Update Existing", or "Keep Both" in the tray before uploading.`
      );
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
