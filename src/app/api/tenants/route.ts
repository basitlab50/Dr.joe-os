import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createTenantSchema = z.object({
  fullName: z.string().min(2, "Tenant full name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().nullable(),
  currentAddress: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "PROSPECT", "PAST", "EVICTION"]).default("ACTIVE"),
  notes: z.string().optional().nullable(),
  lease: z
    .object({
      propertyId: z.string().min(1),
      unitId: z.string().min(1),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      monthlyRent: z.coerce.number().min(0),
      securityDeposit: z.coerce.number().min(0).default(0),
      isSection8: z.boolean().default(false),
    })
    .optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("tenants:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status") || "";

  const tenants = await prisma.tenant.findMany({
    where: {
      organizationId: user.organizationId,
      ...(status ? { status: status as "ACTIVE" | "PROSPECT" | "PAST" | "EVICTION" } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      leases: {
        orderBy: { endDate: "desc" },
        include: {
          property: { select: { id: true, name: true, addressLine1: true } },
          unit: { select: { id: true, unitNumber: true } },
        },
      },
      transactions: {
        where: { status: { not: "VOID" } },
        orderBy: { dueDate: "desc" },
        take: 12,
        select: {
          id: true,
          type: true,
          description: true,
          expectedAmount: true,
          paidAmount: true,
          dueDate: true,
          paidDate: true,
          status: true,
        },
      },
      maintenanceRequests: {
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          priority: true,
          status: true,
          estimatedCost: true,
          createdAt: true,
          property: { select: { name: true } },
        },
      },
      section8Records: {
        select: {
          id: true,
          voucherNumber: true,
          hapAmount: true,
          tenantPortion: true,
          annualRecertificationDate: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = tenants.map((t) => {
    const unpaid = t.transactions.filter((tx) =>
      ["PENDING", "PARTIAL", "OVERDUE"].includes(tx.status)
    );
    const outstandingBalance = unpaid.reduce(
      (sum, tx) => sum + Math.max(0, Number(tx.expectedAmount) - Number(tx.paidAmount)),
      0
    );
    const totalPaid = t.transactions.reduce((sum, tx) => sum + Number(tx.paidAmount), 0);
    return {
      ...t,
      outstandingBalance,
      totalPaid,
    };
  });

  return NextResponse.json({ tenants: enriched });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("tenants:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid tenant data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const tenant = await prisma.tenant.create({
      data: {
        organizationId: user.organizationId,
        fullName: d.fullName,
        email: d.email || null,
        phone: d.phone || null,
        currentAddress: d.currentAddress || null,
        emergencyContactName: d.emergencyContactName || null,
        emergencyContactPhone: d.emergencyContactPhone || null,
        status: d.status,
        notes: d.notes || null,
      },
    });

    if (d.lease) {
      await prisma.lease.create({
        data: {
          organizationId: user.organizationId,
          propertyId: d.lease.propertyId,
          unitId: d.lease.unitId,
          tenantId: tenant.id,
          startDate: new Date(d.lease.startDate),
          endDate: new Date(d.lease.endDate),
          monthlyRent: d.lease.monthlyRent,
          securityDeposit: d.lease.securityDeposit,
          isSection8: d.lease.isSection8,
          status: "ACTIVE",
        },
      });
      await prisma.propertyUnit.update({
        where: { id: d.lease.unitId },
        data: { status: "OCCUPIED" },
      });
    }

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "TENANT_CREATED",
      entityType: "Tenant",
      entityId: tenant.id,
      summary: `Registered tenant "${tenant.fullName}"`,
    });

    return NextResponse.json({ tenant }, { status: 201 });
  } catch (err) {
    console.error("[CREATE TENANT ERROR]", err);
    return NextResponse.json({ error: "Failed to register tenant." }, { status: 500 });
  }
}
