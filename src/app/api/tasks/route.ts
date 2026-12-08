import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createTaskSchema = z.object({
  title: z.string().min(2, "Task title is required"),
  description: z.string().optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  assigneeId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  propertyId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

const updateTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  assigneeId: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("tasks:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const mine = searchParams.get("mine") === "true";

  const tasks = await prisma.task.findMany({
    where: {
      organizationId: user.organizationId,
      ...(mine ? { assigneeId: user.id } : {}),
    },
    include: {
      assignee: { select: { id: true, fullName: true } },
      createdBy: { select: { id: true, fullName: true } },
      department: { select: { id: true, name: true } },
      property: { select: { id: true, name: true } },
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  return NextResponse.json({ tasks });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("tasks:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid task" }, { status: 400 });
  }

  const d = parsed.data;
  const task = await prisma.task.create({
    data: {
      organizationId: user.organizationId,
      title: d.title,
      description: d.description || null,
      priority: d.priority,
      assigneeId: d.assigneeId || user.id,
      createdById: user.id,
      departmentId: d.departmentId || null,
      propertyId: d.propertyId || null,
      dueDate: d.dueDate ? new Date(d.dueDate) : null,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "TASK_CREATED",
    entityType: "Task",
    entityId: task.id,
    summary: `Created task "${task.title}"`,
  });

  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("tasks:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update" }, { status: 400 });
  }

  const { id, dueDate, ...updates } = parsed.data;
  const existing = await prisma.task.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const task = await prisma.task.update({
    where: { id },
    data: {
      ...updates,
      ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
      completedAt: updates.status === "COMPLETED" ? new Date() : existing.completedAt,
    },
    include: {
      assignee: { select: { id: true, fullName: true } },
      createdBy: { select: { id: true, fullName: true } },
      department: { select: { id: true, name: true } },
      property: { select: { id: true, name: true } },
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "TASK_UPDATED",
    entityType: "Task",
    entityId: task.id,
    summary: `Updated task "${task.title}" -> ${task.status}`,
  });

  return NextResponse.json({ task });
}
