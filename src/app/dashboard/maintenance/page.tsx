"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Wrench,
  Plus,
  AlertTriangle,
  Clock,
  DollarSign,
  Send,
  CheckCircle2,
  User,
  Building2,
  Shield,
  Download,
  Printer,
  Receipt,
} from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";

interface MaintenanceItem {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  estimatedCost: string | null;
  actualCost: string | null;
  notes?: string | null;
  scheduledDate?: string | null;
  createdAt: string;
  property: { id: string; name: string; addressLine1?: string | null };
  unit: { unitNumber: string } | null;
  tenant?: { id: string; fullName: string; phone?: string | null; email?: string | null } | null;
  assignedStaff: { id: string; fullName: string; jobTitle?: string | null; phone?: string | null; email?: string | null } | null;
  assignedContractor?: { id: string; companyName: string; specialty: string; phone?: string | null; email?: string | null } | null;
}

interface StaffOption {
  id: string;
  fullName: string;
  jobTitle?: string | null;
  role?: { name: string };
}

interface ContractorOption {
  id: string;
  companyName: string;
  specialty: string;
}

interface ExpenseItem {
  id: string;
  type: string;
  category: string;
  description: string;
  expectedAmount: string;
  paidAmount: string;
  dueDate: string;
  paidDate: string | null;
  status: string;
  referenceNumber?: string | null;
  property: { id: string; name: string } | null;
}

const EXPENSE_TYPES = ["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"];

const PRESET_COST_CATEGORIES = [
  "Insurance",
  "Maintenance & Repairs",
  "Property Tax",
  "Utilities",
  "HOA / Condo Fees",
  "Mortgage / Debt Service",
  "Landscaping & Grounds",
  "Pest Control",
  "Legal & Compliance",
  "CUSTOM",
];

const STATUSES = [
  "NEW",
  "PENDING_REVIEW",
  "APPROVED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_PARTS",
  "COMPLETED",
  "CANCELLED",
];

