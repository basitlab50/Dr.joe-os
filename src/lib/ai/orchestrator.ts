import { AuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AI_TOOL_DEFINITIONS, DraftPreview, executeAiTool, ToolExecutionResult } from "./tools";

export interface OrchestratorOutput {
  reply: string;
  spokenReply: string;
  engine: "groq" | "openai" | "local_operational_engine";
  toolCalls: Array<{
    toolName: string;
    ok: boolean;
    requiresConfirmation?: boolean;
    pendingActionId?: string;
    draftPreview?: DraftPreview;
    downloadUrl?: string;
  }>;
}

export async function runAiTurn(params: {
  message: string;
  history: Array<{ role: string; content: string }>;
  user: AuthenticatedUser;
  conversationId: string;
}): Promise<OrchestratorOutput> {
  const { message, history, user, conversationId } = params;

  const playbookRules = await prisma.aiPlaybookRule.findMany({
    where: { organizationId: user.organizationId, isActive: true },
    orderBy: { createdAt: "asc" },
  });

  if (process.env.GROQ_API_KEY) {
    return runWithLlmProvider("groq", process.env.GROQ_API_KEY, message, history, user, conversationId, playbookRules);
  }
  if (process.env.OPENAI_API_KEY) {
    return runWithLlmProvider("openai", process.env.OPENAI_API_KEY, message, history, user, conversationId, playbookRules);
  }
  return runLocalOperationalRouter(message, history, user, conversationId, playbookRules);
}

async function runWithLlmProvider(
  provider: "groq" | "openai",
  apiKey: string,
  message: string,
  history: Array<{ role: string; content: string }>,
  user: AuthenticatedUser,
  conversationId: string,
  playbookRules: Array<{ title: string; category: string; instruction: string }>
): Promise<OrchestratorOutput> {
  const endpoint =
    provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
  const model = provider === "groq" ? "openai/gpt-oss-120b" : "gpt-4o";

  const tools = AI_TOOL_DEFINITIONS.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));

  const playbookBlock =
    playbookRules.length > 0
      ? `\n\nCompany Playbook Rules:\n${playbookRules.map((r) => `- [${r.category}] ${r.title}: ${r.instruction}`).join("\n")}`
      : "";

  const systemPrompt = `You are Dr. Joe AI, the warm, sharp autonomous executive real estate assistant for ${user.organizationName}.
You are speaking with ${user.fullName} (${user.roleName}).
Rules:
- For casual greetings (like "Hi Dr. Joe AI", "Hello", "How are you?"), reply warmly and briefly (e.g. "Hello, Dr. Joe! How can I help you today?"). Never dump a command menu.
- For ANY business question or multi-step order (properties, units, tenants, Section 8, staff, tasks, meetings, costs/insurance, letters, bulk email, yearly tenant reports, financial reports), ALWAYS call the provided backend tools — and chain multiple tool calls in sequence when a request requires several steps! NEVER invent numbers or names.
- FILE & PDF IMAGE EXTRACTION CAPABILITY: YES, you CAN read uploaded PDFs (including extracting embedded property photos AND full property details, units, rent rolls, tenants, Wealth Wednesday topics, and email contacts) and import them straight into the Properties tab and database! If the user asks whether they can upload a PDF/folder/image to import properties or data, enthusiastically say YES and tell them to click the + button right here in the chat bar (or open Upload with AI in the top bar) to drop the PDF, then say "upload all the files".
- STYLE IS CRITICAL: Write in warm, clear, complete human-friendly plain-English paragraphs, as if speaking directly to Dr. Joe. NEVER use Markdown tables (no pipes | or |---|), NEVER use asterisks (** or *), NEVER use hashtags (###), and NEVER use divider lines (---). Keep responses concise, complete, natural, and easy to read and hear aloud.${playbookBlock}`;

  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: systemPrompt },
    ...history.slice(-10).map((m) => ({
      role: m.role === "USER" ? "user" : "assistant",
      content: m.content,
    })),
    { role: "user", content: message },
  ];

  try {
    const toolCallsMeta: OrchestratorOutput["toolCalls"] = [];
    const MAX_AGENT_ROUNDS = 5;

    for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages,
          tools,
          tool_choice: "auto",
          temperature: 0.25,
          max_tokens: 1400,
        }),
      });

      if (!res.ok) {
        if (round === 0) {
          return runLocalOperationalRouter(message, history, user, conversationId, playbookRules);
        }
        break;
      }

      const json = await res.json();
      const choice = json.choices?.[0]?.message;

      if (choice?.tool_calls && choice.tool_calls.length > 0) {
        messages.push(choice);
        let directConfirmationSummary: string | null = null;
        let directConfirmationSpoken: string | null = null;

        for (const tc of choice.tool_calls) {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(tc.function.arguments || "{}");
          } catch {
            args = {};
          }
          const toolRes: ToolExecutionResult = await executeAiTool(tc.function.name, args, user, conversationId);
          toolCallsMeta.push({
            toolName: tc.function.name,
            ok: toolRes.ok,
            requiresConfirmation: toolRes.requiresConfirmation,
            pendingActionId: toolRes.pendingActionId,
            draftPreview: toolRes.draftPreview,
            downloadUrl: toolRes.downloadUrl,
          });
          if (toolRes.requiresConfirmation) {
            directConfirmationSummary = toolRes.summary;
            directConfirmationSpoken = toolRes.spokenSummary || stripMarkdown(toolRes.summary);
          }
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ summary: toolRes.summary, data: toolRes.data }),
          });
        }

        if (directConfirmationSummary) {
          const cleanConf = formatHumanText(directConfirmationSummary);
          return {
            reply: cleanConf,
            spokenReply: directConfirmationSpoken || stripMarkdown(cleanConf),
            engine: provider,
            toolCalls: toolCallsMeta,
          };
        }
        continue;
      }

      const finalText = formatHumanText(choice?.content || `Hello, ${user.fullName}! How can I help you today?`);
      return {
        reply: finalText,
        spokenReply: stripMarkdown(finalText),
        engine: provider,
        toolCalls: toolCallsMeta,
      };
    }

    // Final synthesis if loop reached MAX_AGENT_ROUNDS
    const synthRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.25, max_tokens: 1400 }),
    });
    if (synthRes.ok) {
      const synthJson = await synthRes.json();
      const finalReply = formatHumanText(synthJson.choices?.[0]?.message?.content || "All requested actions are complete.");
      return {
        reply: finalReply,
        spokenReply: stripMarkdown(finalReply),
        engine: provider,
        toolCalls: toolCallsMeta,
      };
    }

    return {
      reply: "All requested actions have been completed.",
      spokenReply: "All requested actions have been completed.",
      engine: provider,
      toolCalls: toolCallsMeta,
    };
  } catch {
    return runLocalOperationalRouter(message, history, user, conversationId, playbookRules);
  }
}

