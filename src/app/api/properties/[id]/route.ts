import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { canAccessProperty } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";

const updatePropertySchema = z.object({
  name: z.string().min(2).optional(),
  propertyType: z
    .enum([
      "SINGLE_FAMILY",
      "MULTI_FAMILY",
      "APARTMENT",
      "DUPLEX",
      "TOWNHOUSE",
      "COMMERCIAL",
      "MIXED_USE",
    ])
    .optional(),
  addressLine1: z.string().min(3).optional(),
  addressLine2: z.string().optional().nullable(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  zipCode: z.string().min(3).optional(),
  ownershipInfo: z.string().optional().nullable(),
  currentValue: z.coerce.number().optional().nullable(),
  status: z.enum(["ACTIVE", "UNDER_RENOVATION", "ARCHIVED"]).optional(),
  managerId: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("properties:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  if (!canAccessProperty(user.roleSlug, user.assignedPropertyIds, id)) {
    return NextResponse.json({ error: "You do not have access to this property." }, { status: 403 });
  }

  const property = await prisma.property.findFirst({
    where: { id, organizationId: user.organizationId },
    include: {
      manager: { select: { id: true, fullName: true, email: true, phone: true } },
      units: {
        orderBy: { unitNumber: "asc" },
        include: {
          leases: {
            where: { status: { in: ["ACTIVE", "EXPIRING"] } },
            include: {
              tenant: { select: { id: true, fullName: true, email: true, phone: true } },
              section8Records: {
                take: 1,
                select: {
                  voucherNumber: true,
                  housingAuthority: true,
                  hapAmount: true,
                  tenantPortion: true,
                },
              },
            },
            take: 1,
          },
        },
      },
      maintenanceRequests: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          unit: { select: { unitNumber: true } },
          tenant: { select: { fullName: true } },
          assignedStaff: { select: { fullName: true } },
        },
      },
      transactions: {
        orderBy: { dueDate: "desc" },
        take: 30,
        include: {
          tenant: { select: { fullName: true } },
        },
      },
      section8Inspections: {
        orderBy: { scheduledDate: "desc" },
        take: 10,
        include: {
          unit: { select: { unitNumber: true } },
        },
      },
    },
  });

  if (!property) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  return NextResponse.json({ property });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("properties:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  if (!canAccessProperty(user.roleSlug, user.assignedPropertyIds, id)) {
    return NextResponse.json({ error: "Access denied for this property." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updatePropertySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const existing = await prisma.property.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  const updated = await prisma.property.update({
    where: { id },
    data: parsed.data,
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "PROPERTY_UPDATED",
    entityType: "Property",
    entityId: id,
    summary: `Updated property "${updated.name}"`,
  });

  return NextResponse.json({ property: updated });
}
