import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { prisma } from "@/lib/prisma";
import { getUploadsRoot } from "@/lib/storage";
import { requireApiAuth } from "@/lib/auth";
import { canAccessSharedItem, verifyItemPassword } from "@/lib/document-access";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const { searchParams } = new URL(request.url);
  const password = searchParams.get("password") || "";
  const inline = searchParams.get("inline") === "1";

  const file = await prisma.sharedFile.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!file || !canAccessSharedItem(user, file)) {
    return NextResponse.json({ error: "File not found or access denied." }, { status: 404 });
  }

  const ok = await verifyItemPassword(password, file.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Password required or incorrect." }, { status: 401 });
  }

  if (file.fileKind === "TEXT_NOTE") {
    const buf = Buffer.from(file.textContent || "", "utf8");
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(file.name)}"`,
      },
    });
  }

  if (!file.storagePath) {
    return NextResponse.json({ error: "File binary missing." }, { status: 404 });
  }

  try {
    const fullPath = path.join(getUploadsRoot(), file.storagePath);
    const data = await fs.readFile(fullPath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(file.name)}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Stored file could not be read." }, { status: 404 });
  }
}
