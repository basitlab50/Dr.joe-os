"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Save,
  Database,
  Trash2,
  Shield,
  Bell,
  DollarSign,
  Lock,
  Sparkles,
  CheckCircle2,
  Calendar,
  Unlock,
  Layers,
} from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import {
  PHASE_DEFINITIONS,
  RolloutPhase,
  getDefaultActivePhase,
  readUnlockedPhase,
  writeUnlockedPhase,
} from "@/lib/phases";

interface SettingsData {
  organization: {
    id: string;
    name: string;
    primaryColor: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    timezone: string;
  };
  roles: Array<{
    id: string;
    name: string;
    slug: string;
    permissions: string[];
    _count: { users: number };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    source: string;
    summary: string;
    createdAt: string;
    actorUser: { fullName: string } | null;
  }>;
  integrations: Array<{
    name: string;
    phase: string;
    configured: boolean;
    status: string;
    detail: string;
  }>;
  hasDemoData: boolean;
}

interface ExecutivePrefs {
  tagline: string;
  websiteUrl: string;
  wealthWednesdayTime: string;
  wealthWednesdayLink: string;
  rentDueDay: string;
  gracePeriodDays: string;
  lateFeeAmount: string;
  housingAuthorityName: string;
  autoSendReceipts: boolean;
  alertOverdueRent: boolean;
  alertSection8Inspections: boolean;
  alertEmergencyMaintenance: boolean;
  alertTenantMessages: boolean;
  weeklyExecutiveDigest: boolean;
  sessionTimeout: string;
  require2FAForExports: boolean;
  allowStaffCsvExport: boolean;
  aiVoiceBriefingEnabled: boolean;
}

const DEFAULT_PREFS: ExecutivePrefs = {
  tagline: "Build Wealth + Do Good",
  websiteUrl: "https://joeasamoah.com",
  wealthWednesdayTime: "Wednesdays at 7:00 PM EST",
  wealthWednesdayLink: "https://joeasamoah.com/wealth-wednesday",
  rentDueDay: "1",
  gracePeriodDays: "5",
  lateFeeAmount: "75",
  housingAuthorityName: "DC Housing Authority (DCHA)",
  autoSendReceipts: true,
  alertOverdueRent: true,
  alertSection8Inspections: true,
  alertEmergencyMaintenance: true,
  alertTenantMessages: true,
  weeklyExecutiveDigest: true,
  sessionTimeout: "60",
  require2FAForExports: true,
  allowStaffCsvExport: true,
  aiVoiceBriefingEnabled: true,
};

const PREFS_KEY = "drjoe_executive_settings_v1";

