import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createMeetingSchema = z.object({
  title: z.string().min(2, "Meeting title is required"),
  description: z.string().optional().nullable(),
  startTime: z.string().min(1, "Start time is required"),
  durationMinutes: z.coerce.number().int().min(15).max(240).default(45),
  attendeeUserId: z.string().optional().nullable(),
  attendeeNames: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiAuth("meetings:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [meetings, inspections, leases] = await Promise.all([
    prisma.meeting.findMany({
      where: { organizationId: user.organizationId },
      include: {
        hostUser: { select: { id: true, fullName: true, email: true, jobTitle: true } },
        attendeeUser: { select: { id: true, fullName: true, email: true, jobTitle: true } },
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.section8Inspection.findMany({
      where: { organizationId: user.organizationId },
      include: {
        property: { select: { id: true, name: true, addressLine1: true, city: true, state: true } },
        unit: { select: { id: true, unitNumber: true } },
      },
      orderBy: { scheduledDate: "asc" },
      take: 25,
    }),
    prisma.lease.findMany({
      where: { organizationId: user.organizationId, status: { in: ["ACTIVE", "EXPIRING"] } },
      include: {
        tenant: { select: { id: true, fullName: true, email: true, phone: true } },
        property: { select: { id: true, name: true, addressLine1: true } },
        unit: { select: { unitNumber: true } },
      },
      orderBy: { endDate: "asc" },
      take: 25,
    }),
  ]);

  return NextResponse.json({ meetings, inspections, leases });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("meetings:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid meeting details" },
      { status: 400 }
    );
  }

  const start = new Date(parsed.data.startTime);
  const end = new Date(start.getTime() + parsed.data.durationMinutes * 60000);
  const roomCode = `drjoe-${Math.random().toString(36).slice(2, 8)}`;

  const meeting = await prisma.meeting.create({
    data: {
      organizationId: user.organizationId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      startTime: start,
      endTime: end,
      roomCode,
      hostUserId: user.id,
      attendeeUserId: parsed.data.attendeeUserId || null,
      attendeeNames: parsed.data.attendeeNames || null,
      status: "SCHEDULED",
    },
    include: {
      hostUser: { select: { fullName: true } },
      attendeeUser: { select: { fullName: true, jobTitle: true } },
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "MEETING_SCHEDULED",
    entityType: "Meeting",
    entityId: meeting.id,
    summary: `Scheduled meeting "${meeting.title}" (${roomCode})`,
  });

  return NextResponse.json({ meeting }, { status: 201 });
}

const updateMeetingSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  description: z.string().optional().nullable(),
  attendeeNames: z.string().optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("meetings:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const existing = await prisma.meeting.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
  }

  const meeting = await prisma.meeting.update({
    where: { id },
    data: updates,
    include: {
      hostUser: { select: { id: true, fullName: true, email: true, jobTitle: true } },
      attendeeUser: { select: { id: true, fullName: true, email: true, jobTitle: true } },
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "MEETING_UPDATED",
    entityType: "Meeting",
    entityId: meeting.id,
    summary: `Updated meeting "${meeting.title}" (${meeting.status})`,
  });

  return NextResponse.json({ meeting });
}
