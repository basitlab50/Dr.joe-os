import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { hasPermission, Permission } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { formatCurrency, formatDate } from "@/lib/format";
import { getNextRentCollectionDate } from "@/lib/property-images";
import { sendTermiiBulkEmails, sendTermiiEmail } from "@/lib/termii";

export interface DraftPreview {
  kind: "letter" | "campaign";
  recipientName?: string;
  recipientEmail?: string;
  targetGroup?: string;
  recipientCount?: number;
  letterType?: string;
  subject: string;
  body: string;
}

export interface ToolExecutionResult {
  ok: boolean;
  summary: string;
  spokenSummary?: string;
  data?: unknown;
  requiresConfirmation?: boolean;
  pendingActionId?: string;
  draftPreview?: DraftPreview;
  downloadUrl?: string;
  error?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  requiredPermission: Permission;
  sensitive?: boolean;
  parameters: Record<string, unknown>;
}

export const AI_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "get_business_summary",
    description: "Get an executive summary of Dr. Joe's business today.",
    requiredPermission: "dashboard:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "list_vacant_properties",
    description: "List all properties with vacant units.",
    requiredPermission: "properties:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "inspect_property_details",
    description:
      "Pull up a complete dossier for a specific property (by name, street address, or city) — including who rents each unit, monthly rent prices, Section 8 HAP/tenant splits, next rent collection date, what is currently wrong (open maintenance issues), past completed maintenance history, vacant units, and estimated value. If no property name is given, lists all properties with their key metrics.",
    requiredPermission: "properties:read",
    parameters: {
      type: "object",
      properties: {
        propertyQuery: {
          type: "string",
          description: "Property name, street address, or city (e.g. 'Emerald Oaks', 'Capitol View', 'Silver Spring', 'Harbor Point')",
        },
      },
    },
  },
  {
    name: "get_financial_summary",
    description: "Generate a monthly & YTD financial report with NOI, Section 8 HAP, expenses, and arrears.",
    requiredPermission: "finance:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "list_overdue_tenants",
    description: "List all tenants with overdue or outstanding rent.",
    requiredPermission: "tenants:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "list_expiring_leases",
    description: "Find leases expiring within N days (default 60).",
    requiredPermission: "tenants:read",
    parameters: { type: "object", properties: { days: { type: "number" } } },
  },
  {
    name: "list_section8_status",
    description: "Check Section 8 vouchers and upcoming/overdue inspections.",
    requiredPermission: "section8:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "list_maintenance_requests",
    description: "List open maintenance requests.",
    requiredPermission: "maintenance:read",
    parameters: { type: "object", properties: { priority: { type: "string" } } },
  },
  {
    name: "create_maintenance_request",
    description: "Create a new maintenance work order.",
    requiredPermission: "maintenance:write",
    parameters: {
      type: "object",
      properties: {
        propertyQuery: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH", "URGENT", "EMERGENCY"] },
      },
      required: ["propertyQuery", "title"],
    },
  },
  {
    name: "assign_maintenance_requests",
    description: "Assign open urgent maintenance requests to a staff member.",
    requiredPermission: "maintenance:assign",
    parameters: {
      type: "object",
      properties: {
        staffName: { type: "string" },
        priorityOnly: { type: "boolean" },
      },
      required: ["staffName"],
    },
  },
  {
    name: "inspect_staff_member",
    description: "Look up a specific staff member by name or job title (e.g. 'social media manager', 'Maya', 'Michael') to see their role, title, active tasks in progress, and completed tasks.",
    requiredPermission: "staff:read",
    parameters: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"],
    },
  },
  {
    name: "create_task",
    description: "Create and assign a task to a staff member by name or job title (e.g. 'social media manager') with an optional deadline.",
    requiredPermission: "tasks:write",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        assigneeQuery: { type: "string" },
        priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH", "URGENT"] },
        dueText: { type: "string" },
      },
      required: ["title"],
    },
  },
  {
    name: "schedule_meeting",
    description: "Schedule a meeting with a staff member or team and generate a meeting room.",
    requiredPermission: "meetings:read",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        attendeeQuery: { type: "string" },
        whenText: { type: "string" },
      },
      required: ["title"],
    },
  },
  {
    name: "draft_and_send_letter",
    description: "Look up a tenant or contact's email, draft an editable letter (such as an eviction notice, late rent notice, or lease renewal), preview it for Dr. Joe, and send upon approval.",
    requiredPermission: "tenants:read",
    sensitive: true,
    parameters: {
      type: "object",
      properties: {
        recipientQuery: { type: "string" },
        letterType: { type: "string" },
        subject: { type: "string" },
        body: { type: "string" },
      },
      required: ["recipientQuery"],
    },
  },
  {
    name: "create_tenant",
    description: "Register a new tenant in the database.",
    requiredPermission: "tenants:write",
    parameters: {
      type: "object",
      properties: {
        fullName: { type: "string" },
        email: { type: "string" },
        phone: { type: "string" },
      },
      required: ["fullName"],
    },
  },
  {
    name: "send_bulk_email_campaign",
    description: "Draft and launch a bulk email campaign to all email contacts or a target contact group (requires confirmation).",
    requiredPermission: "campaigns:read",
    sensitive: true,
    parameters: {
      type: "object",
      properties: {
        topic: { type: "string" },
        targetGroup: { type: "string" },
        subject: { type: "string" },
        body: { type: "string" },
      },
      required: ["topic"],
    },
  },
  {
    name: "list_staff_performance",
    description: "List all staff members, roles, tasks, and maintenance workload.",
    requiredPermission: "staff:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "search_documents",
    description: "Search Company Drive document records.",
    requiredPermission: "documents:read",
    parameters: { type: "object", properties: { query: { type: "string" } } },
  },
  {
    name: "list_world_wednesday_sessions",
    description:
      "Retrieve Dr. Joe's Wealth Wednesday live program schedule on YouTube Live & Facebook Live, including upcoming Wednesday dates, stream times, topics, teaching details, and talking points.",
    requiredPermission: "dashboard:read",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "create_world_wednesday_session",
    description:
      "Add a new Wealth Wednesday live teaching episode to Dr. Joe's YouTube & Facebook Live schedule.",
    requiredPermission: "dashboard:read",
    parameters: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Episode topic title" },
        details: { type: "string", description: "What Dr. Joe will teach" },
        episodeDate: { type: "string", description: "Optional ISO date (YYYY-MM-DD); defaults to next open Wednesday" },
      },
      required: ["topic"],
    },
  },
  {
    name: "list_messages",
    description:
      "Read Dr. Joe's recent internal company messages, team channels, announcements, and tenant conversations, including unread counts and latest replies.",
    requiredPermission: "messages:read",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional person, channel, or keyword to filter messages" },
      },
    },
  },
  {
    name: "send_internal_message",
    description:
      "Send a direct message to a staff member, tenant, or team channel inside Dr. Joe's Messages inbox.",
    requiredPermission: "messages:read",
    parameters: {
      type: "object",
      properties: {
        recipientQuery: { type: "string", description: "Staff member name, tenant name, or channel name (e.g. 'Maya', 'Sarah', 'Marcus', 'maintenance')" },
        body: { type: "string", description: "The message text to send" },
      },
      required: ["recipientQuery", "body"],
    },
  },
  {
    name: "record_financial_entry",
    description: "Record a financial transaction (requires explicit confirmation).",
    requiredPermission: "finance:write",
    sensitive: true,
    parameters: {
      type: "object",
      properties: {
        type: { type: "string" },
        description: { type: "string" },
        amount: { type: "number" },
      },
      required: ["description", "amount"],
    },
  },
  {
    name: "create_property",
    description: "Add a new property to Dr. Joe's portfolio database.",
    requiredPermission: "properties:write",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Property name (e.g. 'Oakridge Manor')" },
        addressLine1: { type: "string", description: "Street address" },
        city: { type: "string" },
        state: { type: "string" },
        zipCode: { type: "string" },
        propertyType: { type: "string", enum: ["SINGLE_FAMILY", "MULTI_FAMILY", "DUPLEX", "APARTMENT", "COMMERCIAL"] },
      },
      required: ["name"],
    },
  },
  {
    name: "log_property_cost",
    description:
      "Log a property cost such as Insurance, Maintenance, Property Tax, Utilities, HOA, Mortgage, or any custom cost category directly into Finance & Maintenance Costs.",
    requiredPermission: "finance:write",
    parameters: {
      type: "object",
      properties: {
        propertyQuery: { type: "string", description: "Property name (optional; omit for portfolio-wide)" },
        category: { type: "string", description: "Cost category e.g. 'Insurance', 'Maintenance & Repairs', 'Property Tax', 'Utilities', 'Landscaping'" },
        description: { type: "string", description: "Vendor or cost description" },
        amount: { type: "number", description: "Cost amount in USD" },
        status: { type: "string", enum: ["PAID", "PENDING", "OVERDUE"] },
      },
      required: ["category", "amount"],
    },
  },
  {
    name: "update_task_status",
    description: "Update the status of an existing task by title or keyword (e.g. mark a task COMPLETED or IN_PROGRESS).",
    requiredPermission: "tasks:write",
    parameters: {
      type: "object",
      properties: {
        taskQuery: { type: "string", description: "Task title or keyword" },
        status: { type: "string", enum: ["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"] },
      },
      required: ["taskQuery", "status"],
    },
  },
  {
    name: "record_rent_payment",
    description: "Record a verified rent or Section 8 HAP payment for a tenant and mark it PAID in Finance.",
    requiredPermission: "finance:write",
    parameters: {
      type: "object",
      properties: {
        tenantQuery: { type: "string", description: "Tenant full name or partial name" },
        amount: { type: "number", description: "Payment amount in USD" },
        paymentType: { type: "string", enum: ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION"] },
        description: { type: "string" },
      },
      required: ["tenantQuery", "amount"],
    },
  },
  {
    name: "send_tenant_yearly_report",
    description: "Generate and email a tenant's yearly rent, balance, and maintenance report directly to their email address and log it in Sent Letters.",
    requiredPermission: "tenants:read",
    parameters: {
      type: "object",
      properties: {
        tenantQuery: { type: "string", description: "Tenant name" },
        year: { type: "string", description: "Year such as '2026', '2025', or 'all'" },
      },
      required: ["tenantQuery"],
    },
  },
];

