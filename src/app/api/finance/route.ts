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
