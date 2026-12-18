import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { getTermiiConfig, sendTermiiBulkEmails, sendTermiiEmail } from "@/lib/termii";
import { getSmsConfig } from "@/lib/sms";

const contactSchema = z.object({
  kind: z.literal("contact"),
  fullName: z.string().min(1),
  email: z.string().email(),
  category: z.string().default("Investor"),
  groupName: z.string().default("All Contacts"),
});

const importContactsSchema = z.object({
  kind: z.literal("import_contacts"),
  contacts: z
    .array(
      z.object({
        fullName: z.string().min(1),
        email: z.string().email(),
        category: z.string().optional(),
        groupName: z.string().optional(),
      })
    )
    .min(1),
  defaultGroupName: z.string().optional(),
});

const directEmailSchema = z.object({
  kind: z.literal("direct_email"),
  recipients: z
    .array(
      z.object({
        name: z.string().min(1),
        email: z.string().email(),
      })
    )
    .min(1),
  subject: z.string().min(2),
  body: z.string().min(3),
  letterType: z.string().default("DIRECT_EMAIL"),
});

const campaignSchema = z.object({
  kind: z.literal("campaign"),
  subject: z.string().min(3),
  body: z.string().min(5),
  targetGroup: z.string().default("All Contacts"),
  recipientEmails: z.array(z.string().email()).optional(),
});