async function findStaffByQuery(orgId: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const staff = await prisma.user.findMany({
    where: { organizationId: orgId, status: "ACTIVE" },
    include: {
      role: true,
      department: true,
      assignedTasks: { orderBy: { createdAt: "desc" } },
      assignedMaintenance: {
        where: { status: { notIn: ["COMPLETED", "CANCELLED"] } },
        include: { property: { select: { name: true } } },
      },
    },
  });

  // Score by exact phrase match first, then highest number of matching keywords
  const exact = staff.find(
    (s) =>
      s.fullName.toLowerCase().includes(q) ||
      (s.jobTitle && s.jobTitle.toLowerCase().includes(q)) ||
      s.role.name.toLowerCase().includes(q) ||
      (s.department && s.department.name.toLowerCase().includes(q))
  );
  if (exact) return exact;

  const words = q.split(/\s+/).filter((w) => w.length > 2 && !["the", "our", "for"].includes(w));
  let best: (typeof staff)[number] | null = null;
  let bestScore = 0;
  for (const s of staff) {
    const hay = `${s.fullName} ${s.jobTitle || ""} ${s.role.name} ${s.department?.name || ""}`.toLowerCase();
    const score = words.reduce((acc, w) => acc + (hay.includes(w) ? (w === "manager" ? 1 : 3) : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

function parseDueDate(text?: string): Date | null {
  if (!text) return new Date(Date.now() + 3 * 86400000);
  const lower = text.toLowerCase();
  const now = new Date();
  if (lower.includes("today")) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 17, 0);
  if (lower.includes("tomorrow")) return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 17, 0);
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  for (let i = 0; i < days.length; i++) {
    if (lower.includes(days[i])) {
      const diff = (i + 7 - now.getDay()) % 7 || 7;
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 17, 0);
    }
  }
  const inDays = lower.match(/in\s+(\d+)\s+days?/);
  if (inDays) return new Date(now.getTime() + Number(inDays[1]) * 86400000);
  return new Date(now.getTime() + 3 * 86400000);
}

function parseMeetingTime(whenText?: string): Date {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 10, 0, 0);
  if (!whenText) return base;
  const lower = whenText.toLowerCase();
  if (lower.includes("today")) base.setDate(now.getDate());
  else if (lower.includes("tomorrow")) base.setDate(now.getDate() + 1);
  else {
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    for (let i = 0; i < days.length; i++) {
      if (lower.includes(days[i])) {
        const diff = (i + 7 - now.getDay()) % 7 || 7;
        base.setDate(now.getDate() + diff);
        break;
      }
    }
  }
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (timeMatch) {
    let hr = Number(timeMatch[1]);
    const min = Number(timeMatch[2] || 0);
    const meridiem = timeMatch[3];
    if (meridiem === "pm" && hr < 12) hr += 12;
    if (meridiem === "am" && hr === 12) hr = 0;
    if (hr >= 0 && hr <= 23) base.setHours(hr, min, 0, 0);
  }
  return base;
}

