import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { getUploadsRoot } from "@/lib/storage";
import {
  canAccessSharedItem,
  hashOptionalPassword,
  verifyItemPassword,
} from "@/lib/document-access";

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB (supports videos, PDFs, docs)

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const folderId = searchParams.get("folderId") || null;
  const search = searchParams.get("search")?.trim() || "";

  const [allFolders, allFiles, staff] = await Promise.all([
    prisma.sharedFolder.findMany({
      where: {
        organizationId: user.organizationId,
        ...(search ? { name: { contains: search, mode: "insensitive" } } : { parentId: folderId }),
      },
      include: { _count: { select: { files: true, children: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.sharedFile.findMany({
      where: {
        organizationId: user.organizationId,
        ...(search ? { name: { contains: search, mode: "insensitive" } } : { folderId }),
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true, jobTitle: true, email: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  // Build breadcrumbs if inside a folder
  const breadcrumbs: Array<{ id: string; name: string }> = [];
  let cursor = folderId;
  for (let i = 0; i < 6 && cursor; i++) {
    const f = await prisma.sharedFolder.findFirst({
      where: { id: cursor, organizationId: user.organizationId },
      select: { id: true, name: true, parentId: true },
    });
    if (!f) break;
    breadcrumbs.unshift({ id: f.id, name: f.name });
    cursor = f.parentId;
  }

  const folders = allFolders
    .filter((f) => canAccessSharedItem(user, f))
    .map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId,
      visibility: f.visibility,
      sharedWithIds: f.sharedWithIds,
      hasPassword: Boolean(f.passwordHash),
      createdById: f.createdById,
      createdByName: f.createdByName,
      createdAt: f.createdAt,
      fileCount: f._count.files,
      subfolderCount: f._count.children,
    }));

  const files = allFiles
    .filter((f) => canAccessSharedItem(user, f))
    .map((f) => ({
      id: f.id,
      folderId: f.folderId,
      name: f.name,
      fileKind: f.fileKind,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      // Hide text content until unlocked if password-protected
      textContent: f.passwordHash ? null : f.textContent,
      visibility: f.visibility,
      sharedWithIds: f.sharedWithIds,
      hasPassword: Boolean(f.passwordHash),
      uploadedById: f.uploadedById,
      uploadedByName: f.uploadedByName,
      createdAt: f.createdAt,
    }));

  return NextResponse.json({ folders, files, staff, breadcrumbs });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const contentType = request.headers.get("content-type") || "";

  // 1. Multipart File / Video Upload
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderId = String(formData.get("folderId") || "").trim() || null;
    const visibility = String(formData.get("visibility") || "ALL_STAFF");
    const sharedWithRaw = String(formData.get("sharedWithIds") || "[]");
    const password = String(formData.get("password") || "");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please select a file to upload." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File exceeds the 100 MB limit." }, { status: 400 });
    }

    let sharedWithIds: string[] = [];
    try {
      const parsed = JSON.parse(sharedWithRaw);
      if (Array.isArray(parsed)) sharedWithIds = parsed.map(String);
    } catch {}

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueKey = `${crypto.randomUUID()}-${safeName}`;
    const orgDir = path.join(getUploadsRoot(), "shared", user.organizationId);
    await fs.mkdir(orgDir, { recursive: true });
    await fs.writeFile(path.join(orgDir, uniqueKey), buffer);

    const passwordHash = await hashOptionalPassword(password);
    const created = await prisma.sharedFile.create({
      data: {
        organizationId: user.organizationId,
        folderId,
        name: file.name,
        fileKind: "UPLOAD",
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        storagePath: path.join("shared", user.organizationId, uniqueKey),
        visibility,
        sharedWithIds,
        passwordHash,
        uploadedById: user.id,
        uploadedByName: user.fullName,
      },
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "SHARED_FILE_UPLOADED",
      entityType: "SharedFile",
      entityId: created.id,
      summary: `Uploaded "${created.name}" (${visibility}${passwordHash ? ", password-protected" : ""})`,
    });

    return NextResponse.json({ file: { ...created, passwordHash: undefined, hasPassword: Boolean(passwordHash) } }, { status: 201 });
  }

  // 2. JSON Actions: create_folder | create_text | unlock
  const body = await request.json();
  const action = String(body.action || "");

  if (action === "create_folder") {
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Folder name is required." }, { status: 400 });
    const passwordHash = await hashOptionalPassword(body.password);
    const folder = await prisma.sharedFolder.create({
      data: {
        organizationId: user.organizationId,
        name,
        parentId: body.parentId || null,
        visibility: String(body.visibility || "ALL_STAFF"),
        sharedWithIds: Array.isArray(body.sharedWithIds) ? body.sharedWithIds.map(String) : [],
        passwordHash,
        createdById: user.id,
        createdByName: user.fullName,
      },
    });
    return NextResponse.json({ folder: { ...folder, passwordHash: undefined, hasPassword: Boolean(passwordHash) } }, { status: 201 });
  }

  if (action === "create_text") {
    const name = String(body.name || "").trim();
    const textContent = String(body.textContent || "");
    if (!name) return NextResponse.json({ error: "Document title is required." }, { status: 400 });
    const passwordHash = await hashOptionalPassword(body.password);
    const file = await prisma.sharedFile.create({
      data: {
        organizationId: user.organizationId,
        folderId: body.folderId || null,
        name: name.endsWith(".txt") ? name : `${name}.txt`,
        fileKind: "TEXT_NOTE",
        mimeType: "text/plain",
        sizeBytes: Buffer.byteLength(textContent, "utf8"),
        textContent,
        visibility: String(body.visibility || "ALL_STAFF"),
        sharedWithIds: Array.isArray(body.sharedWithIds) ? body.sharedWithIds.map(String) : [],
        passwordHash,
        uploadedById: user.id,
        uploadedByName: user.fullName,
      },
    });
    return NextResponse.json({ file: { ...file, passwordHash: undefined, hasPassword: Boolean(passwordHash) } }, { status: 201 });
  }

  if (action === "unlock") {
    const targetType = String(body.targetType || "file");
    const id = String(body.id || "");
    const password = String(body.password || "");

    if (targetType === "folder") {
      const folder = await prisma.sharedFolder.findFirst({
        where: { id, organizationId: user.organizationId },
      });
      if (!folder || !canAccessSharedItem(user, folder)) {
        return NextResponse.json({ error: "Folder not found or access denied." }, { status: 404 });
      }
      const ok = await verifyItemPassword(password, folder.passwordHash);
      if (!ok) return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
      return NextResponse.json({ unlocked: true });
    }

    const file = await prisma.sharedFile.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!file || !canAccessSharedItem(user, file)) {
      return NextResponse.json({ error: "File not found or access denied." }, { status: 404 });
    }
    const ok = await verifyItemPassword(password, file.passwordHash);
    if (!ok) return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    return NextResponse.json({
      unlocked: true,
      textContent: file.textContent,
    });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const targetType = String(body.targetType || "file");
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const passwordHash =
    body.clearPassword === true
      ? null
      : body.password
      ? await hashOptionalPassword(String(body.password))
      : undefined;

  if (targetType === "folder") {
    const existing = await prisma.sharedFolder.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!existing) return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    const updated = await prisma.sharedFolder.update({
      where: { id },
      data: {
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.visibility ? { visibility: String(body.visibility) } : {}),
        ...(Array.isArray(body.sharedWithIds) ? { sharedWithIds: body.sharedWithIds.map(String) } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
    });
    return NextResponse.json({ folder: { ...updated, passwordHash: undefined, hasPassword: Boolean(updated.passwordHash) } });
  }

  const existing = await prisma.sharedFile.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "File not found." }, { status: 404 });

  const updated = await prisma.sharedFile.update({
    where: { id },
    data: {
      ...(body.name ? { name: String(body.name).trim() } : {}),
      ...(body.textContent !== undefined
        ? {
            textContent: String(body.textContent),
            sizeBytes: Buffer.byteLength(String(body.textContent), "utf8"),
          }
        : {}),
      ...(body.visibility ? { visibility: String(body.visibility) } : {}),
      ...(Array.isArray(body.sharedWithIds) ? { sharedWithIds: body.sharedWithIds.map(String) } : {}),
      ...(passwordHash !== undefined ? { passwordHash } : {}),
    },
  });

  return NextResponse.json({ file: { ...updated, passwordHash: undefined, hasPassword: Boolean(updated.passwordHash) } });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth("documents:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "file";
  const id = searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  if (type === "folder") {
    await prisma.sharedFolder.deleteMany({
      where: { id, organizationId: user.organizationId },
    });
    return NextResponse.json({ ok: true });
  }

  const file = await prisma.sharedFile.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (file?.storagePath) {
    const full = path.join(getUploadsRoot(), file.storagePath);
    await fs.unlink(full).catch(() => {});
  }
  await prisma.sharedFile.deleteMany({
    where: { id, organizationId: user.organizationId },
  });
  return NextResponse.json({ ok: true });
}