export async function GET() {
  const auth = await requireApiAuth("campaigns:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [contacts, campaigns, outbound, tenants] = await Promise.all([
    prisma.emailContact.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { fullName: "asc" },
    }),
    prisma.emailCampaign.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.outboundCommunication.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { sentAt: "desc" },
      take: 50,
    }),
    prisma.tenant.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true, phone: true, email: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const termii = getTermiiConfig();
  const sms = getSmsConfig();
  return NextResponse.json({
    contacts,
    campaigns,
    outbound,
    tenantsWithPhone: tenants.filter((t) => Boolean(t.phone?.trim())),
    termii: { configured: termii.configured, missingVars: termii.missingVars },
    sms: {
      configured: sms.configured,
      provider: sms.provider,
      senderId: sms.senderId,
      missingVars: sms.missingVars,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("campaigns:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();

  if (body.kind === "contact") {
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid contact" }, { status: 400 });
    }
    const contact = await prisma.emailContact.upsert({
      where: {
        organizationId_email: {
          organizationId: user.organizationId,
          email: parsed.data.email.toLowerCase(),
        },
      },
      update: {
        fullName: parsed.data.fullName,
        category: parsed.data.category,
        groupName: parsed.data.groupName,
      },
      create: {
        organizationId: user.organizationId,
        fullName: parsed.data.fullName,
        email: parsed.data.email.toLowerCase(),
        category: parsed.data.category,
        groupName: parsed.data.groupName,
      },
    });
    return NextResponse.json({ contact }, { status: 201 });
  }

  if (body.kind === "import_contacts") {
    const parsed = importContactsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "No valid email contacts found in uploaded file." },
        { status: 400 }
      );
    }

    const fallbackGroup = parsed.data.defaultGroupName?.trim() || "Imported Contacts";
    let importedCount = 0;

    for (const item of parsed.data.contacts) {
      await prisma.emailContact.upsert({
        where: {
          organizationId_email: {
            organizationId: user.organizationId,
            email: item.email.trim().toLowerCase(),
          },
        },
        update: {
          fullName: item.fullName.trim(),
          category: item.category?.trim() || "Contact",
          groupName: item.groupName?.trim() || fallbackGroup,
          status: "SUBSCRIBED",
        },
        create: {
          organizationId: user.organizationId,
          fullName: item.fullName.trim(),
          email: item.email.trim().toLowerCase(),
          category: item.category?.trim() || "Contact",
          groupName: item.groupName?.trim() || fallbackGroup,
          status: "SUBSCRIBED",
        },
      });
      importedCount += 1;
    }

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "EMAIL_CONTACTS_IMPORTED",
      entityType: "EmailContact",
      entityId: user.organizationId,
      summary: `Imported ${importedCount} email contacts into "${fallbackGroup}"`,
    });

    return NextResponse.json({ importedCount, groupName: fallbackGroup }, { status: 201 });
  }

  if (body.kind === "direct_email") {
    const parsed = directEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid direct email" }, { status: 400 });
    }

    const created = [];
    let termiiDelivered = 0;
    const termiiErrors: string[] = [];
    let providerUsed: "termii" | "local_log" = "local_log";

    for (const r of parsed.data.recipients) {
      const sendRes = await sendTermiiEmail({
        to: r.email,
        recipientName: r.name,
        subject: parsed.data.subject,
        body: parsed.data.body,
        senderName: user.organizationName,
      });
      providerUsed = sendRes.provider;
      if (sendRes.ok) termiiDelivered += 1;
      else if (sendRes.error) termiiErrors.push(sendRes.error);

      const record = await prisma.outboundCommunication.create({
        data: {
          organizationId: user.organizationId,
          recipientName: r.name,
          recipientEmail: r.email.toLowerCase(),
          subject: parsed.data.subject,
          body: parsed.data.body,
          letterType: parsed.data.letterType,
          status: sendRes.ok ? "SENT" : "FAILED",
          sentById: user.id,
        },
      });
      created.push(record);
    }

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "DIRECT_EMAIL_SENT",
      entityType: "OutboundCommunication",
      entityId: created[0]?.id || user.id,
      summary: `Sent direct email "${parsed.data.subject}" to ${termiiDelivered}/${created.length} recipient(s) via ${providerUsed === "termii" ? "Termii" : "Local Log"}`,
    });

    return NextResponse.json(
      { sentCount: termiiDelivered, total: created.length, provider: providerUsed, errors: termiiErrors, records: created },
      { status: 201 }
    );
  }

  const parsed = campaignSchema.safeParse({ ...body, kind: "campaign" });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid campaign" }, { status: 400 });
  }

  let targetLabel = parsed.data.targetGroup;
  let recipientsList: Array<{ email: string; name?: string }> = [];

  if (parsed.data.recipientEmails && parsed.data.recipientEmails.length > 0) {
    const matched = await prisma.emailContact.findMany({
      where: {
        organizationId: user.organizationId,
        email: { in: parsed.data.recipientEmails.map((e) => e.toLowerCase()) },
      },
      select: { email: true, fullName: true },
    });
    const byEmail = new Map(matched.map((m) => [m.email.toLowerCase(), m.fullName]));
    recipientsList = parsed.data.recipientEmails.map((email) => ({
      email: email.toLowerCase(),
      name: byEmail.get(email.toLowerCase()) || email.split("@")[0],
    }));
    targetLabel = `Selected Contacts (${recipientsList.length})`;
  } else {
    const contacts = await prisma.emailContact.findMany({
      where: {
        organizationId: user.organizationId,
        status: "SUBSCRIBED",
        ...(parsed.data.targetGroup !== "All Contacts" ? { groupName: parsed.data.targetGroup } : {}),
      },
      select: { email: true, fullName: true },
    });
    recipientsList = contacts.map((c) => ({ email: c.email, name: c.fullName }));
  }

  const bulkResult = await sendTermiiBulkEmails({
    recipients: recipientsList,
    subject: parsed.data.subject,
    body: parsed.data.body,
    senderName: user.organizationName,
  });

  const campaign = await prisma.emailCampaign.create({
    data: {
      organizationId: user.organizationId,
      subject: parsed.data.subject,
      body: parsed.data.body,
      targetGroup: targetLabel,
      recipientCount: bulkResult.total,
      deliveredCount: bulkResult.delivered,
      status: bulkResult.failed > 0 && bulkResult.delivered === 0 ? "FAILED" : "SENT",
      sentAt: new Date(),
      createdById: user.id,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "EMAIL_CAMPAIGN_SENT",
    entityType: "EmailCampaign",
    entityId: campaign.id,
    summary: `Launched email campaign "${campaign.subject}" to ${bulkResult.delivered}/${bulkResult.total} contacts via ${bulkResult.provider === "termii" ? "Termii" : "Local Log"}`,
  });

  return NextResponse.json(
    { campaign, delivery: bulkResult },
    { status: 201 }
  );
}
