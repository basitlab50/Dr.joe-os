"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ShieldCheck, Plus, Building, ClipboardCheck } from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";

interface Section8Record {
  id: string;
  voucherNumber: string;
  hapAmount: string;
  tenantPortion: string;
  contractStartDate?: string;
  contractEndDate?: string;
  annualRecertificationDate: string;
  rentReasonablenessStatus: string;
  status: string;
  notes?: string | null;
  tenant: { id?: string; fullName: string; phone?: string | null; email?: string | null };
  housingAuthority: { name: string; contactName?: string | null; email?: string | null; phone?: string | null };
  lease: { property: { name: string }; unit: { unitNumber: string }; monthlyRent?: string };
  inspections?: Array<{ id: string; scheduledDate: string; inspectorName: string | null; result: string; notes?: string | null }>;
  paymentSummary?: {
    govPaidLatest: boolean;
    govLatestStatus: string;
    govLatestDate: string | null;
    hapPaidTotal: number;
    hapBalanceDue: number;
    tenantBalanceDue: number;
    totalBalanceDue: number;
    nextPaymentDate: string;
    recentPayments: Array<{
      id: string;
      type: string;
      description: string;
      expectedAmount: string;
      paidAmount: string;
      dueDate: string;
      paidDate: string | null;
      status: string;
    }>;
  };
}

interface Section8Data {
  records: Section8Record[];
  authorities: Array<{
    id: string;
    name: string;
    contactName: string | null;
    email: string | null;
    phone: string | null;
    address?: string | null;
    portalUrl?: string | null;
  }>;
  inspections: Array<{
    id: string;
    scheduledDate: string;
    inspectorName: string | null;
    result: string;
    notes?: string | null;
    property: { name: string };
    unit: { unitNumber: string } | null;
    section8Record: { tenant: { fullName: string } };
  }>;
  summary: {
    activeVouchers: number;
    monthlyExpectedHap: number;
    monthlyTenantPortion: number;
    totalReceivedHap: number;
    outstandingHap: number;
    pendingInspections: number;
  };
}

