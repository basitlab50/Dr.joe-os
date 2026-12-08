"use client";

import React, { useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Eye,
  Printer,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Search,
} from "lucide-react";
import { PageHeader, Modal, StatusBadge } from "@/components/ui/Primitives";
import { formatCurrency } from "@/lib/format";

interface ReportRow {
  Date: string;
  PaidDate: string;
  Type: string;
  Category: string;
  Description: string;
  Property: string;
  Unit: string;
  Tenant: string;
  ExpectedUSD: number;
  PaidUSD: number;
  Status: string;
  Reference: string;
}

interface ReportPreviewPayload {
  generatedAt: string;
  summary: {
    transactionCount: number;
    totalExpected: number;
    totalCollected: number;
    totalExpenses: number;
    netOperatingIncome: number;
    collectionRate: number;
  };
  rows: ReportRow[];
}

interface ReportConfig {
  id: string;
  title: string;
  description: string;
  href: string;
  formatLabel: string;
  filterKind: "ALL" | "SECTION8" | "OVERDUE";
  icon: React.ComponentType<{ className?: string }>;
}

const REPORTS: ReportConfig[] = [
  {
    id: "ledger-csv",
    title: "Financial Ledger & NOI Statement (CSV)",
    description:
      "Verified rental income, Section 8 HAP disbursements, tenant contributions, and operating expenses.",
    href: "/api/finance/export?format=csv",
    formatLabel: "CSV",
    filterKind: "ALL",
    icon: FileText,
  },
  {
    id: "ledger-xlsx",
    title: "Financial Ledger & NOI Workbook (Excel .xlsx)",
    description:
      "Formatted Microsoft Excel workbook ready for CPA review and investor distribution.",
    href: "/api/finance/export?format=xlsx",
    formatLabel: "Excel .xlsx",
    filterKind: "ALL",
    icon: FileSpreadsheet,
  },
  {
    id: "section8-hap",
    title: "Section 8 HAP Disbursement & Voucher Report",
    description:
      "Focused breakdown of Housing Choice Voucher HAP payments, housing authority remittances, and compliance status.",
    href: "/api/finance/export?format=csv",
    formatLabel: "CSV",
    filterKind: "SECTION8",
    icon: ShieldCheck,
  },
  {
    id: "overdue-rent",
    title: "Pending & Overdue Collections Report",
    description:
      "Actionable list of pending, partial, and overdue rent items for rapid accounting follow-up.",
    href: "/api/finance/export?format=csv",
    formatLabel: "CSV",
    filterKind: "OVERDUE",
    icon: AlertCircle,
  },
];

