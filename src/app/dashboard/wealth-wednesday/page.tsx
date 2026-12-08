"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Radio, Plus, Calendar, Clock, Tv, Trash2, FileText, Sparkles, Copy, Check, Printer } from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface TeachingGuide {
  openingHook: string;
  sections: Array<{ heading: string; points: string[] }>;
  liveQA: string[];
  closingCTA: string;
}

function buildTeachingGuide(s: SessionItem): TeachingGuide {
  const hay = `${s.topic} ${s.details}`.toLowerCase();

  if (hay.includes("screen")) {
    return {
      openingHook:
        "Welcome back to Wealth Wednesday! Tonight we are tackling the #1 profit protector in rental real estate: Landlord & Tenant Screening. One great tenant builds your wealth for years — one bad placement can wipe out 12 months of cash flow.",
      sections: [
        {
          heading: "1. Fair Housing-Compliant Written Criteria (Before Showing)",
          points: [
            "Publish your written screening standards in advance and apply the exact same criteria to every single applicant.",
            "Verify government-issued ID, income-to-rent ratio (or Housing Choice Voucher bedroom size & PHA standing), and complete rental history.",
            "Never waive screening steps because a unit is vacant — an extra 10 days of vacancy is far cheaper than a 6-month eviction.",
          ],
        },
        {
          heading: "2. The Two-Landlord Rule & Home Visit Verification",
          points: [
            "Always call the previous TWO landlords — not just the current one, who might give a glowing review just to move a problem tenant out.",
            "Ask specific factual questions: Did they pay on time? Did they maintain the unit? Would you rent to them again?",
            "When verifying Section 8 vouchers, confirm the voucher expiration date, approved bedroom count, and utility allowance directly with the PHA caseworker.",
          ],
        },
        {
          heading: "3. Top 5 Red Flags to Spot Early",
          points: [
            "Rushing to move in 'tonight' with cash in hand before background checks finish.",
            "Incomplete applications, missing employer contacts, or unverified landlord phone numbers.",
            "Prior eviction filings or utility collections that were not disclosed upfront.",
          ],
        },
      ],
      liveQA: [
        "How do you screen a Section 8 applicant differently from a market-rate applicant?",
        "What credit score minimum should I use if the voucher covers 80–100% of the rent?",
        "How do you legally decline an applicant without violating Fair Housing rules?",
      ],
      closingCTA:
        "Grab Dr. Joe's Tenant Screening Tool Kit inside the Dr. Joe App Store — it includes the exact Ultimate Application, Lease Agreement, and Screening Checklist we just covered tonight!",
    };
  }

  if (hay.includes("section 8") || hay.includes("voucher") || hay.includes("cash flow")) {
    return {
      openingHook:
        "Good evening family, welcome to Wealth Wednesday! Tonight we are breaking down how to Build Wealth + Do Good by maximizing recession-proof cash flow with Section 8 Housing Choice Vouchers.",
      sections: [
        {
          heading: "1. Why Section 8 Delivers Recession-Proof Cash Flow",
          points: [
            "The Public Housing Authority (PHA) deposits 70%–100% of the rent directly to your bank account on the 1st of every month.",
            "Average Section 8 tenants stay 3–7+ years, drastically cutting turnover, leasing, and vacancy costs.",
            "You provide safe, dignified housing for working families while locking in reliable, predictable income.",
          ],
        },
        {
          heading: "2. Maximizing Rent Reasonableness & Bedroom Counts",
          points: [
            "Study your local PHA Payment Standards by zip code and bedroom size before making an offer.",
            "Look for layouts where a legal den, dining room, or finished basement with proper egress can become a 3rd, 4th, or 5th bedroom — boosting monthly HAP by $400–$900+.",
            "Submit comparable renovated listings with your Request for Tenancy Approval (RFTA) to justify top-tier rent reasonableness.",
          ],
        },
        {
          heading: "3. Passing HUD NSPIRE Inspections on Day One",
          points: [
            "Test every GFCI outlet in kitchens and bathrooms, and verify 10-year sealed smoke & CO detectors in every sleeping area and hallway.",
            "Eliminate all peeling or chipping paint (especially in pre-1978 homes), check handrails, hot water, HVAC, and plumbing P-traps.",
            "Do a pre-inspection walk-through 48 hours before the PHA inspector arrives so your rent starts without delay.",
          ],
        },
      ],
      liveQA: [
        "How long does it take from RFTA submission to receiving the first HAP deposit?",
        "Can I request an annual rent increase from the Housing Authority?",
        "What are the most common items that fail a HUD NSPIRE inspection?",
      ],
      closingCTA:
        "Want the full step-by-step blueprint? Enroll in The Section 8 Playbook inside the Dr. Joe Mobile App Academy or apply for our upcoming Joint Venture Mentorship cohort!",
    };
  }

  if (hay.includes("financ") || hay.includes("brrrr") || hay.includes("money")) {
    return {
      openingHook:
        "Welcome to Wealth Wednesday! Tonight we are answering the #1 question every investor asks: How do I finance my next rental property without running out of my own cash?",
      sections: [
        {
          heading: "1. Understanding DSCR Loans vs. Conventional Financing",
          points: [
            "DSCR (Debt Service Coverage Ratio) loans qualify the deal based on the property's rental cash flow — not your personal W-2 or tax returns.",
            "Target a DSCR of 1.20+ so the property pays its own mortgage, taxes, insurance, and still puts cash in your pocket every month.",
          ],
        },
        {
          heading: "2. Building Your Investor Credibility Kit for Private Lenders",
          points: [
            "Package your bio, completed deal photos, rehab budgets, and projected Section 8 / market rents into a crisp 2-page Credibility Kit.",
            "Show private lenders how their capital is secured by a first-position lien on real estate bought at a discount.",
          ],
        },
        {
          heading: "3. Executing the BRRRR Refinance Cleanly",
          points: [
            "Buy below market value, Rehab strictly using a line-item scope, Rent to a qualified tenant, Refinance at the new appraised value, and Repeat.",
            "Always budget 8% maintenance, 5–8% vacancy, property taxes, and insurance so your numbers stay conservative.",
          ],
        },
      ],
      liveQA: [
        "What down payment and credit score do DSCR lenders typically require?",
        "How long is the seasoning period before I can refinance after a rehab?",
        "How do you pitch a private money lender on your very first deal?",
      ],
      closingCTA:
        "Download 'Getting the Money: Deal Financing Guide' and 'The Rehab Worksheet' right inside the Dr. Joe Mobile App Store tonight!",
    };
  }

  if (hay.includes("lease") || hay.includes("compliance")) {
    return {
      openingHook:
        "Welcome to Wealth Wednesday! Tonight we are protecting your portfolio with Ironclad Lease Agreements, Addendums, and Landlord Compliance systems.",
      sections: [
        {
          heading: "1. Clauses Every Landlord Lease Must Include",
          points: [
            "Crystal-clear rent due dates, grace periods, late fee structure, and accepted payment methods.",
            "Maintenance reporting duties, unauthorized occupant rules, pet policies, and smoking prohibitions.",
            "Right-of-entry notice windows for quarterly preventative inspections and repairs.",
          ],
        },
        {
          heading: "2. Essential Addendums That Prevent Disputes",
          points: [
            "Move-in / Move-out photo inspection checklist signed by both landlord and tenant.",
            "Lead-based paint disclosure (pre-1978), mold/moisture prevention addendum, and utility responsibility sheet.",
            "Section 8 HUD Tenancy Addendum attached cleanly alongside your standard lease.",
          ],
        },
      ],
      liveQA: [
        "Can I add custom rules to a Section 8 lease?",
        "How often should I conduct preventative property inspections?",
      ],
      closingCTA:
        "Get Dr. Joe's attorney-tested Tenant Lease Agreement template inside the Dr. Joe App Store so you never use a weak generic lease again!",
    };
  }

  return {
    openingHook: `Welcome to Wealth Wednesday! Tonight we are diving deep into "${s.topic}" — giving you practical, real-world strategies you can apply immediately to Build Wealth + Do Good.`,
    sections: [
      {
        heading: "1. Core Teaching Overview",
        points: [
          s.details,
          ...(s.keyTakeaways
            ? s.keyTakeaways.split(",").map((pt) => pt.trim()).filter(Boolean)
            : [
                "Break down the real numbers and operational systems behind this strategy.",
                "Walk through real portfolio case studies and lessons learned over 30+ years.",
              ]),
        ],
      },
      {
        heading: "2. Step-by-Step Implementation Checklist",
        points: [
          "Audit your current portfolio or next target deal against tonight's framework.",
          "Document your process so your property manager or staff can execute it consistently.",
          "Track results monthly using your Executive Command Center and financial ledger.",
        ],
      },
    ],
    liveQA: [
      `What is the biggest mistake beginners make with ${s.topic.toLowerCase()}?`,
      "How do I apply this strategy if I am starting with my first 1–2 properties?",
      "What tools or templates should I set up first this week?",
    ],
    closingCTA:
      "Join our community inside the Dr. Joe Mobile App, grab the accompanying toolkits in the Store, or book a 1-on-1 Consultation to build your personal action plan!",
  };
}

