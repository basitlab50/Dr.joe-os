import { AICard, AIMessage } from "../types";

export const SUGGESTED_AI_PROMPTS = [
  "What is Dr. Joe's next plan & upcoming programs?",
  "What is Dr. Joe teaching on Wealth Wednesday?",
  "Explain how Section 8 works for landlords",
  "How do I pass a Section 8 NSPIRE inspection?",
  "How can I book a 1-on-1 consultation?",
];

const API_BASE = "http://localhost:3000";

export interface LiveAIResponse {
  reply: string;
  spokenReply: string;
  engine: "groq" | "openai" | "fallback";
  cards: AICard[];
}

export async function askLiveDrJoeAI(
  message: string,
  userName: string,
  history: AIMessage[]
): Promise<LiveAIResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/mobile-ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        userName,
        history: history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.reply) {
        return {
          reply: data.reply,
          spokenReply: data.spokenReply || data.reply,
          engine: data.engine || "groq",
          cards: Array.isArray(data.cards) ? data.cards : [],
        };
      }
    }
  } catch {
    // Fallback below if local backend is temporarily unreachable
  }

  const fallback = generateDemoAIReply(message, userName);
  return {
    reply: fallback,
    spokenReply: fallback,
    engine: "fallback",
    cards: [],
  };
}

export async function transcribeMobileVoice(blob: Blob): Promise<string> {
  const fd = new FormData();
  fd.append("file", blob, "voice.webm");
  const res = await fetch(`${API_BASE}/api/mobile-ai/transcribe`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) return "";
  const data = await res.json();
  return String(data.text || "").trim();
}

export function generateDemoAIReply(prompt: string, userName: string): string {
  const q = prompt.toLowerCase().trim();
  const first = userName.split(" ")[0] || "there";

  if (/^(hi|hello|hey|good\s+(morning|afternoon|evening)|how\s+are\s+you)[!.?\s]*$/i.test(q)) {
    return "Hi! How can I help you today?";
  }

  if (q.includes("wednesday") || q.includes("next plan") || q.includes("upcoming") || q.includes("program")) {
    return `Great question, ${first}! Dr. Joe's next major live session is Wealth Wednesday on December 2, 2026 at 7:00 PM EST, where he is teaching the Landlord and Tenant Screening Masterclass live on YouTube, Facebook, and right here in the app. Right after that, he is hosting the Section 8 Cash-Flow Intensive Workshop on December 12 and opening the next Joint Venture Mentorship cohort in December. You are warmly invited to join — tap the card below to reserve your seat or book a 1-on-1 call.`;
  }

  if (q.includes("section 8") || q.includes("voucher") || q.includes("nspire")) {
    return `Section 8 (Housing Choice Vouchers) is one of Dr. Joe's signature strategies for recession-proof cash flow, ${first}. The local Public Housing Authority pays 70% to 100% of the rent directly to your bank account on the 1st of every month, and tenants typically stay 3 to 7+ years. To pass HUD NSPIRE inspections on day one, test every GFCI outlet, verify 10-year sealed smoke and CO detectors, seal under-sink plumbing, and eliminate peeling paint.`;
  }

  return `Thanks for asking, ${first}. Based on Dr. Joe's Build Wealth + Do Good framework, focus on buying below market value, screening residents with consistent Fair Housing criteria, and keeping solid operating reserves. Tap below if you'd like to explore Wealth Wednesday, The Section 8 Playbook, or book a private 1-on-1 consultation.`;
}
