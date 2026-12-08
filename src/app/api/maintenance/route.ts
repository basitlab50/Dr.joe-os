import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createMaintenanceSchema = z.object({
  propertyId: z.string().min(1, "Property is required"),
  unitId: z.string().optional().nullable(),
  tenantId: z.string().optional().nullable(),
  title: z.string().min(3, "Title is required"),
  description: z.string().min(3, "Description is required"),
  category: z.string().default("General"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT", "EMERGENCY"]).default("MEDIUM"),
  assignedStaffId: z.string().optional().nullable(),
  assignedContractorId: z.string().optional().nullable(),
  scheduledDate: z.string().optional().nullable(),
  estimatedCost: z.coerce.number().optional().nullable(),
});

const updateMaintenanceSchema = z.object({
  id: z.string().min(1),
  status: z
    .enum([
      "NEW",
      "PENDING_REVIEW",
      "APPROVED",
      "ASSIGNED",
      "IN_PROGRESS",
      "AWAITING_PARTS",
      "COMPLETED",
      "CANCELLED",
    ])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT", "EMERGENCY"]).optional(),
  assignedStaffId: z.string().optional().nullable(),
  assignedContractorId: z.string().optional().nullable(),
  actualCost: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("maintenance:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "";
  const priority = searchParams.get("priority") || "";
  const mineOnly = searchParams.get("mine") === "true" || user.roleSlug === "maintenance_technician";

  const [requests, contractors, staff] = await Promise.all([
    prisma.maintenanceRequest.findMany({
      where: {
        organizationId: user.organizationId,
        ...(mineOnly ? { assignedStaffId: user.id } : {}),
        ...(status ? { status: status as never } : {}),
        ...(priority ? { priority: priority as never } : {}),
      },
      include: {
        property: { select: { id: true, name: true, addressLine1: true } },
        unit: { select: { id: true, unitNumber: true } },
        tenant: { select: { id: true, fullName: true, phone: true, email: true } },
        assignedStaff: { select: { id: true, fullName: true, jobTitle: true, phone: true, email: true } },
        assignedContractor: { select: { id: true, companyName: true, specialty: true, phone: true, email: true } },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.contractor.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { companyName: "asc" },
    }),
    prisma.user.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      select: { id: true, fullName: true, jobTitle: true, phone: true, email: true, role: { select: { name: true } } },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return NextResponse.json({ requests, contractors, staff });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("maintenance:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createMaintenanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid maintenance request" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const created = await prisma.maintenanceRequest.create({
    data: {
      organizationId: user.organizationId,
      propertyId: d.propertyId,
      unitId: d.unitId || null,
      tenantId: d.tenantId || null,
      title: d.title,
      description: d.description,
      category: d.category,
      priority: d.priority,
      status: d.assignedStaffId || d.assignedContractorId ? "ASSIGNED" : "NEW",
      assignedStaffId: d.assignedStaffId || null,
      assignedContractorId: d.assignedContractorId || null,
      scheduledDate: d.scheduledDate ? new Date(d.scheduledDate) : null,
      estimatedCost: d.estimatedCost ?? null,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "MAINTENANCE_CREATED",
    entityType: "MaintenanceRequest",
    entityId: created.id,
    summary: `Created ${created.priority} maintenance request: "${created.title}"`,
  });

  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("maintenance:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateMaintenanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const existing = await prisma.maintenanceRequest.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Maintenance request not found." }, { status: 404 });
  }

  const updated = await prisma.maintenanceRequest.update({
    where: { id },
    data: {
      ...updates,
      completedAt: updates.status === "COMPLETED" ? new Date() : existing.completedAt,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "MAINTENANCE_UPDATED",
    entityType: "MaintenanceRequest",
    entityId: id,
    summary: `Updated maintenance "${updated.title}" -> ${updated.status}`,
  });

  return NextResponse.json({ request: updated });
}
