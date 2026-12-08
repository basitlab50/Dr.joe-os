import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateTenantSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional().nullable(),
  currentAddress: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "PROSPECT", "PAST", "EVICTION"]).optional(),
  notes: z.string().optional().nullable(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("tenants:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const tenant = await prisma.tenant.findFirst({
    where: { id, organizationId: user.organizationId },
    include: {
      leases: {
        include: {
          property: { select: { id: true, name: true, addressLine1: true } },
          unit: { select: { id: true, unitNumber: true } },
        },
        orderBy: { startDate: "desc" },
      },
      transactions: { orderBy: { dueDate: "desc" }, take: 30 },
      maintenanceRequests: {
        include: { property: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 15,
      },
      section8Records: { include: { housingAuthority: true } },
    },
  });

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }
  return NextResponse.json({ tenant });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("tenants:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const body = await request.json();
  const parsed = updateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const existing = await prisma.tenant.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }

  const updated = await prisma.tenant.update({
    where: { id },
    data: {
      ...parsed.data,
      email: parsed.data.email === "" ? null : parsed.data.email,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "TENANT_UPDATED",
    entityType: "Tenant",
    entityId: id,
    summary: `Updated tenant profile "${updated.fullName}"`,
  });

  return NextResponse.json({ tenant: updated });
}