export default function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [orgForm, setOrgForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    timezone: "America/New_York",
  });
  const [prefs, setPrefs] = useState<ExecutivePrefs>(DEFAULT_PREFS);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [prefsSavedMsg, setPrefsSavedMsg] = useState<string | null>(null);
  const [activePhase, setActivePhase] = useState<RolloutPhase>(getDefaultActivePhase());

  const load = useCallback(async () => {
    const res = await fetch("/api/settings");
    if (res.ok) {
      const json: SettingsData = await res.json();
      setData(json);
      setOrgForm({
        name: json.organization.name || "",
        address: json.organization.address || "",
        phone: json.organization.phone || "",
        email: json.organization.email || "",
        timezone: json.organization.timezone || "America/New_York",
      });
    }
  }, []);

  useEffect(() => {
    load();
    setActivePhase(readUnlockedPhase());
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
    } catch {
      // ignore storage errors
    }
  }, [load]);

  const handleSetRolloutPhase = (nextPhase: RolloutPhase) => {
    setActivePhase(nextPhase);
    writeUnlockedPhase(nextPhase);
    setPrefsSavedMsg(
      nextPhase === 1
        ? "Rollout locked to Phase 1 (Core Rentals & Properties). Phases 2 & 3 are locked."
        : nextPhase === 2
          ? "Phase 2 (AI Assistant & Growth) unlocked! Phase 3 remains locked."
          : "All 3 Phases unlocked (Core Rentals, AI & Growth, Finance & Team)."
    );
    setTimeout(() => setPrefsSavedMsg(null), 5000);
  };

  const saveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orgForm),
    });
    if (res.ok) {
      setSavedMsg("Organization profile updated in PostgreSQL.");
      load();
      setTimeout(() => setSavedMsg(null), 4000);
    }
  };

  const savePrefs = (label: string) => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
    setPrefsSavedMsg(`${label} saved successfully.`);
    setTimeout(() => setPrefsSavedMsg(null), 4000);
  };

  const handleDemo = async (action: "load" | "clear") => {
    await fetch("/api/settings/demo-data", { method: action === "load" ? "POST" : "DELETE" });
    load();
  };

  if (!data) {
    return <div className="p-6 text-sm text-[var(--ink-muted)]">Loading administration settings...</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration & System Settings"
        subtitle="Configure company branding, Wealth Wednesday defaults, rent & Section 8 rules, notifications, security, and audit logs."
      />

      {prefsSavedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {prefsSavedMsg}
        </div>
      )}

      {/* Development Phases & Rollout Control */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Layers className="h-4 w-4 text-[#064E3B]" />
              Development Phases &amp; Rollout Control
            </h3>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Control which development phases are active in the sidebar. Right now we are tackling{" "}
              <strong>Phase 1</strong> — unlock Phase 2 and Phase 3 when each stage is complete.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([1, 2, 3] as RolloutPhase[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleSetRolloutPhase(p)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activePhase === p
                    ? "bg-[#064E3B] text-white shadow-xs"
                    : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
                }`}
              >
                {p === 1 ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
                {p === 1 ? "Phase 1 Only" : p === 2 ? "Unlock Phase 2" : "Unlock All (Phase 3)"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PHASE_DEFINITIONS.map((def) => {
            const unlocked = def.phase <= activePhase;
            return (
              <div
                key={def.phase}
                className={`rounded-xl border p-4 text-xs transition ${
                  unlocked
                    ? "border-emerald-200 bg-emerald-50/60"
                    : "border-[var(--border-subtle)] bg-[var(--linen-soft)] opacity-85"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--ink-primary)]">
                    {def.label} — {def.shortTitle}
                  </span>
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--ink-secondary)]">{def.subtitle}</p>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {def.modules.map((m) => (
                    <span
                      key={m}
                      className="rounded border border-[var(--border-subtle)] bg-white px-2 py-0.5 text-[10px] font-medium text-[var(--ink-primary)]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-[var(--ink-muted)]">
          Tip: To permanently unlock Phase 2 or Phase 3 for all users on Vercel, set{" "}
          <code className="rounded bg-[var(--linen-soft)] px-1.5 py-0.5 font-mono text-[10px]">
            NEXT_PUBLIC_ACTIVE_PHASE=2
          </code>{" "}
          (or <code className="rounded bg-[var(--linen-soft)] px-1.5 py-0.5 font-mono text-[10px]">3</code>) in Vercel Environment Variables.
        </p>
      </div>

      {/* Row 1: Company Profile + Connected Services */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={saveOrg}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3.5 text-sm"
        >
          <h3 className="text-sm font-semibold">Company Profile & Branding</h3>
          {savedMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {savedMsg}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Company Name</label>
            <input
              required
              value={orgForm.name}
              onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Business Email</label>
              <input
                type="email"
                value={orgForm.email}
                onChange={(e) => setOrgForm({ ...orgForm, email: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                value={orgForm.phone}
                onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Business Address</label>
              <input
                value={orgForm.address}
                onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Timezone</label>
              <select
                value={orgForm.timezone}
                onChange={(e) => setOrgForm({ ...orgForm, timezone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="America/New_York">Eastern Time (EST/EDT)</option>
                <option value="America/Chicago">Central Time (CST/CDT)</option>
                <option value="America/Denver">Mountain Time (MST/MDT)</option>
                <option value="America/Los_Angeles">Pacific Time (PST/PDT)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Save className="h-3.5 w-3.5" /> Save Company Profile
          </button>
        </form>

        {/* Connected Services */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3">
          <h3 className="text-sm font-semibold">Connected Services & Integration Monitor</h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Live status of external infrastructure. Secret keys are read strictly from server environment variables.
          </p>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {data.integrations.map((int) => (
              <div key={int.name} className="flex items-start justify-between gap-3 py-2.5">
                <div>
                  <div className="font-semibold">
                    {int.name}{" "}
                    <span className="font-normal text-[var(--ink-muted)]">({int.phase})</span>
                  </div>
                  <div className="text-[var(--ink-muted)]">{int.detail}</div>
                </div>
                <StatusBadge status={int.configured ? "CONNECTED" : "PENDING"} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Rent & Section 8 Defaults + Executive Brand & Wealth Wednesday */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3.5 text-sm">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <DollarSign className="h-4 w-4 text-[#064E3B]" /> Rent, Late Fees & Section 8 Defaults
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Rent Due Day</label>
              <input
                type="number"
                min={1}
                max={28}
                value={prefs.rentDueDay}
                onChange={(e) => setPrefs({ ...prefs, rentDueDay: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Grace Period (Days)</label>
              <input
                type="number"
                min={0}
                max={15}
                value={prefs.gracePeriodDays}
                onChange={(e) => setPrefs({ ...prefs, gracePeriodDays: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Default Late Fee ($)</label>
              <input
                type="number"
                min={0}
                value={prefs.lateFeeAmount}
                onChange={(e) => setPrefs({ ...prefs, lateFeeAmount: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Primary Section 8 Housing Authority</label>
            <input
              value={prefs.housingAuthorityName}
              onChange={(e) => setPrefs({ ...prefs, housingAuthorityName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>
          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2.5 text-xs">
            <span>Automatically email rent receipts upon payment</span>
            <input
              type="checkbox"
              checked={prefs.autoSendReceipts}
              onChange={(e) => setPrefs({ ...prefs, autoSendReceipts: e.target.checked })}
            />
          </label>
          <button
            type="button"
            onClick={() => savePrefs("Rent & Section 8 defaults")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Save className="h-3.5 w-3.5" /> Save Billing Rules
          </button>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3.5 text-sm">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Calendar className="h-4 w-4 text-[#064E3B]" /> Executive Brand & Wealth Wednesday Setup
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Brand Motto / Tagline</label>
              <input
                value={prefs.tagline}
                onChange={(e) => setPrefs({ ...prefs, tagline: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Official Website</label>
              <input
                value={prefs.websiteUrl}
                onChange={(e) => setPrefs({ ...prefs, websiteUrl: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Wealth Wednesday Default Time</label>
              <input
                value={prefs.wealthWednesdayTime}
                onChange={(e) => setPrefs({ ...prefs, wealthWednesdayTime: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Default Live Broadcast Link</label>
              <input
                value={prefs.wealthWednesdayLink}
                onChange={(e) => setPrefs({ ...prefs, wealthWednesdayLink: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2.5 text-xs">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#064E3B]" /> Enable AI Voice Executive Morning Briefings
            </span>
            <input
              type="checkbox"
              checked={prefs.aiVoiceBriefingEnabled}
              onChange={(e) => setPrefs({ ...prefs, aiVoiceBriefingEnabled: e.target.checked })}
            />
          </label>
          <button
            type="button"
            onClick={() => savePrefs("Brand & Wealth Wednesday settings")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Save className="h-3.5 w-3.5" /> Save Brand Defaults
          </button>
        </div>
      </div>

      {/* Row 3: Notifications & Security Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3 text-xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="h-4 w-4 text-[#064E3B]" /> Executive Alerts & Notifications
          </h3>
          {[
            { key: "alertOverdueRent", label: "Overdue rent & partial payment alerts" },
            { key: "alertSection8Inspections", label: "Section 8 inspection 14-day & 48-hour reminders" },
            { key: "alertEmergencyMaintenance", label: "Immediate escalation for emergency maintenance tickets" },
            { key: "alertTenantMessages", label: "New tenant portal messages & direct inquiries" },
            { key: "weeklyExecutiveDigest", label: "Weekly Executive NOI & Occupancy summary email" },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2.5"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key as keyof ExecutivePrefs])}
                onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() => savePrefs("Notification preferences")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Save className="h-3.5 w-3.5" /> Save Notification Rules
          </button>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3 text-xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="h-4 w-4 text-[#064E3B]" /> Security, Access & Data Governance
          </h3>
          <div>
            <label className="mb-1 block font-medium">Idle Session Timeout</label>
            <select
              value={prefs.sessionTimeout}
              onChange={(e) => setPrefs({ ...prefs, sessionTimeout: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            >
              <option value="30">30 minutes</option>
              <option value="60">1 hour (Recommended)</option>
              <option value="240">4 hours</option>
              <option value="480">8 hours (Full Workday)</option>
            </select>
          </div>
          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2.5">
            <span>Require executive verification for bulk financial exports</span>
            <input
              type="checkbox"
              checked={prefs.require2FAForExports}
              onChange={(e) => setPrefs({ ...prefs, require2FAForExports: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2.5">
            <span>Allow authorized staff to import & export CSV contact lists</span>
            <input
              type="checkbox"
              checked={prefs.allowStaffCsvExport}
              onChange={(e) => setPrefs({ ...prefs, allowStaffCsvExport: e.target.checked })}
            />
          </label>
          <button
            type="button"
            onClick={() => savePrefs("Security & governance settings")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Save className="h-3.5 w-3.5" /> Save Security Policy
          </button>
        </div>
      </div>

      {/* Demo Data Separation Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold">Demo Portfolio Manager (Isolated via isDemo=true)</h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Load clearly labeled sample records for testing or clear them cleanly without affecting real business data.
          </p>
        </div>
        <div className="flex gap-2">
          {!data.hasDemoData ? (
            <button
              type="button"
              onClick={() => handleDemo("load")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Database className="h-3.5 w-3.5" /> Load Demo Portfolio
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleDemo("clear")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Demo Portfolio
            </button>
          )}
        </div>
      </div>

      {/* Roles & Audit Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4 text-[#064E3B]" /> System Roles ({data.roles.length})
          </h3>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {data.roles.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-[var(--ink-muted)]">{r.permissions.length} permissions</div>
                </div>
                <span className="rounded-full bg-[var(--linen-warm)] px-2.5 py-0.5 text-[11px] font-medium">
                  {r._count.users} users
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <h3 className="mb-3 text-sm font-semibold">Security & Operational Audit Log</h3>
          <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
            {data.auditLogs.map((a) => (
              <div key={a.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{a.summary}</span>
                  <span className="text-[11px] text-[var(--ink-muted)] shrink-0">
                    {formatDate(a.createdAt)}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  {a.actorUser?.fullName ?? "System"} • {a.action} ({a.source})
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
