import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { getTermiiConfig } from "@/lib/termii";
import { getSmsConfig } from "@/lib/sms";

const updateOrgSchema = z.object({
  name: z.string().min(2).optional(),
  primaryColor: z.string().min(4).optional(),
  secondaryColor: z.string().min(4).optional(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  website: z.string().optional().nullable(),
  timezone: z.string().optional(),
});

export async function GET() {
  const auth = await requireApiAuth("settings:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [organization, roles, auditLogs, demoCount] = await Promise.all([
    prisma.organization.findUnique({ where: { id: user.organizationId } }),
    prisma.role.findMany({
      where: { organizationId: user.organizationId },
      include: { _count: { select: { users: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { organizationId: user.organizationId },
      include: { actorUser: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.property.count({
      where: { organizationId: user.organizationId, isDemo: true },
    }),
  ]);

  const integrations = [
    {
      name: "PostgreSQL Database",
      phase: "Phase 1",
      configured: Boolean(process.env.DATABASE_URL),
      status: Boolean(process.env.DATABASE_URL) ? "Connected" : "Not Configured",
      detail: process.env.DATABASE_URL?.includes("127.0.0.1")
        ? "Local Embedded PostgreSQL (PGlite) — swap DATABASE_URL for Supabase/Neon anytime"
        : "Managed PostgreSQL Cluster",
    },
    {
      name: "OpenAI API & Realtime Voice",
      phase: "Phase 2",
      configured: Boolean(process.env.OPENAI_API_KEY),
      status: Boolean(process.env.OPENAI_API_KEY) ? "Configured" : "Pending Configuration",
      detail: "Set OPENAI_API_KEY in .env for Text AI, Voice AI, and Document RAG.",
    },
    {
      name: "LiveKit Video Conferencing",
      phase: "Phase 3",
      configured: Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY),
      status:
        Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY)
          ? "Configured"
          : "Pending Configuration",
      detail: "Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET for Meetings & Rooms.",
    },
    {
      name: "Cloud Object Storage (R2 / S3)",
      phase: "Phase 4",
      configured: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID),
      status:
        Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID)
          ? "Configured"
          : "Local Disk Active (R2/S3 Ready)",
      detail: "Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY for cloud storage.",
    },
    {
      name: "Termii Email Delivery (Campaigns & Tenant Reports)",
      phase: "Phase 5",
      configured: getTermiiConfig().configured,
      status: getTermiiConfig().configured ? "Connected" : "Pending Configuration",
      detail: getTermiiConfig().configured
        ? `Live Termii email delivery active (${getTermiiConfig().baseUrl}).`
        : `Set ${getTermiiConfig().missingVars.join(", ")} in environment variables for live Termii email sending.`,
    },
    {
      name: "SMS Messaging Gateway (Termii SMS / Twilio / Custom API)",
      phase: "Phase 5",
      configured: getSmsConfig().configured,
      status: getSmsConfig().configured ? `Connected (${getSmsConfig().provider.toUpperCase()})` : "API Ready",
      detail: getSmsConfig().configured
        ? `Live SMS delivery active via ${getSmsConfig().provider.toUpperCase()} (Sender: ${getSmsConfig().senderId}).`
        : "Set TERMII_API_KEY + TERMII_SENDER_ID, or TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER, or SMS_WEBHOOK_URL in Vercel / .env.",
    },
  ];

  return NextResponse.json({
    organization,
    roles,
    auditLogs,
    integrations,
    hasDemoData: demoCount > 0,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("settings:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid settings" }, { status: 400 });
  }

  const updated = await prisma.organization.update({
    where: { id: user.organizationId },
    data: {
      ...parsed.data,
      email: parsed.data.email === "" ? null : parsed.data.email,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "ORGANIZATION_UPDATED",
    entityType: "Organization",
    entityId: updated.id,
    summary: `Updated company settings for "${updated.name}"`,
  });

  return NextResponse.json({ organization: updated });
}
