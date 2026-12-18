"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Landmark, Plus, Download, CheckCircle2 } from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";

interface FinanceData {
  transactions: Array<{
    id: string;
    type: string;
    category: string;
    description: string;
    expectedAmount: string;
    paidAmount: string;
    dueDate: string;
    paidDate: string | null;
    status: string;
    property: { name: string } | null;
    tenant: { fullName: string } | null;
  }>;
  summary: {
    totalIncome: number;
    section8Income: number;
    tenantIncome: number;
    totalExpenses: number;
    maintenanceExpenses: number;
    netOperatingIncome: number;
    outstandingBalance: number;
  };
}

export default function FinancePage() {
  const [data, setData] = useState<FinanceData | null>(null);
  const [properties, setProperties] = useState<Array<{ id: string; name: string }>>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<FinanceData["transactions"][number] | null>(null);
  const [kpiModal, setKpiModal] = useState<"noi" | "income" | "expenses" | "outstanding" | null>(null);
  const [ledgerMonth, setLedgerMonth] = useState(new Date().toISOString().slice(0, 7));
  const [generatingLedger, setGeneratingLedger] = useState(false);
  const [ledgerBanner, setLedgerBanner] = useState<string | null>(null);
  const [form, setForm] = useState({
    propertyId: "",
    type: "RENT_PAYMENT",
    category: "Monthly Rent",
    description: "",
    expectedAmount: "",
    paidAmount: "",
    dueDate: new Date().toISOString().slice(0, 10),
    status: "PAID",
  });

  const load = useCallback(async () => {
    const [fRes, pRes] = await Promise.all([fetch("/api/finance"), fetch("/api/properties")]);
    if (fRes.ok) setData(await fRes.json());
    if (pRes.ok) {
      const d = await pRes.json();
      setProperties(d.properties || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        propertyId: form.propertyId || null,
        expectedAmount: Number(form.expectedAmount || 0),
        paidAmount: Number(form.paidAmount || (form.status === "PAID" ? form.expectedAmount : 0)),
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ ...form, description: "", expectedAmount: "", paidAmount: "" });
      load();
    }
  };

  const markPaid = async (id: string, expectedAmount: string) => {
    await fetch("/api/finance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "PAID", paidAmount: Number(expectedAmount) }),
    });
    load();
  };

  const generateMonthlyLedger = async () => {
    setGeneratingLedger(true);
    setLedgerBanner(null);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "generate_monthly_ledger", month: ledgerMonth }),
      });
      if (res.ok) {
        const d = await res.json();
        setLedgerBanner(
          d.createdCount > 0
            ? `Generated ${d.createdCount} new ${d.monthLabel} ledger entries (automatically splitting Section 8 HAP & Tenant Portions).`
            : `${d.monthLabel} rent ledger is already up to date across all ${d.activeLeases} active leases.`
        );
        load();
      }
    } finally {
      setGeneratingLedger(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management Center"
        subtitle="Track rental income, Section 8 HAP disbursements, tenant portions, operating expenses, late fees, and NOI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={ledgerMonth}
              onChange={(e) => setLedgerMonth(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
              title="Month for Rent Ledger"
            />
            <button
              type="button"
              disabled={generatingLedger}
              onClick={generateMonthlyLedger}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100 disabled:opacity-50"
            >
              {generatingLedger ? "Generating..." : "Generate Monthly Ledger"}
            </button>
            <a
              href="/api/finance/export?format=csv"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <a
              href="/api/finance/export?format=xlsx"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <Download className="h-3.5 w-3.5" /> Excel
            </a>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Plus className="h-3.5 w-3.5" /> Record Income / Expense
            </button>
          </div>
        }
      />

      {ledgerBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {ledgerBanner}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Net Operating Income"
              value={formatCurrency(data.summary.netOperatingIncome)}
              subtext="Verified ledger total"
              icon={<Landmark className="h-4 w-4" />}
              tone="emerald"
              onClick={() => setKpiModal("noi")}
            />
            <StatCard
              label="Total Collected Income"
              value={formatCurrency(data.summary.totalIncome)}
              subtext={`HAP: ${formatCurrency(data.summary.section8Income)} • Tenant: ${formatCurrency(data.summary.tenantIncome)}`}
              onClick={() => setKpiModal("income")}
            />
            <StatCard
              label="Operating Expenses"
              value={formatCurrency(data.summary.totalExpenses)}
              subtext={`Maintenance: ${formatCurrency(data.summary.maintenanceExpenses)}`}
              onClick={() => setKpiModal("expenses")}
            />
            <StatCard
              label="Outstanding Balances"
              value={formatCurrency(data.summary.outstandingBalance)}
              subtext="Pending & overdue rent"
              tone={data.summary.outstandingBalance > 0 ? "amber" : "default"}
              onClick={() => setKpiModal("outstanding")}
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description & Type</th>
                  <th className="px-4 py-3">Property / Tenant</th>
                  <th className="px-4 py-3">Expected</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(tx.dueDate)}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--ink-primary)]">{tx.description}</div>
                      <div className="text-[var(--ink-muted)]">{tx.type.replace(/_/g, " ")}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{tx.property?.name || "Portfolio General"}</div>
                      <div className="text-[var(--ink-muted)]">{tx.tenant?.fullName || "—"}</div>
                    </td>
                    <td className="px-4 py-3">{formatCurrency(tx.expectedAmount)}</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(tx.paidAmount)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          className="text-[11px] font-semibold text-[#064E3B] hover:underline"
                        >
                          Details →
                        </button>
                        {tx.status !== "PAID" && tx.status !== "VOID" && (
                          <button
                            type="button"
                            onClick={() => markPaid(tx.id, tx.expectedAmount)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Financial Transaction">
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Transaction Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="RENT_PAYMENT">Rent Payment</option>
                <option value="SECTION8_HAP">Section 8 HAP</option>
                <option value="TENANT_CONTRIBUTION">Tenant Contribution</option>
                <option value="SECURITY_DEPOSIT">Security Deposit</option>
                <option value="MAINTENANCE_EXPENSE">Maintenance Expense</option>
                <option value="CONTRACTOR_PAYMENT">Contractor Payment</option>
                <option value="ADMIN_EXPENSE">Admin Expense</option>
                <option value="OTHER_INCOME">Other Income</option>
                <option value="OTHER_EXPENSE">Other Expense</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Property</label>
              <select
                value={form.propertyId}
                onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="">General Portfolio</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Description *</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. November Rent Payment — Unit 101"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Expected ($) *</label>
              <input
                required
                type="number"
                step="0.01"
                value={form.expectedAmount}
                onChange={(e) => setForm({ ...form, expectedAmount: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date *</label>
              <input
                required
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
                <option value="PARTIAL">Partial</option>
                <option value="OVERDUE">Overdue</option>
              </select>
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
              Save Transaction
            </button>
          </div>
        </form>
      </Modal>

      {/* Finance KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "noi"
            ? "Net Operating Income (NOI) Breakdown"
            : kpiModal === "income"
              ? "Collected Income Breakdown"
              : kpiModal === "expenses"
                ? "Operating & Maintenance Expenses"
                : "Outstanding Balances & Pending Rent"
        }
        size="lg"
      >
        {data && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="text-[var(--ink-muted)]">Collected Income</div>
                <div className="mt-1 text-base font-bold text-emerald-900">{formatCurrency(data.summary.totalIncome)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[var(--ink-muted)]">Operating Expenses</div>
                <div className="mt-1 text-base font-bold">{formatCurrency(data.summary.totalExpenses)}</div>
              </div>
              <div className="rounded-xl border border-emerald-900/20 bg-[#064E3B] p-3 text-white">
                <div className="text-emerald-200">Net Operating Income</div>
                <div className="mt-1 text-base font-bold">{formatCurrency(data.summary.netOperatingIncome)}</div>
              </div>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] p-3">
              {data.transactions
                .filter((tx) => {
                  if (kpiModal === "income") {
                    return ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"].includes(tx.type);
                  }
                  if (kpiModal === "expenses") {
                    return ["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"].includes(tx.type);
                  }
                  if (kpiModal === "outstanding") {
                    return ["PENDING", "PARTIAL", "OVERDUE"].includes(tx.status);
                  }
                  return true;
                })
                .slice(0, 12)
                .map((tx) => (
                  <button
                    type="button"
                    key={tx.id}
                    onClick={() => {
                      setKpiModal(null);
                      setSelectedTx(tx);
                    }}
                    className="flex w-full items-center justify-between py-2 text-left hover:text-[#064E3B]"
                  >
                    <div>
                      <div className="font-semibold">{tx.description}</div>
                      <div className="text-[var(--ink-muted)]">
                        {tx.property?.name || "Portfolio General"} • {formatDate(tx.dueDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{formatCurrency(tx.paidAmount || tx.expectedAmount)}</span>
                      <StatusBadge status={tx.status} />
                    </div>
                  </button>
                ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Financial Transaction Detail Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? selectedTx.description : "Transaction Details"}
        size="lg"
      >
        {selectedTx && (() => {
          const remaining = Math.max(0, Number(selectedTx.expectedAmount) - Number(selectedTx.paidAmount));
          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
                <div>
                  <div className="text-sm font-bold text-[var(--ink-primary)]">{selectedTx.description}</div>
                  <div className="mt-0.5 text-[var(--ink-muted)]">
                    {selectedTx.type.replace(/_/g, " ")} • Category: {selectedTx.category}
                  </div>
                </div>
                <StatusBadge status={selectedTx.status} />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--ink-muted)]">Expected Amount</div>
                  <div className="mt-1 text-base font-bold">{formatCurrency(selectedTx.expectedAmount)}</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-[var(--ink-muted)]">Paid Amount</div>
                  <div className="mt-1 text-base font-bold text-emerald-900">{formatCurrency(selectedTx.paidAmount)}</div>
                </div>
                <div className={`rounded-xl border p-3 ${remaining > 0 ? "border-amber-200 bg-amber-50" : "border-[var(--border-subtle)] bg-[var(--linen-soft)]"}`}>
                  <div className="text-[var(--ink-muted)]">Remaining Balance</div>
                  <div className={`mt-1 text-base font-bold ${remaining > 0 ? "text-amber-900" : "text-emerald-800"}`}>
                    {formatCurrency(remaining)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div><div className="text-[var(--ink-muted)]">Property</div><div className="font-semibold">{selectedTx.property?.name || "Portfolio General"}</div></div>
                <div><div className="text-[var(--ink-muted)]">Tenant / Payee</div><div className="font-semibold">{selectedTx.tenant?.fullName || "Vendor / Escrow"}</div></div>
                <div><div className="text-[var(--ink-muted)]">Due Date</div><div className="font-semibold">{formatDate(selectedTx.dueDate)}</div></div>
                <div><div className="text-[var(--ink-muted)]">Paid Date</div><div className="font-semibold">{selectedTx.paidDate ? formatDate(selectedTx.paidDate) : "Not settled yet"}</div></div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 font-medium"
                >
                  Close
                </button>
                {selectedTx.status !== "PAID" && selectedTx.status !== "VOID" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markPaid(selectedTx.id, selectedTx.expectedAmount);
                      setSelectedTx(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 font-semibold text-white hover:bg-[#056B4B]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Paid
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
