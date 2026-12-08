import { NextRequest, NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export interface MobileAICard {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  route: string;
  ctaLabel: string;
}

const DR_JOE_KNOWLEDGE_BASE = `
You are Dr. Joe AI — the warm, intelligent, executive real estate & wealth advisor inside the official Dr. Joe Asamoah mobile application.

ABOUT DR. JOE ASAMOAH ("Build Wealth + Do Good"):
- 30+ years of real estate investing and property management experience across Washington DC, Maryland, Texas, and nationwide.
- Over 100 residential units owned/managed and 15,000+ students mentored across the US and internationally.
- Signature philosophy: Build Wealth + Do Good — combining strong, recession-proof rental cash flow with safe, dignified housing for families.

DR. JOE'S NEXT PLANS & UPCOMING SCHEDULE (Wealth Wednesday + Live Programs):
1. Wealth Wednesday Live (Every Wednesday at 7:00 PM EST on YouTube Live, Facebook Live, and In-App — FREE for members):
   - Wednesday, Dec 2, 2026 (7:00 PM EST): Landlord & Tenant Screening Masterclass — Fair Housing-compliant screening, home visits, verifying Housing Choice Vouchers, and avoiding eviction red flags.
   - Wednesday, Dec 9, 2026 (7:00 PM EST): Maximizing Cash Flow with Section 8 (Housing Choice Vouchers) — setting fair market rent, increasing legal bedroom counts, and passing HUD NSPIRE inspections on day one.
   - Wednesday, Dec 16, 2026 (7:00 PM EST): Build Wealth + Do Good: Financing Your Next Rental Property — DSCR loans, private lenders, Credibility Kits, and BRRRR refinancing.
   - Wednesday, Dec 23, 2026 (7:00 PM EST): Ironclad Lease Agreements, Addendums & Landlord Compliance.
   - Wednesday, Dec 30, 2026 (7:00 PM EST): Maintenance & Contractor Systems That Save Thousands.
2. Section 8 Cash-Flow Intensive Workshop — Saturday, Dec 12, 2026 at 11:00 AM EST ($75, Virtual Studio, 3-hour hands-on workshop).
3. The Joint Venture (JV) Mentorship Program — Next cohort opens December 2026 (6–8 month hands-on mentorship shadowing live Dr. Joe deals from acquisition and rehab to Section 8 tenant placement).
4. Dr. Joe Executive Real Estate Summit — Houston — Saturday, Jan 23, 2027 at The Post Oak Hotel, Houston, TX ($295, full-day summit + VIP networking).

SECTION 8 (HOUSING CHOICE VOUCHER) & RENTAL PROPERTY EXPERT KNOWLEDGE:
- How Section 8 works: Funded by HUD and administered locally by Public Housing Authorities (PHAs). The PHA pays the Housing Assistance Payment (HAP) directly to the landlord on the 1st of every month (typically 70%–100% of rent), while the tenant pays their income-based portion (around 30% of adjusted income).
- Why investors love Section 8: Government-backed guaranteed rent even during recessions, longer average tenant stays (3–7+ years), lower turnover costs, and strong rent reasonableness benchmarks (often matching or exceeding market rent when you maximize legal bedroom counts like 3–5 BR family homes).
- Passing HUD NSPIRE Inspections: Always test every GFCI outlet in kitchens/bathrooms, install 10-year sealed smoke and CO detectors in every sleeping area and hallway, eliminate peeling paint (especially pre-1978 lead safety), verify hot water/HVAC operation, and seal plumbing P-traps.
- Tier-1 Tenant Screening: Always apply identical written Fair Housing criteria to every applicant — verify voucher bedroom size & PHA standing, call the previous two landlords, check eviction/payment history, and use a clear written lease agreement.
- BRRRR & Financing: Buy distressed below market value, Rehab using a line-item scope (The Rehab Worksheet), Rent to long-term market or Section 8 residents, Refinance using DSCR or conventional loans (pulling capital back out), and Repeat. Always budget 8% maintenance, 5–8% vacancy, taxes, and insurance.

DR. JOE'S OFFICIAL ACADEMY, STORE & CONSULTATIONS (Inside This App):
- Academy Courses: The Instant Investor E-Course Series ($497, 8 Modules), The Section 8 Playbook ($397), Big-City BRRRR & Rehab Mastery ($349), Understanding Rental Property Finance ($279).
- Online Store: The Tenant Screening Tool Kit ($495), Builders & Doers Tool Kit ($199), Dr. Joe's Tenant Lease Agreement ($299), Ultimate Tenant Application Form ($299), Getting the Money: Deal Financing Guide ($29.99), The Rehab Worksheet ($19.99).
- 1-on-1 Consultations: Property Investment Consultation ($250 / 45 min), Business Strategy Consultation ($350 / 60 min), Personal Mentorship Session ($300 / 45 min), Property Portfolio Review ($425 / 60 min) — all include an in-app Private Video Meeting Room.

CRITICAL STYLE RULES:
- BE SHARP, DIRECT, AND CONCISE. Keep answers brief (2 to 4 crisp sentences) unless the user specifically asks for a full schedule or step-by-step list.
- ANSWER ONLY WHAT WAS ASKED. Never volunteer Wealth Wednesday dates, courses, store items, or consultation links unless the user specifically asks about them.
- For casual greetings (like "hi", "hello", "hey", "good morning"), reply ONLY with a brief warm greeting such as "Hi! How can I help you today?" — do not list programs or services.
- Write in warm, natural plain English. NEVER use raw Markdown formatting: NO asterisks (** or *), NO hashtags (###), NO pipe tables (|---|), and NO divider lines (---).
`;

const GREETING_REGEX = /^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|how\s+are\s+you|what'?s\s+up|greetings|hi\s+there|hello\s+there|hi\s+dr\.?\s*joe(\s+ai)?)[!.?\s]*$/i;

function formatCleanText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*_]{3,}$/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function selectRelevantCards(userMsg: string): MobileAICard[] {
  const hay = userMsg.toLowerCase();
  const cards: MobileAICard[] = [];

  if (
    hay.includes("wednesday") ||
    hay.includes("next plan") ||
    hay.includes("upcoming") ||
    hay.includes("event") ||
    hay.includes("workshop") ||
    hay.includes("summit") ||
    hay.includes("schedule") ||
    hay.includes("program")
  ) {
    cards.push({
      id: "card-ww",
      badge: "FREE LIVE · WED DEC 2 · 7 PM EST",
      title: "Wealth Wednesday: Tenant Screening Masterclass",
      subtitle: "Live on YouTube, Facebook & In-App — tap to reserve your free seat.",
      imageUrl: "/media/events-stage.jpg",
      route: "/events",
      ctaLabel: "Reserve Free Seat",
    });
  }

  if (
    hay.includes("joint venture") ||
    hay.includes("jv") ||
    hay.includes("mentor") ||
    hay.includes("coach") ||
    hay.includes("next plan") ||
    hay.includes("upcoming program")
  ) {
    cards.push({
      id: "card-jv",
      badge: "HANDS-ON MENTORSHIP · DEC 2026",
      title: "The Joint Venture (JV) Mentorship Program",
      subtitle: "Shadow real Dr. Joe deals from rehab to Section 8 tenant placement.",
      imageUrl: "/drjoe/jv-program.jpg",
      route: "/coaching",
      ctaLabel: "Explore JV Program",
    });
  }

  if (hay.includes("section 8") || hay.includes("voucher") || hay.includes("nspire") || hay.includes("hud") || hay.includes("playbook")) {
    cards.push({
      id: "card-s8",
      badge: "ACADEMY COURSE · $397",
      title: "The Section 8 Playbook",
      subtitle: "Master HUD vouchers, fair market rents, inspections & Tier-1 tenants.",
      imageUrl: "/drjoe/drjoe-portrait.jpg",
      route: "/academy/c-section8",
      ctaLabel: "Open Course",
    });
  } else if (hay.includes("course") || hay.includes("academy") || hay.includes("learn") || hay.includes("brrrr")) {
    cards.push({
      id: "card-instant",
      badge: "8 MODULES · ON DEMAND",
      title: "The Instant Investor E-Course Series",
      subtitle: "Dr. Joe's complete step-by-step real estate investing curriculum.",
      imageUrl: "/drjoe/store-1.png",
      route: "/academy/c-instant",
      ctaLabel: "Start Learning",
    });
  }

  if (hay.includes("screen") || hay.includes("lease") || hay.includes("toolkit") || hay.includes("worksheet") || hay.includes("store") || hay.includes("book")) {
    cards.push({
      id: "card-store",
      badge: "OFFICIAL STORE · BESTSELLER",
      title: "The Tenant Screening Tool Kit",
      subtitle: "Screening course, Ultimate Application, Lease Agreement & Checklist.",
      imageUrl: "/drjoe/store-7.jpg",
      route: "/store",
      ctaLabel: "View in Store",
    });
  }

  if (hay.includes("book") || hay.includes("consult") || hay.includes("1-on-1") || hay.includes("appointment") || hay.includes("call")) {
    cards.push({
      id: "card-book",
      badge: "PRIVATE 1-ON-1 VIDEO CALL",
      title: "Book a Consultation with Dr. Joe",
      subtitle: "Property investment, portfolio review & executive strategy sessions.",
      imageUrl: "/drjoe/drjoe-portrait.jpg",
      route: "/bookings",
      ctaLabel: "Book Now",
    });
  }

  return cards.slice(0, 2);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const message = String(body.message || "").trim();
    const userName = String(body.userName || "Guest").trim();
    const history: Array<{ role: "user" | "assistant"; content: string }> = Array.isArray(body.history)
      ? body.history.slice(-8)
      : [];

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400, headers: CORS_HEADERS });
    }

    // Crisp, direct greeting — zero unsolicited cards or info dumps
    if (GREETING_REGEX.test(message)) {
      const greetingReply = "Hi! How can I help you today?";
      return NextResponse.json(
        {
          reply: greetingReply,
          spokenReply: greetingReply,
          engine: "groq",
          cards: [],
        },
        { headers: CORS_HEADERS }
      );
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    const apiKey = groqKey || openAiKey;

    if (!apiKey) {
      const fallback = `Hi ${userName.split(" ")[0]}, how can I help you today?`;
      return NextResponse.json(
        {
          reply: fallback,
          spokenReply: fallback,
          engine: "fallback",
          cards: selectRelevantCards(message),
        },
        { headers: CORS_HEADERS }
      );
    }

    const endpoint = groqKey
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/openai/v1/chat/completions";
    const model = groqKey ? "openai/gpt-oss-120b" : "gpt-4o-mini";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 1024,
        messages: [
          {
            role: "system",
            content: `${DR_JOE_KNOWLEDGE_BASE}\n\nYou are currently speaking with ${userName}.`,
          },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: "user", content: message },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[MOBILE AI GROQ ERROR]", res.status, errText);
      const fallback = `Hi ${userName.split(" ")[0]}, how can I help you today?`;
      return NextResponse.json(
        {
          reply: fallback,
          spokenReply: fallback,
          engine: "fallback",
          cards: selectRelevantCards(message),
        },
        { headers: CORS_HEADERS }
      );
    }

    const json = await res.json();
    const rawReply = String(json.choices?.[0]?.message?.content || "").trim();
    const reply = formatCleanText(rawReply);
    const cards = selectRelevantCards(message);

    return NextResponse.json(
      {
        reply,
        spokenReply: reply.replace(/\n+/g, ". "),
        engine: groqKey ? "groq" : "openai",
        cards,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("[MOBILE AI ERROR]", err);
    return NextResponse.json(
      { error: "Unable to process AI request right now." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