export default function ReportsPage() {
  const [previewReport, setPreviewReport] = useState<ReportConfig | null>(null);
  const [previewData, setPreviewData] = useState<ReportPreviewPayload | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [search, setSearch] = useState("");

  const openPreview = async (report: ReportConfig) => {
    setPreviewReport(report);
    setSearch("");
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/finance/export?format=json");
      if (res.ok) {
        const json: ReportPreviewPayload = await res.json();
        setPreviewData(json);
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const getFilteredRows = (): ReportRow[] => {
    if (!previewData || !previewReport) return [];
    let list = previewData.rows;
    if (previewReport.filterKind === "SECTION8") {
      list = list.filter(
        (r) =>
          r.Type.toUpperCase().includes("SECTION") ||
          r.Type.toUpperCase().includes("HAP") ||
          r.Category.toUpperCase().includes("SECTION") ||
          r.Description.toUpperCase().includes("HAP") ||
          r.Description.toUpperCase().includes("VOUCHER")
      );
      if (list.length === 0) list = previewData.rows;
    } else if (previewReport.filterKind === "OVERDUE") {
      list = list.filter((r) => ["OVERDUE", "PENDING", "PARTIAL"].includes(r.Status.toUpperCase()));
    }

    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.Description.toLowerCase().includes(q) ||
        r.Property.toLowerCase().includes(q) ||
        r.Tenant.toLowerCase().includes(q) ||
        r.Category.toLowerCase().includes(q) ||
        r.Status.toLowerCase().includes(q)
    );
  };

  const previewRows = getFilteredRows();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Business Intelligence"
        subtitle="Preview live portfolio, financial, and compliance reports in-app or download verified exports directly from PostgreSQL."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {REPORTS.map((r) => {
          const Icon = r.icon;
          return (
            <div
              key={r.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs transition-all hover:border-[#064E3B]/50 hover:shadow-sm"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="inline-flex rounded-lg bg-[var(--linen-warm)] p-2.5 text-[#064E3B]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[var(--linen-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                    {r.formatLabel}
                  </span>
                </div>
                <h3 className="font-semibold text-[var(--ink-primary)]">{r.title}</h3>
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">{r.description}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => openPreview(r)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/30 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-[#064E3B] hover:bg-emerald-100"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview Report
                </button>
                <a
                  href={r.href}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
                >
                  <Download className="h-3.5 w-3.5" /> Download Report
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* In-App Report Preview Modal */}
      <Modal
        open={!!previewReport}
        onClose={() => setPreviewReport(null)}
        title={previewReport ? `Preview: ${previewReport.title}` : "Report Preview"}
        size="xl"
      >
        {loadingPreview ? (
          <div className="flex flex-col items-center justify-center py-14 text-xs text-[var(--ink-muted)]">
            <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#064E3B]" />
            Loading live financial data from PostgreSQL...
          </div>
        ) : previewData ? (
          <div className="space-y-4 text-xs">
            {/* KPI Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Expected Revenue</div>
                <div className="mt-1 text-base font-semibold text-[var(--ink-primary)]">
                  {formatCurrency(previewData.summary.totalExpected)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Total Collected</div>
                <div className="mt-1 text-base font-semibold text-emerald-800">
                  {formatCurrency(previewData.summary.totalCollected)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[11px] text-[var(--ink-muted)]">Operating Expenses</div>
                <div className="mt-1 text-base font-semibold text-amber-800">
                  {formatCurrency(previewData.summary.totalExpenses)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-900/20 bg-[#064E3B] p-3 text-white">
                <div className="text-[11px] text-emerald-200">Net Operating Income</div>
                <div className="mt-1 text-base font-semibold">
                  {formatCurrency(previewData.summary.netOperatingIncome)}
                </div>
              </div>
            </div>

            {/* Search + Action Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter preview rows by property, tenant, category, or status..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                {previewReport && (
                  <a
                    href={previewReport.href}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#056B4B]"
                  >
                    <Download className="h-3.5 w-3.5" /> Download {previewReport.formatLabel}
                  </a>
                )}
              </div>
            </div>

            {/* Live Ledger Preview Table */}
            <div className="max-h-[45vh] overflow-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Property / Tenant</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5 text-right">Expected</th>
                    <th className="px-3 py-2.5 text-right">Paid</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface)]">
                  {previewRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[var(--ink-muted)]">
                        No matching ledger records for this report view.
                      </td>
                    </tr>
                  ) : (
                    previewRows.map((row, idx) => (
                      <tr key={`${row.Date}-${row.Reference}-${idx}`} className="hover:bg-[var(--linen-soft)]">
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">{row.Date}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {row.Property || "Portfolio"}
                            {row.Unit ? ` #${row.Unit}` : ""}
                          </div>
                          {row.Tenant && <div className="text-[11px] text-[var(--ink-muted)]">{row.Tenant}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">{row.Description}</div>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            {row.Type.replace(/_/g, " ")} • {row.Category}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium">
                          {formatCurrency(row.ExpectedUSD)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-800">
                          {formatCurrency(row.PaidUSD)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={row.Status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
              <span>Showing {previewRows.length} live database rows</span>
              <span>Generated {new Date(previewData.generatedAt).toLocaleString()}</span>
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
            Unable to load report preview.
          </div>
        )}
      </Modal>
    </div>
  );
}
