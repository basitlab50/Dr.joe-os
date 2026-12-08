import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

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

  const [contacts, campaigns, outbound] = await Promise.all([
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
  ]);

  return NextResponse.json({ contacts, campaigns, outbound });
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
    for (const r of parsed.data.recipients) {
      const record = await prisma.outboundCommunication.create({
        data: {
          organizationId: user.organizationId,
          recipientName: r.name,
          recipientEmail: r.email.toLowerCase(),
          subject: parsed.data.subject,
          body: parsed.data.body,
          letterType: parsed.data.letterType,
          status: "SENT",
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
      summary: `Sent direct email "${parsed.data.subject}" to ${created.length} recipient${created.length === 1 ? "" : "s"}`,
    });

    return NextResponse.json({ sentCount: created.length, records: created }, { status: 201 });
  }

  const parsed = campaignSchema.safeParse({ ...body, kind: "campaign" });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid campaign" }, { status: 400 });
  }

  let matchingCount = 0;
  let targetLabel = parsed.data.targetGroup;

  if (parsed.data.recipientEmails && parsed.data.recipientEmails.length > 0) {
    matchingCount = parsed.data.recipientEmails.length;
    targetLabel = `Selected Contacts (${matchingCount})`;
  } else {
    matchingCount = await prisma.emailContact.count({
      where: {
        organizationId: user.organizationId,
        status: "SUBSCRIBED",
        ...(parsed.data.targetGroup !== "All Contacts" ? { groupName: parsed.data.targetGroup } : {}),
      },
    });
  }

  const campaign = await prisma.emailCampaign.create({
    data: {
      organizationId: user.organizationId,
      subject: parsed.data.subject,
      body: parsed.data.body,
      targetGroup: targetLabel,
      recipientCount: matchingCount,
      deliveredCount: matchingCount,
      status: "SENT",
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
    summary: `Launched email campaign "${campaign.subject}" to ${matchingCount} contacts`,
  });

  return NextResponse.json({ campaign }, { status: 201 });
}
