"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Building2,
  DoorOpen,
  Users,
  DollarSign,
  AlertTriangle,
  ShieldCheck,
  Wrench,
  FileText,
  Plus,
  Sparkles,
  TrendingUp,
  RefreshCw,
  Database,
  Trash2,
} from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";

const DashboardCharts = dynamic(() => import("@/components/DashboardCharts"), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="h-80 animate-pulse rounded-xl bg-[var(--linen-warm)] lg:col-span-2" />
      <div className="h-80 animate-pulse rounded-xl bg-[var(--linen-warm)]" />
    </div>
  ),
});

interface DashboardData {
  hasDemoData: boolean;
  propertiesList: Array<{ id: string; name: string; city: string; state: string; isDemo: boolean }>;
  kpis: {
    totalProperties: number;
    totalUnits: number;
    occupiedUnits: number;
    vacantUnits: number;
    maintenanceUnits: number;
    occupancyRate: number;
    totalTenants: number;
    monthlyRentalIncome: number;
    annualRentalIncome: number;
    outstandingRent: number;
    section8Payments: number;
    tenantContributions: number;
    totalOperatingExpenses: number;
    maintenanceExpenses: number;
    netOperatingIncome: number;
    openMaintenanceCount: number;
    urgentMaintenanceCount: number;
    upcomingRenewalsCount: number;
    upcomingInspectionsCount: number;
  };
  charts: {
    monthlySeries: Array<{ month: string; income: number; expenses: number; noi: number }>;
    occupancyBreakdown: Array<{ name: string; value: number; color: string }>;
  };
  lists: {
    expiringLeases: Array<{
      id: string;
      endDate: string;
      monthlyRent: string;
      tenant: { fullName: string };
      property: { name: string };
      unit: { unitNumber: string };
    }>;
    upcomingInspections: Array<{
      id: string;
      scheduledDate: string;
      result: string;
      inspectorName: string | null;
      property: { name: string };
      unit: { unitNumber: string } | null;
    }>;
    openMaintenance: Array<{
      id: string;
      title: string;
      description?: string;
      category?: string;
      estimatedCost?: string | null;
      createdAt?: string;
      priority: string;
      status: string;
      property: { name: string };
      unit?: { unitNumber: string } | null;
      tenant?: { fullName: string; phone: string | null } | null;
      assignedStaff: { fullName: string } | null;
    }>;
    recentDocuments: Array<{
      id: string;
      name: string;
      category: string;
      createdAt: string;
      uploadedBy: { fullName: string };
    }>;
    recentAudit: Array<{
      id: string;
      action?: string;
      entityType?: string;
      entityId?: string | null;
      summary: string;
      source: string;
      createdAt: string;
      actorUser: { fullName: string; email?: string; jobTitle?: string | null } | null;
    }>;
  };
}

