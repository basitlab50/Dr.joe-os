import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createSessionSchema = z.object({
  episodeDate: z.string().min(1, "Wednesday date is required"),
  streamTime: z.string().default("7:00 PM EST"),
  topic: z.string().min(3, "Topic is required"),
  details: z.string().min(5, "Teaching details are required"),
  keyTakeaways: z.string().optional().nullable(),
  platforms: z.string().default("YouTube Live & Facebook Live"),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "DRAFT"]).default("SCHEDULED"),
});

const updateSessionSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "DRAFT"]).optional(),
  topic: z.string().min(3).optional(),
  details: z.string().min(5).optional(),
  keyTakeaways: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiAuth("dashboard:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const sessions = await prisma.worldWednesdaySession.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { episodeDate: "asc" },
  });

  return NextResponse.json({ sessions });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("dashboard:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid session details" },
      { status: 400 }
    );
  }

  const session = await prisma.worldWednesdaySession.create({
    data: {
      organizationId: user.organizationId,
      episodeDate: new Date(parsed.data.episodeDate),
      streamTime: parsed.data.streamTime,
      topic: parsed.data.topic,
      details: parsed.data.details,
      keyTakeaways: parsed.data.keyTakeaways || null,
      platforms: parsed.data.platforms,
      status: parsed.data.status,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "WORLD_WEDNESDAY_CREATED",
    entityType: "WorldWednesdaySession",
    entityId: session.id,
    summary: `Scheduled Wealth Wednesday episode: "${session.topic}"`,
  });

  return NextResponse.json({ session }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("dashboard:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const existing = await prisma.worldWednesdaySession.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Episode not found." }, { status: 404 });
  }

  const session = await prisma.worldWednesdaySession.update({
    where: { id },
    data: updates,
  });

  return NextResponse.json({ session });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth("dashboard:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Session id is required" }, { status: 400 });
  }

  const existing = await prisma.worldWednesdaySession.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Episode not found." }, { status: 404 });
  }

  await prisma.worldWednesdaySession.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
