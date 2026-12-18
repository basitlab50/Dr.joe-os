import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const INCOME_TYPES = ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"];
const EXPENSE_TYPES = ["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"];

const createTxSchema = z.object({
  propertyId: z.string().optional().nullable(),
  unitId: z.string().optional().nullable(),
  tenantId: z.string().optional().nullable(),
  leaseId: z.string().optional().nullable(),
  type: z.enum([
    "RENT_PAYMENT",
    "SECTION8_HAP",
    "TENANT_CONTRIBUTION",
    "SECURITY_DEPOSIT",
    "MAINTENANCE_EXPENSE",
    "CONTRACTOR_PAYMENT",
    "ADMIN_EXPENSE",
    "OTHER_INCOME",
    "OTHER_EXPENSE",
  ]),
  category: z.string().min(2),
  description: z.string().min(2),
  expectedAmount: z.coerce.number().min(0),
  paidAmount: z.coerce.number().min(0).default(0),
  dueDate: z.string().min(1),
  paidDate: z.string().optional().nullable(),
  status: z.enum(["PENDING", "PARTIAL", "PAID", "OVERDUE", "VOID"]).default("PENDING"),
  referenceNumber: z.string().optional().nullable(),
});

const updateTxSchema = z.object({
  id: z.string().min(1),
  paidAmount: z.coerce.number().min(0).optional(),
  status: z.enum(["PENDING", "PARTIAL", "PAID", "OVERDUE", "VOID"]).optional(),
  paidDate: z.string().optional().nullable(),
  referenceNumber: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("finance:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const propertyId = searchParams.get("propertyId") || undefined;
  const type = searchParams.get("type") || undefined;
  const status = searchParams.get("status") || undefined;

  const transactions = await prisma.financialTransaction.findMany({
    where: {
      organizationId: user.organizationId,
      ...(propertyId ? { propertyId } : {}),
      ...(type ? { type: type as never } : {}),
      ...(status ? { status: status as never } : {}),
    },
    include: {
      property: { select: { id: true, name: true } },
      unit: { select: { id: true, unitNumber: true } },
      tenant: { select: { id: true, fullName: true } },
    },
    orderBy: { dueDate: "desc" },
    take: 200,
  });

  let totalIncome = 0;
  let section8Income = 0;
  let tenantIncome = 0;
  let totalExpenses = 0;
  let maintenanceExpenses = 0;
  let outstandingBalance = 0;

  for (const tx of transactions) {
    if (tx.status === "VOID") continue;
    const paid = Number(tx.paidAmount);
    const expected = Number(tx.expectedAmount);

    if (INCOME_TYPES.includes(tx.type)) {
      totalIncome += paid;
      if (tx.type === "SECTION8_HAP") section8Income += paid;
      if (tx.type === "TENANT_CONTRIBUTION" || tx.type === "RENT_PAYMENT") tenantIncome += paid;
      if (tx.status !== "PAID") {
        outstandingBalance += Math.max(0, expected - paid);
      }
    }
    if (EXPENSE_TYPES.includes(tx.type)) {
      totalExpenses += paid || expected;
      if (tx.type === "MAINTENANCE_EXPENSE" || tx.type === "CONTRACTOR_PAYMENT") {
        maintenanceExpenses += paid || expected;
      }
    }
  }

  return NextResponse.json({
    transactions,
    summary: {
      totalIncome,
      section8Income,
      tenantIncome,
      totalExpenses,
      maintenanceExpenses,
      netOperatingIncome: totalIncome - totalExpenses,
      outstandingBalance,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("finance:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();

  // 1-Click Monthly Tenant Rent Ledger Generator (auto-splits Section 8 HAP vs Tenant Portion!)
  if (body.kind === "generate_monthly_ledger") {
    const monthStr = String(body.month || new Date().toISOString().slice(0, 7)); // YYYY-MM
    const [yr, mo] = monthStr.split("-").map(Number);
    const dueDate = new Date(yr || new Date().getFullYear(), (mo || new Date().getMonth() + 1) - 1, 1);
    const monthLabel = dueDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const monthStart = new Date(dueDate.getFullYear(), dueDate.getMonth(), 1);
    const monthEnd = new Date(dueDate.getFullYear(), dueDate.getMonth() + 1, 0, 23, 59, 59);

    const activeLeases = await prisma.lease.findMany({
      where: { organizationId: user.organizationId, status: { in: ["ACTIVE", "EXPIRING"] } },
      include: {
        tenant: { select: { id: true, fullName: true } },
        property: { select: { id: true, name: true } },
        unit: { select: { id: true, unitNumber: true } },
        section8Records: { where: { status: "ACTIVE" }, take: 1 },
      },
    });

    const existingForMonth = await prisma.financialTransaction.findMany({
      where: {
        organizationId: user.organizationId,
        dueDate: { gte: monthStart, lte: monthEnd },
        type: { in: ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION"] },
      },
      select: { leaseId: true, type: true },
    });
    const existingKeys = new Set(existingForMonth.map((e) => `${e.leaseId}:${e.type}`));

    let createdCount = 0;
    for (const lease of activeLeases) {
      const s8 = lease.section8Records[0];
      if (lease.isSection8 && s8) {
        if (Number(s8.hapAmount) > 0 && !existingKeys.has(`${lease.id}:SECTION8_HAP`)) {
          await prisma.financialTransaction.create({
            data: {
              organizationId: user.organizationId,
              propertyId: lease.propertyId,
              unitId: lease.unitId,
              tenantId: lease.tenantId,
              leaseId: lease.id,
              type: "SECTION8_HAP",
              category: "Section 8 HAP",
              description: `${monthLabel} Section 8 HAP — ${lease.tenant.fullName} (${lease.property.name} #${lease.unit.unitNumber})`,
              expectedAmount: Number(s8.hapAmount),
              paidAmount: 0,
              dueDate,
              status: "PENDING",
              recordedById: user.id,
            },
          });
          createdCount += 1;
        }
        if (Number(s8.tenantPortion) > 0 && !existingKeys.has(`${lease.id}:TENANT_CONTRIBUTION`)) {
          await prisma.financialTransaction.create({
            data: {
              organizationId: user.organizationId,
              propertyId: lease.propertyId,
              unitId: lease.unitId,
              tenantId: lease.tenantId,
              leaseId: lease.id,
              type: "TENANT_CONTRIBUTION",
              category: "Tenant Rent Portion",
              description: `${monthLabel} Tenant Portion — ${lease.tenant.fullName} (${lease.property.name} #${lease.unit.unitNumber})`,
              expectedAmount: Number(s8.tenantPortion),
              paidAmount: 0,
              dueDate,
              status: "PENDING",
              recordedById: user.id,
            },
          });
          createdCount += 1;
        }
      } else if (!existingKeys.has(`${lease.id}:RENT_PAYMENT`)) {
        await prisma.financialTransaction.create({
          data: {
            organizationId: user.organizationId,
            propertyId: lease.propertyId,
            unitId: lease.unitId,
            tenantId: lease.tenantId,
            leaseId: lease.id,
            type: "RENT_PAYMENT",
            category: "Monthly Rent",
            description: `${monthLabel} Rent — ${lease.tenant.fullName} (${lease.property.name} #${lease.unit.unitNumber})`,
            expectedAmount: Number(lease.monthlyRent),
            paidAmount: 0,
            dueDate,
            status: "PENDING",
            recordedById: user.id,
          },
        });
        createdCount += 1;
      }
    }

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "MONTHLY_LEDGER_GENERATED",
      entityType: "FinancialTransaction",
      entityId: user.organizationId,
      summary: `Generated ${monthLabel} monthly rent ledger (${createdCount} new entries across ${activeLeases.length} active leases)`,
    });

    return NextResponse.json({ createdCount, monthLabel, activeLeases: activeLeases.length }, { status: 201 });
  }

  const parsed = createTxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid financial transaction" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const tx = await prisma.financialTransaction.create({
    data: {
      organizationId: user.organizationId,
      propertyId: d.propertyId || null,
      unitId: d.unitId || null,
      tenantId: d.tenantId || null,
      leaseId: d.leaseId || null,
      type: d.type,
      category: d.category,
      description: d.description,
      expectedAmount: d.expectedAmount,
      paidAmount: d.paidAmount,
      dueDate: new Date(d.dueDate),
      paidDate: d.paidDate ? new Date(d.paidDate) : d.status === "PAID" ? new Date() : null,
      status: d.status,
      referenceNumber: d.referenceNumber || null,
      recordedById: user.id,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "FINANCIAL_TRANSACTION_CREATED",
    entityType: "FinancialTransaction",
    entityId: tx.id,
    summary: `Recorded ${tx.type} ($${d.expectedAmount}) — ${tx.description}`,
  });

  return NextResponse.json({ transaction: tx }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("finance:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateTxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const existing = await prisma.financialTransaction.findFirst({
    where: { id: parsed.data.id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  const updated = await prisma.financialTransaction.update({
    where: { id: existing.id },
    data: {
      paidAmount: parsed.data.paidAmount ?? existing.paidAmount,
      status: parsed.data.status ?? existing.status,
      paidDate:
        parsed.data.paidDate !== undefined
          ? parsed.data.paidDate
            ? new Date(parsed.data.paidDate)
            : null
          : parsed.data.status === "PAID"
            ? new Date()
            : existing.paidDate,
      referenceNumber: parsed.data.referenceNumber ?? existing.referenceNumber,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "FINANCIAL_TRANSACTION_UPDATED",
    entityType: "FinancialTransaction",
    entityId: updated.id,
    summary: `Updated financial record "${updated.description}" -> ${updated.status}`,
  });

  return NextResponse.json({ transaction: updated });
}
