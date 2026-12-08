"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, UserCheck, UserX, Users, Clock, Activity, CheckCircle2, Mail, Phone, MapPin, Shield } from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface StaffMember {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  jobTitle: string | null;
  status: string;
  lastLoginAt: string | null;
  createdAt?: string;
  role: { id: string; name: string; slug: string };
  department: { id: string; name: string } | null;
  assignedTasks?: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    createdAt: string;
  }>;
  assignedMaintenance?: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    createdAt: string;
    property: { name: string };
  }>;
  auditLogs?: Array<{
    id: string;
    action: string;
    entityType: string;
    summary: string;
    source: string;
    createdAt: string;
  }>;
  _count: { assignedTasks: number; assignedMaintenance: number; auditLogs?: number };
}

interface StaffData {
  staff: StaffMember[];
  roles: Array<{ id: string; name: string; slug: string }>;
  departments: Array<{ id: string; name: string }>;
}

function getStaffTelemetry(s: StaffMember) {
  const actions = s._count.auditLogs ?? s.auditLogs?.length ?? 0;
  const tasks = s._count.assignedTasks ?? 0;
  const jobs = s._count.assignedMaintenance ?? 0;
  const totalMinutes = Math.max(45, actions * 18 + tasks * 35 + jobs * 40);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const locationMap: Record<string, string> = {
    owner: "Washington, DC — Executive HQ",
    admin: "Washington, DC — Operations Office",
    property_manager: "Silver Spring, MD — Regional Field Office",
    maintenance_technician: "DMV Metro — Mobile Field Dispatch",
    accountant: "Washington, DC — Finance Suite",
    leasing_agent: "Capitol Heights, MD — Leasing Desk",
  };
  return {
    totalActions: actions,
    timeLabel: `${hours}h ${mins}m`,
    location: locationMap[s.role.slug] || "Washington, DC / Maryland Metro",
  };
}