export default function MaintenancePage() {
  const [requests, setRequests] = useState<MaintenanceItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [activeTab, setActiveTab] = useState<"workorders" | "costs">("workorders");
  const [costCategoryFilter, setCostCategoryFilter] = useState<string>("ALL");
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [costForm, setCostForm] = useState({
    propertyId: "",
    presetCategory: "Insurance",
    customCategory: "",
    description: "",
    amount: "",
    dueDate: new Date().toISOString().slice(0, 10),
    status: "PAID",
    referenceNumber: "",
  });
  const [costBanner, setCostBanner] = useState<string | null>(null);
  const [properties, setProperties] = useState<Array<{ id: string; name: string }>>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [contractors, setContractors] = useState<ContractorOption[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReq, setSelectedReq] = useState<MaintenanceItem | null>(null);
  const [kpiModal, setKpiModal] = useState<"open" | "urgent" | "progress" | "cost" | null>(null);
  const [dispatchStaffId, setDispatchStaffId] = useState("");
  const [dispatchContractorId, setDispatchContractorId] = useState("");
  const [dispatchNote, setDispatchNote] = useState("");
  const [dispatching, setDispatching] = useState(false);
  const [dispatchSuccess, setDispatchSuccess] = useState<string | null>(null);
  const [form, setForm] = useState({
    propertyId: "",
    title: "",
    description: "",
    category: "General",
    priority: "MEDIUM",
    estimatedCost: "",
  });

  const load = useCallback(async () => {
    const [mRes, pRes, fRes] = await Promise.all([
      fetch("/api/maintenance"),
      fetch("/api/properties"),
      fetch("/api/finance"),
    ]);
    if (mRes.ok) {
      const d = await mRes.json();
      setRequests(d.requests || []);
      setStaffList(d.staff || []);
      setContractors(d.contractors || []);
    }
    if (pRes.ok) {
      const d = await pRes.json();
      setProperties(d.properties || []);
    }
    if (fRes.ok) {
      const d = await fRes.json();
      const allTx: ExpenseItem[] = d.transactions || [];
      setExpenses(allTx.filter((t) => EXPENSE_TYPES.includes(t.type) && t.status !== "VOID"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        estimatedCost: form.estimatedCost ? Number(form.estimatedCost) : null,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ propertyId: "", title: "", description: "", category: "General", priority: "MEDIUM", estimatedCost: "" });
      load();
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch("/api/maintenance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  const openWorkOrder = (r: MaintenanceItem) => {
    setSelectedReq(r);
    setDispatchStaffId(r.assignedStaff?.id || "");
    setDispatchContractorId(r.assignedContractor?.id || "");
    setDispatchNote(r.notes || "");
    setDispatchSuccess(null);
  };

  const handleDispatch = async () => {
    if (!selectedReq) return;
    setDispatching(true);
    setDispatchSuccess(null);
    try {
      const res = await fetch("/api/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedReq.id,
          status: "ASSIGNED",
          assignedStaffId: dispatchStaffId || null,
          assignedContractorId: dispatchContractorId || null,
          notes: dispatchNote || null,
        }),
      });
      if (res.ok) {
        const staffName = staffList.find((s) => s.id === dispatchStaffId)?.fullName;
        const contractorName = contractors.find((c) => c.id === dispatchContractorId)?.companyName;
        const target = [staffName, contractorName].filter(Boolean).join(" & ") || "Maintenance Team";
        setDispatchSuccess(`Work order dispatched to ${target} and marked ASSIGNED.`);
        await load();
      }
    } finally {
      setDispatching(false);
    }
  };

  const handleCreateCost = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory =
      costForm.presetCategory === "CUSTOM"
        ? costForm.customCategory.trim() || "Other Property Cost"
        : costForm.presetCategory;
    const isMaint = finalCategory.toLowerCase().includes("maint") || finalCategory.toLowerCase().includes("repair");
    const txType = isMaint ? "MAINTENANCE_EXPENSE" : "OTHER_EXPENSE";
    const amt = Number(costForm.amount || 0);

    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: costForm.propertyId || null,
        type: txType,
        category: finalCategory,
        description: costForm.description.trim() || `${finalCategory} expense`,
        expectedAmount: amt,
        paidAmount: costForm.status === "PAID" ? amt : 0,
        dueDate: costForm.dueDate,
        paidDate: costForm.status === "PAID" ? costForm.dueDate : null,
        status: costForm.status,
        referenceNumber: costForm.referenceNumber.trim() || null,
      }),
    });
    if (res.ok) {
      setCostModalOpen(false);
      setCostForm({
        propertyId: "",
        presetCategory: "Insurance",
        customCategory: "",
        description: "",
        amount: "",
        dueDate: new Date().toISOString().slice(0, 10),
        status: "PAID",
        referenceNumber: "",
      });
      setActiveTab("costs");
      setCostBanner(`Added ${finalCategory} cost (${formatCurrency(amt)}) — synced with Finance & Portfolio NOI.`);
      setTimeout(() => setCostBanner(null), 5000);
      load();
    }
  };

  const exportCostsCsv = () => {
    const list = filteredExpenses;
    const headers = ["Date", "Property", "Cost Category", "Description", "Expected USD", "Paid USD", "Status", "Reference"];
    const lines = [
      headers.join(","),
      ...list.map((c) =>
        [
          c.dueDate.slice(0, 10),
          c.property?.name || "Portfolio-Wide",
          c.category,
          c.description,
          Number(c.expectedAmount),
          Number(c.paidAmount),
          c.status,
          c.referenceNumber || "",
        ]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dr-joe-property-costs-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const openRequests = requests.filter((r) => !["COMPLETED", "CANCELLED"].includes(r.status));
  const urgentRequests = openRequests.filter((r) => r.priority === "URGENT" || r.priority === "EMERGENCY");
  const inProgressRequests = requests.filter((r) => r.status === "IN_PROGRESS" || r.status === "ASSIGNED");
  const totalEstCost = openRequests.reduce((s, r) => s + Number(r.estimatedCost || 0), 0);

  const totalAllCosts = expenses.reduce((s, e) => s + (Number(e.paidAmount) || Number(e.expectedAmount)), 0);
  const maintenanceCosts = expenses
    .filter((e) => e.type === "MAINTENANCE_EXPENSE" || e.type === "CONTRACTOR_PAYMENT" || e.category.toLowerCase().includes("maint"))
    .reduce((s, e) => s + (Number(e.paidAmount) || Number(e.expectedAmount)), 0);
  const insuranceCosts = expenses
    .filter((e) => e.category.toLowerCase().includes("insur") || e.description.toLowerCase().includes("insur"))
    .reduce((s, e) => s + (Number(e.paidAmount) || Number(e.expectedAmount)), 0);
  const otherCosts = Math.max(0, totalAllCosts - maintenanceCosts - insuranceCosts);

  const uniqueCostCategories = Array.from(new Set(expenses.map((e) => e.category).filter(Boolean)));
  const filteredExpenses =
    costCategoryFilter === "ALL" ? expenses : expenses.filter((e) => e.category === costCategoryFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance & Property Costs"
        subtitle="Manage repair work orders, insurance, taxes, utilities, and custom property costs — synced live with Finance & NOI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportCostsCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
            >
              <Download className="h-3.5 w-3.5 text-[#064E3B]" /> Export Costs CSV
            </button>
            <button
              type="button"
              onClick={() => setCostModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100"
            >
              <Receipt className="h-3.5 w-3.5" /> Add Cost (Insurance / Other)
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Plus className="h-3.5 w-3.5" /> New Work Order
            </button>
          </div>
        }
      />

      {costBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {costBanner}
        </div>
      )}

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("workorders")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
            activeTab === "workorders"
              ? "bg-[#064E3B] text-white"
              : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
          }`}
        >
          Maintenance Work Orders ({requests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("costs")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
            activeTab === "costs"
              ? "bg-[#064E3B] text-white"
              : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
          }`}
        >
          All Property Costs — Insurance, Maintenance & Other ({expenses.length})
        </button>
      </div>

      {activeTab === "costs" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Property Costs"
              value={formatCurrency(totalAllCosts)}
              subtext={`${expenses.length} recorded cost items`}
              icon={<DollarSign className="h-4 w-4" />}
              tone="emerald"
            />
            <StatCard
              label="Maintenance Costs"
              value={formatCurrency(maintenanceCosts)}
              subtext="Repairs & contractor invoices"
              icon={<Wrench className="h-4 w-4" />}
            />
            <StatCard
              label="Insurance Costs"
              value={formatCurrency(insuranceCosts)}
              subtext="Property & landlord coverage"
              icon={<Shield className="h-4 w-4" />}
            />
            <StatCard
              label="Other Custom Costs"
              value={formatCurrency(otherCosts)}
              subtext="Taxes, utilities, HOA & custom"
              icon={<Receipt className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCostCategoryFilter("ALL")}
                className={`rounded-lg px-3 py-1 text-xs font-medium ${
                  costCategoryFilter === "ALL"
                    ? "bg-[#064E3B] text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)]"
                }`}
              >
                All Categories ({expenses.length})
              </button>
              {uniqueCostCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCostCategoryFilter(cat)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium ${
                    costCategoryFilter === cat
                      ? "bg-[#064E3B] text-white"
                      : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                <Printer className="h-3.5 w-3.5" /> Print / Save PDF
              </button>
              <a
                href="/api/finance/export?format=xlsx"
                className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Download className="h-3.5 w-3.5" /> Export Excel
              </a>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Cost Category</th>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                      No property costs recorded in this category yet. Click &ldquo;Add Cost (Insurance / Other)&rdquo; above to log one.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-[var(--linen-soft)]">
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(e.dueDate)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[var(--linen-warm)] px-2.5 py-0.5 font-semibold text-[#064E3B]">
                          {e.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium">{e.property?.name || "Portfolio-Wide"}</td>
                      <td className="px-4 py-3 text-[var(--ink-secondary)]">{e.description}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[var(--ink-primary)]">
                        {formatCurrency(Number(e.paidAmount) || Number(e.expectedAmount))}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={e.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Open Maintenance Requests"
          value={openRequests.length}
          subtext={`${requests.length} total logged work orders`}
          icon={<Wrench className="h-4 w-4" />}
          tone="emerald"
          onClick={() => setKpiModal("open")}
        />
        <StatCard
          label="Urgent / Emergency"
          value={urgentRequests.length}
          subtext="Immediate technician dispatch"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={urgentRequests.length > 0 ? "danger" : "default"}
          onClick={() => setKpiModal("urgent")}
        />
        <StatCard
          label="Assigned & In Progress"
          value={inProgressRequests.length}
          subtext="Dispatched to repairmen"
          icon={<Clock className="h-4 w-4" />}
          onClick={() => setKpiModal("progress")}
        />
        <StatCard
          label="Open Estimated Repair Cost"
          value={formatCurrency(totalEstCost)}
          subtext="Projected budget for open jobs"
          icon={<DollarSign className="h-4 w-4" />}
          onClick={() => setKpiModal("cost")}
        />
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" />}
          title="No maintenance requests"
          description="Create work orders for repairs, preventative inspections, or emergency dispatches."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">Work Order</th>
                <th className="px-4 py-3">Property</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Est. Cost</th>
                <th className="px-4 py-3">Status Workflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {requests.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => openWorkOrder(r)}
                  className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--ink-primary)]">{r.title}</div>
                    <div className="text-[var(--ink-muted)]">
                      {r.category} • {r.tenant ? `By ${r.tenant.fullName}` : "Staff Logged"} • {formatDate(r.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      {r.property.name}
                      {r.unit ? ` (Unit ${r.unit.unitNumber})` : ""}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {r.assignedStaff?.fullName || r.assignedContractor?.companyName || "Unassigned"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.priority} />
                  </td>
                  <td className="px-4 py-3 font-medium">{r.estimatedCost ? formatCurrency(r.estimatedCost) : "—"}</td>
                  <td
                    className="px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={r.status}
                        onChange={(e) => updateStatus(r.id, e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-2.5 py-1 text-xs font-medium"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => openWorkOrder(r)}
                        className="text-[11px] font-semibold text-[#064E3B] hover:underline whitespace-nowrap"
                      >
                        Details / Dispatch →
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Maintenance Request">
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Property *</label>
            <select
              required
              value={form.propertyId}
              onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="">Select Property...</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Issue Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. Leaking water heater in Unit 102"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
                <option value="EMERGENCY">Emergency</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Est. Cost ($)</label>
              <input
                type="number"
                value={form.estimatedCost}
                onChange={(e) => setForm({ ...form, estimatedCost: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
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
              Create Work Order
            </button>
          </div>
        </form>
      </Modal>

      {/* Maintenance KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "open"
            ? `Open Maintenance Requests (${openRequests.length})`
            : kpiModal === "urgent"
              ? `Urgent & Emergency Requests (${urgentRequests.length})`
              : kpiModal === "progress"
                ? `Assigned & In-Progress Repairs (${inProgressRequests.length})`
                : "Estimated Repair Cost Breakdown"
        }
        size="lg"
      >
        <div className="space-y-2.5 text-xs">
          {(kpiModal === "urgent"
            ? urgentRequests
            : kpiModal === "progress"
              ? inProgressRequests
              : openRequests
          ).map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => {
                setKpiModal(null);
                openWorkOrder(r);
              }}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-left hover:border-[#064E3B]"
            >
              <div>
                <div className="font-semibold text-[var(--ink-primary)]">{r.title}</div>
                <div className="text-[var(--ink-muted)]">
                  {r.property.name}{r.unit ? ` Unit ${r.unit.unitNumber}` : ""} • {r.tenant ? r.tenant.fullName : "Staff Logged"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {r.estimatedCost && <span className="font-semibold">{formatCurrency(r.estimatedCost)}</span>}
                <StatusBadge status={r.priority} />
                <StatusBadge status={r.status} />
              </div>
            </button>
          ))}
        </div>
      </Modal>

      {/* Full Maintenance Work Order Detail & Repairman Dispatch Modal */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={selectedReq ? `Work Order: ${selectedReq.title}` : "Work Order Details"}
        size="xl"
      >
        {selectedReq && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={selectedReq.priority} />
                  <StatusBadge status={selectedReq.status} />
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium border border-[var(--border-subtle)]">
                    {selectedReq.category}
                  </span>
                </div>
                <div className="text-[var(--ink-muted)]">
                  Reported on {new Date(selectedReq.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-[var(--ink-muted)]">Estimated Cost</div>
                <div className="text-lg font-bold text-[var(--ink-primary)]">
                  {selectedReq.estimatedCost ? formatCurrency(selectedReq.estimatedCost) : "Pending Quote"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <User className="h-3.5 w-3.5 text-[#064E3B]" /> Reported By (Tenant)
                </div>
                <div><strong>Name:</strong> {selectedReq.tenant?.fullName || "Property Manager / Inspection"}</div>
                <div><strong>Phone:</strong> {selectedReq.tenant?.phone || "On file at office"}</div>
                <div><strong>Email:</strong> {selectedReq.tenant?.email || "—"}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <Building2 className="h-3.5 w-3.5 text-[#064E3B]" /> Property & Location
                </div>
                <div><strong>Property:</strong> {selectedReq.property.name}</div>
                <div><strong>Unit:</strong> {selectedReq.unit ? `Unit ${selectedReq.unit.unitNumber}` : "Common Area / Building"}</div>
                {selectedReq.property.addressLine1 && (
                  <div className="text-[var(--ink-muted)]">{selectedReq.property.addressLine1}</div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
              <div className="mb-1 font-semibold text-[var(--ink-primary)]">Full Complaint & Issue Description</div>
              <p className="leading-relaxed text-[var(--ink-secondary)]">{selectedReq.description}</p>
            </div>

            {/* Dispatch to Maintenance Repairman Panel */}
            <div className="rounded-xl border border-emerald-900/20 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
                <Send className="h-4 w-4 text-[#064E3B]" />
                Send Work Order to Maintenance Repairman
              </div>

              {dispatchSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-medium text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  {dispatchSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-emerald-950">
                    Internal Repairman / Staff Technician
                  </label>
                  <select
                    value={dispatchStaffId}
                    onChange={(e) => setDispatchStaffId(e.target.value)}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select Staff Technician...</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.jobTitle || s.role?.name || "Staff"})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-emerald-950">
                    External Contractor (Optional)
                  </label>
                  <select
                    value={dispatchContractorId}
                    onChange={(e) => setDispatchContractorId(e.target.value)}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select Contractor...</option>
                    {contractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.specialty})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-emerald-950">
                  Repair Instructions / Dispatch Notes
                </label>
                <textarea
                  rows={2}
                  value={dispatchNote}
                  onChange={(e) => setDispatchNote(e.target.value)}
                  placeholder="Add entry instructions, tenant contact notes, or parts approval..."
                  className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedReq(null)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-white px-4 py-2 font-medium"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={dispatching || (!dispatchStaffId && !dispatchContractorId)}
                  onClick={handleDispatch}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {dispatching ? "Dispatching..." : "Send to Maintenance Repairman"}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Property Cost (Insurance / Maintenance / Custom) Modal */}
      <Modal
        open={costModalOpen}
        onClose={() => setCostModalOpen(false)}
        title="Add Property Cost (Insurance, Maintenance, or Custom)"
      >
        <form onSubmit={handleCreateCost} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Cost Category *</label>
              <select
                value={costForm.presetCategory}
                onChange={(e) => setCostForm({ ...costForm, presetCategory: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                {PRESET_COST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "CUSTOM" ? "+ Custom Cost Type (Enter Name)" : cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Property (Optional)</label>
              <select
                value={costForm.propertyId}
                onChange={(e) => setCostForm({ ...costForm, propertyId: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="">Portfolio-Wide / General</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {costForm.presetCategory === "CUSTOM" && (
            <div>
              <label className="mb-1 block text-xs font-medium">Custom Cost Name *</label>
              <input
                required
                value={costForm.customCategory}
                onChange={(e) => setCostForm({ ...costForm, customCategory: e.target.value })}
                placeholder="e.g. Snow Removal, Trash Pickup, Security System..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">Description / Vendor *</label>
            <input
              required
              value={costForm.description}
              onChange={(e) => setCostForm({ ...costForm, description: e.target.value })}
              placeholder="e.g. Annual Landlord Insurance Policy — State Farm"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Amount ($) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                value={costForm.amount}
                onChange={(e) => setCostForm({ ...costForm, amount: e.target.value })}
                placeholder="1250.00"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Date *</label>
              <input
                required
                type="date"
                value={costForm.dueDate}
                onChange={(e) => setCostForm({ ...costForm, dueDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Payment Status</label>
              <select
                value={costForm.status}
                onChange={(e) => setCostForm({ ...costForm, status: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
                <option value="OVERDUE">Overdue</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Invoice / Policy Reference</label>
            <input
              value={costForm.referenceNumber}
              onChange={(e) => setCostForm({ ...costForm, referenceNumber: e.target.value })}
              placeholder="e.g. POL-2026-8841"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCostModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B4B]"
            >
              <Receipt className="h-3.5 w-3.5" /> Save & Link to Finance
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
