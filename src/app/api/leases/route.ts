import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createLeaseSchema = z.object({
  propertyId: z.string().min(1),
  unitId: z.string().min(1),
  tenantId: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  monthlyRent: z.coerce.number().min(0),
  securityDeposit: z.coerce.number().min(0).default(0),
  isSection8: z.boolean().default(false),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiAuth("tenants:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const leases = await prisma.lease.findMany({
    where: { organizationId: user.organizationId },
    include: {
      tenant: { select: { id: true, fullName: true } },
      property: { select: { id: true, name: true } },
      unit: { select: { id: true, unitNumber: true } },
    },
    orderBy: { endDate: "asc" },
  });

  return NextResponse.json({ leases });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("tenants:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createLeaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid lease data" }, { status: 400 });
  }

  const d = parsed.data;
  const lease = await prisma.lease.create({
    data: {
      organizationId: user.organizationId,
      propertyId: d.propertyId,
      unitId: d.unitId,
      tenantId: d.tenantId,
      startDate: new Date(d.startDate),
      endDate: new Date(d.endDate),
      monthlyRent: d.monthlyRent,
      securityDeposit: d.securityDeposit,
      isSection8: d.isSection8,
      status: "ACTIVE",
      notes: d.notes || null,
    },
  });

  await prisma.propertyUnit.update({
    where: { id: d.unitId },
    data: { status: "OCCUPIED" },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "LEASE_CREATED",
    entityType: "Lease",
    entityId: lease.id,
    summary: `Created active lease ($${d.monthlyRent}/mo)`,
  });

  return NextResponse.json({ lease }, { status: 201 });
}
