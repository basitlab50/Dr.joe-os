import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createRuleSchema = z.object({
  title: z.string().min(2, "Rule title is required"),
  category: z.string().default("Operations"),
  instruction: z.string().min(5, "Instruction details are required"),
});

const updateRuleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).optional(),
  category: z.string().optional(),
  instruction: z.string().min(5).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const rules = await prisma.aiPlaybookRule.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ rules });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = createRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid playbook rule" },
      { status: 400 }
    );
  }

  const rule = await prisma.aiPlaybookRule.create({
    data: {
      organizationId: user.organizationId,
      title: parsed.data.title,
      category: parsed.data.category,
      instruction: parsed.data.instruction,
      isActive: true,
    },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "AI_PLAYBOOK_RULE_CREATED",
    entityType: "AiPlaybookRule",
    entityId: rule.id,
    summary: `Added AI Playbook rule: "${rule.title}"`,
  });

  return NextResponse.json({ rule }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = updateRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid rule update" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const existing = await prisma.aiPlaybookRule.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  const rule = await prisma.aiPlaybookRule.update({
    where: { id },
    data: updates,
  });

  return NextResponse.json({ rule });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Rule id is required" }, { status: 400 });
  }

  const existing = await prisma.aiPlaybookRule.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  await prisma.aiPlaybookRule.delete({ where: { id } });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: "AI_PLAYBOOK_RULE_DELETED",
    entityType: "AiPlaybookRule",
    entityId: id,
    summary: `Deleted AI Playbook rule: "${existing.title}"`,
  });

  return NextResponse.json({ ok: true });
}
