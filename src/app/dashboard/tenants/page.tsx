"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Users,
  Plus,
  Search,
  ShieldCheck,
  Phone,
  Mail,
  Wrench,
  DollarSign,
  FileText,
  Download,
  Send,
  MessageCircle,
  CheckCircle2,
  Printer,
  Pencil,
  AlertCircle,
  Smartphone,
} from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";

interface TenantItem {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  currentAddress?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  notes?: string | null;
  status: string;
  outstandingBalance: number;
  totalPaid?: number;
  leases: Array<{
    id: string;
    startDate?: string;
    monthlyRent: string;
    securityDeposit?: string;
    endDate: string;
    status: string;
    isSection8: boolean;
    property: { id: string; name: string; addressLine1?: string | null };
    unit: { id: string; unitNumber: string };
  }>;
  transactions?: Array<{
    id: string;
    type: string;
    description: string;
    expectedAmount: string;
    paidAmount: string;
    dueDate: string;
    paidDate: string | null;
    status: string;
  }>;
  maintenanceRequests?: Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    estimatedCost: string | null;
    createdAt: string;
    property: { name: string };
  }>;
  section8Records: Array<{
    id: string;
    voucherNumber: string;
    hapAmount?: string;
    tenantPortion?: string;
    annualRecertificationDate?: string;
    status?: string;
  }>;
}

interface PropertyOption {
  id: string;
  name: string;
  units: Array<{ id: string; unitNumber: string; marketRent: string; status: string }>;
}

