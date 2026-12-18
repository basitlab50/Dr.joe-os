"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Mail,
  Users,
  Send,
  FileText,
  Plus,
  Upload,
  Download,
  Search,
  CheckCircle2,
  ChevronRight,
  Copy,
  UserPlus,
  FileSpreadsheet,
  Smartphone,
} from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface ContactItem {
  id: string;
  fullName: string;
  email: string;
  category: string;
  groupName: string;
  status: string;
}

interface CampaignItem {
  id: string;
  subject: string;
  body: string;
  targetGroup: string;
  recipientCount: number;
  deliveredCount: number;
  status: string;
  sentAt: string | null;
}

interface OutboundItem {
  id: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body?: string | null;
  letterType: string;
  status: string;
  sentAt: string;
}

interface TenantPhoneItem {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
}

interface CampaignsData {
  contacts: ContactItem[];
  campaigns: CampaignItem[];
  outbound: OutboundItem[];
  tenantsWithPhone?: TenantPhoneItem[];
  termii?: { configured: boolean; missingVars: string[] };
  sms?: { configured: boolean; provider: string; senderId: string; missingVars: string[] };
}

interface ParsedContactRow {
  fullName: string;
  email: string;
  category: string;
  groupName: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCsvText(raw: string, defaultGroup: string): ParsedContactRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const rows: ParsedContactRow[] = [];
  const seen = new Set<string>();

  const splitCsvLine = (line: string) => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if ((ch === "," || ch === ";" || ch === "\t") && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out.map((v) => v.replace(/^"|"$/g, "").trim());
  };

  // Detect header row
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes("email")) || firstCols.some((c) => c.includes("name"));

  let nameIdx = 0;
  let emailIdx = 1;
  let categoryIdx = 2;
  let groupIdx = 3;

  if (hasHeader) {
    const foundEmail = firstCols.findIndex((c) => c.includes("email"));
    const foundName = firstCols.findIndex((c) => c.includes("name"));
    const foundCat = firstCols.findIndex((c) => c.includes("cat") || c.includes("type") || c.includes("role"));
    const foundGroup = firstCols.findIndex((c) => c.includes("group") || c.includes("list") || c.includes("segment"));
    if (foundEmail >= 0) emailIdx = foundEmail;
    if (foundName >= 0) nameIdx = foundName;
    if (foundCat >= 0) categoryIdx = foundCat;
    if (foundGroup >= 0) groupIdx = foundGroup;
  }

  const startIdx = hasHeader ? 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    // Also support single-column email-only lists
    let email = cols[emailIdx] || "";
    let fullName = cols[nameIdx] || "";

    if (!EMAIL_RE.test(email)) {
      const anyEmail = cols.find((c) => EMAIL_RE.test(c));
      if (!anyEmail) continue;
      email = anyEmail;
      if (!fullName || fullName === email) {
        fullName = email.split("@")[0].replace(/[._-]+/g, " ");
      }
    }

    const lower = email.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    const niceName =
      fullName && !EMAIL_RE.test(fullName)
        ? fullName
        : lower
            .split("@")[0]
            .replace(/[._-]+/g, " ")
            .replace(/\b\w/g, (m) => m.toUpperCase());

    rows.push({
      fullName: niceName,
      email: lower,
      category: cols[categoryIdx] || "Contact",
      groupName: cols[groupIdx] || defaultGroup,
    });
  }

  return rows;
}

