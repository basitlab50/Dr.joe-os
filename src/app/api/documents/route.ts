import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { getUploadsRoot } from "@/lib/storage";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || undefined;
  const search = searchParams.get("search")?.trim() || "";
  const canViewConfidential = hasPermission(user.permissions, "documents:confidential");

  const documents = await prisma.documentRecord.findMany({
    where: {
      organizationId: user.organizationId,
      ...(canViewConfidential ? {} : { isConfidential: false }),
      ...(category ? { category: category as never } : {}),
      ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
    },
    include: {
      uploadedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ documents });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("documents:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const category = String(formData.get("category") || "COMPANY");
    const isConfidential = String(formData.get("isConfidential")) === "true";
    const notes = String(formData.get("notes") || "").trim() || null;
    const entityType = String(formData.get("entityType") || "").trim() || null;
    const entityId = String(formData.get("entityId") || "").trim() || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a file to upload." }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File exceeds the 25 MB upload limit." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueKey = `${crypto.randomUUID()}-${safeName}`;
    const orgDir = path.join(getUploadsRoot(), user.organizationId);
    await fs.mkdir(orgDir, { recursive: true });
    const fullPath = path.join(orgDir, uniqueKey);
    await fs.writeFile(fullPath, buffer);

    const doc = await prisma.documentRecord.create({
      data: {
        organizationId: user.organizationId,
        name: file.name,
        category: category as never,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        storagePath: path.join(user.organizationId, uniqueKey),
        entityType,
        entityId,
        isConfidential,
        uploadedById: user.id,
        notes,
      },
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "DOCUMENT_UPLOADED",
      entityType: "DocumentRecord",
      entityId: doc.id,
      summary: `Uploaded document "${doc.name}" (${doc.category})`,
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    console.error("[UPLOAD DOCUMENT ERROR]", err);
    return NextResponse.json({ error: "Failed to upload document." }, { status: 500 });
  }
}