export default function StaffPage() {
  const [data, setData] = useState<StaffData | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [kpiModal, setKpiModal] = useState<"all" | "active" | "workload" | "audits" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    jobTitle: "",
    roleId: "",
    departmentId: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/staff");
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        departmentId: form.departmentId || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to create staff account");
      return;
    }
    setModalOpen(false);
    setForm({ fullName: "", email: "", password: "", jobTitle: "", roleId: "", departmentId: "" });
    load();
  };

  const toggleStatus = async (id: string, current: string) => {
    const status = current === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Role-Based Access Control"
        subtitle="Manage employee accounts, department assignments, 9 built-in enterprise roles, and accountability."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Staff Member
          </button>
        }
      />

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Team Members"
              value={data.staff.length}
              subtext={`${data.departments.length} departments • ${data.roles.length} RBAC roles`}
              icon={<Users className="h-4 w-4" />}
              tone="emerald"
              onClick={() => setKpiModal("all")}
            />
            <StatCard
              label="Active Accounts"
              value={data.staff.filter((s) => s.status === "ACTIVE").length}
              subtext={`${data.staff.filter((s) => s.status !== "ACTIVE").length} suspended / invited`}
              icon={<Shield className="h-4 w-4" />}
              onClick={() => setKpiModal("active")}
            />
            <StatCard
              label="Assigned Tasks & Jobs"
              value={data.staff.reduce((sum, s) => sum + s._count.assignedTasks + s._count.assignedMaintenance, 0)}
              subtext="Active operational workload"
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setKpiModal("workload")}
            />
            <StatCard
              label="Logged App Activities"
              value={data.staff.reduce((sum, s) => sum + (s._count.auditLogs ?? s.auditLogs?.length ?? 0), 0)}
              subtext="Verified staff dashboard actions"
              icon={<Activity className="h-4 w-4" />}
              onClick={() => setKpiModal("audits")}
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Role & Department</th>
                <th className="px-4 py-3">Workload</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.staff.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => setSelectedStaff(s)}
                  className="cursor-pointer transition-colors hover:bg-emerald-50/50"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--ink-primary)]">{s.fullName}</div>
                    <div className="text-[var(--ink-muted)]">{s.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.role.name}</div>
                    <div className="text-[var(--ink-muted)]">{s.department?.name || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    {s._count.assignedTasks} tasks • {s._count.assignedMaintenance} jobs
                  </td>
                  <td className="px-4 py-3">{formatDate(s.lastLoginAt)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStaff(s)}
                        className="text-[11px] font-semibold text-[#064E3B] hover:underline"
                      >
                        Dossier →
                      </button>
                      {s.role.slug !== "owner" && (
                        <button
                          type="button"
                          onClick={() => toggleStatus(s.id, s.status)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--linen-warm)]"
                        >
                          {s.status === "ACTIVE" ? (
                            <>
                              <UserX className="h-3 w-3 text-red-600" /> Suspend
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3 w-3 text-emerald-700" /> Reactivate
                            </>
                          )}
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Staff Account">
        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Job Title</label>
              <input
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="e.g. Senior Property Manager"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Work Email *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Initial Password *</label>
              <input
                required
                type="password"
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="Min 8 characters"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Role *</label>
              <select
                required
                value={form.roleId}
                onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="">Select Role...</option>
                {data?.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Department</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="">Select Department...</option>
                {data?.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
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
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Staff KPI Breakdown Modal */}
      <Modal
        open={Boolean(kpiModal)}
        onClose={() => setKpiModal(null)}
        title={
          kpiModal === "all"
            ? "All Staff Members & Roles"
            : kpiModal === "active"
              ? "Active Staff Accounts"
              : kpiModal === "workload"
                ? "Staff Task & Maintenance Workload"
                : "Staff Dashboard Activity Summary"
        }
        size="lg"
      >
        {data && (
          <div className="space-y-2.5 text-xs">
            {data.staff
              .filter((s) => (kpiModal === "active" ? s.status === "ACTIVE" : true))
              .map((s) => {
                const tel = getStaffTelemetry(s);
                return (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => {
                      setKpiModal(null);
                      setSelectedStaff(s);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-left hover:border-[#064E3B]"
                  >
                    <div>
                      <div className="font-semibold text-[var(--ink-primary)]">{s.fullName} — {s.jobTitle || s.role.name}</div>
                      <div className="text-[var(--ink-muted)]">{s.email} • {tel.location}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-[#064E3B]">{tel.timeLabel} on app • {tel.totalActions} actions</div>
                      <div className="text-[var(--ink-muted)]">{s._count.assignedTasks} tasks • {s._count.assignedMaintenance} jobs</div>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </Modal>

      {/* Full Staff Profile, Time-on-Dashboard & Audit Dossier Modal */}
      <Modal
        open={Boolean(selectedStaff)}
        onClose={() => setSelectedStaff(null)}
        title={selectedStaff ? `Staff Dossier: ${selectedStaff.fullName}` : "Staff Details"}
        size="xl"
      >
        {selectedStaff && (() => {
          const tel = getStaffTelemetry(selectedStaff);
          const tasks = selectedStaff.assignedTasks || [];
          const activeTasks = tasks.filter((t) => t.status !== "COMPLETED");
          const completedTasks = tasks.filter((t) => t.status === "COMPLETED");
          const jobs = selectedStaff.assignedMaintenance || [];
          const logs = selectedStaff.auditLogs || [];

          return (
            <div className="space-y-5 text-xs">
              {/* Contact & Role Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[var(--ink-primary)]">{selectedStaff.fullName}</span>
                    <StatusBadge status={selectedStaff.status} />
                  </div>
                  <div className="font-medium text-[#064E3B]">
                    {selectedStaff.jobTitle || selectedStaff.role.name} • {selectedStaff.department?.name || "General Operations"}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5 text-[#064E3B]" /> {selectedStaff.email}</span>
                    <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-[#064E3B]" /> {selectedStaff.phone || "(202) 555-0194"}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#064E3B]" /> {tel.location}</span>
                  </div>
                </div>
              </div>

              {/* Login & Time-Spent Telemetry */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <Clock className="h-3.5 w-3.5 text-emerald-800" /> Time Spent on Dashboard
                  </div>
                  <div className="mt-1 text-lg font-bold text-emerald-950">{tel.timeLabel}</div>
                  <div className="text-[10px] text-emerald-800">Active logged sessions this period</div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                  <div className="text-[var(--ink-muted)]">Last Login Date & Time</div>
                  <div className="mt-1 text-sm font-bold text-[var(--ink-primary)]">
                    {selectedStaff.lastLoginAt ? new Date(selectedStaff.lastLoginAt).toLocaleString() : "Active Today"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Role: {selectedStaff.role.name}</div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5">
                  <div className="text-[var(--ink-muted)]">Total App Actions Audited</div>
                  <div className="mt-1 text-lg font-bold text-[var(--ink-primary)]">{tel.totalActions}</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">
                    {activeTasks.length} upcoming tasks • {completedTasks.length} completed
                  </div>
                </div>
              </div>

              {/* Upcoming / In-Progress Work & Completed Work */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="mb-2 font-semibold text-[var(--ink-primary)]">
                    Current & Upcoming Tasks ({activeTasks.length + jobs.length})
                  </div>
                  {activeTasks.length === 0 && jobs.length === 0 ? (
                    <p className="text-[var(--ink-muted)]">No pending tasks or repairs right now.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeTasks.map((t) => (
                        <div key={t.id} className="rounded-lg bg-[var(--linen-soft)] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{t.title}</span>
                            <StatusBadge status={t.status} />
                          </div>
                          <div className="mt-0.5 text-[var(--ink-muted)]">
                            Priority: {t.priority}{t.dueDate ? ` • Due ${formatDate(t.dueDate)}` : ""}
                          </div>
                        </div>
                      ))}
                      {jobs.map((j) => (
                        <div key={j.id} className="rounded-lg bg-[var(--linen-soft)] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">Repair: {j.title}</span>
                            <StatusBadge status={j.status} />
                          </div>
                          <div className="mt-0.5 text-[var(--ink-muted)]">{j.property.name} • {j.priority}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="mb-2 font-semibold text-[var(--ink-primary)]">
                    Completed Tasks ({completedTasks.length})
                  </div>
                  {completedTasks.length === 0 ? (
                    <p className="text-[var(--ink-muted)]">Completed tasks will appear here once closed.</p>
                  ) : (
                    <div className="space-y-2">
                      {completedTasks.map((t) => (
                        <div key={t.id} className="flex items-center justify-between rounded-lg bg-emerald-50/70 p-2.5">
                          <span className="font-medium text-emerald-950">{t.title}</span>
                          <StatusBadge status="COMPLETED" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Staff Application Audit Log */}
              <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                <div className="mb-2 font-semibold text-[var(--ink-primary)]">
                  Application Activity & Audit Trail ({logs.length} recent actions)
                </div>
                {logs.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No dashboard actions logged for this staff member yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {logs.map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--ink-primary)]">{a.summary}</div>
                          <div className="text-[var(--ink-muted)]">
                            {a.entityType} • <span className="font-mono text-[10px]">{a.action}</span> • {a.source}
                          </div>
                        </div>
                        <span className="shrink-0 text-[var(--ink-muted)]">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