export default function Section8Page() {
  const [data, setData] = useState<Section8Data | null>(null);
  const [authModal, setAuthModal] = useState(false);
  const [kpiModal, setKpiModal] = useState<"vouchers" | "expected" | "received" | "inspections" | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<Section8Record | null>(null);
  const [selectedInspection, setSelectedInspection] = useState<Section8Data["inspections"][number] | null>(null);
  const [selectedAuthority, setSelectedAuthority] = useState<Section8Data["authorities"][number] | null>(null);
  const [authForm, setAuthForm] = useState({ name: "", contactName: "", email: "", phone: "" });

  const load = useCallback(async () => {
    const res = await fetch("/api/section8");
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addAuthority = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/section8", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "authority", ...authForm }),
    });
    if (res.ok) {
      setAuthModal(false);
      setAuthForm({ name: "", contactName: "", email: "", phone: "" });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Section 8 (HCV) Management Center"
        subtitle="Track Housing Assistance Payments (HAP), tenant contributions, PHA contracts, inspections, and annual recertifications."
        actions={
          <button
            type="button"
            onClick={() => setAuthModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Housing Authority
          </button>
        }
      />

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Active HCV Vouchers"
              value={data.summary.activeVouchers}
              subtext={`${data.authorities.length} housing authorities`}
              icon={<ShieldCheck className="h-4 w-4" />}
              tone="emerald"
              onClick={() => setKpiModal("vouchers")}
            />
            <StatCard
              label="Monthly Expected HAP"
              value={formatCurrency(data.summary.monthlyExpectedHap)}
              subtext={`Tenant share: ${formatCurrency(data.summary.monthlyTenantPortion)}/mo`}
              icon={<Building className="h-4 w-4" />}
              onClick={() => setKpiModal("expected")}
            />
            <StatCard
              label="HAP Received vs. Outstanding"
              value={formatCurrency(data.summary.totalReceivedHap)}
              subtext={`Outstanding HAP: ${formatCurrency(data.summary.outstandingHap)}`}
              tone={data.summary.outstandingHap > 0 ? "amber" : "default"}
              onClick={() => setKpiModal("received")}
            />
            <StatCard
              label="Pending Inspections"
              value={data.summary.pendingInspections}
              subtext="HQS / NSPIRE scheduled"
              icon={<ClipboardCheck className="h-4 w-4" />}
              onClick={() => setKpiModal("inspections")}
            />
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
            <h3 className="mb-3 text-sm font-semibold">Active Section 8 Voucher Contracts</h3>
            {data.records.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                No Section 8 voucher contracts recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                    <tr>
                      <th className="py-2 pr-4">Tenant / Voucher #</th>
                      <th className="py-2 pr-4">Property & Unit</th>
                      <th className="py-2 pr-4">Housing Authority</th>
                      <th className="py-2 pr-4">HAP / Tenant Share</th>
                      <th className="py-2 pr-4">Recertification</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.records.map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedRecord(r)}
                        className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                      >
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold text-[var(--ink-primary)]">{r.tenant.fullName}</div>
                          <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {r.voucherNumber}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4">
                          {r.lease.property.name} — Unit {r.lease.unit.unitNumber}
                        </td>
                        <td className="py-2.5 pr-4">{r.housingAuthority.name}</td>
                        <td className="py-2.5 pr-4">
                          <span className="font-semibold text-emerald-700">
                            {formatCurrency(r.hapAmount)}
                          </span>{" "}
                          / {formatCurrency(r.tenantPortion)}
                        </td>
                        <td className="py-2.5 pr-4">{formatDate(r.annualRecertificationDate)}</td>
                        <td className="py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge status={r.status} />
                            <span className="text-[11px] font-semibold text-[#064E3B]">Details →</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
              <h3 className="mb-3 text-sm font-semibold">Housing Inspections</h3>
              {data.inspections.length === 0 ? (
                <p className="py-4 text-xs text-[var(--ink-muted)]">No inspections scheduled.</p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] text-xs">
                  {data.inspections.map((i) => (
                    <button
                      type="button"
                      key={i.id}
                      onClick={() => setSelectedInspection(i)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[var(--linen-soft)]"
                    >
                      <div>
                        <div className="font-medium">
                          {i.property.name}
                          {i.unit ? ` Unit ${i.unit.unitNumber}` : ""} — {i.section8Record.tenant.fullName}
                        </div>
                        <div className="text-[var(--ink-muted)]">
                          {formatDate(i.scheduledDate)} • {i.inspectorName || "Inspector TBD"}
                        </div>
                      </div>
                      <StatusBadge status={i.result} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
              <h3 className="mb-3 text-sm font-semibold">Housing Authorities Directory</h3>
              {data.authorities.length === 0 ? (
                <p className="py-4 text-xs text-[var(--ink-muted)]">No housing authorities added.</p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] text-xs">
                  {data.authorities.map((a) => (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => setSelectedAuthority(a)}
                      className="w-full rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[var(--linen-soft)]"
                    >
                      <div className="font-semibold">{a.name}</div>
                      <div className="text-[var(--ink-muted)]">
                        {a.contactName || "General Desk"} • {a.email || "No email"} • {a.phone || "No phone"}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Modal open={authModal} onClose={() => setAuthModal(false)} title="Add Housing Authority (PHA)">
        <form onSubmit={addAuthority} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Authority Name *</label>
            <input
              required
              value={authForm.name}
              onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. Atlanta Housing Authority"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Contact Name</label>
              <input
                value={authForm.contactName}
                onChange={(e) => setAuthForm({ ...authForm, contactName: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                value={authForm.phone}
                onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAuthModal(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Save Authority
            </button>
          </div>
        </form>
      </Modal>

      {/* Section 8 KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "vouchers"
            ? "Active HCV Vouchers Breakdown"
            : kpiModal === "expected"
              ? "Monthly Expected HAP vs. Tenant Share"
              : kpiModal === "received"
                ? "Government HAP Received vs. Outstanding"
                : "Pending HUD / NSPIRE Inspections"
        }
        size="lg"
      >
        {data && (
          <div className="space-y-3 text-xs">
            {kpiModal === "inspections" ? (
              data.inspections.map((i) => (
                <div key={i.id} className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                  <div>
                    <div className="font-semibold">{i.property.name}{i.unit ? ` Unit ${i.unit.unitNumber}` : ""} — {i.section8Record.tenant.fullName}</div>
                    <div className="text-[var(--ink-muted)]">{formatDate(i.scheduledDate)} • {i.inspectorName || "Inspector TBD"}</div>
                  </div>
                  <StatusBadge status={i.result} />
                </div>
              ))
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <div className="text-[var(--ink-muted)]">Monthly Expected HAP</div>
                    <div className="mt-1 text-base font-bold text-emerald-900">{formatCurrency(data.summary.monthlyExpectedHap)}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                    <div className="text-[var(--ink-muted)]">HAP Received (Total)</div>
                    <div className="mt-1 text-base font-bold text-[#064E3B]">{formatCurrency(data.summary.totalReceivedHap)}</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <div className="text-[var(--ink-muted)]">Outstanding HAP</div>
                    <div className="mt-1 text-base font-bold text-amber-900">{formatCurrency(data.summary.outstandingHap)}</div>
                  </div>
                </div>
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] p-3">
                  {data.records.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => {
                        setKpiModal(null);
                        setSelectedRecord(r);
                      }}
                      className="flex w-full items-center justify-between py-2 text-left hover:text-[#064E3B]"
                    >
                      <div>
                        <div className="font-semibold">{r.tenant.fullName} ({r.voucherNumber})</div>
                        <div className="text-[var(--ink-muted)]">{r.housingAuthority.name} • {r.lease.property.name} Unit {r.lease.unit.unitNumber}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-emerald-700">HAP {formatCurrency(r.hapAmount)}</div>
                        <div className="text-[var(--ink-muted)]">Tenant {formatCurrency(r.tenantPortion)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Full Section 8 Voucher Contract Dossier Modal */}
      <Modal
        open={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        title={selectedRecord ? `Section 8 Contract: ${selectedRecord.tenant.fullName}` : "Contract Details"}
        size="xl"
      >
        {selectedRecord && (() => {
          const ps = selectedRecord.paymentSummary;
          const totalRent = Number(selectedRecord.hapAmount) + Number(selectedRecord.tenantPortion);
          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/20 bg-emerald-50/80 p-4">
                <div>
                  <div className="text-base font-bold text-emerald-950">{selectedRecord.tenant.fullName}</div>
                  <div className="font-mono text-[11px] text-emerald-800">Voucher: {selectedRecord.voucherNumber}</div>
                  <div className="mt-1 text-emerald-900">
                    {selectedRecord.lease.property.name} — Unit {selectedRecord.lease.unit.unitNumber} • {selectedRecord.housingAuthority.name}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={selectedRecord.status} />
                  <span className="text-[11px] font-medium text-emerald-900">
                    Rent Reasonableness: <strong>{selectedRecord.rentReasonablenessStatus}</strong>
                  </span>
                </div>
              </div>

              {/* Payment Status & Government Disbursement Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                  <div className="text-[var(--ink-muted)]">Government HAP / mo</div>
                  <div className="mt-1 text-base font-bold text-emerald-700">{formatCurrency(selectedRecord.hapAmount)}</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Total Rent: {formatCurrency(totalRent)}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                  <div className="text-[var(--ink-muted)]">Gov. Payment Status</div>
                  <div className="mt-1">
                    <StatusBadge status={ps?.govPaidLatest ? "PAID" : (ps?.govLatestStatus || "SCHEDULED")} />
                  </div>
                  <div className="mt-1 text-[10px] text-[var(--ink-muted)]">
                    {ps?.govLatestDate ? `Last: ${formatDate(ps.govLatestDate)}` : "Direct PHA ACH"}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${(ps?.totalBalanceDue || 0) > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
                  <div className="text-[var(--ink-muted)]">Balance Due</div>
                  <div className={`mt-1 text-base font-bold ${(ps?.totalBalanceDue || 0) > 0 ? "text-amber-900" : "text-emerald-800"}`}>
                    {formatCurrency(ps?.totalBalanceDue || 0)}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    HAP: {formatCurrency(ps?.hapBalanceDue || 0)} • Tenant: {formatCurrency(ps?.tenantBalanceDue || 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                  <div className="text-[var(--ink-muted)]">Next Payment Date</div>
                  <div className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                    {ps?.nextPaymentDate ? formatDate(ps.nextPaymentDate) : "1st of Next Month"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">PHA Auto-Disbursement</div>
                </div>
              </div>

              {/* Contract & PHA Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-1">
                  <div className="font-semibold text-[var(--ink-primary)]">Tenant & Contract Dates</div>
                  <div><strong>Phone:</strong> {selectedRecord.tenant.phone || "Not on file"}</div>
                  <div><strong>Email:</strong> {selectedRecord.tenant.email || "Not on file"}</div>
                  <div><strong>Tenant Monthly Share:</strong> {formatCurrency(selectedRecord.tenantPortion)}</div>
                  <div><strong>Annual Recertification:</strong> {formatDate(selectedRecord.annualRecertificationDate)}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-1">
                  <div className="font-semibold text-[var(--ink-primary)]">Public Housing Authority (PHA)</div>
                  <div><strong>Agency:</strong> {selectedRecord.housingAuthority.name}</div>
                  <div><strong>Caseworker / Desk:</strong> {selectedRecord.housingAuthority.contactName || "General Desk"}</div>
                  <div><strong>Phone:</strong> {selectedRecord.housingAuthority.phone || "—"}</div>
                  <div><strong>Email:</strong> {selectedRecord.housingAuthority.email || "—"}</div>
                </div>
              </div>

              {/* Payment History */}
              <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                <div className="mb-2 font-semibold text-[var(--ink-primary)]">Government HAP & Tenant Payment History</div>
                {!ps || ps.recentPayments.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No disbursement records logged yet for this contract.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {ps.recentPayments.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-medium">{tx.description}</div>
                          <div className="text-[var(--ink-muted)]">
                            {tx.type.replace(/_/g, " ")} • Due {formatDate(tx.dueDate)}{tx.paidDate ? ` • Paid ${formatDate(tx.paidDate)}` : ""}
                          </div>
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

              {/* Linked Inspections */}
              {selectedRecord.inspections && selectedRecord.inspections.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="mb-2 font-semibold text-[var(--ink-primary)]">HUD / NSPIRE Inspections</div>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {selectedRecord.inspections.map((ins) => (
                      <div key={ins.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-medium">{formatDate(ins.scheduledDate)} • {ins.inspectorName || "Inspector TBD"}</div>
                          {ins.notes && <div className="text-[var(--ink-muted)]">{ins.notes}</div>}
                        </div>
                        <StatusBadge status={ins.result} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Inspection Detail Modal */}
      <Modal
        open={Boolean(selectedInspection)}
        onClose={() => setSelectedInspection(null)}
        title="HUD / NSPIRE Inspection Details"
      >
        {selectedInspection && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div><div className="text-[var(--ink-muted)]">Property & Unit</div><div className="font-semibold">{selectedInspection.property.name}{selectedInspection.unit ? ` Unit ${selectedInspection.unit.unitNumber}` : ""}</div></div>
              <div><div className="text-[var(--ink-muted)]">Tenant</div><div className="font-semibold">{selectedInspection.section8Record.tenant.fullName}</div></div>
              <div><div className="text-[var(--ink-muted)]">Scheduled Date</div><div className="font-semibold">{formatDate(selectedInspection.scheduledDate)}</div></div>
              <div><div className="text-[var(--ink-muted)]">Inspector</div><div className="font-semibold">{selectedInspection.inspectorName || "Inspector TBD"}</div></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[var(--ink-muted)]">Inspection Status:</span>
              <StatusBadge status={selectedInspection.result} />
            </div>
            {selectedInspection.notes && (
              <div className="rounded-xl border border-[var(--border-subtle)] p-3 text-[var(--ink-secondary)]">{selectedInspection.notes}</div>
            )}
          </div>
        )}
      </Modal>

      {/* Housing Authority Detail Modal */}
      <Modal
        open={Boolean(selectedAuthority)}
        onClose={() => setSelectedAuthority(null)}
        title={selectedAuthority ? selectedAuthority.name : "Housing Authority"}
      >
        {selectedAuthority && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div><div className="text-[var(--ink-muted)]">Primary Contact</div><div className="font-semibold">{selectedAuthority.contactName || "General Desk"}</div></div>
              <div><div className="text-[var(--ink-muted)]">Phone</div><div className="font-semibold">{selectedAuthority.phone || "Not listed"}</div></div>
              <div><div className="text-[var(--ink-muted)]">Email</div><div className="font-semibold">{selectedAuthority.email || "Not listed"}</div></div>
              <div><div className="text-[var(--ink-muted)]">Office Address</div><div className="font-semibold">{selectedAuthority.address || "Main PHA Office"}</div></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
