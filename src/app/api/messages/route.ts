import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const sendMessageSchema = z.object({
  threadId: z.string().optional(),
  title: z.string().min(2).optional(),
  threadType: z.enum(["DIRECT", "CHANNEL", "TENANT", "ANNOUNCEMENT"]).default("DIRECT"),
  participantNames: z.string().optional(),
  linkedProperty: z.string().optional().nullable(),
  body: z.string().min(1, "Message cannot be empty"),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("messages:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim().toLowerCase() || "";
  const type = searchParams.get("type") || "";

  const threads = await prisma.messageThread.findMany({
    where: {
      organizationId: user.organizationId,
      ...(type ? { threadType: type } : {}),
    },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const filtered = search
    ? threads.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.participantNames.toLowerCase().includes(search) ||
          (t.linkedProperty && t.linkedProperty.toLowerCase().includes(search)) ||
          t.messages.some((m) => m.body.toLowerCase().includes(search) || m.senderName.toLowerCase().includes(search))
      )
    : threads;

  const [staff, tenants, properties] = await Promise.all([
    prisma.user.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true, jobTitle: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.tenant.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.property.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ threads: filtered, staff, tenants, properties });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("messages:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const raw = await request.json();
  const parsed = sendMessageSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message payload" },
      { status: 400 }
    );
  }

  const { threadId, title, threadType, participantNames, linkedProperty, body } = parsed.data;

  if (threadId) {
    const existing = await prisma.messageThread.findFirst({
      where: { id: threadId, organizationId: user.organizationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Conversation thread not found." }, { status: 404 });
    }

    const message = await prisma.messageItem.create({
      data: {
        organizationId: user.organizationId,
        threadId: existing.id,
        senderName: user.fullName,
        senderRole: user.roleName,
        senderUserId: user.id,
        body,
        isFromOwner: true,
      },
    });

    await prisma.messageThread.update({
      where: { id: existing.id },
      data: { updatedAt: new Date(), unreadCount: 0 },
    });

    return NextResponse.json({ message, threadId: existing.id }, { status: 201 });
  }

  // Create a brand-new thread with initial message
  const threadTitle = title?.trim() || participantNames?.trim() || "New Conversation";
  const thread = await prisma.messageThread.create({
    data: {
      organizationId: user.organizationId,
      title: threadTitle,
      threadType,
      participantNames: participantNames?.trim() || `${user.fullName}, ${threadTitle}`,
      linkedProperty: linkedProperty || null,
      unreadCount: 0,
      messages: {
        create: {
          organizationId: user.organizationId,
          senderName: user.fullName,
          senderRole: user.roleName,
          senderUserId: user.id,
          body,
          isFromOwner: true,
        },
      },
    },
    include: { messages: true },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "MESSAGE_THREAD_CREATED",
    entityType: "MessageThread",
    entityId: thread.id,
    summary: `Started ${threadType} conversation "${thread.title}"`,
  });

  return NextResponse.json({ thread }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("messages:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { threadId } = await request.json();
  if (!threadId) return NextResponse.json({ error: "threadId is required" }, { status: 400 });

  await prisma.messageThread.updateMany({
    where: { id: threadId, organizationId: user.organizationId },
    data: { unreadCount: 0 },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth("messages:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thread id is required" }, { status: 400 });

  await prisma.messageThread.deleteMany({
    where: { id, organizationId: user.organizationId },
  });

  return NextResponse.json({ ok: true });
}