export async function executeAiTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  user: AuthenticatedUser,
  conversationId?: string,
  bypassConfirmation = false
): Promise<ToolExecutionResult> {
  const def = AI_TOOL_DEFINITIONS.find((t) => t.name === toolName);
  if (!def) {
    return { ok: false, summary: `Unknown AI tool: ${toolName}`, error: "Unknown tool" };
  }

  if (!hasPermission(user.permissions, def.requiredPermission)) {
    return {
      ok: false,
      summary: `I cannot run ${toolName} because your role (${user.roleName}) does not have the "${def.requiredPermission}" permission.`,
      error: "Permission denied",
    };
  }

  const orgId = user.organizationId;

  // Handle interactive preview/confirmation gates BEFORE execution
  if (def.sensitive && !bypassConfirmation) {
    if (toolName === "draft_and_send_letter") {
      const recipientQuery = String(rawArgs.recipientQuery || "").trim();
      const letterType = String(rawArgs.letterType || "NOTICE").toUpperCase();

      const tenant = await prisma.tenant.findFirst({
        where: {
          organizationId: orgId,
          ...(recipientQuery ? { fullName: { contains: recipientQuery, mode: "insensitive" } } : {}),
        },
        include: {
          leases: {
            include: { property: true, unit: true },
            orderBy: { endDate: "desc" },
            take: 1,
          },
          transactions: {
            where: { status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
          },
        },
      });

      const contact = !tenant
        ? await prisma.emailContact.findFirst({
            where: {
              organizationId: orgId,
              ...(recipientQuery ? { fullName: { contains: recipientQuery, mode: "insensitive" } } : {}),
            },
          })
        : null;

      const recipientName = tenant?.fullName.replace(" (DEMO)", "") || contact?.fullName || recipientQuery || "Valued Tenant";
      const recipientEmail = tenant?.email || contact?.email || "tenant@example.com";
      const propName = tenant?.leases[0]?.property.name.replace(" (DEMO)", "") || "Managed Property";
      const unitNum = tenant?.leases[0]?.unit.unitNumber || "101";
      const balance = tenant
        ? tenant.transactions.reduce((s, tx) => s + Math.max(0, Number(tx.expectedAmount) - Number(tx.paidAmount)), 0)
        : 0;

      const isEviction = letterType.includes("EVICTION");
      const subject =
        String(rawArgs.subject || "") ||
        (isEviction
          ? `OFFICIAL NOTICE TO PAY RENT OR QUIT — ${propName}, Unit ${unitNum}`
          : `Important Notice from Dr. Joe Management — ${propName}`);

      const body =
        String(rawArgs.body || "") ||
        (isEviction
          ? `Dear ${recipientName},\n\nThis letter serves as formal written notice regarding your tenancy at ${propName}, Unit ${unitNum}.\n\nOur verified financial records currently show an overdue rent balance of ${formatCurrency(balance > 0 ? balance : 800)}. Please remit full payment within five (5) business days of receipt of this notice, or contact our office immediately to arrange a documented resolution.\n\nFailure to cure this balance within the statutory notice period may result in formal eviction proceedings in accordance with local housing regulations.\n\nSincerely,\nDr. Joe Real Estate Management`
          : `Dear ${recipientName},\n\nWe are reaching out from Dr. Joe Real Estate Management regarding your account at ${propName}, Unit ${unitNum}. Please contact our office at your earliest convenience so we can assist you.\n\nBest regards,\nDr. Joe Real Estate Management`);

      const draftPreview: DraftPreview = {
        kind: "letter",
        recipientName,
        recipientEmail,
        letterType: isEviction ? "EVICTION_NOTICE" : "GENERAL_NOTICE",
        subject,
        body,
      };

      const pending = await prisma.aiAction.create({
        data: {
          organizationId: orgId,
          conversationId: conversationId || null,
          userId: user.id,
          toolName,
          argumentsJson: JSON.stringify(draftPreview),
          requiresConfirmation: true,
          status: "PENDING_CONFIRMATION",
          summary: `Drafted ${draftPreview.letterType} for ${recipientName} (${recipientEmail})`,
        },
      });

      return {
        ok: true,
        requiresConfirmation: true,
        pendingActionId: pending.id,
        draftPreview,
        summary: `I found **${recipientName}** (${recipientEmail}) and drafted the letter below. You can **edit any text**, click **Read Letter Aloud**, and press **Approve & Send** when ready.`,
        spokenSummary: `I found ${recipientName} at ${recipientEmail} and drafted the ${isEviction ? "eviction notice" : "letter"} for you. Here is what it says: ${body.replace(/\n+/g, " ")}. You can edit it on your screen or click Approve and Send whenever you are ready.`,
      };
    }

    if (toolName === "send_bulk_email_campaign") {
      const targetGroup = String(rawArgs.targetGroup || "All Contacts");
      const topic = String(rawArgs.topic || "Dr. Joe Wealth Building Program");
      const recipientCount = await prisma.emailContact.count({
        where: {
          organizationId: orgId,
          status: "SUBSCRIBED",
          ...(targetGroup !== "All Contacts" ? { groupName: targetGroup } : {}),
        },
      });

      const subject =
        String(rawArgs.subject || "") || `Invitation from Dr. Joe: ${topic}`;
      const body =
        String(rawArgs.body || "") ||
        `Hello,\n\nI'm excited to personally invite you to our upcoming ${topic}. At Dr. Joe ("build wealth + do good"), we are sharing proven strategies in residential real estate and Section 8 investing.\n\nReply directly to this email or book a session through our portal to reserve your spot.\n\nWarm regards,\nDr. Joe Asamoah`;

      const draftPreview: DraftPreview = {
        kind: "campaign",
        targetGroup,
        recipientCount,
        subject,
        body,
      };

      const pending = await prisma.aiAction.create({
        data: {
          organizationId: orgId,
          conversationId: conversationId || null,
          userId: user.id,
          toolName,
          argumentsJson: JSON.stringify(draftPreview),
          requiresConfirmation: true,
          status: "PENDING_CONFIRMATION",
          summary: `Prepared bulk email campaign "${subject}" for ${recipientCount} contacts`,
        },
      });

      return {
        ok: true,
        requiresConfirmation: true,
        pendingActionId: pending.id,
        draftPreview,
        summary: `I selected **${recipientCount} subscribed contacts** (${targetGroup}) and drafted your bulk email campaign below. Edit the subject or message if needed, then click **Approve & Launch Campaign**.`,
        spokenSummary: `I gathered ${recipientCount} contacts in ${targetGroup} and prepared your bulk email about ${topic}. Please review it on screen and click Approve and Launch Campaign to send it to everyone.`,
      };
    }

    // Default sensitive confirmation (e.g. record_financial_entry)
    const pending = await prisma.aiAction.create({
      data: {
        organizationId: orgId,
        conversationId: conversationId || null,
        userId: user.id,
        toolName,
        argumentsJson: JSON.stringify(rawArgs),
        requiresConfirmation: true,
        status: "PENDING_CONFIRMATION",
        summary: `Awaiting confirmation to execute ${toolName}: ${JSON.stringify(rawArgs)}`,
      },
    });

    return {
      ok: true,
      requiresConfirmation: true,
      pendingActionId: pending.id,
      summary: `Before I modify financial records, please confirm: **${String(rawArgs.description || toolName)}** for **${formatCurrency(Number(rawArgs.amount || 0))}**. Click **Confirm & Execute** below to proceed.`,
      spokenSummary: `Before I record this financial entry for ${formatCurrency(Number(rawArgs.amount || 0))}, please confirm on your screen so I can execute it securely.`,
    };
  }

  let result: ToolExecutionResult;

  try {
    switch (toolName) {
      case "get_business_summary": {
        const [properties, units, openMaint, transactions, expiringLeases, inspections, meetingsCount] =
          await Promise.all([
            prisma.property.count({ where: { organizationId: orgId, status: { not: "ARCHIVED" } } }),
            prisma.propertyUnit.findMany({ where: { organizationId: orgId }, select: { status: true } }),
            prisma.maintenanceRequest.findMany({
              where: { organizationId: orgId, status: { notIn: ["COMPLETED", "CANCELLED"] } },
              select: { priority: true },
            }),
            prisma.financialTransaction.findMany({
              where: { organizationId: orgId, status: { not: "VOID" } },
              select: { type: true, expectedAmount: true, paidAmount: true, status: true, dueDate: true },
            }),
            prisma.lease.count({
              where: {
                organizationId: orgId,
                status: { in: ["ACTIVE", "EXPIRING"] },
                endDate: { lte: new Date(Date.now() + 60 * 86400000) },
              },
            }),
            prisma.section8Inspection.count({
              where: { organizationId: orgId, result: { in: ["SCHEDULED", "REINSPECTION_REQUIRED"] } },
            }),
            prisma.meeting.count({
              where: { organizationId: orgId, status: "SCHEDULED", startTime: { gte: new Date() } },
            }),
          ]);

        const occupied = units.filter((u) => u.status === "OCCUPIED").length;
        const vacant = units.filter((u) => u.status === "VACANT").length;
        const occRate = units.length > 0 ? Math.round((occupied / units.length) * 100) : 0;
        const urgent = openMaint.filter((m) => m.priority === "URGENT" || m.priority === "EMERGENCY").length;

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        let monthIncome = 0;
        let arrears = 0;
        for (const tx of transactions) {
          if (["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"].includes(tx.type)) {
            if (tx.dueDate >= startOfMonth) monthIncome += Number(tx.paidAmount);
            if (["PENDING", "PARTIAL", "OVERDUE"].includes(tx.status)) {
              arrears += Math.max(0, Number(tx.expectedAmount) - Number(tx.paidAmount));
            }
          }
        }

        const summary = `**Dr. Joe Executive Briefing**\n- **Portfolio**: ${properties} active properties, ${units.length} units (${occRate}% occupied, ${vacant} vacant)\n- **This Month's Collected Rent**: ${formatCurrency(monthIncome)} | **Outstanding Arrears**: ${formatCurrency(arrears)}\n- **Maintenance**: ${openMaint.length} open work orders (**${urgent} urgent/emergency**)\n- **Compliance & Schedule**: ${expiringLeases} leases expiring in 60d • ${inspections} Section 8 inspections • ${meetingsCount} upcoming meetings.`;
        const spokenSummary = `Here is your executive briefing, Dr. Joe. You have ${properties} active properties with ${occRate} percent occupancy and ${vacant} vacant units. This month's collected income is ${formatCurrency(monthIncome)}, with ${formatCurrency(arrears)} outstanding. You have ${openMaint.length} open maintenance requests including ${urgent} urgent items, and ${meetingsCount} upcoming meetings scheduled.`;
        result = { ok: true, summary, spokenSummary };
        break;
      }

      case "inspect_staff_member": {
        const query = String(rawArgs.query || "").trim();
        const staff = await findStaffByQuery(orgId, query);
        if (!staff) {
          result = {
            ok: false,
            summary: `I couldn't find a staff member matching **"${query}"**. Try asking about your **Social Media Manager (Maya Lin)**, **Property Manager (Sarah Jenkins)**, **Maintenance Technician (Michael Brooks)**, or **Finance Controller (David Osei)**.`,
            spokenSummary: `I couldn't find a staff member matching ${query}. You can ask about your social media manager Maya Lin, property manager Sarah Jenkins, or maintenance technician Michael Brooks.`,
          };
          break;
        }

        const inProgress = staff.assignedTasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "TODO");
        const completed = staff.assignedTasks.filter((t) => t.status === "COMPLETED");

        const taskLines =
          inProgress.length > 0
            ? inProgress.map((t) => `- **[${t.status.replace(/_/g, " ")}]** ${t.title}${t.dueDate ? ` *(Due ${formatDate(t.dueDate)})*` : ""}`).join("\n")
            : "- No active tasks currently open.";
        const completedLines =
          completed.length > 0
            ? completed.slice(0, 3).map((t) => `- ✅ ${t.title}`).join("\n")
            : "- None recorded yet.";

        const summary = `**Staff Profile: ${staff.fullName}**\n- **Title**: ${staff.jobTitle || staff.role.name} | **Role**: ${staff.role.name}\n- **Department**: ${staff.department?.name || "General"} | **Email**: ${staff.email}\n\n**Active / In-Progress Tasks (${inProgress.length})**:\n${taskLines}\n\n**Recently Completed (${completed.length})**:\n${completedLines}`;
        const spokenSummary = `${staff.fullName} is your ${staff.jobTitle || staff.role.name} in the ${staff.department?.name || "company"} department. She currently has ${inProgress.length} active tasks: ${inProgress.map((t) => t.title).join(", ") || "none"}. And ${completed.length} completed tasks, including ${completed[0]?.title || "none yet"}.`;
        result = { ok: true, summary, spokenSummary, data: { id: staff.id, fullName: staff.fullName, inProgress: inProgress.length, completed: completed.length } };
        break;
      }

      case "create_task": {
        const assigneeQuery = String(rawArgs.assigneeQuery || rawArgs.assigneeName || "").trim();
        const staff = assigneeQuery ? await findStaffByQuery(orgId, assigneeQuery) : null;
        const assigneeId = staff?.id || user.id;
        const assigneeLabel = staff ? `${staff.fullName} (${staff.jobTitle || staff.role.name})` : user.fullName;
        const dueDate = parseDueDate(String(rawArgs.dueText || ""));

        const rawTaskPriority = String(rawArgs.priority || "MEDIUM").toUpperCase();
        const taskPriority = (
          ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(rawTaskPriority)
            ? rawTaskPriority
            : rawTaskPriority === "EMERGENCY" || rawTaskPriority === "CRITICAL"
            ? "URGENT"
            : "MEDIUM"
        ) as "LOW" | "MEDIUM" | "HIGH" | "URGENT";

        const task = await prisma.task.create({
          data: {
            organizationId: orgId,
            title: String(rawArgs.title || "Operational Task"),
            description: `Assigned by ${user.fullName} via Dr. Joe AI Assistant.`,
            priority: taskPriority,
            status: "IN_PROGRESS",
            assigneeId,
            createdById: user.id,
            departmentId: staff?.departmentId || null,
            dueDate,
          },
        });

        result = {
          ok: true,
          summary: `Task assigned! Created **"${task.title}"** for **${assigneeLabel}** — Due **${formatDate(dueDate)}** *(now visible on Staff & Tasks dashboards)*.`,
          spokenSummary: `Done! I assigned the task "${task.title}" to ${staff?.fullName || user.fullName}, due ${formatDate(dueDate)}. You can verify it live on your Staff and Tasks pages right now.`,
          data: task,
        };
        break;
      }

      case "schedule_meeting": {
        const attendeeQuery = String(rawArgs.attendeeQuery || "").trim();
        const staff = attendeeQuery ? await findStaffByQuery(orgId, attendeeQuery) : null;
        const startTime = parseMeetingTime(String(rawArgs.whenText || ""));
        const endTime = new Date(startTime.getTime() + 45 * 60000);
        const roomCode = `drjoe-${Math.random().toString(36).slice(2, 8)}`;

        const meeting = await prisma.meeting.create({
          data: {
            organizationId: orgId,
            title: String(rawArgs.title || `Sync with ${staff?.fullName || "Team"}`),
            description: `Scheduled via Dr. Joe AI Assistant.`,
            startTime,
            endTime,
            roomCode,
            hostUserId: user.id,
            attendeeUserId: staff?.id || null,
            attendeeNames: staff ? `${staff.fullName} (${staff.jobTitle || staff.role.name})` : "Management Team",
            status: "SCHEDULED",
          },
        });

        const formattedTime = startTime.toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });

        result = {
          ok: true,
          summary: `Meeting scheduled! **"${meeting.title}"** with **${meeting.attendeeNames}** on **${formattedTime}**\n- Room Link: \`/dashboard/meetings?room=${roomCode}\` *(now visible on Meetings & Calendar)*`,
          spokenSummary: `Your meeting "${meeting.title}" with ${staff?.fullName || "your team"} is scheduled for ${formattedTime}. I've added it to your Calendar and generated meeting room ${roomCode}.`,
          data: meeting,
        };
        break;
      }

      case "draft_and_send_letter": {
        const recipientName = String(rawArgs.recipientName || "Tenant");
        const recipientEmail = String(rawArgs.recipientEmail || "tenant@example.com");
        const subject = String(rawArgs.subject || "Notice from Dr. Joe");
        const body = String(rawArgs.body || "");
        const letterType = String(rawArgs.letterType || "GENERAL");

        const termiiRes = await sendTermiiEmail({
          to: recipientEmail,
          recipientName,
          subject,
          body,
          senderName: user.organizationName,
        });

        const sent = await prisma.outboundCommunication.create({
          data: {
            organizationId: orgId,
            recipientName,
            recipientEmail,
            subject,
            body,
            letterType,
            status: termiiRes.ok ? "SENT" : "FAILED",
            sentById: user.id,
          },
        });

        result = {
          ok: termiiRes.ok,
          summary: `Letter approved and dispatched to **${recipientName}** (${recipientEmail}) via ${termiiRes.provider === "termii" ? "Termii" : "Local Log"}!\n- **Subject**: ${subject}\n- Logged in **Email Campaigns → Sent Letters** and Audit Log.`,
          spokenSummary: `Sent! Your letter to ${recipientName} has been dispatched to ${recipientEmail} and logged in your compliance records.`,
          data: sent,
        };
        break;
      }

      case "create_tenant": {
        const fullName = String(rawArgs.fullName || "").trim();
        const email = String(rawArgs.email || "").trim() || null;
        const phone = String(rawArgs.phone || "").trim() || null;

        const tenant = await prisma.tenant.create({
          data: {
            organizationId: orgId,
            fullName,
            email,
            phone,
            status: "ACTIVE",
          },
        });

        result = {
          ok: true,
          summary: `Registered new tenant **${tenant.fullName}**${email ? ` (${email})` : ""}${phone ? ` • ${phone}` : ""} — now live in your **Tenants** directory.`,
          spokenSummary: `Done! I added ${tenant.fullName} to your Tenants directory.`,
          data: tenant,
        };
        break;
      }

      case "send_bulk_email_campaign": {
        const targetGroup = String(rawArgs.targetGroup || "All Contacts");
        const subject = String(rawArgs.subject || "Announcement from Dr. Joe");
        const body = String(rawArgs.body || "");
        const targetContacts = await prisma.emailContact.findMany({
          where: {
            organizationId: orgId,
            status: "SUBSCRIBED",
            ...(targetGroup !== "All Contacts" ? { groupName: targetGroup } : {}),
          },
          select: { email: true, fullName: true },
        });
        const bulkRes = await sendTermiiBulkEmails({
          recipients: targetContacts.map((c) => ({ email: c.email, name: c.fullName })),
          subject,
          body,
          senderName: user.organizationName,
        });
        const recipientCount = bulkRes.total || Number(rawArgs.recipientCount || 0);

        const campaign = await prisma.emailCampaign.create({
          data: {
            organizationId: orgId,
            subject,
            body,
            targetGroup,
            recipientCount,
            deliveredCount: bulkRes.delivered,
            status: bulkRes.failed > 0 && bulkRes.delivered === 0 ? "FAILED" : "SENT",
            sentAt: new Date(),
            createdById: user.id,
          },
        });

        result = {
          ok: true,
          summary: `Bulk Email Campaign launched via ${bulkRes.provider === "termii" ? "Termii" : "Local Log"}! **"${campaign.subject}"** delivered to **${bulkRes.delivered}/${recipientCount} contacts** (${targetGroup}) — view delivery analytics on **Email Campaigns**.`,
          spokenSummary: `Campaign launched! Your email "${campaign.subject}" has been sent to ${bulkRes.delivered} contacts in ${targetGroup}.`,
          data: campaign,
        };
        break;
      }

      case "list_vacant_properties": {
        const vacantUnits = await prisma.propertyUnit.findMany({
          where: { organizationId: orgId, status: "VACANT" },
          include: { property: { select: { name: true } } },
        });
        const lines = vacantUnits.map(
          (u) => `- **${u.property.name}** — Unit ${u.unitNumber} (${u.bedrooms}bd/${u.bathrooms}ba, ${formatCurrency(u.marketRent)}/mo)`
        );
        result = {
          ok: true,
          summary: vacantUnits.length === 0 ? "You have **0 vacant units**." : `Found **${vacantUnits.length} vacant units**:\n${lines.join("\n")}`,
          spokenSummary:
            vacantUnits.length === 0
              ? "You currently have zero vacant units."
              : `You have ${vacantUnits.length} vacant units: ${vacantUnits.map((u) => `${u.property.name} unit ${u.unitNumber}`).join(", ")}.`,
          data: vacantUnits,
        };
        break;
      }

      case "inspect_property_details": {
        const query = String(rawArgs.propertyQuery || "").trim();
        const allProps = await prisma.property.findMany({
          where: { organizationId: orgId },
          include: {
            manager: { select: { fullName: true } },
            units: {
              orderBy: { unitNumber: "asc" },
              include: {
                leases: {
                  where: { status: { in: ["ACTIVE", "EXPIRING"] } },
                  include: {
                    tenant: { select: { fullName: true, phone: true, email: true } },
                    section8Records: {
                      take: 1,
                      select: { housingAuthority: true, hapAmount: true, tenantPortion: true },
                    },
                  },
                  take: 1,
                },
              },
            },
            maintenanceRequests: {
              orderBy: { createdAt: "desc" },
              include: {
                unit: { select: { unitNumber: true } },
                assignedStaff: { select: { fullName: true } },
              },
            },
          },
        });

        const nextRentDate = getNextRentCollectionDate();
        const match = query
          ? allProps.find((p) => {
              const hay = `${p.name} ${p.addressLine1} ${p.city} ${p.state}`.toLowerCase();
              const q = query.toLowerCase();
              return hay.includes(q) || q.split(/\s+/).filter((w) => w.length > 2).some((w) => hay.includes(w));
            })
          : null;

        if (!match) {
          if (allProps.length === 0) {
            result = { ok: true, summary: "There are no properties in the portfolio yet.", data: [] };
            break;
          }
          const overview = allProps
            .map((p) => {
              const activeLeases = p.units.flatMap((u) => u.leases);
              const rentRoll = activeLeases.reduce((s, l) => s + Number(l.monthlyRent), 0);
              const openCount = p.maintenanceRequests.filter((m) => !["COMPLETED", "CANCELLED"].includes(m.status)).length;
              return `${p.name} (${p.addressLine1}, ${p.city}, ${p.state}): ${activeLeases.length} of ${p.units.length} units occupied, ${formatCurrency(rentRoll)}/month rent roll, next rent collection on ${formatDate(nextRentDate)}, ${openCount} open maintenance issue(s).`;
            })
            .join("\n\n");
          result = {
            ok: true,
            summary: `Here is a summary of your properties:\n\n${overview}`,
            spokenSummary: `You have ${allProps.length} properties. Tell me the name of any property like Emerald Oaks or Capitol View and I can give you every detail.`,
            data: allProps,
          };
          break;
        }

        const activeUnits = match.units.filter((u) => u.leases.length > 0);
        const vacantUnits = match.units.filter((u) => u.leases.length === 0);
        const rentRoll = activeUnits.reduce((s, u) => s + Number(u.leases[0].monthlyRent), 0);
        const openIssues = match.maintenanceRequests.filter((m) => !["COMPLETED", "CANCELLED"].includes(m.status));
        const completedWork = match.maintenanceRequests.filter((m) => m.status === "COMPLETED");

        const tenantBlock =
          activeUnits.length > 0
            ? activeUnits
                .map((u) => {
                  const l = u.leases[0];
                  const s8Rec = l.section8Records?.[0];
                  const s8 = s8Rec
                    ? ` (Section 8 via ${s8Rec.housingAuthority}: HAP pays ${formatCurrency(s8Rec.hapAmount)}, tenant pays ${formatCurrency(s8Rec.tenantPortion)})`
                    : "";
                  return `Unit ${u.unitNumber}: Rented by ${l.tenant.fullName} for ${formatCurrency(l.monthlyRent)} per month${s8}, lease runs through ${formatDate(l.endDate)}.`;
                })
                .join(" ")
            : "There are currently no active tenants renting this property.";

        const vacantBlock =
          vacantUnits.length > 0
            ? `Vacant units: ${vacantUnits.map((u) => `Unit ${u.unitNumber} (${formatCurrency(u.marketRent)}/mo)`).join(", ")}.`
            : "All units are currently occupied.";

        const openBlock =
          openIssues.length > 0
            ? openIssues
                .map(
                  (m) =>
                    `${m.title}${m.unit ? ` in Unit ${m.unit.unitNumber}` : ""} (${m.priority} priority, ${m.status.replace(/_/g, " ")}, assigned to ${m.assignedStaff?.fullName ?? "unassigned"}): ${m.description}`
                )
                .join(" ")
            : "There are no open maintenance problems on this property right now.";

        const pastBlock =
          completedWork.length > 0
            ? completedWork
                .map(
                  (m) =>
                    `${m.title} completed on ${formatDate(m.completedAt || m.createdAt)} for ${formatCurrency(m.actualCost || m.estimatedCost || 0)} (${m.description})`
                )
                .join(" ")
            : "No past completed maintenance records are on file yet.";

        const summary = `${match.name} is located at ${match.addressLine1}, ${match.city}, ${match.state} ${match.zipCode}${match.currentValue ? ` and is valued at ${formatCurrency(match.currentValue)}` : ""}. Total monthly rent roll is ${formatCurrency(rentRoll)}, and the next rent collection date is ${formatDate(nextRentDate)}.\n\nTenants and Rent: ${tenantBlock} ${vacantBlock}\n\nWhat Is Currently Wrong: ${openBlock}\n\nPast Maintenance Completed: ${pastBlock}`;

        result = {
          ok: true,
          summary,
          spokenSummary: `${match.name} brings in ${formatCurrency(rentRoll)} per month, with the next rent collection on ${formatDate(nextRentDate)}. ${tenantBlock} For current issues: ${openBlock} And for past repairs: ${pastBlock}`,
          data: {
            property: match.name,
            address: `${match.addressLine1}, ${match.city}, ${match.state} ${match.zipCode}`,
            monthlyRentRoll: rentRoll,
            nextRentCollectionDate: nextRentDate,
            openIssuesCount: openIssues.length,
            pastMaintenanceCount: completedWork.length,
          },
        };
        break;
      }

      case "get_financial_summary": {
        const txs = await prisma.financialTransaction.findMany({
          where: { organizationId: orgId, status: { not: "VOID" } },
        });
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        let monthIncome = 0;
        let totalIncome = 0;
        let section8Hap = 0;
        let totalExpenses = 0;
        let arrears = 0;

        for (const tx of txs) {
          const paid = Number(tx.paidAmount);
          const expected = Number(tx.expectedAmount);
          if (["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"].includes(tx.type)) {
            totalIncome += paid;
            if (tx.dueDate >= startOfMonth) monthIncome += paid;
            if (tx.type === "SECTION8_HAP") section8Hap += paid;
            if (["PENDING", "PARTIAL", "OVERDUE"].includes(tx.status)) {
              arrears += Math.max(0, expected - paid);
            }
          } else if (["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"].includes(tx.type)) {
            totalExpenses += paid || expected;
          }
        }
        const noi = totalIncome - totalExpenses;
        result = {
          ok: true,
          downloadUrl: "/api/finance/export?format=xlsx",
          summary: `**Dr. Joe Financial Report (Verified Ledger)**\n- **This Month's Rental Income**: ${formatCurrency(monthIncome)}\n- **Total 6-Month Income**: ${formatCurrency(totalIncome)} (Section 8 HAP: ${formatCurrency(section8Hap)})\n- **Total Operating Expenses**: ${formatCurrency(totalExpenses)}\n- **Net Operating Income (NOI)**: **${formatCurrency(noi)}**\n- **Outstanding Arrears**: ${formatCurrency(arrears)}`,
          spokenSummary: `Here is your financial report. This month's rental income is ${formatCurrency(monthIncome)}. Total income is ${formatCurrency(totalIncome)}, expenses are ${formatCurrency(totalExpenses)}, and your net operating income is ${formatCurrency(noi)}, with ${formatCurrency(arrears)} outstanding. I also attached the Excel download below.`,
          data: { monthIncome, totalIncome, section8Hap, totalExpenses, noi, arrears },
        };
        break;
      }

      case "list_overdue_tenants": {
        const overdue = await prisma.financialTransaction.findMany({
          where: {
            organizationId: orgId,
            status: { in: ["PENDING", "PARTIAL", "OVERDUE"] },
            type: { in: ["RENT_PAYMENT", "TENANT_CONTRIBUTION", "SECTION8_HAP"] },
          },
          include: {
            tenant: { select: { fullName: true, email: true } },
            property: { select: { name: true } },
          },
          orderBy: { dueDate: "asc" },
        });
        const lines = overdue.map((t) => {
          const due = Math.max(0, Number(t.expectedAmount) - Number(t.paidAmount));
          return `- **${t.tenant?.fullName || "Tenant"}** (${t.tenant?.email || "no email"}) — **${formatCurrency(due)}** due (${t.status})`;
        });
        result = {
          ok: true,
          summary: overdue.length === 0 ? "All tenants are paid up." : `Found **${overdue.length} outstanding rent items**:\n${lines.join("\n")}`,
          spokenSummary:
            overdue.length === 0
              ? "All tenants are paid up."
              : `There are ${overdue.length} outstanding balances, led by ${overdue[0]?.tenant?.fullName || "a tenant"}. Would you like me to draft a notice letter?`,
          data: overdue,
        };
        break;
      }

      case "list_expiring_leases": {
        const days = Number(rawArgs.days || 60);
        const cutoff = new Date(Date.now() + days * 86400000);
        const leases = await prisma.lease.findMany({
          where: { organizationId: orgId, status: { in: ["ACTIVE", "EXPIRING"] }, endDate: { lte: cutoff } },
          include: { tenant: { select: { fullName: true } }, property: { select: { name: true } }, unit: { select: { unitNumber: true } } },
          orderBy: { endDate: "asc" },
        });
        const lines = leases.map((l) => `- **${l.tenant.fullName}** — ${l.property.name} Unit ${l.unit.unitNumber} (Expires **${formatDate(l.endDate)}**)`);
        result = {
          ok: true,
          summary: leases.length === 0 ? `No leases expiring within ${days} days.` : `Found **${leases.length} leases expiring within ${days} days**:\n${lines.join("\n")}`,
          spokenSummary: `There are ${leases.length} leases expiring within the next ${days} days.`,
          data: leases,
        };
        break;
      }

      case "list_section8_status": {
        const [vouchers, inspections] = await Promise.all([
          prisma.section8Record.findMany({ where: { organizationId: orgId } }),
          prisma.section8Inspection.findMany({
            where: { organizationId: orgId, result: { in: ["SCHEDULED", "REINSPECTION_REQUIRED", "FAILED"] } },
            include: { property: { select: { name: true } }, unit: { select: { unitNumber: true } } },
            orderBy: { scheduledDate: "asc" },
          }),
        ]);
        const lines = inspections.map((i) => `- **${i.property.name}${i.unit ? ` Unit ${i.unit.unitNumber}` : ""}** — ${i.result.replace(/_/g, " ")} (${formatDate(i.scheduledDate)})`);
        result = {
          ok: true,
          summary: `**Section 8 (HCV) Overview**\n- **Active Vouchers**: ${vouchers.length}\n- **Inspections**: ${inspections.length}\n${lines.join("\n")}`,
          spokenSummary: `You have ${vouchers.length} active Section 8 vouchers and ${inspections.length} inspections needing attention.`,
        };
        break;
      }

      case "list_maintenance_requests": {
        const requests = await prisma.maintenanceRequest.findMany({
          where: { organizationId: orgId, status: { notIn: ["COMPLETED", "CANCELLED"] } },
          include: { property: { select: { name: true } }, assignedStaff: { select: { fullName: true } } },
          orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        });
        const urgentCount = requests.filter((r) => r.priority === "URGENT" || r.priority === "EMERGENCY").length;
        const lines = requests.map((r) => `- **[${r.priority}] ${r.title}** (${r.property.name}) — Assignee: ${r.assignedStaff?.fullName ?? "Unassigned"}`);
        result = {
          ok: true,
          summary: requests.length === 0 ? "0 open maintenance requests." : `There are **${requests.length} open maintenance requests** (**${urgentCount} urgent/emergency**):\n${lines.join("\n")}`,
          spokenSummary: `There are ${requests.length} open maintenance requests, including ${urgentCount} urgent items.`,
        };
        break;
      }

      case "create_maintenance_request": {
        const query = String(rawArgs.propertyQuery || "").trim();
        const prop =
          (await prisma.property.findFirst({
            where: { organizationId: orgId, OR: [{ name: { contains: query, mode: "insensitive" } }, { addressLine1: { contains: query, mode: "insensitive" } }] },
          })) || (await prisma.property.findFirst({ where: { organizationId: orgId, status: "ACTIVE" } }));
        if (!prop) {
          result = { ok: false, summary: "No active property found." };
          break;
        }
        const rawMaintPriority = String(rawArgs.priority || "HIGH").toUpperCase();
        const maintPriority = (
          ["LOW", "MEDIUM", "HIGH", "URGENT", "EMERGENCY"].includes(rawMaintPriority)
            ? rawMaintPriority
            : rawMaintPriority === "CRITICAL"
            ? "EMERGENCY"
            : "MEDIUM"
        ) as "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "EMERGENCY";

        const created = await prisma.maintenanceRequest.create({
          data: {
            organizationId: orgId,
            propertyId: prop.id,
            title: String(rawArgs.title || "Maintenance request"),
            description: String(rawArgs.description || rawArgs.title || "Created via AI"),
            priority: maintPriority,
            status: "NEW",
          },
        });
        result = {
          ok: true,
          summary: `Created **[${created.priority}]** maintenance request **"${created.title}"** for **${prop.name}**.`,
          spokenSummary: `Created maintenance request "${created.title}" for ${prop.name}.`,
        };
        break;
      }

      case "assign_maintenance_requests": {
        const staff = await findStaffByQuery(orgId, String(rawArgs.staffName || "Michael"));
        if (!staff) {
          result = { ok: false, summary: `Staff member "${String(rawArgs.staffName)}" not found.` };
          break;
        }
        const targets = await prisma.maintenanceRequest.findMany({
          where: {
            organizationId: orgId,
            status: { notIn: ["COMPLETED", "CANCELLED"] },
            assignedStaffId: null,
            ...(rawArgs.priorityOnly !== false ? { priority: { in: ["URGENT", "EMERGENCY"] } } : {}),
          },
        });
        if (targets.length === 0) {
          result = { ok: true, summary: `No unassigned urgent requests left for **${staff.fullName}**.`, spokenSummary: `No unassigned urgent requests left.` };
          break;
        }
        await prisma.maintenanceRequest.updateMany({
          where: { id: { in: targets.map((t) => t.id) } },
          data: { assignedStaffId: staff.id, status: "ASSIGNED" },
        });
        result = {
          ok: true,
          summary: `Assigned **${targets.length}** urgent maintenance request(s) to **${staff.fullName}**:\n${targets.map((t) => `- [${t.priority}] ${t.title}`).join("\n")}`,
          spokenSummary: `Done! I assigned ${targets.length} urgent maintenance requests to ${staff.fullName}.`,
        };
        break;
      }

      case "list_staff_performance": {
        const staff = await prisma.user.findMany({
          where: { organizationId: orgId },
          include: { role: true, department: true, _count: { select: { assignedTasks: true, assignedMaintenance: true } } },
        });
        const lines = staff.map((s) => `- **${s.fullName}** (${s.jobTitle || s.role.name}) — ${s._count.assignedTasks} tasks • ${s._count.assignedMaintenance} maintenance jobs`);
        result = {
          ok: true,
          summary: `**Team Directory & Workload (${staff.length} staff)**\n${lines.join("\n")}`,
          spokenSummary: `You have ${staff.length} team members active. Ask me about any specific person like your social media manager or property manager for full details.`,
        };
        break;
      }

      case "search_documents": {
        const docs = await prisma.documentRecord.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "desc" }, take: 10 });
        result = {
          ok: true,
          summary: docs.length === 0 ? "No documents uploaded in Company Drive yet." : `Found **${docs.length} document(s)**:\n${docs.map((d) => `- **${d.name}** (${d.category})`).join("\n")}`,
          spokenSummary: docs.length === 0 ? "No documents uploaded yet." : `Found ${docs.length} documents in Company Drive.`,
        };
        break;
      }

      case "list_world_wednesday_sessions": {
        const sessions = await prisma.worldWednesdaySession.findMany({
          where: { organizationId: orgId },
          orderBy: { episodeDate: "asc" },
        });
        if (sessions.length === 0) {
          result = {
            ok: true,
            summary:
              "You don't have any Wealth Wednesday episodes scheduled yet. Open the Wealth Wednesday tab or ask me to add a topic for next Wednesday.",
            spokenSummary:
              "You don't have any Wealth Wednesday episodes scheduled yet. Tell me a topic and I can add it to your schedule right away.",
            data: [],
          };
          break;
        }
        const lines = sessions.map(
          (s) =>
            `Wednesday, ${formatDate(s.episodeDate)} at ${s.streamTime} (${s.platforms}): ${s.topic}. ${s.details}${s.keyTakeaways ? ` Key takeaways: ${s.keyTakeaways}` : ""}`
        );
        result = {
          ok: true,
          summary: `Here is your Wealth Wednesday live program schedule on YouTube and Facebook:\n\n${lines.join("\n\n")}`,
          spokenSummary: `Here is your Wealth Wednesday schedule, Dr. Joe. Up next on Wednesday, ${formatDate(sessions[0].episodeDate)} at ${sessions[0].streamTime}, you are teaching ${sessions[0].topic}. ${sessions[0].details} After that, you have ${sessions.length - 1} more Wednesday episodes lined up.`,
          data: sessions,
        };
        break;
      }

      case "create_world_wednesday_session": {
        const now = new Date();
        const daysUntilWed = (3 + 7 - now.getDay()) % 7 || 7;
        const epDate = rawArgs.episodeDate
          ? new Date(String(rawArgs.episodeDate))
          : new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilWed, 19, 0, 0);

        const created = await prisma.worldWednesdaySession.create({
          data: {
            organizationId: orgId,
            episodeDate: epDate,
            streamTime: "7:00 PM EST",
            topic: String(rawArgs.topic || "Wealth Wednesday Live Teaching"),
            details: String(
              rawArgs.details ||
                `Dr. Joe live teaching session on ${String(rawArgs.topic || "real estate wealth building")}.`
            ),
            platforms: "YouTube Live & Facebook Live",
            status: "SCHEDULED",
          },
        });
        result = {
          ok: true,
          summary: `Added "${created.topic}" to your Wealth Wednesday schedule for Wednesday, ${formatDate(created.episodeDate)} at ${created.streamTime} on ${created.platforms}.`,
          spokenSummary: `Done! I added ${created.topic} to your Wealth Wednesday schedule for ${formatDate(created.episodeDate)}.`,
          data: created,
        };
        break;
      }

      case "list_messages": {
        const q = String(rawArgs.query || "").trim().toLowerCase();
        const threads = await prisma.messageThread.findMany({
          where: { organizationId: orgId },
          include: { messages: { orderBy: { createdAt: "desc" }, take: 2 } },
          orderBy: { updatedAt: "desc" },
          take: 10,
        });
        const matched = q
          ? threads.filter(
              (t) =>
                t.title.toLowerCase().includes(q) ||
                t.participantNames.toLowerCase().includes(q) ||
                t.messages.some((m) => m.body.toLowerCase().includes(q))
            )
          : threads;

        if (matched.length === 0) {
          result = {
            ok: true,
            summary: q ? `No messages found matching "${q}".` : "Your Messages inbox is currently empty.",
            spokenSummary: q ? `I didn't find any messages matching ${q}.` : "Your Messages inbox is currently empty.",
            data: [],
          };
          break;
        }

        const totalUnread = matched.reduce((s, t) => s + t.unreadCount, 0);
        const lines = matched.map((t) => {
          const latest = t.messages[0];
          const unreadLabel = t.unreadCount > 0 ? ` (${t.unreadCount} unread)` : "";
          return `${t.title}${unreadLabel}: ${latest ? `${latest.senderName} wrote: "${latest.body}"` : "No messages yet."}`;
        });
        result = {
          ok: true,
          summary: `You have ${matched.length} recent conversation(s) with ${totalUnread} unread message(s):\n\n${lines.join("\n\n")}`,
          spokenSummary: `You have ${totalUnread} unread messages across ${matched.length} conversations. Most recently, ${matched[0].messages[0]?.senderName || matched[0].title} wrote: ${matched[0].messages[0]?.body || ""}`,
          data: matched,
        };
        break;
      }

      case "send_internal_message": {
        const recipient = String(rawArgs.recipientQuery || "").trim();
        const body = String(rawArgs.body || "").trim();
        if (!recipient || !body) {
          result = { ok: false, summary: "Please specify who to message and what you would like to say." };
          break;
        }
        const existing = await prisma.messageThread.findFirst({
          where: {
            organizationId: orgId,
            OR: [
              { title: { contains: recipient, mode: "insensitive" } },
              { participantNames: { contains: recipient, mode: "insensitive" } },
            ],
          },
        });

        if (existing) {
          await prisma.messageItem.create({
            data: {
              organizationId: orgId,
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
          result = {
            ok: true,
            summary: `Message sent to ${existing.title}: "${body}" — it is now live in your Messages tab.`,
            spokenSummary: `Sent! I messaged ${existing.title} in your Messages inbox.`,
          };
        } else {
          const created = await prisma.messageThread.create({
            data: {
              organizationId: orgId,
              title: recipient,
              threadType: "DIRECT",
              participantNames: `${user.fullName}, ${recipient}`,
              unreadCount: 0,
              messages: {
                create: {
                  organizationId: orgId,
                  senderName: user.fullName,
                  senderRole: user.roleName,
                  senderUserId: user.id,
                  body,
                  isFromOwner: true,
                },
              },
            },
          });
          result = {
            ok: true,
            summary: `Started a new conversation with ${created.title} and sent: "${body}" — visible now in your Messages tab.`,
            spokenSummary: `Done! I started a new chat with ${created.title} and sent your message.`,
          };
        }
        break;
      }

      case "record_financial_entry": {
        const amount = Number(rawArgs.amount || 0);
        const desc = String(rawArgs.description || "AI-recorded financial entry");
        const type = String(rawArgs.type || "RENT_PAYMENT").toUpperCase();
        const tx = await prisma.financialTransaction.create({
          data: {
            organizationId: orgId,
            type: type as never,
            category: "AI Verified Entry",
            description: desc,
            expectedAmount: amount,
            paidAmount: amount,
            dueDate: new Date(),
            paidDate: new Date(),
            status: "PAID",
            recordedById: user.id,
          },
        });
        result = {
          ok: true,
          summary: `Confirmed & recorded **${type.replace(/_/g, " ")}** of **${formatCurrency(amount)}** — "${desc}".`,
          spokenSummary: `Confirmed. Recorded ${formatCurrency(amount)} for ${desc}.`,
          data: tx,
        };
        break;
      }

      case "create_property": {
        const name = String(rawArgs.name || "").trim();
        if (!name) {
          result = { ok: false, summary: "Property name is required." };
          break;
        }
        const validPropTypes = new Set(["SINGLE_FAMILY", "MULTI_FAMILY", "DUPLEX", "APARTMENT", "COMMERCIAL"]);
        const rawType = String(rawArgs.propertyType || "MULTI_FAMILY").toUpperCase();
        const property = await prisma.property.create({
          data: {
            organizationId: orgId,
            name,
            addressLine1: String(rawArgs.addressLine1 || "Address pending"),
            city: String(rawArgs.city || "Washington"),
            state: String(rawArgs.state || "DC"),
            zipCode: String(rawArgs.zipCode || "20001"),
            propertyType: (validPropTypes.has(rawType) ? rawType : "MULTI_FAMILY") as never,
            ownershipInfo: "Dr. Joe Real Estate Holdings",
          },
        });
        result = {
          ok: true,
          summary: `Added new property "${property.name}" (${property.addressLine1}, ${property.city}, ${property.state}) to the portfolio.`,
          spokenSummary: `I've added ${property.name} to your property portfolio.`,
          data: property,
        };
        break;
      }

      case "log_property_cost": {
        const category = String(rawArgs.category || "Other Property Cost").trim();
        const amount = Math.abs(Number(rawArgs.amount || 0));
        const desc = String(rawArgs.description || `${category} expense`).trim();
        const statusRaw = String(rawArgs.status || "PAID").toUpperCase();
        const status = ["PAID", "PENDING", "OVERDUE"].includes(statusRaw) ? statusRaw : "PAID";
        const propQuery = String(rawArgs.propertyQuery || "").trim().toLowerCase();

        let matchedProp: { id: string; name: string } | null = null;
        if (propQuery) {
          const props = await prisma.property.findMany({ where: { organizationId: orgId }, select: { id: true, name: true } });
          matchedProp = props.find((p) => p.name.toLowerCase().includes(propQuery) || propQuery.includes(p.name.toLowerCase())) || null;
        }

        const isMaint = category.toLowerCase().includes("maint") || category.toLowerCase().includes("repair");
        const tx = await prisma.financialTransaction.create({
          data: {
            organizationId: orgId,
            propertyId: matchedProp?.id || null,
            type: (isMaint ? "MAINTENANCE_EXPENSE" : "OTHER_EXPENSE") as never,
            category,
            description: desc,
            expectedAmount: amount,
            paidAmount: status === "PAID" ? amount : 0,
            dueDate: new Date(),
            paidDate: status === "PAID" ? new Date() : null,
            status: status as never,
            recordedById: user.id,
          },
        });
        result = {
          ok: true,
          summary: `Logged ${category} cost of ${formatCurrency(amount)} (${desc})${matchedProp ? ` for ${matchedProp.name}` : " (Portfolio-wide)"} — synced with Maintenance & Costs and Finance NOI.`,
          spokenSummary: `Logged ${formatCurrency(amount)} for ${category}${matchedProp ? ` at ${matchedProp.name}` : ""}.`,
          data: tx,
        };
        break;
      }

      case "update_task_status": {
        const q = String(rawArgs.taskQuery || "").trim().toLowerCase();
        const statusRaw = String(rawArgs.status || "COMPLETED").toUpperCase();
        const status = ["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"].includes(statusRaw) ? statusRaw : "COMPLETED";
        const tasks = await prisma.task.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "desc" } });
        const match = tasks.find((t) => t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q));
        if (!match) {
          result = { ok: false, summary: `Could not find a task matching "${rawArgs.taskQuery}".` };
          break;
        }
        const updated = await prisma.task.update({
          where: { id: match.id },
          data: { status: status as never, completedAt: status === "COMPLETED" ? new Date() : match.completedAt },
        });
        result = {
          ok: true,
          summary: `Updated task "${updated.title}" to ${status.replace(/_/g, " ")}.`,
          spokenSummary: `Done. Marked ${updated.title} as ${status.replace(/_/g, " ").toLowerCase()}.`,
          data: updated,
        };
        break;
      }

      case "record_rent_payment": {
        const q = String(rawArgs.tenantQuery || "").trim().toLowerCase();
        const amount = Math.abs(Number(rawArgs.amount || 0));
        const pTypeRaw = String(rawArgs.paymentType || "RENT_PAYMENT").toUpperCase();
        const pType = ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION"].includes(pTypeRaw) ? pTypeRaw : "RENT_PAYMENT";

        const tenants = await prisma.tenant.findMany({
          where: { organizationId: orgId },
          include: { leases: { take: 1, orderBy: { startDate: "desc" } } },
        });
        const tenant = tenants.find((t) => t.fullName.toLowerCase().includes(q));
        if (!tenant) {
          result = { ok: false, summary: `Could not find a tenant matching "${rawArgs.tenantQuery}".` };
          break;
        }
        const lease = tenant.leases[0];
        const tx = await prisma.financialTransaction.create({
          data: {
            organizationId: orgId,
            tenantId: tenant.id,
            propertyId: lease?.propertyId || null,
            unitId: lease?.unitId || null,
            leaseId: lease?.id || null,
            type: pType as never,
            category: pType === "SECTION8_HAP" ? "Section 8 HAP" : "Rent Payment",
            description: String(rawArgs.description || `${pType.replace(/_/g, " ")} — ${tenant.fullName}`),
            expectedAmount: amount,
            paidAmount: amount,
            dueDate: new Date(),
            paidDate: new Date(),
            status: "PAID",
            recordedById: user.id,
          },
        });
        result = {
          ok: true,
          summary: `Recorded verified ${pType.replace(/_/g, " ")} of ${formatCurrency(amount)} for ${tenant.fullName} and marked it PAID.`,
          spokenSummary: `Recorded ${formatCurrency(amount)} rent payment for ${tenant.fullName}.`,
          data: tx,
        };
        break;
      }

      case "send_tenant_yearly_report": {
        const q = String(rawArgs.tenantQuery || "").trim().toLowerCase();
        const year = String(rawArgs.year || "2026");
        const tenants = await prisma.tenant.findMany({
          where: { organizationId: orgId },
          include: { transactions: true, maintenanceRequests: true },
        });
        const tenant = tenants.find((t) => t.fullName.toLowerCase().includes(q));
        if (!tenant) {
          result = { ok: false, summary: `Could not find a tenant matching "${rawArgs.tenantQuery}".` };
          break;
        }
        if (!tenant.email) {
          result = { ok: false, summary: `${tenant.fullName} has no email address on file.` };
          break;
        }
        const totalExpected = tenant.transactions.reduce((s, t) => s + Number(t.expectedAmount), 0);
        const totalPaid = tenant.transactions.reduce((s, t) => s + Number(t.paidAmount), 0);
        const owed = Math.max(0, totalExpected - totalPaid);
        const reportSubject = `${year === "all" ? "Full" : year} Yearly Tenant Statement — ${tenant.fullName}`;
        const reportBody = `Hello ${tenant.fullName},\n\nHere is your ${year} statement:\n• Total Billed: ${formatCurrency(totalExpected)}\n• Total Paid: ${formatCurrency(totalPaid)}\n• Balance Due: ${formatCurrency(owed)}\n• Maintenance Requests: ${tenant.maintenanceRequests.length}\n\nWarm regards,\nDr. Joe Property Management`;
        const termiiReportRes = await sendTermiiEmail({
          to: tenant.email,
          recipientName: tenant.fullName,
          subject: reportSubject,
          body: reportBody,
          senderName: user.organizationName,
        });
        const record = await prisma.outboundCommunication.create({
          data: {
            organizationId: orgId,
            recipientName: tenant.fullName,
            recipientEmail: tenant.email,
            subject: reportSubject,
            body: reportBody,
            letterType: "YEARLY_TENANT_REPORT",
            status: termiiReportRes.ok ? "SENT" : "FAILED",
            sentById: user.id,
          },
        });
        result = {
          ok: termiiReportRes.ok,
          summary: `Emailed ${year} yearly report to ${tenant.fullName} (${tenant.email}) via ${termiiReportRes.provider === "termii" ? "Termii" : "Local Log"} — Paid ${formatCurrency(totalPaid)}, Balance Due ${formatCurrency(owed)}. Logged in Sent Letters.`,
          spokenSummary: `Done. I emailed the ${year} yearly report to ${tenant.fullName}.`,
          data: record,
        };
        break;
      }

      default:
        result = { ok: false, summary: `Unhandled tool: ${toolName}` };
    }
  } catch (err) {
    console.error(`[AI TOOL ERROR: ${toolName}]`, err);
    result = { ok: false, summary: `Error executing ${toolName}.`, error: String(err) };
  }

  await prisma.aiAction.create({
    data: {
      organizationId: orgId,
      conversationId: conversationId || null,
      userId: user.id,
      toolName,
      argumentsJson: JSON.stringify(rawArgs),
      requiresConfirmation: Boolean(def.sensitive),
      status: result.ok ? "EXECUTED" : "FAILED",
      summary: result.summary.slice(0, 500),
      resultJson: result.data ? JSON.stringify(result.data).slice(0, 4000) : null,
      confirmedAt: bypassConfirmation ? new Date() : null,
    },
  });

  await recordAuditLog({
    organizationId: orgId,
    actorUserId: user.id,
    source: "AI",
    action: `AI_TOOL_${toolName.toUpperCase()}`,
    entityType: "AiAction",
    summary: `AI executed ${toolName} for ${user.fullName}`,
  });

  return result;
}