export default function CampaignsPage() {
  const [data, setData] = useState<CampaignsData | null>(null);
  const [tab, setTab] = useState<"campaigns" | "letters" | "contacts">("campaigns");
  const [banner, setBanner] = useState<string | null>(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [smsModalOpen, setSmsModalOpen] = useState(false);
  const [smsSending, setSmsSending] = useState(false);
  const [smsMode, setSmsMode] = useState<"single" | "tenants" | "bulk_numbers">("single");
  const [smsForm, setSmsForm] = useState({
    recipientName: "",
    phone: "",
    bulkNumbers: "",
    selectedTenantIds: [] as string[],
    message: "",
  });
  const [selectedCampaign, setSelectedCampaign] = useState<CampaignItem | null>(null);
  const [selectedLetter, setSelectedLetter] = useState<OutboundItem | null>(null);
  const [selectedContact, setSelectedContact] = useState<ContactItem | null>(null);

  // Filters & selection
  const [contactSearch, setContactSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);

  // Forms
  const [form, setForm] = useState({
    subject: "",
    body: "",
    targetGroup: "All Contacts",
    useSelectedOnly: false,
  });
  const [directForm, setDirectForm] = useState({
    recipientName: "",
    recipientEmail: "",
    subject: "",
    body: "",
    letterType: "DIRECT_EMAIL",
  });
  const [newContact, setNewContact] = useState({
    fullName: "",
    email: "",
    category: "Investor",
    groupName: "Investors",
  });

  // CSV Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importGroup, setImportGroup] = useState("Imported Contacts");
  const [pasteText, setPasteText] = useState("");
  const [parsedPreview, setParsedPreview] = useState<ParsedContactRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const showBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 5000);
  };

  const load = useCallback(async () => {
    const res = await fetch("/api/campaigns");
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const uniqueGroups = Array.from(
    new Set([
      "All Contacts",
      "Investors",
      "Property Owners",
      "Tenants",
      "Wealth Program Leads",
      "Imported Contacts",
      ...(data?.contacts.map((c) => c.groupName).filter(Boolean) || []),
    ])
  );

  const filteredContacts = (data?.contacts || []).filter((c) => {
    const q = contactSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.groupName.toLowerCase().includes(q);
    const matchesGroup = groupFilter === "ALL" || c.groupName === groupFilter;
    return matchesSearch && matchesGroup;
  });

  const toggleSelectEmail = (email: string) => {
    setSelectedEmails((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email]
    );
  };

  const toggleSelectAllFiltered = () => {
    const allFilteredEmails = filteredContacts.map((c) => c.email);
    const allSelected =
      allFilteredEmails.length > 0 && allFilteredEmails.every((e) => selectedEmails.includes(e));
    if (allSelected) {
      setSelectedEmails((prev) => prev.filter((e) => !allFilteredEmails.includes(e)));
    } else {
      setSelectedEmails(Array.from(new Set([...selectedEmails, ...allFilteredEmails])));
    }
  };

  const exportContactsCsv = (onlySelected = false) => {
    const list = onlySelected
      ? (data?.contacts || []).filter((c) => selectedEmails.includes(c.email))
      : filteredContacts;
    const headers = ["Full Name", "Email", "Category", "Group", "Status"];
    const lines = [
      headers.join(","),
      ...list.map((c) =>
        [c.fullName, c.email, c.category, c.groupName, c.status]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = onlySelected ? "selected-email-contacts.csv" : "email-contacts-directory.csv";
    a.click();
    URL.revokeObjectURL(url);
    showBanner(`Exported ${list.length} contacts to CSV.`);
  };

  const downloadSampleCsv = () => {
    const sample = [
      "Full Name,Email,Category,Group",
      "Marcus Vance,marcus.vance@example.com,Investor,Investors",
      "Elena Rostova,elena.rostova@example.com,Tenant,Tenants",
      "David Okafor,david.okafor@example.com,Wealth Member,Wealth Program Leads",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample-email-contacts-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvText(text, importGroup);
    if (parsed.length === 0) {
      setImportError("No valid email addresses found in that file. Use CSV columns: Full Name, Email, Category, Group.");
    }
    setParsedPreview(parsed);
  };

  const handlePasteParse = (text: string) => {
    setPasteText(text);
    setImportError(null);
    setParsedPreview(parseCsvText(text, importGroup));
  };

  const confirmImportContacts = async () => {
    if (parsedPreview.length === 0) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "import_contacts",
          defaultGroupName: importGroup,
          contacts: parsedPreview,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setImportError(json.error || "Failed to import contacts.");
        return;
      }
      setImportModalOpen(false);
      setParsedPreview([]);
      setPasteText("");
      setTab("contacts");
      await load();
      showBanner(`Imported ${json.importedCount} email contacts into "${json.groupName}". Ready for bulk messaging!`);
    } finally {
      setImporting(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "contact", ...newContact }),
    });
    if (res.ok) {
      setAddContactOpen(false);
      setNewContact({ fullName: "", email: "", category: "Investor", groupName: "Investors" });
      await load();
      showBanner("Contact saved to your Email Directory.");
    }
  };

  const sendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      kind: "campaign",
      subject: form.subject,
      body: form.body,
      targetGroup: form.targetGroup,
    };
    if (form.useSelectedOnly && selectedEmails.length > 0) {
      payload.recipientEmails = selectedEmails;
    }

    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      setModalOpen(false);
      setForm({ subject: "", body: "", targetGroup: "All Contacts", useSelectedOnly: false });
      setSelectedEmails([]);
      setTab("campaigns");
      await load();
      showBanner(
        `Bulk campaign "${json.campaign?.subject}" sent to ${json.campaign?.deliveredCount ?? 0} recipients.`
      );
    }
  };

  const sendDirectEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "direct_email",
        recipients: [
          {
            name: directForm.recipientName || directForm.recipientEmail.split("@")[0],
            email: directForm.recipientEmail,
          },
        ],
        subject: directForm.subject,
        body: directForm.body,
        letterType: directForm.letterType,
      }),
    });
    if (res.ok) {
      setDirectModalOpen(false);
      setDirectForm({
        recipientName: "",
        recipientEmail: "",
        subject: "",
        body: "",
        letterType: "DIRECT_EMAIL",
      });
      setTab("letters");
      await load();
      showBanner("Direct email sent and logged in Sent Letters.");
    }
  };

  const openDirectEmailTo = (name: string, email: string, subject = "") => {
    setSelectedContact(null);
    setSelectedLetter(null);
    setDirectForm({
      recipientName: name,
      recipientEmail: email,
      subject,
      body: "",
      letterType: "DIRECT_EMAIL",
    });
    setDirectModalOpen(true);
  };

  const openSmsModal = (name = "", phone = "", mode: "single" | "tenants" | "bulk_numbers" = "single") => {
    setSelectedContact(null);
    setSelectedLetter(null);
    setSmsMode(mode);
    setSmsForm({
      recipientName: name,
      phone,
      bulkNumbers: "",
      selectedTenantIds: (data?.tenantsWithPhone || []).map((t) => t.id),
      message: "",
    });
    setSmsModalOpen(true);
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsForm.message.trim()) return;

    let recipients: Array<{ name: string; phone: string }> = [];
    let category = "SMS_MESSAGE";

    if (smsMode === "single") {
      if (!smsForm.phone.trim()) return;
      recipients = [{ name: smsForm.recipientName.trim() || "Contact", phone: smsForm.phone.trim() }];
    } else if (smsMode === "tenants") {
      category = "SMS_CAMPAIGN";
      const pool = data?.tenantsWithPhone || [];
      recipients = pool
        .filter((t) => smsForm.selectedTenantIds.includes(t.id) && t.phone)
        .map((t) => ({ name: t.fullName, phone: t.phone! }));
    } else {
      category = "SMS_CAMPAIGN";
      const lines = smsForm.bulkNumbers
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.replace(/\D/g, "").length >= 7);
      recipients = lines.map((p, idx) => ({ name: `SMS Contact #${idx + 1}`, phone: p }));
    }

    if (recipients.length === 0) return;

    setSmsSending(true);
    try {
      const res = await fetch("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients,
          message: smsForm.message.trim(),
          category,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setSmsModalOpen(false);
        setTab("letters");
        await load();
        showBanner(
          `SMS sent to ${json.sentCount}/${json.total} recipient(s) via ${
            json.provider === "local_log" ? "SMS Log (API Ready)" : String(json.provider).toUpperCase()
          }.`
        );
      } else {
        showBanner(json.error || "Could not send SMS.");
      }
    } finally {
      setSmsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email & SMS Marketing, Outbound Letters"
        subtitle="Upload CSV contact lists, manage company contacts, and send direct or bulk Email & SMS campaigns."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setParsedPreview([]);
                setPasteText("");
                setImportError(null);
                setImportModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
            >
              <Upload className="h-3.5 w-3.5 text-[#064E3B]" /> Import CSV Contacts
            </button>
            <button
              type="button"
              onClick={() => exportContactsCsv(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
            >
              <Download className="h-3.5 w-3.5 text-[#064E3B]" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => openSmsModal("", "", "single")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
            >
              <Smartphone className="h-3.5 w-3.5" /> Send / Bulk SMS
            </button>
            <button
              type="button"
              onClick={() => openDirectEmailTo("", "")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/30 bg-emerald-50 px-3 py-2 text-xs font-medium text-[#064E3B] hover:bg-emerald-100"
            >
              <Send className="h-3.5 w-3.5" /> Direct Email
            </button>
            <button
              type="button"
              onClick={() => {
                setForm((prev) => ({ ...prev, useSelectedOnly: false }));
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Plus className="h-3.5 w-3.5" /> New Bulk Campaign
            </button>
          </div>
        }
      />

      {(data?.termii || data?.sms) && (
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          {data?.termii && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
                data.termii.configured
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              <span className="font-medium">
                {data.termii.configured
                  ? "Termii Email Delivery: CONNECTED — Live emails active."
                  : `Email API Ready — add ${data.termii.missingVars.join(", ")} for live Termii email.`}
              </span>
              <StatusBadge status={data.termii.configured ? "CONNECTED" : "PENDING"} />
            </div>
          )}
          {data?.sms && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
                data.sms.configured
                  ? "border-sky-200 bg-sky-50 text-sky-950"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              <span className="font-medium">
                {data.sms.configured
                  ? `SMS Gateway (${data.sms.provider.toUpperCase()}): CONNECTED — Sender "${data.sms.senderId}".`
                  : "SMS API Ready — connect Termii SMS, Twilio, or Custom Webhook in Vercel / .env."}
              </span>
              <StatusBadge status={data.sms.configured ? "CONNECTED" : "API READY"} />
            </div>
          )}
        </div>
      )}

      {banner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Email Contacts"
              value={data.contacts.length}
              subtext="Click to open full email directory"
              icon={<Users className="h-4 w-4" />}
              tone="emerald"
              onClick={() => setTab("contacts")}
            />
            <StatCard
              label="Campaigns Launched"
              value={data.campaigns.length}
              subtext={`${data.campaigns.reduce((s, c) => s + c.deliveredCount, 0)} total emails dispatched`}
              icon={<Send className="h-4 w-4" />}
              onClick={() => setTab("campaigns")}
            />
            <StatCard
              label="Direct Emails & Notices Sent"
              value={data.outbound.length}
              subtext="Direct emails, notices & eviction letters"
              icon={<FileText className="h-4 w-4" />}
              onClick={() => setTab("letters")}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
            <div className="flex flex-wrap gap-2">
              {(["campaigns", "letters", "contacts"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize ${
                    tab === t
                      ? "bg-[#064E3B] text-white"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  }`}
                >
                  {t === "letters"
                    ? `Sent Letters & Direct (${data.outbound.length})`
                    : t === "contacts"
                    ? `All Email Contacts (${data.contacts.length})`
                    : `Bulk Campaigns (${data.campaigns.length})`}
                </button>
              ))}
            </div>
            {tab === "contacts" && (
              <button
                type="button"
                onClick={() => setAddContactOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#064E3B]" /> Add Contact
              </button>
            )}
          </div>

          {/* Bulk Campaigns Tab */}
          {tab === "campaigns" && (
            <div className="space-y-3">
              {data.campaigns.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--ink-muted)]">
                  No bulk campaigns launched yet. Click &ldquo;New Bulk Campaign&rdquo; to send your first broadcast.
                </div>
              ) : (
                data.campaigns.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCampaign(c)}
                    className="group w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 text-left text-xs transition-all hover:border-[#064E3B]/60 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                          {c.subject}
                        </div>
                        <div className="mt-1 text-[var(--ink-muted)]">
                          Target: <span className="font-medium text-[var(--ink-secondary)]">{c.targetGroup}</span> •{" "}
                          {c.deliveredCount}/{c.recipientCount} delivered • {formatDate(c.sentAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={c.status} />
                        <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[#064E3B]" />
                      </div>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-[var(--ink-secondary)] whitespace-pre-line">{c.body}</p>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Sent Letters & Direct Emails Tab */}
          {tab === "letters" && (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Subject & Type</th>
                    <th className="px-4 py-3">Sent Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.outbound.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                        No direct emails or letters sent yet. Click &ldquo;Direct Email&rdquo; above to send one now.
                      </td>
                    </tr>
                  ) : (
                    data.outbound.map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => setSelectedLetter(o)}
                        className="cursor-pointer transition-colors hover:bg-[var(--linen-soft)]"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--ink-primary)]">{o.recipientName}</div>
                          <div className="text-[var(--ink-muted)]">{o.recipientEmail}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--ink-primary)]">{o.subject}</div>
                          <div className="text-[var(--ink-muted)]">{o.letterType.replace(/_/g, " ")}</div>
                        </td>
                        <td className="px-4 py-3">{formatDate(o.sentAt)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 font-medium text-[#064E3B]">
                            Inspect <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Email Contacts Directory Tab */}
          {tab === "contacts" && (
            <div className="space-y-3">
              {/* Filter & Bulk Selection Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
                <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      value={contactSearch}
                      onChange={(e) => setContactSearch(e.target.value)}
                      placeholder="Search contacts by name, email, or group..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] py-1.5 pl-8 pr-3 text-xs"
                    />
                  </div>
                  <select
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-1.5 text-xs"
                  >
                    <option value="ALL">All Groups ({data.contacts.length})</option>
                    {uniqueGroups
                      .filter((g) => g !== "All Contacts")
                      .map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                  </select>
                </div>

                {selectedEmails.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                      {selectedEmails.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, useSelectedOnly: true }));
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#056B4B]"
                    >
                      <Mail className="h-3.5 w-3.5" /> Bulk Email Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => exportContactsCsv(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
                    >
                      <Download className="h-3.5 w-3.5" /> Export Selected
                    </button>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={
                            filteredContacts.length > 0 &&
                            filteredContacts.every((c) => selectedEmails.includes(c.email))
                          }
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all contacts"
                        />
                      </th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Group</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredContacts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                          No contacts match your filter. Use &ldquo;Import CSV Contacts&rdquo; to upload your email list.
                        </td>
                      </tr>
                    ) : (
                      filteredContacts.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedContact(c)}
                          className="cursor-pointer transition-colors hover:bg-[var(--linen-soft)]"
                        >
                          <td
                            className="px-4 py-3"
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={selectedEmails.includes(c.email)}
                              onChange={() => toggleSelectEmail(c.email)}
                              aria-label={`Select ${c.fullName}`}
                            />
                          </td>
                          <td className="px-4 py-3 font-semibold text-[var(--ink-primary)]">{c.fullName}</td>
                          <td className="px-4 py-3 text-[var(--ink-secondary)]">{c.email}</td>
                          <td className="px-4 py-3">{c.category}</td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-[var(--linen-warm)] px-2 py-0.5 text-[11px] font-medium">
                              {c.groupName}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDirectEmailTo(c.fullName, c.email);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-[#064E3B] hover:bg-emerald-50"
                            >
                              <Send className="h-3 w-3" /> Email
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Campaign Detail Modal */}
      <Modal
        open={!!selectedCampaign}
        onClose={() => setSelectedCampaign(null)}
        title={selectedCampaign?.subject || "Campaign Details"}
        size="lg"
      >
        {selectedCampaign && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Target Audience</div>
                <div className="mt-1 font-semibold text-[var(--ink-primary)]">{selectedCampaign.targetGroup}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Delivery Count</div>
                <div className="mt-1 font-semibold text-emerald-800">
                  {selectedCampaign.deliveredCount} / {selectedCampaign.recipientCount} Delivered
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Sent Date & Status</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-semibold">{formatDate(selectedCampaign.sentAt)}</span>
                  <StatusBadge status={selectedCampaign.status} />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Email Body Preview
              </div>
              <div className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-primary)]">
                {selectedCampaign.body}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => {
                  setForm({
                    subject: selectedCampaign.subject,
                    body: selectedCampaign.body,
                    targetGroup: uniqueGroups.includes(selectedCampaign.targetGroup)
                      ? selectedCampaign.targetGroup
                      : "All Contacts",
                    useSelectedOnly: false,
                  });
                  setSelectedCampaign(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate & Re-Launch
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sent Letter / Direct Email Detail Modal */}
      <Modal
        open={!!selectedLetter}
        onClose={() => setSelectedLetter(null)}
        title={selectedLetter?.subject || "Sent Communication"}
        size="lg"
      >
        {selectedLetter && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div>
                <div className="text-sm font-semibold text-[var(--ink-primary)]">
                  To: {selectedLetter.recipientName}
                </div>
                <div className="text-[var(--ink-muted)]">{selectedLetter.recipientEmail}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-medium">
                  {selectedLetter.letterType.replace(/_/g, " ")}
                </span>
                <StatusBadge status={selectedLetter.status} />
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Message Content • Sent {formatDate(selectedLetter.sentAt)}
              </div>
              <div className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-primary)]">
                {selectedLetter.body || "Formal notice / direct email dispatched via Dr. Joe Executive OS."}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() =>
                  openDirectEmailTo(
                    selectedLetter.recipientName,
                    selectedLetter.recipientEmail,
                    `Re: ${selectedLetter.subject}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Send className="h-3.5 w-3.5" /> Send Follow-Up Email
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Contact Detail Modal */}
      <Modal
        open={!!selectedContact}
        onClose={() => setSelectedContact(null)}
        title={selectedContact?.fullName || "Contact Profile"}
      >
        {selectedContact && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{selectedContact.fullName}</span>
                <StatusBadge status={selectedContact.status} />
              </div>
              <div className="text-[var(--ink-secondary)]">{selectedContact.email}</div>
              <div className="flex gap-2 pt-1">
                <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-medium">
                  Category: {selectedContact.category}
                </span>
                <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-medium">
                  Group: {selectedContact.groupName}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedContact(null)}
                className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => openSmsModal(selectedContact.fullName, "", "single")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-medium text-white hover:bg-sky-800"
              >
                <Smartphone className="h-3.5 w-3.5" /> Send SMS
              </button>
              <button
                type="button"
                onClick={() => openDirectEmailTo(selectedContact.fullName, selectedContact.email)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Send className="h-3.5 w-3.5" /> Send Direct Email
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Import CSV / Bulk Contacts Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Email Contacts (CSV / TXT)"
        size="lg"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--ink-secondary)]">
            Upload a CSV or TXT file with your email contacts (or paste emails below) so you can send bulk messages directly from this dashboard.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Assign to Contact Group</label>
              <input
                value={importGroup}
                onChange={(e) => setImportGroup(e.target.value)}
                placeholder="e.g. Wealth Wednesday VIPs"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#064E3B]" /> Download Sample CSV Template
              </button>
            </div>
          </div>

          <div className="rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--linen-soft)] p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv,text/csv,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Upload className="mx-auto mb-2 h-6 w-6 text-[#064E3B]" />
            <div className="font-semibold text-[var(--ink-primary)]">Upload CSV or TXT Contact File</div>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              Supports columns: Full Name, Email, Category, Group (or simple one-email-per-line lists)
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Choose CSV / TXT File
            </button>
          </div>

          <div>
            <label className="mb-1 block font-medium">Or Paste Contacts Directly</label>
            <textarea
              rows={3}
              value={pasteText}
              onChange={(e) => handlePasteParse(e.target.value)}
              placeholder={"Jane Doe, jane@example.com, Investor, VIP Leads\njohn@example.com"}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 font-mono text-[11px]"
            />
          </div>

          {importError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {importError}
            </div>
          )}

          {parsedPreview.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="mb-2 font-semibold text-emerald-900">
                Ready to import {parsedPreview.length} valid contact{parsedPreview.length === 1 ? "" : "s"}:
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] text-emerald-950">
                {parsedPreview.slice(0, 10).map((r) => (
                  <div key={r.email} className="flex items-center justify-between gap-2">
                    <span className="font-medium">{r.fullName}</span>
                    <span className="text-emerald-800">{r.email}</span>
                    <span className="rounded bg-white/70 px-1.5 py-0.5">{r.groupName}</span>
                  </div>
                ))}
                {parsedPreview.length > 10 && (
                  <div className="pt-1 text-[11px] text-emerald-800">
                    + {parsedPreview.length - 10} more contacts...
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={parsedPreview.length === 0 || importing}
              onClick={confirmImportContacts}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {importing ? "Importing..." : `Import ${parsedPreview.length} Contacts`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Single Contact Modal */}
      <Modal open={addContactOpen} onClose={() => setAddContactOpen(false)} title="Add Email Contact">
        <form onSubmit={handleAddContact} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name *</label>
            <input
              required
              value={newContact.fullName}
              onChange={(e) => setNewContact({ ...newContact, fullName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email Address *</label>
            <input
              required
              type="email"
              value={newContact.email}
              onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input
                value={newContact.category}
                onChange={(e) => setNewContact({ ...newContact, category: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Group</label>
              <input
                value={newContact.groupName}
                onChange={(e) => setNewContact({ ...newContact, groupName: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddContactOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Save Contact
            </button>
          </div>
        </form>
      </Modal>

      {/* Send Direct Email Modal */}
      <Modal open={directModalOpen} onClose={() => setDirectModalOpen(false)} title="Send Direct Email">
        <form onSubmit={sendDirectEmail} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Recipient Name *</label>
              <input
                required
                value={directForm.recipientName}
                onChange={(e) => setDirectForm({ ...directForm, recipientName: e.target.value })}
                placeholder="e.g. Sarah Williams"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Recipient Email *</label>
              <input
                required
                type="email"
                value={directForm.recipientEmail}
                onChange={(e) => setDirectForm({ ...directForm, recipientEmail: e.target.value })}
                placeholder="name@example.com"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Message Type</label>
            <select
              value={directForm.letterType}
              onChange={(e) => setDirectForm({ ...directForm, letterType: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="DIRECT_EMAIL">Direct Email</option>
              <option value="TENANT_NOTICE">Tenant Notice</option>
              <option value="INSPECTION_REMINDER">Section 8 Inspection Reminder</option>
              <option value="RENT_REMINDER">Rent Balance Reminder</option>
              <option value="INVESTOR_UPDATE">Investor / JV Update</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Subject *</label>
            <input
              required
              value={directForm.subject}
              onChange={(e) => setDirectForm({ ...directForm, subject: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Message *</label>
            <textarea
              required
              rows={5}
              value={directForm.body}
              onChange={(e) => setDirectForm({ ...directForm, body: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDirectModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Send className="h-3.5 w-3.5" /> Send Direct Email
            </button>
          </div>
        </form>
      </Modal>

      {/* Launch Bulk Email Campaign Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Launch Bulk Email Campaign">
        <form onSubmit={sendCampaign} className="space-y-3.5 text-sm">
          {form.useSelectedOnly && selectedEmails.length > 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              Sending directly to <strong>{selectedEmails.length} selected contact(s)</strong> from your Email Directory.
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium">Target Group</label>
              <select
                value={form.targetGroup}
                onChange={(e) => setForm({ ...form, targetGroup: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                {uniqueGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Email Subject *</label>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="e.g. This Week on Wealth Wednesday — Section 8 Cash Flow Blueprint"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Message Body *</label>
            <textarea
              required
              rows={5}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Mail className="h-3.5 w-3.5" /> Launch Bulk Campaign
            </button>
          </div>
        </form>
      </Modal>

      {/* Direct & Bulk SMS Modal */}
      <Modal
        open={smsModalOpen}
        onClose={() => setSmsModalOpen(false)}
        title="Send SMS / Bulk SMS Broadcast"
        size="lg"
      >
        <form onSubmit={handleSendSms} className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "single", label: "Single Contact SMS" },
                {
                  id: "tenants",
                  label: `Active Tenants (${data?.tenantsWithPhone?.length || 0})`,
                },
                { id: "bulk_numbers", label: "Paste Bulk Phone Numbers" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSmsMode(m.id)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  smsMode === m.id
                    ? "bg-sky-700 text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-secondary)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {smsMode === "single" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Recipient Name</label>
                <input
                  value={smsForm.recipientName}
                  onChange={(e) => setSmsForm({ ...smsForm, recipientName: e.target.value })}
                  placeholder="e.g. Marcus Vance"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Mobile Phone Number *</label>
                <input
                  required
                  value={smsForm.phone}
                  onChange={(e) => setSmsForm({ ...smsForm, phone: e.target.value })}
                  placeholder="+1 301 555 0199"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                />
              </div>
            </div>
          )}

          {smsMode === "tenants" && (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Select Tenants ({smsForm.selectedTenantIds.length} selected)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const allIds = (data?.tenantsWithPhone || []).map((t) => t.id);
                    setSmsForm((prev) => ({
                      ...prev,
                      selectedTenantIds: prev.selectedTenantIds.length === allIds.length ? [] : allIds,
                    }));
                  }}
                  className="text-[11px] font-semibold text-sky-700 hover:underline"
                >
                  {smsForm.selectedTenantIds.length === (data?.tenantsWithPhone?.length || 0)
                    ? "Deselect All"
                    : "Select All"}
                </button>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {(data?.tenantsWithPhone || []).length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No active tenants with phone numbers on file yet.</p>
                ) : (
                  (data?.tenantsWithPhone || []).map((t) => (
                    <label
                      key={t.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg bg-white px-2.5 py-1.5"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={smsForm.selectedTenantIds.includes(t.id)}
                          onChange={() =>
                            setSmsForm((prev) => ({
                              ...prev,
                              selectedTenantIds: prev.selectedTenantIds.includes(t.id)
                                ? prev.selectedTenantIds.filter((id) => id !== t.id)
                                : [...prev.selectedTenantIds, t.id],
                            }))
                          }
                          className="accent-sky-700"
                        />
                        <span className="font-medium">{t.fullName}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">{t.phone}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {smsMode === "bulk_numbers" && (
            <div>
              <label className="mb-1 block font-medium">Phone Numbers (one per line or comma-separated) *</label>
              <textarea
                required
                rows={3}
                value={smsForm.bulkNumbers}
                onChange={(e) => setSmsForm({ ...smsForm, bulkNumbers: e.target.value })}
                placeholder={"+1 301 555 0101\n+1 240 555 0199\n+234 801 234 5678"}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 font-mono text-[11px]"
              />
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-medium">SMS Message *</label>
              <span className="text-[10px] text-[var(--ink-muted)]">{smsForm.message.length} chars</span>
            </div>
            <textarea
              required
              rows={4}
              value={smsForm.message}
              onChange={(e) => setSmsForm({ ...smsForm, message: e.target.value })}
              placeholder="Write your SMS text message..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSmsModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={smsSending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {smsSending ? "Sending SMS..." : "Send SMS"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