export default function TenantsPage() {
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantItem | null>(null);
  const [kpiModal, setKpiModal] = useState<"all" | "section8" | "owing" | "complaints" | null>(null);
  const [reportYear, setReportYear] = useState<string>("all");
  const [sharingMsg, setSharingMsg] = useState<string | null>(null);
  const [sendingReport, setSendingReport] = useState(false);
  const [bulkReportOpen, setBulkReportOpen] = useState(false);
  const [bulkChannel, setBulkChannel] = useState<"email" | "sms" | "both">("both");
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkDoneMsg, setBulkDoneMsg] = useState<string | null>(null);
  const [smsModalOpen, setSmsModalOpen] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsForm, setSmsForm] = useState({ recipientName: "", phone: "", message: "" });
  const [bulkSmsOpen, setBulkSmsOpen] = useState(false);
  const [bulkSmsText, setBulkSmsText] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    currentAddress: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    status: "ACTIVE",
    notes: "",
  });
  const [lateFeeOpen, setLateFeeOpen] = useState(false);
  const [savingLateFee, setSavingLateFee] = useState(false);
  const [lateFeeForm, setLateFeeForm] = useState({
    amount: "75",
    dueDate: new Date().toISOString().slice(0, 10),
    description: "Late Rent Fee",
  });
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    propertyId: "",
    unitId: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    monthlyRent: "1500",
    securityDeposit: "1500",
    isSection8: false,
  });

  const load = useCallback(async () => {
    const [tRes, pRes] = await Promise.all([
      fetch(`/api/tenants${search ? `?search=${encodeURIComponent(search)}` : ""}`),
      fetch("/api/properties"),
    ]);
    if (tRes.ok) {
      const d = await tRes.json();
      setTenants(d.tenants || []);
    }
    if (pRes.ok) {
      const d = await pRes.json();
      setProperties(d.properties || []);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const selectedProp = properties.find((p) => p.id === form.propertyId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload: Record<string, unknown> = {
      fullName: form.fullName,
      email: form.email,
      phone: form.phone,
    };
    if (form.propertyId && form.unitId) {
      payload.lease = {
        propertyId: form.propertyId,
        unitId: form.unitId,
        startDate: form.startDate,
        endDate: form.endDate,
        monthlyRent: Number(form.monthlyRent),
        securityDeposit: Number(form.securityDeposit),
        isSection8: form.isSection8,
      };
    }

    const res = await fetch("/api/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to register tenant");
      return;
    }
    setModalOpen(false);
    setForm({
      ...form,
      fullName: "",
      email: "",
      phone: "",
      propertyId: "",
      unitId: "",
    });
    load();
  };

  const emailTenantReport = async (
    tenant: TenantItem,
    type: "yearly" | "rent" | "maintenance",
    channel: "email" | "sms" = "email"
  ) => {
    setSendingReport(true);
    setSharingMsg(null);
    try {
      const res = await fetch(`/api/tenants/${tenant.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, year: reportYear, channel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSharingMsg(data.error || `Could not send ${channel.toUpperCase()} report.`);
      } else {
        setSharingMsg(
          channel === "sms"
            ? `Sent SMS ${reportYear === "all" ? "Full" : reportYear} ${type} summary to ${tenant.fullName} (${tenant.phone}) via ${data.provider === "local_log" ? "SMS Log (API Ready)" : String(data.provider).toUpperCase()}.`
            : `Emailed ${reportYear === "all" ? "Full" : reportYear} ${type} report to ${tenant.fullName} (${tenant.email}) & logged in Sent Letters.`
        );
      }
    } finally {
      setSendingReport(false);
    }
  };

  const openDirectSms = (tenant: TenantItem) => {
    setSmsForm({
      recipientName: tenant.fullName,
      phone: tenant.phone || "",
      message: `Hello ${tenant.fullName}, this is Dr. Joe Property Management regarding your residence${tenant.leases[0] ? ` at ${tenant.leases[0].property.name} (Unit ${tenant.leases[0].unit.unitNumber})` : ""}. `,
    });
    setSmsModalOpen(true);
  };

  const handleSendDirectSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsForm.phone.trim() || !smsForm.message.trim()) return;
    setSendingSms(true);
    try {
      const res = await fetch("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: [{ name: smsForm.recipientName || "Tenant", phone: smsForm.phone.trim() }],
          message: smsForm.message.trim(),
          category: "SMS_MESSAGE",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSmsModalOpen(false);
        setSharingMsg(
          `SMS sent to ${smsForm.recipientName} (${smsForm.phone}) via ${data.provider === "local_log" ? "SMS Log (API Ready)" : String(data.provider).toUpperCase()}.`
        );
      } else {
        setSharingMsg(data.error || "Failed to send SMS.");
      }
    } finally {
      setSendingSms(false);
    }
  };

  const handleSendBulkSms = async (e: React.FormEvent) => {
    e.preventDefault();
    const eligible = tenants.filter((t) => t.status === "ACTIVE" && t.phone?.trim());
    if (eligible.length === 0 || !bulkSmsText.trim()) return;
    setSendingSms(true);
    try {
      const res = await fetch("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: eligible.map((t) => ({ name: t.fullName, phone: t.phone! })),
          message: bulkSmsText.trim(),
          category: "SMS_CAMPAIGN",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBulkSmsOpen(false);
        setBulkSmsText("");
        setBulkDoneMsg(
          `Sent Bulk SMS to ${data.sentCount}/${data.total} active tenants via ${data.provider === "local_log" ? "SMS Log (API Ready)" : String(data.provider).toUpperCase()}.`
        );
        setTimeout(() => setBulkDoneMsg(null), 6000);
      }
    } finally {
      setSendingSms(false);
    }
  };

  const shareTenantWhatsApp = (tenant: TenantItem) => {
    const digits = (tenant.phone || "").replace(/\D/g, "");
    const lease = tenant.leases[0];
    const msg = [
      `Hello ${tenant.fullName},`,
      `Here is your ${reportYear === "all" ? "Account" : reportYear + " Yearly"} Summary from Dr. Joe Property Management:`,
      lease ? `• Residence: ${lease.property.name} (Unit ${lease.unit.unitNumber})` : "",
      `• Total Verified Paid: ${formatCurrency(tenant.totalPaid || 0)}`,
      `• Current Balance Due: ${formatCurrency(tenant.outstandingBalance)}`,
      `• Maintenance Requests Logged: ${(tenant.maintenanceRequests || []).length}`,
      `Please reply if you have any questions or would like the full PDF copy attached.`,
    ]
      .filter(Boolean)
      .join("\n");
    const url = digits
      ? `https://wa.me/${digits.length === 10 ? `1${digits}` : digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const openEditTenant = (t: TenantItem) => {
    setEditForm({
      fullName: t.fullName || "",
      email: t.email || "",
      phone: t.phone || "",
      currentAddress: t.currentAddress || "",
      emergencyContactName: t.emergencyContactName || "",
      emergencyContactPhone: t.emergencyContactPhone || "",
      status: t.status || "ACTIVE",
      notes: t.notes || "",
    });
    setEditOpen(true);
  };

  const handleSaveTenantEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/tenants/${selectedTenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        const d = await res.json();
        setSelectedTenant((prev) => (prev ? { ...prev, ...d.tenant } : null));
        setEditOpen(false);
        setSharingMsg(`Updated profile for ${editForm.fullName}.`);
        await load();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddLateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    setSavingLateFee(true);
    try {
      const lease = selectedTenant.leases[0];
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          propertyId: lease?.property?.id || null,
          unitId: lease?.unit?.id || null,
          leaseId: lease?.id || null,
          type: "TENANT_CONTRIBUTION",
          category: "Late Fee",
          description: `${lateFeeForm.description} — ${selectedTenant.fullName}`,
          expectedAmount: Number(lateFeeForm.amount || 0),
          paidAmount: 0,
          dueDate: lateFeeForm.dueDate,
          status: "OVERDUE",
        }),
      });
      if (res.ok) {
        setLateFeeOpen(false);
        setSharingMsg(`Added ${formatCurrency(Number(lateFeeForm.amount || 0))} late fee to ${selectedTenant.fullName}'s ledger.`);
        await load();
        const refreshed = await fetch(`/api/tenants/${selectedTenant.id}`);
        if (refreshed.ok) {
          const d = await refreshed.json();
          if (d.tenant) {
            setSelectedTenant((prev) =>
              prev
                ? {
                    ...prev,
                    transactions: d.tenant.transactions,
                    outstandingBalance: prev.outstandingBalance + Number(lateFeeForm.amount || 0),
                  }
                : null
            );
          }
        }
      }
    } finally {
      setSavingLateFee(false);
    }
  };

  const sendBulkYearlyReports = async () => {
    const eligible = tenants.filter((t) => {
      if (t.status !== "ACTIVE") return false;
      if (bulkChannel === "email") return Boolean(t.email);
      if (bulkChannel === "sms") return Boolean(t.phone);
      return Boolean(t.email || t.phone);
    });
    if (eligible.length === 0) return;
    setBulkSending(true);
    let sent = 0;
    try {
      for (const t of eligible) {
        const effectiveChannel =
          bulkChannel === "both"
            ? t.email && t.phone
              ? "both"
              : t.email
                ? "email"
                : "sms"
            : bulkChannel;
        const res = await fetch(`/api/tenants/${t.id}/report`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "yearly",
            year: reportYear === "all" ? "2026" : reportYear,
            channel: effectiveChannel,
          }),
        });
        if (res.ok) sent += 1;
      }
      setBulkReportOpen(false);
      setBulkDoneMsg(
        `Dispatched yearly tenant reports (${bulkChannel.toUpperCase()}) to ${sent} active tenant${sent === 1 ? "" : "s"} and logged in Sent Letters & SMS.`
      );
      setTimeout(() => setBulkDoneMsg(null), 6000);
    } finally {
      setBulkSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tenant Directory & Leases"
        subtitle="Manage tenant profiles, unit assignments, yearly reports, and direct Email / SMS / WhatsApp sharing."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkSmsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100"
            >
              <Smartphone className="h-3.5 w-3.5" /> Bulk SMS Tenants
            </button>
            <button
              type="button"
              onClick={() => setBulkReportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100"
            >
              <Send className="h-3.5 w-3.5" /> Send Yearly Reports to All
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Plus className="h-3.5 w-3.5" /> Register Tenant
            </button>
          </div>
        }
      />

      {bulkDoneMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {bulkDoneMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Tenants"
          value={tenants.length}
          subtext={`${tenants.filter((t) => t.status === "ACTIVE").length} active leases`}
          icon={<Users className="h-4 w-4" />}
          tone="emerald"
          onClick={() => setKpiModal("all")}
        />
        <StatCard
          label="Section 8 Tenants"
          value={tenants.filter((t) => t.section8Records.length > 0 || t.leases[0]?.isSection8).length}
          subtext="Housing Choice Voucher holders"
          icon={<ShieldCheck className="h-4 w-4" />}
          onClick={() => setKpiModal("section8")}
        />
        <StatCard
          label="Total Rent Owed"
          value={formatCurrency(tenants.reduce((s, t) => s + t.outstandingBalance, 0))}
          subtext={`${tenants.filter((t) => t.outstandingBalance > 0).length} tenant(s) with balance due`}
          icon={<DollarSign className="h-4 w-4" />}
          tone={tenants.some((t) => t.outstandingBalance > 0) ? "amber" : "default"}
          onClick={() => setKpiModal("owing")}
        />
        <StatCard
          label="Tenant Complaints & Repairs"
          value={tenants.reduce((s, t) => s + (t.maintenanceRequests?.length || 0), 0)}
          subtext="Logged maintenance & compliance requests"
          icon={<Wrench className="h-4 w-4" />}
          onClick={() => setKpiModal("complaints")}
        />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tenants by name, email, or phone..."
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm focus:border-[#064E3B] focus:outline-none"
        />
      </div>

      {tenants.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No tenants registered"
          description="Register tenants and assign them to property units to track leases, rent payments, and Section 8 vouchers."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
            >
              Register First Tenant
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">Tenant</th>
                <th className="px-4 py-3">Assigned Unit</th>
                <th className="px-4 py-3">Monthly Rent</th>
                <th className="px-4 py-3">Lease Ends</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {tenants.map((t) => {
                const activeLease = t.leases[0];
                return (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTenant(t)}
                    className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                        {t.fullName}
                        {(t.section8Records.length > 0 || activeLease?.isSection8) && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 border border-emerald-200">
                            <ShieldCheck className="h-3 w-3" /> Section 8
                          </span>
                        )}
                      </div>
                      <div className="text-[var(--ink-muted)]">
                        {t.email || "No email"} • {t.phone || "No phone"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {activeLease
                        ? `${activeLease.property.name} — Unit ${activeLease.unit.unitNumber}`
                        : "Unassigned"}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {activeLease ? formatCurrency(activeLease.monthlyRent) : "—"}
                    </td>
                    <td className="px-4 py-3">{formatDate(activeLease?.endDate)}</td>
                    <td className="px-4 py-3 font-semibold">
                      <span className={t.outstandingBalance > 0 ? "text-red-700" : "text-emerald-700"}>
                        {formatCurrency(t.outstandingBalance)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={t.status} />
                        <span className="text-[11px] font-semibold text-[#064E3B]">View →</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Tenant & Optional Lease">
        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-3">
            <div className="text-xs font-semibold text-[#064E3B]">Assign Lease (Optional)</div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value, unitId: "" })}
                className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
              >
                <option value="">Select Property...</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={form.unitId}
                onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-2 text-xs"
                disabled={!selectedProp}
              >
                <option value="">Select Unit...</option>
                {selectedProp?.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber} ({u.status})
                  </option>
                ))}
              </select>
            </div>
            {form.unitId && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px]">Lease Start</label>
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]">Lease End</label>
                    <input
                      type="date"
                      value={form.endDate}
                      onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px]">Monthly Rent ($)</label>
                    <input
                      type="number"
                      value={form.monthlyRent}
                      onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]">Security Deposit ($)</label>
                    <input
                      type="number"
                      value={form.securityDeposit}
                      onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={form.isSection8}
                    onChange={(e) => setForm({ ...form, isSection8: e.target.checked })}
                    className="accent-[#064E3B]"
                  />
                  Section 8 Housing Choice Voucher tenancy
                </label>
              </>
            )}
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
              Save Tenant
            </button>
          </div>
        </form>
      </Modal>

      {/* Tenant KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "all"
            ? `All Registered Tenants (${tenants.length})`
            : kpiModal === "section8"
              ? "Section 8 Voucher Tenants"
              : kpiModal === "owing"
                ? "Tenants with Outstanding Rent Balance"
                : "All Tenant Maintenance & Compliance Requests"
        }
        size="lg"
      >
        <div className="space-y-2.5 text-xs">
          {kpiModal === "complaints" ? (
            tenants.flatMap((t) =>
              (t.maintenanceRequests || []).map((m) => ({ ...m, tenant: t }))
            ).length === 0 ? (
              <p className="text-[var(--ink-muted)]">No maintenance requests or complaints logged by tenants yet.</p>
            ) : (
              tenants
                .flatMap((t) => (t.maintenanceRequests || []).map((m) => ({ ...m, tenant: t })))
                .map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      setKpiModal(null);
                      setSelectedTenant(m.tenant);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-left hover:border-[#064E3B]"
                  >
                    <div>
                      <div className="font-semibold">{m.title}</div>
                      <div className="text-[var(--ink-muted)]">{m.tenant.fullName} • {m.property.name} • {formatDate(m.createdAt)}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <StatusBadge status={m.priority} />
                      <StatusBadge status={m.status} />
                    </div>
                  </button>
                ))
            )
          ) : (
            tenants
              .filter((t) =>
                kpiModal === "section8"
                  ? t.section8Records.length > 0 || t.leases[0]?.isSection8
                  : kpiModal === "owing"
                    ? t.outstandingBalance > 0
                    : true
              )
              .map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => {
                    setKpiModal(null);
                    setSelectedTenant(t);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-left hover:border-[#064E3B]"
                >
                  <div>
                    <div className="font-semibold">{t.fullName}</div>
                    <div className="text-[var(--ink-muted)]">
                      {t.leases[0] ? `${t.leases[0].property.name} Unit ${t.leases[0].unit.unitNumber}` : "Unassigned"} • {t.phone || "No phone"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={t.outstandingBalance > 0 ? "font-bold text-red-700" : "font-bold text-emerald-700"}>
                      Owed: {formatCurrency(t.outstandingBalance)}
                    </div>
                    <div className="text-[11px] text-[#064E3B] font-semibold">Open Dossier →</div>
                  </div>
                </button>
              ))
          )}
        </div>
      </Modal>

      {/* Full Tenant Dossier Modal */}
      <Modal
        open={Boolean(selectedTenant)}
        onClose={() => setSelectedTenant(null)}
        title={selectedTenant ? `Tenant Dossier: ${selectedTenant.fullName}` : "Tenant Details"}
        size="xl"
      >
        {selectedTenant && (() => {
          const lease = selectedTenant.leases[0];
          const s8 = selectedTenant.section8Records[0];
          const complaints = selectedTenant.maintenanceRequests || [];
          const txs = selectedTenant.transactions || [];

          return (
            <div className="space-y-5 text-xs">
              {/* Contact & Status Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[var(--ink-primary)]">{selectedTenant.fullName}</span>
                    <StatusBadge status={selectedTenant.status} />
                    {(s8 || lease?.isSection8) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> Section 8 Voucher
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-[#064E3B]" /> {selectedTenant.phone || "No phone on file"}</span>
                    <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5 text-[#064E3B]" /> {selectedTenant.email || "No email on file"}</span>
                  </div>
                  {selectedTenant.emergencyContactName && (
                    <div className="text-[var(--ink-muted)]">
                      Emergency Contact: <strong>{selectedTenant.emergencyContactName}</strong> ({selectedTenant.emergencyContactPhone || "N/A"})
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-right">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2">
                    <div className="text-[10px] uppercase text-[var(--ink-muted)]">Monthly Rent</div>
                    <div className="text-sm font-bold text-[var(--ink-primary)]">
                      {lease ? formatCurrency(lease.monthlyRent) : "—"}
                    </div>
                  </div>
                  <div className={`rounded-lg border px-3 py-2 ${selectedTenant.outstandingBalance > 0 ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
                    <div className="text-[10px] uppercase text-[var(--ink-muted)]">Amount Owed</div>
                    <div className={`text-sm font-bold ${selectedTenant.outstandingBalance > 0 ? "text-red-700" : "text-emerald-800"}`}>
                      {formatCurrency(selectedTenant.outstandingBalance)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Export & Direct Share Tenant Reports Toolbar */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-emerald-950 flex items-center gap-1.5">
                    <Printer className="h-4 w-4 text-[#064E3B]" />
                    Export & Share Tenant Reports (PDF, CSV, Email, SMS & WhatsApp)
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-emerald-900">Report Period:</span>
                    <select
                      value={reportYear}
                      onChange={(e) => setReportYear(e.target.value)}
                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-950"
                    >
                      <option value="all">All Time</option>
                      <option value="2026">2026 Yearly</option>
                      <option value="2025">2025 Yearly</option>
                      <option value="2024">2024 Yearly</option>
                    </select>
                  </div>
                </div>

                {sharingMsg && (
                  <div className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-900">
                    {sharingMsg}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/tenants/${selectedTenant.id}/report?type=yearly&year=${reportYear}&format=html`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#056B4B]"
                  >
                    <FileText className="h-3.5 w-3.5" /> Yearly Report (PDF)
                  </a>
                  <a
                    href={`/api/tenants/${selectedTenant.id}/report?type=rent&year=${reportYear}&format=html`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-950 hover:bg-emerald-100"
                  >
                    <DollarSign className="h-3.5 w-3.5 text-[#064E3B]" /> Rent Activity (PDF)
                  </a>
                  <a
                    href={`/api/tenants/${selectedTenant.id}/report?type=rent&year=${reportYear}&format=csv`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-950 hover:bg-emerald-100"
                  >
                    <Download className="h-3.5 w-3.5 text-[#064E3B]" /> Rent CSV
                  </a>
                  <a
                    href={`/api/tenants/${selectedTenant.id}/report?type=maintenance&year=${reportYear}&format=html`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-950 hover:bg-emerald-100"
                  >
                    <Wrench className="h-3.5 w-3.5 text-[#064E3B]" /> Maintenance (PDF)
                  </a>
                  <a
                    href={`/api/tenants/${selectedTenant.id}/report?type=documents&year=${reportYear}&format=html`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-950 hover:bg-emerald-100"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#064E3B]" /> Tenant Docs (PDF)
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-emerald-200 pt-2.5">
                  <button
                    type="button"
                    onClick={() => openEditTenant(selectedTenant)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit Tenant Info
                  </button>
                  <button
                    type="button"
                    onClick={() => setLateFeeOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <AlertCircle className="h-3.5 w-3.5" /> + Add Late Fee
                  </button>
                  <button
                    type="button"
                    disabled={sendingReport || !selectedTenant.email}
                    onClick={() => emailTenantReport(selectedTenant, "yearly", "email")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {sendingReport ? "Sending..." : "Email Yearly Report"}
                  </button>
                  <button
                    type="button"
                    disabled={sendingReport || !selectedTenant.phone}
                    onClick={() => emailTenantReport(selectedTenant, "yearly", "sms")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Send SMS Report
                  </button>
                  <button
                    type="button"
                    onClick={() => openDirectSms(selectedTenant)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Send Direct SMS
                  </button>
                  <button
                    type="button"
                    onClick={() => shareTenantWhatsApp(selectedTenant)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Share via WhatsApp
                  </button>
                </div>
              </div>

              {/* Lease & Section 8 Info */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                    <FileText className="h-3.5 w-3.5 text-[#064E3B]" /> Lease & Residence
                  </div>
                  {lease ? (
                    <>
                      <div><strong>Property:</strong> {lease.property.name} — Unit {lease.unit.unitNumber}</div>
                      {lease.property.addressLine1 && <div className="text-[var(--ink-muted)]">{lease.property.addressLine1}</div>}
                      <div><strong>Term:</strong> {formatDate(lease.startDate)} → {formatDate(lease.endDate)}</div>
                      {lease.securityDeposit && <div><strong>Security Deposit:</strong> {formatCurrency(lease.securityDeposit)}</div>}
                      <div><strong>Lease Status:</strong> <StatusBadge status={lease.status} /></div>
                    </>
                  ) : (
                    <div className="text-[var(--ink-muted)]">No active lease assigned.</div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#064E3B]" /> Payment & Voucher Summary
                  </div>
                  <div><strong>Total Verified Paid:</strong> <span className="text-emerald-700 font-semibold">{formatCurrency(selectedTenant.totalPaid || 0)}</span></div>
                  {s8 ? (
                    <>
                      <div><strong>Voucher #:</strong> <span className="font-mono">{s8.voucherNumber}</span></div>
                      <div>
                        <strong>Government HAP:</strong> <span className="text-emerald-700 font-semibold">{formatCurrency(s8.hapAmount || 0)}</span>{" "}
                        • <strong>Tenant Portion:</strong> {formatCurrency(s8.tenantPortion || 0)}
                      </div>
                      {s8.annualRecertificationDate && (
                        <div><strong>Recertification:</strong> {formatDate(s8.annualRecertificationDate)}</div>
                      )}
                    </>
                  ) : (
                    <div className="text-[var(--ink-muted)]">Standard Market-Rate Tenancy (100% Tenant Responsibility)</div>
                  )}
                </div>
              </div>

              {/* Maintenance Requests & Complaints */}
              <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                    <Wrench className="h-3.5 w-3.5 text-[#064E3B]" /> Maintenance Requests & Complaints ({complaints.length})
                  </span>
                </div>
                {complaints.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No complaints or maintenance requests logged by this tenant.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {complaints.map((c) => (
                      <div key={c.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[var(--ink-primary)]">{c.title}</div>
                          <div className="text-[var(--ink-secondary)] mt-0.5">{c.description}</div>
                          <div className="text-[var(--ink-muted)] mt-0.5">
                            {c.category} • {c.property.name} • Logged {formatDate(c.createdAt)}
                            {c.estimatedCost ? ` • Est. ${formatCurrency(c.estimatedCost)}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge status={c.priority} />
                          <StatusBadge status={c.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Rent & Payment Ledger */}
              <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                <div className="mb-2 font-semibold text-[var(--ink-primary)]">Recent Payment & Rent Ledger ({txs.length})</div>
                {txs.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No payment ledger entries yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {txs.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-medium">{tx.description}</div>
                          <div className="text-[var(--ink-muted)]">Due {formatDate(tx.dueDate)}{tx.paidDate ? ` • Paid ${formatDate(tx.paidDate)}` : ""}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">{formatCurrency(tx.paidAmount)} / {formatCurrency(tx.expectedAmount)}</span>
                          <StatusBadge status={tx.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Edit Tenant Profile Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Tenant Profile">
        <form onSubmit={handleSaveTenantEdit} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="ACTIVE">Active</option>
                <option value="PROSPECT">Prospect</option>
                <option value="PAST">Past Tenant</option>
                <option value="EVICTION">Eviction</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone / WhatsApp</label>
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Emergency Contact Name</label>
              <input
                value={editForm.emergencyContactName}
                onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Emergency Contact Phone</label>
              <input
                value={editForm.emergencyContactPhone}
                onChange={(e) => setEditForm({ ...editForm, emergencyContactPhone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
            >
              {savingEdit ? "Saving..." : "Save Tenant Changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Late Fee Modal */}
      <Modal open={lateFeeOpen} onClose={() => setLateFeeOpen(false)} title="Record Late Fee on Tenant Ledger">
        <form onSubmit={handleAddLateFee} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Late Fee Amount ($) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={lateFeeForm.amount}
                onChange={(e) => setLateFeeForm({ ...lateFeeForm, amount: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Effective Date *</label>
              <input
                required
                type="date"
                value={lateFeeForm.dueDate}
                onChange={(e) => setLateFeeForm({ ...lateFeeForm, dueDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description *</label>
            <input
              required
              value={lateFeeForm.description}
              onChange={(e) => setLateFeeForm({ ...lateFeeForm, description: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLateFeeOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingLateFee}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {savingLateFee ? "Recording..." : "Add Late Fee"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Yearly Tenant Reports Confirmation Modal */}
      <Modal
        open={bulkReportOpen}
        onClose={() => setBulkReportOpen(false)}
        title="Send Yearly Reports to All Active Tenants"
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--ink-secondary)] leading-relaxed">
            This will generate and dispatch an individualized yearly rent, balance, and maintenance report to every active tenant on file (
            <strong>{tenants.filter((t) => t.status === "ACTIVE" && t.email).length} with email</strong>,{" "}
            <strong>{tenants.filter((t) => t.status === "ACTIVE" && t.phone).length} with SMS phone</strong>) and log each delivery in Sent Letters & SMS.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Statement Year</label>
              <select
                value={reportYear === "all" ? "2026" : reportYear}
                onChange={(e) => setReportYear(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="2026">2026 Annual Statement</option>
                <option value="2025">2025 Annual Statement</option>
                <option value="2024">2024 Annual Statement</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Delivery Channel</label>
              <select
                value={bulkChannel}
                onChange={(e) => setBulkChannel(e.target.value as "email" | "sms" | "both")}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="both">Email + SMS (Recommended)</option>
                <option value="email">Email Only</option>
                <option value="sms">SMS Only</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBulkReportOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={bulkSending}
              onClick={sendBulkYearlyReports}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {bulkSending ? "Sending Reports..." : `Confirm & Send (${bulkChannel.toUpperCase()})`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Direct Tenant SMS Modal */}
      <Modal open={smsModalOpen} onClose={() => setSmsModalOpen(false)} title={`Send SMS to ${smsForm.recipientName || "Tenant"}`}>
        <form onSubmit={handleSendDirectSms} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Tenant Name</label>
              <input
                value={smsForm.recipientName}
                onChange={(e) => setSmsForm({ ...smsForm, recipientName: e.target.value })}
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
              disabled={sendingSms}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              <Smartphone className="h-3.5 w-3.5" /> {sendingSms ? "Sending SMS..." : "Send SMS"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk SMS to All Active Tenants Modal */}
      <Modal open={bulkSmsOpen} onClose={() => setBulkSmsOpen(false)} title="Send Bulk SMS to Active Tenants">
        <form onSubmit={handleSendBulkSms} className="space-y-3.5 text-xs">
          <p className="text-[var(--ink-secondary)]">
            Send a direct SMS announcement or rent reminder to all{" "}
            <strong>{tenants.filter((t) => t.status === "ACTIVE" && t.phone?.trim()).length} active tenants</strong> with a phone number on file.
          </p>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-medium">SMS Message *</label>
              <span className="text-[10px] text-[var(--ink-muted)]">{bulkSmsText.length} chars</span>
            </div>
            <textarea
              required
              rows={4}
              value={bulkSmsText}
              onChange={(e) => setBulkSmsText(e.target.value)}
              placeholder="e.g., Reminder from Dr. Joe Property Management: Rent is due on the 1st. Thank you!"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setBulkSmsOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingSms || tenants.filter((t) => t.status === "ACTIVE" && t.phone?.trim()).length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              <Smartphone className="h-3.5 w-3.5" /> {sendingSms ? "Sending Bulk SMS..." : "Send Bulk SMS"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
