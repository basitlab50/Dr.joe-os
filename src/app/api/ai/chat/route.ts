import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { runAiTurn } from "@/lib/ai/orchestrator";

const chatSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().min(1, "Please enter or speak a message"),
  mode: z.enum(["TEXT", "VOICE"]).default("TEXT"),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  const [conversations, recentActions] = await Promise.all([
    prisma.aiConversation.findMany({
      where: { organizationId: user.organizationId, userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: { id: true, title: true, mode: true, updatedAt: true },
    }),
    prisma.aiAction.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  let activeMessages: Array<{
    id: string;
    role: string;
    content: string;
    toolCallsJson: string | null;
    createdAt: Date;
  }> = [];

  const targetId = conversationId || conversations[0]?.id;
  if (targetId) {
    activeMessages = await prisma.aiMessage.findMany({
      where: { conversationId: targetId },
      orderBy: { createdAt: "asc" },
    });
  }

  const aiProvider = process.env.GROQ_API_KEY
    ? "groq"
    : process.env.OPENAI_API_KEY
      ? "openai"
      : "local";

  return NextResponse.json({
    aiProvider,
    whisperEnabled: Boolean(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
    activeConversationId: targetId || null,
    conversations,
    messages: activeMessages,
    recentActions,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const { message, mode } = parsed.data;
    let conversationId = parsed.data.conversationId || null;

    if (!conversationId) {
      const created = await prisma.aiConversation.create({
        data: {
          organizationId: user.organizationId,
          userId: user.id,
          title: message.slice(0, 60),
          mode,
        },
      });
      conversationId = created.id;
    }

    // Load previous messages for multi-turn memory
    const history = await prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: 20,
      select: { role: true, content: true },
    });

    await prisma.aiMessage.create({
      data: {
        conversationId,
        role: "USER",
        content: message,
      },
    });

    const output = await runAiTurn({
      message,
      history,
      user,
      conversationId,
    });

    const assistantMsg = await prisma.aiMessage.create({
      data: {
        conversationId,
        role: "ASSISTANT",
        content: output.reply,
        toolCallsJson: output.toolCalls.length > 0 ? JSON.stringify(output.toolCalls) : null,
      },
    });

    await prisma.aiConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date(), mode },
    });

    return NextResponse.json({
      conversationId,
      message: assistantMsg,
      spokenReply: output.spokenReply,
      engine: output.engine,
      toolCalls: output.toolCalls,
    });
  } catch (err) {
    console.error("[AI CHAT ERROR]", err);
    return NextResponse.json({ error: "AI assistant encountered an error." }, { status: 500 });
  }
}
