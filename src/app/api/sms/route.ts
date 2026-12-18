import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { getSmsConfig, normalizePhoneNumber, sendSms } from "@/lib/sms";

const sendSmsSchema = z.object({
  recipients: z
    .array(
      z.object({
        name: z.string().min(1),
        phone: z.string().min(6),
      })
    )
    .min(1),
  message: z.string().min(1, "SMS message cannot be empty").max(1600),
  category: z.string().default("SMS_MESSAGE"),
});

export async function GET() {
  const auth = await requireApiAuth("campaigns:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [smsLogs, tenants] = await Promise.all([
    prisma.outboundCommunication.findMany({
      where: {
        organizationId: user.organizationId,
        letterType: { in: ["SMS_MESSAGE", "SMS_CAMPAIGN", "TENANT_SMS_REPORT"] },
      },
      orderBy: { sentAt: "desc" },
      take: 50,
    }),
    prisma.tenant.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true, phone: true, email: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const sms = getSmsConfig();
  return NextResponse.json({
    sms: {
      configured: sms.configured,
      provider: sms.provider,
      senderId: sms.senderId,
      missingVars: sms.missingVars,
    },
    logs: smsLogs,
    tenantsWithPhone: tenants.filter((t) => Boolean(t.phone?.trim())),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("campaigns:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const raw = await request.json().catch(() => ({}));
  const parsed = sendSmsSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid SMS payload" },
      { status: 400 }
    );
  }

  const created = [];
  let delivered = 0;
  const errors: string[] = [];
  let providerUsed = getSmsConfig().provider;

  for (const r of parsed.data.recipients) {
    const normalized = normalizePhoneNumber(r.phone);
    const res = await sendSms({
      to: normalized,
      recipientName: r.name,
      message: parsed.data.message,
    });
    providerUsed = res.provider;
    if (res.ok) delivered += 1;
    else if (res.error) errors.push(`${r.name} (${r.phone}): ${res.error}`);

    const record = await prisma.outboundCommunication.create({
      data: {
        organizationId: user.organizationId,
        recipientName: r.name,
        recipientEmail: normalized || r.phone,
        subject: `SMS to ${r.name}`,
        body: parsed.data.message,
        letterType: parsed.data.category,
        status: res.ok ? "SENT" : "FAILED",
        sentById: user.id,
      },
    });
    created.push(record);
  }

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "SMS_SENT",
    entityType: "OutboundCommunication",
    entityId: created[0]?.id || user.id,
    summary: `Sent SMS to ${delivered}/${created.length} recipient(s) via ${
      providerUsed === "local_log" ? "Local Log (API Ready)" : providerUsed.toUpperCase()
    }`,
  });

  return NextResponse.json(
    {
      sentCount: delivered,
      total: created.length,
      provider: providerUsed,
      errors,
      records: created,
    },
    { status: 201 }
  );
}