export default function ExecutiveDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [propertyId, setPropertyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyDemo, setBusyDemo] = useState(false);
  const [kpiModal, setKpiModal] = useState<string | null>(null);
  const [selectedMaint, setSelectedMaint] = useState<DashboardData["lists"]["openMaintenance"][number] | null>(null);
  const [selectedAudit, setSelectedAudit] = useState<DashboardData["lists"]["recentAudit"][number] | null>(null);
  const [selectedRenewal, setSelectedRenewal] = useState<DashboardData["lists"]["expiringLeases"][number] | null>(null);
  const [selectedInspection, setSelectedInspection] = useState<DashboardData["lists"]["upcomingInspections"][number] | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<DashboardData["lists"]["recentDocuments"][number] | null>(null);

  const loadDashboard = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (propertyId) params.set("propertyId", propertyId);
        if (forceRefresh) params.set("refresh", "1");
        const qs = params.toString() ? `?${params.toString()}` : "";
        const res = await fetch(`/api/dashboard${qs}`);
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } finally {
        setLoading(false);
      }
    },
    [propertyId]
  );

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const handleDemoToggle = async (action: "load" | "clear") => {
    setBusyDemo(true);
    try {
      await fetch("/api/settings/demo-data", {
        method: action === "load" ? "POST" : "DELETE",
      });
      await loadDashboard(true);
    } finally {
      setBusyDemo(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-[var(--linen-warm)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[var(--linen-warm)]" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Unable to load Executive Dashboard data. Please verify your database connection.
      </div>
    );
  }

  const { kpis, charts, lists } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dr. Joe — Executive Command Center"
        subtitle="Real-time portfolio performance, Section 8 operations, financials, and maintenance oversight."
        actions={
          <>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] focus:border-[#064E3B] focus:outline-none"
            >
              <option value="">All Properties ({data.propertiesList.length})</option>
              {data.propertiesList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadDashboard(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              href="/dashboard/properties"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Property
            </Link>
          </>
        }
      />

      {/* Explicit Demo Data Banner (Mandatory Rule 11) */}
      {data.hasDemoData ? (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              <strong>Demo Portfolio Active:</strong> Clearly labeled <code>(DEMO)</code> records
              are loaded for exploration and kept separated from real business entries.
            </span>
          </div>
          <button
            type="button"
            disabled={busyDemo}
            onClick={() => handleDemoToggle("clear")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {busyDemo ? "Clearing..." : "Clear Demo Data"}
          </button>
        </div>
      ) : kpis.totalProperties === 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-900/20 bg-emerald-50/70 px-4 py-3.5 text-xs text-emerald-950 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong>Clean Production Workspace:</strong> Zero hardcoded or fake business records
            exist. Add your real properties now, or load clearly labeled <code>(DEMO)</code> data to
            preview charts and workflows.
          </div>
          <button
            type="button"
            disabled={busyDemo}
            onClick={() => handleDemoToggle("load")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 font-medium text-white hover:bg-[#056B4B] disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5" />
            {busyDemo ? "Loading..." : "Load Labeled Demo Portfolio"}
          </button>
        </div>
      ) : null}

      {/* Quick Actions Bar */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {[
          { label: "Add Property", href: "/dashboard/properties", icon: Building2 },
          { label: "Register Tenant", href: "/dashboard/tenants", icon: Users },
          { label: "Section 8 HCV", href: "/dashboard/section8", icon: ShieldCheck },
          { label: "Log Maintenance", href: "/dashboard/maintenance", icon: Wrench },
          { label: "Record Payment", href: "/dashboard/finance", icon: DollarSign },
          { label: "Open AI Assistant", href: "/dashboard/ai", icon: Sparkles },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.label}
              href={q.href}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[#064E3B] hover:bg-emerald-50/40"
            >
              <Icon className="h-4 w-4 text-[#064E3B]" />
              {q.label}
            </Link>
          );
        })}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Net Operating Income (YTD)"
          value={formatCurrency(kpis.netOperatingIncome)}
          subtext={`Income ${formatCurrency(kpis.annualRentalIncome)} • Expenses ${formatCurrency(kpis.totalOperatingExpenses)}`}
          icon={<TrendingUp className="h-4 w-4" />}
          tone="emerald"
          onClick={() => setKpiModal("noi")}
        />
        <StatCard
          label="Portfolio Occupancy"
          value={`${kpis.occupancyRate}%`}
          subtext={`${kpis.occupiedUnits} occupied • ${kpis.vacantUnits} vacant • ${kpis.totalProperties} properties`}
          icon={<DoorOpen className="h-4 w-4" />}
          onClick={() => setKpiModal("occupancy")}
        />
        <StatCard
          label="Monthly Rental Income"
          value={formatCurrency(kpis.monthlyRentalIncome)}
          subtext={`Section 8 HAP: ${formatCurrency(kpis.section8Payments)} • Tenant: ${formatCurrency(kpis.tenantContributions)}`}
          icon={<DollarSign className="h-4 w-4" />}
          onClick={() => setKpiModal("monthly_income")}
        />
        <StatCard
          label="Outstanding Rent & Arrears"
          value={formatCurrency(kpis.outstandingRent)}
          subtext={`${kpis.totalTenants} active tenants • ${kpis.upcomingRenewalsCount} renewals in 60d`}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={kpis.outstandingRent > 0 ? "amber" : "default"}
          onClick={() => setKpiModal("arrears")}
        />
      </div>

      {/* Secondary Operational KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open Maintenance Requests"
          value={kpis.openMaintenanceCount}
          subtext={`${kpis.urgentMaintenanceCount} urgent / emergency`}
          icon={<Wrench className="h-4 w-4" />}
          tone={kpis.urgentMaintenanceCount > 0 ? "danger" : "default"}
          onClick={() => setKpiModal("open_maint")}
        />
        <StatCard
          label="Maintenance Expenses (YTD)"
          value={formatCurrency(kpis.maintenanceExpenses)}
          subtext="Repairs & contractor invoices"
          icon={<Wrench className="h-4 w-4" />}
          onClick={() => setKpiModal("maint_exp")}
        />
        <StatCard
          label="Upcoming Section 8 Inspections"
          value={kpis.upcomingInspectionsCount}
          subtext="Scheduled & reinspections"
          icon={<ShieldCheck className="h-4 w-4" />}
          onClick={() => setKpiModal("inspections")}
        />
        <StatCard
          label="Total Managed Units"
          value={kpis.totalUnits}
          subtext={`${kpis.maintenanceUnits} currently under maintenance`}
          icon={<Building2 className="h-4 w-4" />}
          onClick={() => setKpiModal("units")}
        />
      </div>

      {/* Charts Row (Dynamically loaded so KPIs paint immediately) */}
      <DashboardCharts
        monthlySeries={charts.monthlySeries}
        occupancyBreakdown={charts.occupancyBreakdown}
        totalUnits={kpis.totalUnits}
      />

      {/* Operational Lists Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Open Maintenance */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Open Maintenance Requests</h3>
            <Link href="/dashboard/maintenance" className="text-xs font-medium text-[#064E3B] hover:underline">
              Manage All →
            </Link>
          </div>
          {lists.openMaintenance.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No open maintenance requests.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {lists.openMaintenance.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setSelectedMaint(m)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left text-xs transition-colors hover:bg-[var(--linen-soft)]"
                >
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-medium text-[var(--ink-primary)]">{m.title}</div>
                    <div className="text-[var(--ink-muted)]">
                      {m.property.name}{m.unit ? ` Unit ${m.unit.unitNumber}` : ""} • {m.assignedStaff?.fullName ?? "Unassigned"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={m.priority} />
                    <StatusBadge status={m.status} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Lease Renewals & Section 8 Inspections */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Upcoming Renewals & Section 8 Inspections</h3>
            <Link href="/dashboard/section8" className="text-xs font-medium text-[#064E3B] hover:underline">
              Section 8 Center →
            </Link>
          </div>
          {lists.expiringLeases.length === 0 && lists.upcomingInspections.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No lease renewals within 60 days or pending inspections.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {lists.expiringLeases.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => setSelectedRenewal(l)}
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-left transition-colors hover:border-[#064E3B]/50 hover:bg-emerald-50/40"
                >
                  <div>
                    <div className="font-medium">
                      Lease Renewal: {l.tenant.fullName}
                    </div>
                    <div className="text-[var(--ink-muted)]">
                      {l.property.name} Unit {l.unit.unitNumber} • Expires {formatDate(l.endDate)}
                    </div>
                  </div>
                  <StatusBadge status="EXPIRING" />
                </button>
              ))}
              {lists.upcomingInspections.map((ins) => (
                <button
                  type="button"
                  key={ins.id}
                  onClick={() => setSelectedInspection(ins)}
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-left transition-colors hover:border-[#064E3B]/50 hover:bg-emerald-50/40"
                >
                  <div>
                    <div className="font-medium">
                      Section 8 Inspection: {ins.property.name}
                      {ins.unit ? ` Unit ${ins.unit.unitNumber}` : ""}
                    </div>
                    <div className="text-[var(--ink-muted)]">
                      {formatDate(ins.scheduledDate)} • {ins.inspectorName || "Inspector TBD"}
                    </div>
                  </div>
                  <StatusBadge status={ins.result} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Documents */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent Documents</h3>
            <Link href="/dashboard/documents" className="text-xs font-medium text-[#064E3B] hover:underline">
              Company Drive →
            </Link>
          </div>
          {lists.recentDocuments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No documents uploaded yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {lists.recentDocuments.map((doc) => (
                <button
                  type="button"
                  key={doc.id}
                  onClick={() => setSelectedDoc(doc)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[var(--linen-soft)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-[#064E3B] shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{doc.name}</div>
                      <div className="text-[var(--ink-muted)]">
                        {doc.category} • Uploaded by {doc.uploadedBy.fullName}
                      </div>
                    </div>
                  </div>
                  <span className="text-[var(--ink-muted)] shrink-0">
                    {formatDate(doc.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Staff & System Activity Audit */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Staff & System Activity Log</h3>
            <Link href="/dashboard/settings" className="text-xs font-medium text-[#064E3B] hover:underline">
              Full Audit Log →
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {lists.recentAudit.map((a) => (
              <button
                type="button"
                key={a.id}
                onClick={() => setSelectedAudit(a)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-[var(--linen-soft)]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-[var(--ink-primary)]">{a.summary}</div>
                  <div className="text-[var(--ink-muted)]">
                    {a.actorUser?.fullName ?? "System"} • {a.source}
                  </div>
                </div>
                <span className="text-[var(--ink-muted)] shrink-0">
                  {formatDate(a.createdAt)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "noi"
            ? "Net Operating Income (YTD) Breakdown"
            : kpiModal === "occupancy"
              ? "Portfolio Occupancy Breakdown"
              : kpiModal === "monthly_income"
                ? "Monthly Rental Income Breakdown"
                : kpiModal === "arrears"
                  ? "Outstanding Rent & Arrears Details"
                  : kpiModal === "open_maint"
                    ? "Open Maintenance Requests Summary"
                    : kpiModal === "maint_exp"
                      ? "Maintenance Expenses (YTD) Details"
                      : kpiModal === "inspections"
                        ? "Upcoming Section 8 Inspections"
                        : "Total Managed Units Breakdown"
        }
        size="lg"
      >
        {kpiModal === "noi" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                <div className="text-[var(--ink-muted)]">YTD Gross Income</div>
                <div className="mt-1 text-lg font-bold text-emerald-900">{formatCurrency(kpis.annualRentalIncome)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">YTD Operating Expenses</div>
                <div className="mt-1 text-lg font-bold text-[var(--ink-primary)]">{formatCurrency(kpis.totalOperatingExpenses)}</div>
              </div>
              <div className="rounded-xl border border-emerald-900/20 bg-[#064E3B] p-3.5 text-white">
                <div className="text-emerald-200">Net Operating Income</div>
                <div className="mt-1 text-lg font-bold">{formatCurrency(kpis.netOperatingIncome)}</div>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
              <div className="font-semibold text-[var(--ink-primary)]">6-Month Performance Trend</div>
              {charts.monthlySeries.map((m) => (
                <div key={m.month} className="flex items-center justify-between border-b border-[var(--border-subtle)] py-1.5 last:border-0">
                  <span className="font-medium">{m.month}</span>
                  <span>Income: <strong>{formatCurrency(m.income)}</strong></span>
                  <span>Expenses: <strong>{formatCurrency(m.expenses)}</strong></span>
                  <span className="font-semibold text-emerald-700">NOI: {formatCurrency(m.noi)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/finance" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Open Financial Center →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "occupancy" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-4 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="text-[var(--ink-muted)]">Occupancy Rate</div>
                <div className="mt-1 text-lg font-bold text-emerald-900">{kpis.occupancyRate}%</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[var(--ink-muted)]">Occupied Units</div>
                <div className="mt-1 text-lg font-bold">{kpis.occupiedUnits}</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="text-[var(--ink-muted)]">Vacant Units</div>
                <div className="mt-1 text-lg font-bold text-amber-900">{kpis.vacantUnits}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[var(--ink-muted)]">Under Maintenance</div>
                <div className="mt-1 text-lg font-bold">{kpis.maintenanceUnits}</div>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-2 font-semibold text-[var(--ink-primary)]">Portfolio Properties ({data.propertiesList.length})</div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.propertiesList.map((p) => (
                  <Link key={p.id} href={`/dashboard/properties/${p.id}`} className="flex items-center justify-between py-2 hover:text-[#064E3B]">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-[var(--ink-muted)]">{p.city}, {p.state} →</span>
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/properties" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                View All Properties →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "monthly_income" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                <div className="text-[var(--ink-muted)]">Total Monthly Income</div>
                <div className="mt-1 text-lg font-bold text-emerald-900">{formatCurrency(kpis.monthlyRentalIncome)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Section 8 HAP Share</div>
                <div className="mt-1 text-lg font-bold text-[#064E3B]">{formatCurrency(kpis.section8Payments)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Tenant Contributions</div>
                <div className="mt-1 text-lg font-bold">{formatCurrency(kpis.tenantContributions)}</div>
              </div>
            </div>
            <p className="text-[var(--ink-secondary)]">
              Includes verified government Housing Assistance Payments (HAP) and direct tenant rent payments posted to the financial ledger.
            </p>
            <div className="flex justify-end gap-2">
              <Link href="/dashboard/section8" className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 font-medium hover:bg-[var(--linen-warm)]">
                Section 8 Center
              </Link>
              <Link href="/dashboard/finance" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Open Full Ledger →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "arrears" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                <div className="text-[var(--ink-muted)]">Outstanding Rent</div>
                <div className="mt-1 text-lg font-bold text-amber-900">{formatCurrency(kpis.outstandingRent)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Active Tenants</div>
                <div className="mt-1 text-lg font-bold">{kpis.totalTenants}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Renewals (60 Days)</div>
                <div className="mt-1 text-lg font-bold">{kpis.upcomingRenewalsCount}</div>
              </div>
            </div>
            {lists.expiringLeases.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
                <div className="font-semibold">Upcoming Lease Renewals</div>
                {lists.expiringLeases.map((l) => (
                  <div key={l.id} className="flex items-center justify-between border-b border-[var(--border-subtle)] py-1.5 last:border-0">
                    <span><strong>{l.tenant.fullName}</strong> — {l.property.name} Unit {l.unit.unitNumber}</span>
                    <span className="text-[var(--ink-muted)]">Expires {formatDate(l.endDate)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <Link href="/dashboard/tenants" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Inspect Tenants & Balances →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "open_maint" && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Total Open Work Orders</div>
                <div className="mt-1 text-lg font-bold">{kpis.openMaintenanceCount}</div>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5">
                <div className="text-[var(--ink-muted)]">Urgent / Emergency</div>
                <div className="mt-1 text-lg font-bold text-red-800">{kpis.urgentMaintenanceCount}</div>
              </div>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] p-3">
              {lists.openMaintenance.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-semibold">{m.title}</div>
                    <div className="text-[var(--ink-muted)]">{m.property.name} • {m.assignedStaff?.fullName ?? "Unassigned"}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <StatusBadge status={m.priority} />
                    <StatusBadge status={m.status} />
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/maintenance" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Open Maintenance Dispatch →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "maint_exp" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Maintenance Spend (YTD)</div>
                <div className="mt-1 text-lg font-bold">{formatCurrency(kpis.maintenanceExpenses)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                <div className="text-[var(--ink-muted)]">Share of Operating Expenses</div>
                <div className="mt-1 text-lg font-bold">
                  {kpis.totalOperatingExpenses > 0 ? Math.round((kpis.maintenanceExpenses / kpis.totalOperatingExpenses) * 100) : 0}%
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/finance" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                View Expense Ledger →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "inspections" && (
          <div className="space-y-3 text-xs">
            {lists.upcomingInspections.length === 0 ? (
              <p className="text-[var(--ink-muted)]">No pending Section 8 inspections scheduled right now.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] p-3">
                {lists.upcomingInspections.map((ins) => (
                  <div key={ins.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-semibold">{ins.property.name}{ins.unit ? ` Unit ${ins.unit.unitNumber}` : ""}</div>
                      <div className="text-[var(--ink-muted)]">{formatDate(ins.scheduledDate)} • {ins.inspectorName || "Inspector TBD"}</div>
                    </div>
                    <StatusBadge status={ins.result} />
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <Link href="/dashboard/section8" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Open Section 8 Center →
              </Link>
            </div>
          </div>
        )}

        {kpiModal === "units" && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-4 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[var(--ink-muted)]">Total Units</div>
                <div className="mt-1 text-lg font-bold">{kpis.totalUnits}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="text-[var(--ink-muted)]">Occupied</div>
                <div className="mt-1 text-lg font-bold text-emerald-900">{kpis.occupiedUnits}</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="text-[var(--ink-muted)]">Vacant</div>
                <div className="mt-1 text-lg font-bold text-amber-900">{kpis.vacantUnits}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="text-[var(--ink-muted)]">Maintenance</div>
                <div className="mt-1 text-lg font-bold">{kpis.maintenanceUnits}</div>
              </div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/properties" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Manage Properties & Units →
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Open Maintenance Request Detail Modal */}
      <Modal
        open={Boolean(selectedMaint)}
        onClose={() => setSelectedMaint(null)}
        title={selectedMaint ? `Work Order: ${selectedMaint.title}` : "Work Order Details"}
      >
        {selectedMaint && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedMaint.priority} />
              <StatusBadge status={selectedMaint.status} />
              {selectedMaint.category && (
                <span className="rounded-full bg-[var(--linen-warm)] px-2.5 py-0.5 font-medium">{selectedMaint.category}</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div>
                <div className="text-[var(--ink-muted)]">Property & Unit</div>
                <div className="font-semibold">{selectedMaint.property.name}{selectedMaint.unit ? ` — Unit ${selectedMaint.unit.unitNumber}` : ""}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Assigned Technician</div>
                <div className="font-semibold">{selectedMaint.assignedStaff?.fullName ?? "Unassigned"}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Reported By</div>
                <div className="font-semibold">
                  {selectedMaint.tenant ? `${selectedMaint.tenant.fullName}${selectedMaint.tenant.phone ? ` (${selectedMaint.tenant.phone})` : ""}` : "Property Inspection / Staff"}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Estimated Cost</div>
                <div className="font-semibold">{selectedMaint.estimatedCost ? formatCurrency(selectedMaint.estimatedCost) : "Pending quote"}</div>
              </div>
            </div>
            {selectedMaint.description && (
              <div>
                <div className="mb-1 font-semibold text-[var(--ink-primary)]">Issue Description</div>
                <p className="rounded-xl border border-[var(--border-subtle)] p-3 leading-relaxed text-[var(--ink-secondary)]">
                  {selectedMaint.description}
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedMaint(null)} className="rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 font-medium">
                Close
              </button>
              <Link href="/dashboard/maintenance" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white hover:bg-[#056B4B]">
                Dispatch / Manage in Maintenance →
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Staff Activity & Audit Log Detail Modal */}
      <Modal
        open={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        title="Staff Activity & Audit Inspection"
      >
        {selectedAudit && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="text-[var(--ink-muted)]">Action Summary</div>
              <div className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">{selectedAudit.summary}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="text-[var(--ink-muted)]">Staff Member</div>
                <div className="mt-0.5 font-semibold">{selectedAudit.actorUser?.fullName ?? "System Process"}</div>
                {selectedAudit.actorUser?.jobTitle && (
                  <div className="text-[var(--ink-muted)]">{selectedAudit.actorUser.jobTitle}</div>
                )}
                {selectedAudit.actorUser?.email && (
                  <div className="text-[var(--ink-muted)]">{selectedAudit.actorUser.email}</div>
                )}
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="text-[var(--ink-muted)]">Timestamp & Source</div>
                <div className="mt-0.5 font-semibold">{new Date(selectedAudit.createdAt).toLocaleString()}</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <StatusBadge status={selectedAudit.source} />
                  {selectedAudit.action && <span className="font-mono text-[10px] text-[var(--ink-muted)]">{selectedAudit.action}</span>}
                </div>
              </div>
            </div>
            {selectedAudit.entityType && (
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <span className="text-[var(--ink-muted)]">Affected Record: </span>
                <strong>{selectedAudit.entityType}</strong>
                {selectedAudit.entityId ? <span className="ml-2 font-mono text-[11px] text-[var(--ink-muted)]">ID: {selectedAudit.entityId}</span> : null}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Link href="/dashboard/staff" className="rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 font-medium hover:bg-[var(--linen-warm)]">
                View Staff Directory
              </Link>
              <button type="button" onClick={() => setSelectedAudit(null)} className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Lease Renewal Detail Modal */}
      <Modal
        open={Boolean(selectedRenewal)}
        onClose={() => setSelectedRenewal(null)}
        title="Lease Renewal Details"
      >
        {selectedRenewal && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div><div className="text-[var(--ink-muted)]">Tenant</div><div className="font-semibold">{selectedRenewal.tenant.fullName}</div></div>
              <div><div className="text-[var(--ink-muted)]">Property & Unit</div><div className="font-semibold">{selectedRenewal.property.name} — Unit {selectedRenewal.unit.unitNumber}</div></div>
              <div><div className="text-[var(--ink-muted)]">Monthly Rent</div><div className="font-semibold">{formatCurrency(selectedRenewal.monthlyRent)}</div></div>
              <div><div className="text-[var(--ink-muted)]">Lease Expiration</div><div className="font-semibold text-amber-800">{formatDate(selectedRenewal.endDate)}</div></div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/tenants" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white">
                Manage in Tenants & Leases →
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Inspection Detail Modal */}
      <Modal
        open={Boolean(selectedInspection)}
        onClose={() => setSelectedInspection(null)}
        title="Section 8 Inspection Details"
      >
        {selectedInspection && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div><div className="text-[var(--ink-muted)]">Property & Unit</div><div className="font-semibold">{selectedInspection.property.name}{selectedInspection.unit ? ` — Unit ${selectedInspection.unit.unitNumber}` : ""}</div></div>
              <div><div className="text-[var(--ink-muted)]">Scheduled Date</div><div className="font-semibold">{formatDate(selectedInspection.scheduledDate)}</div></div>
              <div><div className="text-[var(--ink-muted)]">Assigned Inspector</div><div className="font-semibold">{selectedInspection.inspectorName || "Inspector TBD"}</div></div>
              <div><div className="text-[var(--ink-muted)]">Status</div><div className="mt-0.5"><StatusBadge status={selectedInspection.result} /></div></div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/section8" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white">
                Open Section 8 Center →
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Recent Document Detail Modal */}
      <Modal
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        title={selectedDoc ? selectedDoc.name : "Document Details"}
      >
        {selectedDoc && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
              <div><div className="text-[var(--ink-muted)]">Category</div><div className="font-semibold">{selectedDoc.category}</div></div>
              <div><div className="text-[var(--ink-muted)]">Uploaded By</div><div className="font-semibold">{selectedDoc.uploadedBy.fullName}</div></div>
              <div><div className="text-[var(--ink-muted)]">Uploaded Date</div><div className="font-semibold">{formatDate(selectedDoc.createdAt)}</div></div>
            </div>
            <div className="flex justify-end">
              <Link href="/dashboard/documents" className="rounded-lg bg-[#064E3B] px-4 py-2 font-medium text-white">
                Open in Company Drive →
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
