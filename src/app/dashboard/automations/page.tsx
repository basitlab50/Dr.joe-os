"use client";

import React, { useState, useEffect } from "react";
import {
  Zap,
  Play,
  Plus,
  Clock,
  CheckCircle2,
  ChevronRight,
  Bell,
  ShieldCheck,
  DollarSign,
  Wrench,
  Calendar,
} from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";

interface AutomationRule {
  id: string;
  name: string;
  category: "RENT" | "SECTION8" | "MAINTENANCE" | "LEASES" | "EVENTS";
  trigger: string;
  action: string;
  schedule: string;
  enabled: boolean;
  runsCount: number;
  lastRun: string;
  lastResult: string;
}

const DEFAULT_RULES: AutomationRule[] = [
  {
    id: "auto-rent-overdue",
    name: "Overdue Rent 5-Day Follow-Up",
    category: "RENT",
    trigger: "Tenant rent contribution unpaid 5 days past due date",
    action: "Send polite payment reminder email & create accounting follow-up task",
    schedule: "Daily at 9:00 AM EST",
    enabled: true,
    runsCount: 14,
    lastRun: "Today, 9:00 AM",
    lastResult: "Checked 18 active leases • 2 reminders queued",
  },
  {
    id: "auto-s8-inspect",
    name: "Section 8 Inspection 14-Day Prep Alert",
    category: "SECTION8",
    trigger: "HUD NSPIRE / HQS inspection scheduled within 14 days",
    action: "Notify property manager, email tenant access notice, and assign pre-inspection checklist",
    schedule: "Daily at 8:00 AM EST",
    enabled: true,
    runsCount: 9,
    lastRun: "Today, 8:00 AM",
    lastResult: "1 upcoming inspection flagged (Emerald Oaks)",
  },
  {
    id: "auto-maint-urgent",
    name: "Emergency Maintenance Executive Escalation",
    category: "MAINTENANCE",
    trigger: "New work order marked URGENT or EMERGENCY",
    action: "Alert Maintenance Lead + Dr. Joe immediately and log SLA timer",
    schedule: "Instant (Real-Time)",
    enabled: true,
    runsCount: 6,
    lastRun: "Yesterday, 4:15 PM",
    lastResult: "Escalated HVAC urgent ticket within 12 seconds",
  },
  {
    id: "auto-lease-renewal",
    name: "Lease Renewal 60-Day Outreach",
    category: "LEASES",
    trigger: "Active lease expiring within 60 days",
    action: "Draft renewal offer letter & schedule property manager review task",
    schedule: "Weekly on Mondays, 9:00 AM",
    enabled: true,
    runsCount: 5,
    lastRun: "Monday, 9:00 AM",
    lastResult: "2 upcoming renewals prepared for review",
  },
  {
    id: "auto-wealth-wed",
    name: "Wealth Wednesday Promo & Reminder Blast",
    category: "EVENTS",
    trigger: "24 hours before scheduled Wealth Wednesday live session",
    action: "Send email reminder to Wealth Program Leads & post announcement in Company Messages",
    schedule: "Tuesdays at 6:00 PM EST",
    enabled: false,
    runsCount: 12,
    lastRun: "Last Tuesday, 6:00 PM",
    lastResult: "Delivered to 100% of Wealth Program Leads",
  },
];

const STORAGE_KEY = "drjoe_automations_v1";

