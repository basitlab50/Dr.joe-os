import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getUploadsRoot } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const doc = await prisma.documentRecord.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (doc.isConfidential && !hasPermission(user.permissions, "documents:confidential")) {
    return NextResponse.json({ error: "Confidential document access denied." }, { status: 403 });
  }

  const fullPath = path.join(getUploadsRoot(), doc.storagePath);
  try {
    const fileBuffer = await fs.readFile(fullPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.name.replace(/"/g, "")}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Stored file could not be read from disk." }, { status: 404 });
  }
}
