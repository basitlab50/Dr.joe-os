import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createStaffSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Initial password must be at least 8 characters"),
  phone: z.string().optional().nullable(),
  jobTitle: z.string().optional().nullable(),
  roleId: z.string().min(1, "Role is required"),
  departmentId: z.string().optional().nullable(),
  assignedPropertyIds: z.array(z.string()).default([]),
});

const updateStaffSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED", "INVITED"]).optional(),
  roleId: z.string().optional(),
  departmentId: z.string().optional().nullable(),
  jobTitle: z.string().optional().nullable(),
  assignedPropertyIds: z.array(z.string()).optional(),
});

export async function GET() {
  const auth = await requireApiAuth("staff:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const [staff, roles, departments] = await Promise.all([
    prisma.user.findMany({
      where: { organizationId: user.organizationId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        jobTitle: true,
        status: true,
        lastLoginAt: true,
        assignedPropertyIds: true,
        createdAt: true,
        role: { select: { id: true, name: true, slug: true } },
        department: { select: { id: true, name: true } },
        assignedTasks: {
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true,
            createdAt: true,
          },
        },
        assignedMaintenance: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
            property: { select: { name: true } },
          },
        },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            action: true,
            entityType: true,
            summary: true,
            source: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            assignedTasks: true,
            assignedMaintenance: true,
            auditLogs: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.role.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ staff, roles, departments });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("staff:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid staff data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const email = d.email.trim().toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { organizationId: user.organizationId, email },
  });
  if (existing) {
    return NextResponse.json({ error: "A staff member with this email already exists." }, { status: 409 });
  }

  const passwordHash = await hashPassword(d.password);
  const created = await prisma.user.create({
    data: {
      organizationId: user.organizationId,
      fullName: d.fullName,
      email,
      passwordHash,
      phone: d.phone || null,
      jobTitle: d.jobTitle || null,
      roleId: d.roleId,
      departmentId: d.departmentId || null,
      assignedPropertyIds: d.assignedPropertyIds,
      status: "ACTIVE",
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      status: true,
      role: { select: { name: true } },
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "STAFF_CREATED",
    entityType: "User",
    entityId: created.id,
    summary: `Created staff account for ${created.fullName} (${created.role.name})`,
  });

  return NextResponse.json({ staff: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("staff:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  if (id === user.id && updates.status === "SUSPENDED") {
    return NextResponse.json({ error: "You cannot suspend your own account." }, { status: 400 });
  }

  const existing = await prisma.user.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updates,
    select: { id: true, fullName: true, status: true, roleId: true },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "STAFF_UPDATED",
    entityType: "User",
    entityId: updated.id,
    summary: `Updated staff account "${updated.fullName}" (status: ${updated.status})`,
  });

  return NextResponse.json({ staff: updated });
}
