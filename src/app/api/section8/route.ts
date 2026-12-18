import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createAuthoritySchema = z.object({
  kind: z.literal("authority"),
  name: z.string().min(2),
  contactName: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  portalUrl: z.string().optional().nullable(),
});

const createRecordSchema = z.object({
  kind: z.literal("record"),
  tenantId: z.string().min(1),
  leaseId: z.string().min(1),
  housingAuthorityId: z.string().min(1),
  voucherNumber: z.string().min(2),
  hapAmount: z.coerce.number().min(0),
  tenantPortion: z.coerce.number().min(0),
  contractStartDate: z.string().min(1),
  contractEndDate: z.string().min(1),
  annualRecertificationDate: z.string().min(1),
  rentReasonablenessStatus: z.string().default("Verified"),
  notes: z.string().optional().nullable(),
});

const createInspectionSchema = z.object({
  kind: z.literal("inspection"),
  section8RecordId: z.string().min(1),
  propertyId: z.string().min(1),
  unitId: z.string().optional().nullable(),
  scheduledDate: z.string().min(1),
  inspectorName: z.string().optional().nullable(),
  result: z.enum(["SCHEDULED", "PASSED", "FAILED", "REINSPECTION_REQUIRED"]).default("SCHEDULED"),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiAuth("section8:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [records, authorities, inspections, hapTransactions] = await Promise.all([
    prisma.section8Record.findMany({
      where: { organizationId: user.organizationId },
      include: {
        tenant: { select: { id: true, fullName: true, phone: true, email: true } },
        lease: {
          include: {
            property: { select: { id: true, name: true } },
            unit: { select: { id: true, unitNumber: true } },
          },
        },
        housingAuthority: true,
        inspections: { orderBy: { scheduledDate: "desc" }, take: 3 },
      },
      orderBy: { annualRecertificationDate: "asc" },
    }),
    prisma.housingAuthority.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { name: "asc" },
    }),
    prisma.section8Inspection.findMany({
      where: { organizationId: user.organizationId },
      include: {
        property: { select: { id: true, name: true } },
        unit: { select: { id: true, unitNumber: true } },
        section8Record: {
          include: { tenant: { select: { fullName: true } } },
        },
      },
      orderBy: { scheduledDate: "asc" },
    }),
    prisma.financialTransaction.findMany({
      where: {
        organizationId: user.organizationId,
        type: { in: ["SECTION8_HAP", "TENANT_CONTRIBUTION", "RENT_PAYMENT"] },
        status: { not: "VOID" },
      },
      orderBy: { dueDate: "desc" },
      select: {
        id: true,
        tenantId: true,
        type: true,
        description: true,
        expectedAmount: true,
        paidAmount: true,
        dueDate: true,
        paidDate: true,
        status: true,
      },
    }),
  ]);

  const hapOnly = hapTransactions.filter((t) => t.type === "SECTION8_HAP");
  const totalExpectedHap = hapOnly.reduce((s, t) => s + Number(t.expectedAmount), 0);
  const totalReceivedHap = hapOnly.reduce((s, t) => s + Number(t.paidAmount), 0);
  const outstandingHap = Math.max(0, totalExpectedHap - totalReceivedHap);

  const now = new Date();
  const nextFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();

  const enrichedRecords = records.map((r) => {
    const tenantTxs = hapTransactions.filter((tx) => tx.tenantId === r.tenantId);
    const tenantHapTxs = tenantTxs.filter((tx) => tx.type === "SECTION8_HAP");
    const latestHap = tenantHapTxs[0] || null;
    const hapPaidTotal = tenantHapTxs.reduce((s, t) => s + Number(t.paidAmount), 0);
    const hapBalanceDue = tenantHapTxs
      .filter((t) => ["PENDING", "PARTIAL", "OVERDUE"].includes(t.status))
      .reduce((s, t) => s + Math.max(0, Number(t.expectedAmount) - Number(t.paidAmount)), 0);
    const tenantBalanceDue = tenantTxs
      .filter((t) => t.type !== "SECTION8_HAP" && ["PENDING", "PARTIAL", "OVERDUE"].includes(t.status))
      .reduce((s, t) => s + Math.max(0, Number(t.expectedAmount) - Number(t.paidAmount)), 0);

    return {
      ...r,
      paymentSummary: {
        govPaidLatest: latestHap ? latestHap.status === "PAID" : false,
        govLatestStatus: latestHap ? latestHap.status : "SCHEDULED",
        govLatestDate: latestHap?.paidDate || latestHap?.dueDate || null,
        hapPaidTotal,
        hapBalanceDue,
        tenantBalanceDue,
        totalBalanceDue: hapBalanceDue + tenantBalanceDue,
        nextPaymentDate: nextFirst,
        recentPayments: tenantTxs.slice(0, 6),
      },
    };
  });

  return NextResponse.json({
    records: enrichedRecords,
    authorities,
    inspections,
    summary: {
      activeVouchers: records.filter((r) => r.status === "ACTIVE").length,
      monthlyExpectedHap: records.reduce((s, r) => s + Number(r.hapAmount), 0),
      monthlyTenantPortion: records.reduce((s, r) => s + Number(r.tenantPortion), 0),
      totalReceivedHap,
      outstandingHap,
      pendingInspections: inspections.filter(
        (i) => i.result === "SCHEDULED" || i.result === "REINSPECTION_REQUIRED"
      ).length,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("section8:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();

    if (body.kind === "authority") {
      const parsed = createAuthoritySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
      }
      const authority = await prisma.housingAuthority.create({
        data: {
          organizationId: user.organizationId,
          name: parsed.data.name,
          contactName: parsed.data.contactName || null,
          email: parsed.data.email || null,
          phone: parsed.data.phone || null,
          address: parsed.data.address || null,
          portalUrl: parsed.data.portalUrl || null,
        },
      });
      await recordAuditLog({
        organizationId: user.organizationId,
        actorUserId: user.id,
        action: "HOUSING_AUTHORITY_CREATED",
        entityType: "HousingAuthority",
        entityId: authority.id,
        summary: `Added Housing Authority "${authority.name}"`,
      });
      return NextResponse.json({ authority }, { status: 201 });
    }

    if (body.kind === "inspection") {
      const parsed = createInspectionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
      }
      const inspection = await prisma.section8Inspection.create({
        data: {
          organizationId: user.organizationId,
          section8RecordId: parsed.data.section8RecordId,
          propertyId: parsed.data.propertyId,
          unitId: parsed.data.unitId || null,
          scheduledDate: new Date(parsed.data.scheduledDate),
          inspectorName: parsed.data.inspectorName || null,
          result: parsed.data.result,
          notes: parsed.data.notes || null,
        },
      });
      await recordAuditLog({
        organizationId: user.organizationId,
        actorUserId: user.id,
        action: "SECTION8_INSPECTION_CREATED",
        entityType: "Section8Inspection",
        entityId: inspection.id,
        summary: `Scheduled Section 8 inspection (${inspection.result})`,
      });
      return NextResponse.json({ inspection }, { status: 201 });
    }

    const parsed = createRecordSchema.safeParse({ ...body, kind: "record" });
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid voucher data" }, { status: 400 });
    }
    const d = parsed.data;
    const record = await prisma.section8Record.create({
      data: {
        organizationId: user.organizationId,
        tenantId: d.tenantId,
        leaseId: d.leaseId,
        housingAuthorityId: d.housingAuthorityId,
        voucherNumber: d.voucherNumber,
        hapAmount: d.hapAmount,
        tenantPortion: d.tenantPortion,
        contractStartDate: new Date(d.contractStartDate),
        contractEndDate: new Date(d.contractEndDate),
        annualRecertificationDate: new Date(d.annualRecertificationDate),
        rentReasonablenessStatus: d.rentReasonablenessStatus,
        notes: d.notes || null,
      },
    });

    await prisma.lease.update({
      where: { id: d.leaseId },
      data: { isSection8: true },
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "SECTION8_RECORD_CREATED",
      entityType: "Section8Record",
      entityId: record.id,
      summary: `Created Section 8 HCV record (${record.voucherNumber})`,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    console.error("[SECTION 8 POST ERROR]", err);
    return NextResponse.json({ error: "Failed to save Section 8 record." }, { status: 500 });
  }
}

const updateRecordSchema = z.object({
  id: z.string().min(1),
  voucherNumber: z.string().min(2).optional(),
  hapAmount: z.coerce.number().min(0).optional(),
  tenantPortion: z.coerce.number().min(0).optional(),
  annualRecertificationDate: z.string().optional(),
  status: z.enum(["ACTIVE", "PENDING", "RECERTIFICATION_DUE", "TERMINATED"]).optional(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("section8:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateRecordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const { id, annualRecertificationDate, ...rest } = parsed.data;
  const existing = await prisma.section8Record.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Section 8 record not found." }, { status: 404 });
  }

  const record = await prisma.section8Record.update({
    where: { id },
    data: {
      ...rest,
      ...(annualRecertificationDate ? { annualRecertificationDate: new Date(annualRecertificationDate) } : {}),
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "SECTION8_RECORD_UPDATED",
    entityType: "Section8Record",
    entityId: record.id,
    summary: `Updated Section 8 voucher ${record.voucherNumber} (HAP $${Number(record.hapAmount)}, Tenant $${Number(record.tenantPortion)})`,
  });

  return NextResponse.json({ record });
}