interface SessionItem {
  id: string;
  episodeDate: string;
  streamTime: string;
  topic: string;
  details: string;
  keyTakeaways: string | null;
  platforms: string;
  status: string;
}

function getNextWednesdayISO(): string {
  const now = new Date();
  const diff = (3 + 7 - now.getDay()) % 7 || 7;
  const nextWed = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return nextWed.toISOString().slice(0, 10);
}

export default function WealthWednesdayPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<SessionItem | null>(null);
  const [statModal, setStatModal] = useState<"upcoming" | "next" | "channels" | null>(null);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [form, setForm] = useState({
    episodeDate: getNextWednesdayISO(),
    streamTime: "7:00 PM EST",
    topic: "",
    details: "",
    keyTakeaways: "",
    platforms: "YouTube Live & Facebook Live",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/world-wednesday");
    if (res.ok) {
      const d = await res.json();
      setSessions(d.sessions || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/world-wednesday", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        episodeDate: getNextWednesdayISO(),
        streamTime: "7:00 PM EST",
        topic: "",
        details: "",
        keyTakeaways: "",
        platforms: "YouTube Live & Facebook Live",
      });
      load();
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch("/api/world-wednesday", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  const deleteSession = async (id: string) => {
    await fetch(`/api/world-wednesday?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  };

  const upcoming = sessions.filter((s) => s.status !== "COMPLETED");
  const nextEpisode = upcoming[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wealth Wednesday — Live Program Schedule"
        subtitle="Plan and manage Dr. Joe's weekly Wednesday live teaching topics on YouTube Live & Facebook Live — fully connected to Dr. Joe AI."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Wednesday Episode
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Upcoming Wednesday Episodes"
          value={upcoming.length}
          subtext="Scheduled on YouTube & Facebook Live"
          icon={<Radio className="h-4 w-4" />}
          tone="emerald"
          onClick={() => setStatModal("upcoming")}
        />
        <StatCard
          label="Next Live Broadcast"
          value={nextEpisode ? formatDate(nextEpisode.episodeDate) : "—"}
          subtext={nextEpisode ? nextEpisode.streamTime : "No upcoming episode"}
          icon={<Calendar className="h-4 w-4" />}
          onClick={() => setStatModal("next")}
        />
        <StatCard
          label="Broadcast Channels"
          value="YouTube + Facebook"
          subtext="Every Wednesday Live"
          icon={<Tv className="h-4 w-4" />}
          onClick={() => setStatModal("channels")}
        />
      </div>

      {/* Next Episode Spotlight */}
      {nextEpisode && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setCopiedGuide(false);
            setSelectedSession(nextEpisode);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCopiedGuide(false);
              setSelectedSession(nextEpisode);
            }
          }}
          className="cursor-pointer rounded-2xl border border-emerald-900/20 bg-[#064E3B] p-6 text-white shadow-sm transition-all hover:bg-[#055842] hover:shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-emerald-100">
              <Radio className="h-3 w-3 animate-pulse text-amber-300" />
              Next Up on Wealth Wednesday
            </span>
            <span className="text-xs text-emerald-200">
              {formatDate(nextEpisode.episodeDate)} • {nextEpisode.streamTime} • {nextEpisode.platforms}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold">{nextEpisode.topic}</h2>
          <p className="mt-2 text-sm text-emerald-100/90 leading-relaxed max-w-3xl">
            {nextEpisode.details}
          </p>
          {nextEpisode.keyTakeaways && (
            <div className="mt-3 rounded-xl bg-white/10 px-4 py-3 text-xs text-emerald-50">
              <span className="font-semibold text-amber-200">Key Teaching Points: </span>
              {nextEpisode.keyTakeaways}
            </div>
          )}
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-amber-200">
            <FileText className="h-3.5 w-3.5" />
            Click to Open Dr. Joe&apos;s AI Teaching Guide Document →
          </div>
        </div>
      )}

      {/* Full Episode Schedule */}
      {sessions.length === 0 ? (
        <EmptyState
          icon={<Radio className="h-6 w-6" />}
          title="No Wealth Wednesday episodes scheduled yet"
          description="Add your upcoming Wednesday YouTube & Facebook Live teaching topics so Dr. Joe AI can brief you anytime."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
            >
              Add First Episode
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setCopiedGuide(false);
                setSelectedSession(s);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setCopiedGuide(false);
                  setSelectedSession(s);
                }
              }}
              className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs transition-all hover:border-[#064E3B]/50 hover:shadow-md"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#064E3B]">
                      <Calendar className="h-3.5 w-3.5" />
                      Wednesday, {formatDate(s.episodeDate)}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {s.streamTime}
                    </span>
                    <span>•</span>
                    <span>{s.platforms}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--ink-primary)]">{s.topic}</h3>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{s.details}</p>
                  {s.keyTakeaways && (
                    <p className="text-xs text-[var(--ink-muted)]">
                      <strong className="text-[var(--ink-primary)]">Talking Points:</strong>{" "}
                      {s.keyTakeaways}
                    </p>
                  )}
                  <div className="pt-1 text-[11px] font-semibold text-[#064E3B] inline-flex items-center gap-1">
                    <FileText className="h-3 w-3" />
                    Open AI Teaching Guide & Speaker Document →
                  </div>
                </div>

                <div
                  className="flex items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    value={s.status}
                    onChange={(e) => updateStatus(s.id, e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="LIVE">Live</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteSession(s.id)}
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    aria-label="Delete episode"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Wealth Wednesday Episode">
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Wednesday Date *</label>
              <input
                required
                type="date"
                value={form.episodeDate}
                onChange={(e) => setForm({ ...form, episodeDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Live Time</label>
              <input
                value={form.streamTime}
                onChange={(e) => setForm({ ...form, streamTime: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Episode Topic *</label>
            <input
              required
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="e.g. Landlord & Tenant Screening Masterclass"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Teaching Details *</label>
            <textarea
              required
              rows={3}
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              placeholder="What Dr. Joe will be teaching on YouTube Live & Facebook Live..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Key Talking Points</label>
            <input
              value={form.keyTakeaways}
              onChange={(e) => setForm({ ...form, keyTakeaways: e.target.value })}
              placeholder="e.g. Background checks, Section 8 voucher verification, avoiding red flags"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Broadcast Platforms</label>
            <input
              value={form.platforms}
              onChange={(e) => setForm({ ...form, platforms: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Save Episode
            </button>
          </div>
        </form>
      </Modal>

      {/* Top Stat Card Breakdown Modal */}
      <Modal
        open={Boolean(statModal)}
        onClose={() => setStatModal(null)}
        title={
          statModal === "upcoming"
            ? `Upcoming Wealth Wednesday Episodes (${upcoming.length})`
            : statModal === "next"
              ? "Next Live Broadcast Readiness"
              : "Wealth Wednesday Broadcast Channels"
        }
        size="lg"
      >
        {statModal === "upcoming" && (
          <div className="space-y-2.5 text-xs">
            {upcoming.map((u) => (
              <button
                type="button"
                key={u.id}
                onClick={() => {
                  setStatModal(null);
                  setSelectedSession(u);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-left hover:border-[#064E3B]"
              >
                <div>
                  <div className="font-semibold text-[var(--ink-primary)]">{u.topic}</div>
                  <div className="text-[var(--ink-muted)]">Wednesday, {formatDate(u.episodeDate)} • {u.streamTime}</div>
                </div>
                <span className="font-semibold text-[#064E3B]">Open Guide →</span>
              </button>
            ))}
          </div>
        )}
        {statModal === "next" && nextEpisode && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="font-semibold text-emerald-900">{nextEpisode.topic}</div>
              <div className="mt-1 text-emerald-800">
                Scheduled: Wednesday, {formatDate(nextEpisode.episodeDate)} at {nextEpisode.streamTime} ({nextEpisode.platforms})
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1.5">
              <div className="font-semibold">Pre-Broadcast Checklist</div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--ink-secondary)]">
                <li>Review AI Teaching Guide & Speaker Notes 30 minutes before going live.</li>
                <li>Confirm YouTube Live & Facebook Live simulcast stream key and lighting/audio check.</li>
                <li>Pin Dr. Joe Mobile App download & Toolkit link in live chat.</li>
              </ul>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setStatModal(null);
                  setSelectedSession(nextEpisode);
                }}
                className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white"
              >
                Open Episode Teaching Guide →
              </button>
            </div>
          </div>
        )}
        {statModal === "channels" && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">YouTube Live</div>
                <div className="mt-1 text-[var(--ink-muted)]">Primary HD broadcast + automatic replay archive for subscribers.</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">Facebook Live</div>
                <div className="mt-1 text-[var(--ink-muted)]">Simulcast to Dr. Joe&apos;s Facebook community with live Q&A comments.</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">Dr. Joe Mobile App</div>
                <div className="mt-1 text-[var(--ink-muted)]">In-app event reminder, free seat reservation & AI episode Q&A sync.</div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Episode Speaker & AI Teaching Guide Document Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession ? selectedSession.topic : "Teaching Guide"}
        size="xl"
      >
        {selectedSession && (() => {
          const guide = buildTeachingGuide(selectedSession);
          const plainGuide = [
            `WEALTH WEDNESDAY — DR. JOE SPEAKER & TEACHING GUIDE`,
            `Topic: ${selectedSession.topic}`,
            `Scheduled: Wednesday, ${formatDate(selectedSession.episodeDate)} at ${selectedSession.streamTime}`,
            `Channels: ${selectedSession.platforms}`,
            ``,
            `OPENING HOOK:\n${guide.openingHook}`,
            ``,
            ...guide.sections.map((sec) => `${sec.heading}\n${sec.points.map((p) => `- ${p}`).join("\n")}`),
            ``,
            `LIVE AUDIENCE Q&A PROMPTS:\n${guide.liveQA.map((q) => `- ${q}`).join("\n")}`,
            ``,
            `CLOSING CALL TO ACTION:\n${guide.closingCTA}`,
          ].join("\n");

          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-900/20 bg-emerald-50/80 p-3.5">
                <div className="space-y-0.5">
                  <div className="font-semibold text-emerald-950">
                    Scheduled: Wednesday, {formatDate(selectedSession.episodeDate)} • {selectedSession.streamTime}
                  </div>
                  <div className="text-emerald-800">{selectedSession.platforms}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedSession.status} />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(plainGuide);
                      setCopiedGuide(true);
                      setTimeout(() => setCopiedGuide(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-medium text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedGuide ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedGuide ? "Copied" : "Copy Guide"}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-2.5 py-1.5 font-medium text-white hover:bg-[#056B4B]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Sheet
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <Sparkles className="h-4 w-4 text-[#064E3B]" />
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    AI-Prepared Teaching Document for Dr. Joe
                  </span>
                </div>

                <div className="rounded-lg bg-[var(--linen-soft)] p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#064E3B]">Opening Hook & Welcome</div>
                  <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">{guide.openingHook}</p>
                </div>

                {guide.sections.map((sec) => (
                  <div key={sec.heading} className="space-y-1.5">
                    <h4 className="text-sm font-semibold text-[var(--ink-primary)]">{sec.heading}</h4>
                    <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-[var(--ink-secondary)]">
                      {sec.points.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}

                <div className="rounded-lg border border-[var(--border-subtle)] p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#064E3B]">Anticipated Live Q&A Prompts</div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[var(--ink-secondary)]">
                    {guide.liveQA.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900">Closing Call-to-Action</div>
                  <p className="mt-1 leading-relaxed text-amber-950">{guide.closingCTA}</p>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