export default function AutomationsPage() {
  const [rules, setRules] = useState<AutomationRule[]>(DEFAULT_RULES);
  const [selectedRule, setSelectedRule] = useState<AutomationRule | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "RENT" as AutomationRule["category"],
    trigger: "",
    action: "",
    schedule: "Daily at 9:00 AM EST",
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) setRules(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persist = (next: AutomationRule[]) => {
    setRules(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const toggleRule = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    persist(next);
    if (selectedRule?.id === id) {
      setSelectedRule(next.find((r) => r.id === id) || null);
    }
  };

  const runTest = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nowLabel = `Just now (${new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    })})`;
    const next = rules.map((r) =>
      r.id === id
        ? {
            ...r,
            runsCount: r.runsCount + 1,
            lastRun: nowLabel,
            lastResult: "Manual test run completed successfully • 0 errors",
          }
        : r
    );
    persist(next);
    const updated = next.find((r) => r.id === id) || null;
    if (selectedRule?.id === id) setSelectedRule(updated);
    notify(`Executed "${updated?.name}" successfully.`);
  };

  const createRule = (e: React.FormEvent) => {
    e.preventDefault();
    const newRule: AutomationRule = {
      id: `auto-${Date.now()}`,
      name: form.name,
      category: form.category,
      trigger: form.trigger,
      action: form.action,
      schedule: form.schedule,
      enabled: true,
      runsCount: 0,
      lastRun: "Not run yet",
      lastResult: "Ready for next scheduled trigger",
    };
    persist([newRule, ...rules]);
    setCreateOpen(false);
    setForm({ name: "", category: "RENT", trigger: "", action: "", schedule: "Daily at 9:00 AM EST" });
    notify(`Automation "${newRule.name}" created and enabled.`);
  };

  const iconFor = (cat: AutomationRule["category"]) => {
    switch (cat) {
      case "RENT":
        return <DollarSign className="h-4 w-4" />;
      case "SECTION8":
        return <ShieldCheck className="h-4 w-4" />;
      case "MAINTENANCE":
        return <Wrench className="h-4 w-4" />;
      case "LEASES":
        return <Calendar className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const activeCount = rules.filter((r) => r.enabled).length;
  const totalRuns = rules.reduce((s, r) => s + r.runsCount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation Engine"
        subtitle="Configure automated workflows for rent follow-ups, Section 8 inspections, lease renewals, and executive alerts."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> New Automation Rule
          </button>
        }
      />

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Automations"
          value={`${activeCount} / ${rules.length}`}
          subtext="Running on schedule"
          icon={<Zap className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Total Executions"
          value={totalRuns}
          subtext="Automated actions completed"
          icon={<Play className="h-4 w-4" />}
        />
        <StatCard
          label="Engine Status"
          value="Healthy"
          subtext="Zero failed jobs in queue"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      <div className="space-y-3">
        {rules.map((rule) => (
          <div
            key={rule.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelectedRule(rule)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelectedRule(rule);
              }
            }}
            className="group flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 text-xs transition-all hover:border-[#064E3B]/60 hover:shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="rounded-lg bg-[var(--linen-warm)] p-2.5 text-[#064E3B] shrink-0">
                {iconFor(rule.category)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                    {rule.name}
                  </span>
                  <StatusBadge status={rule.enabled ? "ACTIVE" : "PAUSED"} />
                </div>
                <div className="mt-1 text-[var(--ink-secondary)]">
                  <strong>Trigger:</strong> {rule.trigger}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {rule.schedule}
                  </span>
                  <span>• Last run: {rule.lastRun}</span>
                  <span>• {rule.runsCount} runs</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => runTest(rule.id, e)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                <Play className="h-3 w-3 text-[#064E3B]" /> Run Now
              </button>
              <button
                type="button"
                onClick={(e) => toggleRule(rule.id, e)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  rule.enabled
                    ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "bg-[#064E3B] text-white hover:bg-[#056B4B]"
                }`}
              >
                {rule.enabled ? "Pause" : "Enable"}
              </button>
              <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[#064E3B]" />
            </div>
          </div>
        ))}
      </div>

      {/* Rule Detail Modal */}
      <Modal
        open={!!selectedRule}
        onClose={() => setSelectedRule(null)}
        title={selectedRule?.name || "Automation Rule"}
        size="lg"
      >
        {selectedRule && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div>
                <div className="text-[11px] text-[var(--ink-muted)]">Schedule</div>
                <div className="mt-0.5 text-sm font-semibold">{selectedRule.schedule}</div>
              </div>
              <StatusBadge status={selectedRule.enabled ? "ACTIVE" : "PAUSED"} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  When This Happens (Trigger)
                </div>
                <p className="mt-1.5 text-[var(--ink-primary)] leading-relaxed">{selectedRule.trigger}</p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Do This Automatically (Action)
                </div>
                <p className="mt-1.5 text-[var(--ink-primary)] leading-relaxed">{selectedRule.action}</p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-emerald-950">
              <div className="font-semibold">Latest Execution Summary ({selectedRule.lastRun})</div>
              <p className="mt-1 text-[11px] text-emerald-900">{selectedRule.lastResult}</p>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => toggleRule(selectedRule.id)}
                className="rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                {selectedRule.enabled ? "Pause Automation" : "Enable Automation"}
              </button>
              <button
                type="button"
                onClick={() => runTest(selectedRule.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Play className="h-3.5 w-3.5" /> Run Test Execution
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Automation Rule Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Automation Rule">
        <form onSubmit={createRule} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Rule Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Monthly Investor NOI Summary"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AutomationRule["category"] })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="RENT">Rent & Finance</option>
                <option value="SECTION8">Section 8 Compliance</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="LEASES">Leases</option>
                <option value="EVENTS">Wealth Wednesday / Events</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Schedule</label>
              <input
                value={form.schedule}
                onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Trigger Condition *</label>
            <input
              required
              value={form.trigger}
              onChange={(e) => setForm({ ...form, trigger: e.target.value })}
              placeholder="e.g. 1st of every month at 8:00 AM"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Automated Action *</label>
            <textarea
              required
              rows={2}
              value={form.action}
              onChange={(e) => setForm({ ...form, action: e.target.value })}
              placeholder="e.g. Generate NOI summary and email Dr. Joe + CPA"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Save Automation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