async function runLocalOperationalRouter(
  message: string,
  history: Array<{ role: string; content: string }>,
  user: AuthenticatedUser,
  conversationId: string,
  playbookRules: Array<{ title: string; category: string; instruction: string }>
): Promise<OrchestratorOutput> {
  const lower = message.toLowerCase().trim();
  const prevContext = history.slice(-4).map((h) => h.content.toLowerCase()).join(" ");

  // Natural casual greetings & executive small-talk (never dump a robotic command menu!)
  const isPureGreeting =
    /^(hi|hello|hey|yo|good morning|good afternoon|good evening|greetings)\b/.test(lower) &&
    lower.split(/\s+/).length <= 7 &&
    !lower.includes("report") &&
    !lower.includes("summary") &&
    !lower.includes("assign") &&
    !lower.includes("schedule") &&
    !lower.includes("show") &&
    !lower.includes("find") &&
    !lower.includes("send");

  if (isPureGreeting) {
    const timeGreeting = lower.includes("morning")
      ? "Good morning"
      : lower.includes("afternoon")
        ? "Good afternoon"
        : lower.includes("evening")
          ? "Good evening"
          : "Hello";
    const reply = `${timeGreeting}, ${user.fullName}! How can I help you today?`;
    return {
      reply,
      spokenReply: reply,
      engine: "local_operational_engine",
      toolCalls: [],
    };
  }

  if (/^(how are you|how's it going|how are you doing)\b/.test(lower)) {
    const reply = `I'm doing great, ${user.fullName}! Everything is running smoothly. How can I help you today?`;
    return { reply, spokenReply: reply, engine: "local_operational_engine", toolCalls: [] };
  }

  if (/^(thank you|thanks|appreciate it|great job|awesome|perfect|good job)\b/.test(lower) && lower.split(/\s+/).length <= 6) {
    const reply = `You're very welcome, ${user.fullName}! Let me know whenever you need anything else.`;
    return { reply, spokenReply: reply, engine: "local_operational_engine", toolCalls: [] };
  }

  if (/^(who are you|what is your name|introduce yourself)\b/.test(lower)) {
    const reply = `I'm Dr. Joe AI, your executive real estate assistant. How can I help you today?`;
    return { reply, spokenReply: reply, engine: "local_operational_engine", toolCalls: [] };
  }

  if (/^(bye|goodbye|see you|talk later|that's all)\b/.test(lower) && lower.split(/\s+/).length <= 5) {
    const reply = `Talk soon, ${user.fullName}! Have a great rest of your day.`;
    return { reply, spokenReply: reply, engine: "local_operational_engine", toolCalls: [] };
  }

  // 0. Playbook / SOPs
  if (lower.includes("playbook") || lower.includes("policy") || lower.includes("sop") || lower.includes("company rule")) {
    const list = playbookRules;
    if (list.length === 0) {
      return {
        reply: "No Company Playbook rules saved yet. Switch to the **AI Brain & Playbook** tab to add your rules.",
        spokenReply: "You haven't added any Company Playbook rules yet.",
        engine: "local_operational_engine",
        toolCalls: [],
      };
    }
    const reply = `**Dr. Joe Company Playbook (${list.length} active)**\n${list.map((r) => `- **[${r.category}] ${r.title}**: ${r.instruction}`).join("\n")}`;
    return {
      reply,
      spokenReply: `According to your company playbook: ${list.map((r) => `${r.title}: ${r.instruction}`).join(". ")}`,
      engine: "local_operational_engine",
      toolCalls: [],
    };
  }

  let toolName: string | null = null;
  let args: Record<string, unknown> = {};

  // 0b. Wealth Wednesday live program
  if (
    lower.includes("world wednesday") ||
    lower.includes("wealth wednesday") ||
    lower.includes("wednesday") ||
    (lower.includes("teaching") && (lower.includes("youtube") || lower.includes("facebook") || lower.includes("live") || lower.includes("topic")))
  ) {
    if (lower.includes("add") || lower.includes("create") || lower.includes("schedule a topic")) {
      const topicMatch = message.match(/(?:about|topic|titled)\s+(.+?)(?:$|\.)/i);
      toolName = "create_world_wednesday_session";
      args = { topic: topicMatch?.[1]?.trim() || message };
    } else {
      toolName = "list_world_wednesday_sessions";
    }
  }
  // 0c. Inspect specific property dossier (tenants, rent, next collection date, open issues, past repairs)
  else if (
    lower.includes("emerald oaks") ||
    lower.includes("capitol view") ||
    lower.includes("silver spring") ||
    lower.includes("harbor point") ||
    ((lower.includes("who rents") || lower.includes("what is wrong with") || lower.includes("what's wrong with") || lower.includes("next rent")) &&
      (lower.includes("property") || lower.includes("house") || lower.includes("building") || lower.includes("townhome") || lower.includes("duplex")))
  ) {
    toolName = "inspect_property_details";
    args = { propertyQuery: message };
  }
  // 0d. Company & Tenant Messages
  else if (
    lower.includes("my messages") ||
    lower.includes("unread messages") ||
    lower.includes("check messages") ||
    (lower.includes("message") && (lower.includes("inbox") || lower.includes("recent")))
  ) {
    toolName = "list_messages";
    args = {};
  }
  else if (lower.includes("send a message to") || lower.includes("message maya") || lower.includes("message sarah") || lower.includes("message michael")) {
    const m = message.match(/(?:message(?:\s+to)?)\s+([A-Za-z]+)(?:\s+(?:saying|that|:)\s*|\s+)(.+)$/i);
    toolName = "send_internal_message";
    args = { recipientQuery: m?.[1] || "Maya", body: m?.[2] || message };
  }
  // 1. Bulk Email Campaign to contacts
  else if (
    (lower.includes("bulk") || lower.includes("all my contacts") || lower.includes("all contacts") || lower.includes("campaign") || lower.includes("all my email")) &&
    (lower.includes("email") || lower.includes("message") || lower.includes("send"))
  ) {
    const topicMatch = message.match(/about\s+(.+?)(?:$|\.)/i);
    toolName = "send_bulk_email_campaign";
    args = {
      topic: topicMatch?.[1]?.trim() || "Dr. Joe Wealth Building Program",
      targetGroup: lower.includes("investor") ? "Investors" : lower.includes("tenant") ? "Tenants" : "All Contacts",
    };
  }
  // 2. Draft / Send Letter (Eviction Notice, Late Notice, Contact Email)
  else if (
    lower.includes("eviction") ||
    lower.includes("draft a letter") ||
    lower.includes("draft an") ||
    (lower.includes("email") && (lower.includes("send") || lower.includes("find") || lower.includes("notice") || lower.includes("letter")))
  ) {
    const recipientMatch =
      message.match(/(?:to|for|find)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/) ||
      message.match(/(?:to|for)\s+(marcus|denise|elena|anthony|tasha|robert|keisha|carlos)/i);
    toolName = "draft_and_send_letter";
    args = {
      recipientQuery: recipientMatch?.[1]?.trim() || "Marcus Vance",
      letterType: lower.includes("eviction") ? "EVICTION_NOTICE" : "GENERAL_NOTICE",
    };
  }
  // 3. Schedule a Meeting
  else if (lower.includes("schedule") && (lower.includes("meeting") || lower.includes("call") || lower.includes("sync"))) {
    const withMatch = message.match(/with\s+(?:the\s+)?([a-zA-Z\s]+?)(?:\s+tomorrow|\s+today|\s+on\s|\s+at\s|\s+about\s|$)/i);
    const aboutMatch = message.match(/about\s+(.+?)$/i);
    const attendeeQuery = withMatch?.[1]?.trim() || "social media manager";
    toolName = "schedule_meeting";
    args = {
      attendeeQuery,
      title: aboutMatch?.[1] ? `Meeting: ${aboutMatch[1].trim()}` : `Strategy Sync with ${attendeeQuery}`,
      whenText: message,
    };
  }
  // 4. Add a New Tenant
  else if ((lower.includes("add") || lower.includes("register") || lower.includes("create")) && lower.includes("tenant")) {
    const nameMatch = message.match(/(?:named|called|tenant)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
    const emailMatch = message.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const phoneMatch = message.match(/(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/);
    toolName = "create_tenant";
    args = {
      fullName: nameMatch?.[1]?.trim() || "New Tenant",
      email: emailMatch?.[1] || "",
      phone: phoneMatch?.[1] || "",
    };
  }
  // 5. Assign Maintenance (supports multi-turn "assign the urgent ones to Michael")
  else if (
    lower.includes("assign") &&
    (lower.includes("maintenance") || lower.includes("urgent") || lower.includes("work order") || prevContext.includes("maintenance"))
  ) {
    const match = message.match(/\bto\s+([A-Za-z]+)/i);
    toolName = "assign_maintenance_requests";
    args = { staffName: match?.[1] || "Michael", priorityOnly: true };
  }
  // 6. Assign / Create Task for specific staff (e.g. "Assign a task to the social media manager to make two posts about wealth building by Friday")
  else if (
    (lower.includes("assign") || lower.includes("create") || lower.includes("give")) &&
    (lower.includes("task") || lower.includes("post") || lower.includes("social media") || lower.includes("to make"))
  ) {
    const roleOrNameMatch = message.match(
      /(?:to|for)\s+(?:the\s+)?(social media manager|property manager|finance manager|maintenance technician|maya|sarah|michael|david)/i
    );
    const taskBodyMatch = message.match(/\bto\s+(make|create|publish|design|prepare|follow|send|check|complete|write)\s+(.+?)(?:\s+by\s+|\s+before\s+|$)/i);
    const dueMatch = message.match(/\b(by\s+[a-zA-Z0-9\s]+|tomorrow|today|friday|monday|tuesday|wednesday|thursday)/i);
    toolName = "create_task";
    args = {
      assigneeQuery: roleOrNameMatch?.[1] || "social media manager",
      title: taskBodyMatch ? `${taskBodyMatch[1]} ${taskBodyMatch[2]}`.trim() : message.replace(/^(please\s+)?(assign|create)\s+(a\s+)?task\s*/i, "").trim(),
      dueText: dueMatch?.[1] || "Friday",
      priority: lower.includes("urgent") ? "URGENT" : "HIGH",
    };
  }
  // 7. Inspect Specific Staff Member (e.g. "What is the social media manager doing?", "Has Maya completed her posts?")
  else if (
    lower.includes("social media") ||
    lower.includes("maya") ||
    lower.includes("sarah") ||
    lower.includes("david") ||
    lower.includes("michael") ||
    (lower.includes("what is") && lower.includes("doing")) ||
    (lower.includes("completed") && (lower.includes("task") || lower.includes("post") || lower.includes("manager")))
  ) {
    const targetMatch = message.match(
      /(social media manager|property manager|finance manager|maintenance technician|maya|sarah|michael|david)/i
    );
    toolName = "inspect_staff_member";
    args = { query: targetMatch?.[1] || "social media manager" };
  }
  // 8. Create Maintenance Request
  else if ((lower.includes("create") || lower.includes("log") || lower.includes("open")) && lower.includes("maintenance")) {
    toolName = "create_maintenance_request";
    args = { propertyQuery: "Main Street", title: message, priority: lower.includes("urgent") ? "URGENT" : "HIGH" };
  }
  // 9. Record Financial Entry
  else if ((lower.includes("record") || lower.includes("log")) && (lower.includes("payment") || lower.includes("expense") || lower.includes("$"))) {
    const amountMatch = message.match(/\$?\s*([0-9,]+(?:\.[0-9]{1,2})?)/);
    toolName = "record_financial_entry";
    args = {
      type: lower.includes("expense") ? "MAINTENANCE_EXPENSE" : "RENT_PAYMENT",
      description: message,
      amount: amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : 1500,
    };
  }
  // 10. Vacant Units
  else if (lower.includes("vacant") || lower.includes("vacancy")) {
    toolName = "list_vacant_properties";
  }
  // 11. Overdue Rent
  else if (lower.includes("overdue") || lower.includes("outstanding rent") || lower.includes("arrears")) {
    toolName = "list_overdue_tenants";
  }
  // 12. Financial / Executive Report
  else if (lower.includes("report") || lower.includes("income") || lower.includes("financial") || lower.includes("noi") || lower.includes("revenue")) {
    toolName = "get_financial_summary";
  }
  // 13. Expiring Leases
  else if (lower.includes("lease") && (lower.includes("expir") || lower.includes("renew"))) {
    toolName = "list_expiring_leases";
    args = { days: 60 };
  }
  // 14. Section 8
  else if (lower.includes("section 8") || lower.includes("voucher") || lower.includes("inspection") || /\bhap\b/.test(lower)) {
    toolName = "list_section8_status";
  }
  // 15. Maintenance List
  else if (lower.includes("maintenance") || lower.includes("repair") || lower.includes("work order")) {
    toolName = "list_maintenance_requests";
  }
  // 16. Staff Directory
  else if (lower.includes("staff") || lower.includes("team") || lower.includes("employee")) {
    toolName = "list_staff_performance";
  }
  // 17. Documents
  else if (lower.includes("document") || lower.includes("drive") || lower.includes("file")) {
    toolName = "search_documents";
  }
  // 18. Executive Summary
  else if (lower.includes("summary") || lower.includes("today") || lower.includes("briefing") || lower.includes("overview") || lower.includes("status")) {
    toolName = "get_business_summary";
  }

  if (toolName) {
    const res = await executeAiTool(toolName, args, user, conversationId);
    const cleanReply = formatHumanText(res.summary);
    return {
      reply: cleanReply,
      spokenReply: res.spokenSummary || stripMarkdown(cleanReply),
      engine: "local_operational_engine",
      toolCalls: [
        {
          toolName,
          ok: res.ok,
          requiresConfirmation: res.requiresConfirmation,
          pendingActionId: res.pendingActionId,
          draftPreview: res.draftPreview,
          downloadUrl: res.downloadUrl,
        },
      ],
    };
  }

  const fallbackReply = `I'm right here, ${user.fullName}. How would you like me to help with that?`;
  return {
    reply: fallbackReply,
    spokenReply: fallbackReply,
    engine: "local_operational_engine",
    toolCalls: [],
  };
}

function formatHumanText(input: string): string {
  return input
    // Remove markdown table separator rows like |---|---|
    .replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, "")
    // Convert markdown table rows into clean comma-separated text
    .replace(/^\s*\|(.+)\|\s*$/gm, (_m, inner: string) =>
      inner
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean)
        .join(" — ")
    )
    // Remove horizontal rules (---, ***, ___)
    .replace(/^\s*([-*_]){3,}\s*$/gm, "")
    // Remove heading hashes (### Heading -> Heading)
    .replace(/^#{1,6}\s+/gm, "")
    // Remove bold/italic asterisks and inline code backticks
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    // Replace leading "- " bullets with clean bullet dot
    .replace(/^\s*-\s+/gm, "• ")
    // Collapse excess blank lines
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripMarkdown(input: string): string {
  return formatHumanText(input).replace(/•\s*/g, "").replace(/\n+/g, ". ");
}
