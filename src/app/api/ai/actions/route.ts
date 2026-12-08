import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { executeAiTool } from "@/lib/ai/tools";

const actionSchema = z.object({
  actionId: z.string().min(1),
  decision: z.enum(["CONFIRM", "REJECT"]),
  overrides: z
    .object({
      subject: z.string().optional(),
      body: z.string().optional(),
      recipientEmail: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action confirmation request." }, { status: 400 });
  }

  const pending = await prisma.aiAction.findFirst({
    where: {
      id: parsed.data.actionId,
      organizationId: user.organizationId,
      status: "PENDING_CONFIRMATION",
    },
  });

  if (!pending) {
    return NextResponse.json({ error: "Pending action not found or already resolved." }, { status: 404 });
  }

  if (parsed.data.decision === "REJECT") {
    await prisma.aiAction.update({
      where: { id: pending.id },
      data: { status: "REJECTED" },
    });
    return NextResponse.json({
      ok: true,
      summary: "Action cancelled. No changes were made.",
      spokenSummary: "Understood, I cancelled that action. No changes were made.",
    });
  }

  const baseArgs = JSON.parse(pending.argumentsJson || "{}");
  const mergedArgs = {
    ...baseArgs,
    ...(parsed.data.overrides?.subject ? { subject: parsed.data.overrides.subject } : {}),
    ...(parsed.data.overrides?.body ? { body: parsed.data.overrides.body } : {}),
    ...(parsed.data.overrides?.recipientEmail ? { recipientEmail: parsed.data.overrides.recipientEmail } : {}),
  };

  const result = await executeAiTool(
    pending.toolName,
    mergedArgs,
    user,
    pending.conversationId || undefined,
    true
  );

  await prisma.aiAction.update({
    where: { id: pending.id },
    data: {
      status: result.ok ? "EXECUTED" : "FAILED",
      confirmedAt: new Date(),
      summary: result.summary.slice(0, 500),
      resultJson: result.data ? JSON.stringify(result.data).slice(0, 4000) : null,
    },
  });

  return NextResponse.json({
    ok: result.ok,
    summary: result.summary,
    spokenSummary: result.spokenSummary || result.summary,
  });
}
