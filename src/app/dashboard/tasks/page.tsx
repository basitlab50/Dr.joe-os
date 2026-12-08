"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CheckSquare,
  Plus,
  Calendar,
  User,
  Building2,
  Briefcase,
  ChevronRight,
  CheckCircle2,
  Save,
  ExternalLink,
} from "lucide-react";
import { PageHeader, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  completedAt?: string | null;
  createdAt?: string;
  assignee: { id?: string; fullName: string } | null;
  createdBy?: { id?: string; fullName: string } | null;
  department?: { id?: string; name: string } | null;
  property: { id?: string; name: string } | null;
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
    status: "TODO",
    dueDate: "",
  });
  const [form, setForm] = useState({ title: "", description: "", priority: "MEDIUM", dueDate: "" });

  const load = useCallback(async () => {
    const res = await fetch("/api/tasks");
    if (res.ok) {
      const d = await res.json();
      const list: TaskItem[] = d.tasks || [];
      setTasks(list);
      setSelectedTask((prev) => (prev ? list.find((item) => item.id === prev.id) || prev : null));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openTaskDetail = (t: TaskItem) => {
    setSelectedTask(t);
    setEditForm({
      title: t.title,
      description: t.description || "",
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate ? t.dueDate.slice(0, 10) : "",
    });
  };

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        dueDate: form.dueDate || null,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ title: "", description: "", priority: "MEDIUM", dueDate: "" });
      load();
    }
  };

  const changeStatus = async (id: string, status: string) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  const saveTaskEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedTask.id,
          title: editForm.title,
          description: editForm.description,
          priority: editForm.priority,
          status: editForm.status,
          dueDate: editForm.dueDate || null,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.task) {
          setSelectedTask(d.task);
        }
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredTasks =
    statusFilter === "ALL" ? tasks : tasks.filter((t) => t.status === statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task & Workflow Management"
        subtitle="Click any task to inspect full details, linked property, notes, priority, and completion status."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Create Task
          </button>
        }
      />

      {tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "TODO", "IN_PROGRESS", "REVIEW", "COMPLETED"].map((st) => {
            const count = st === "ALL" ? tasks.length : tasks.filter((t) => t.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? "bg-[#064E3B] text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                }`}
              >
                {st === "ALL" ? "All Tasks" : st.replace(/_/g, " ")} ({count})
              </button>
            );
          })}
        </div>
      )}

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No tasks yet"
          description="Track lease follow-ups, Section 8 recertifications, inspections, and staff assignments."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredTasks.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => openTaskDetail(t)}
                  className="group cursor-pointer transition-colors hover:bg-[var(--linen-soft)]"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                      {t.title}
                    </div>
                    {t.description && (
                      <div className="mt-0.5 line-clamp-1 text-[var(--ink-muted)]">{t.description}</div>
                    )}
                    {t.property && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#064E3B]">
                        <Building2 className="h-3 w-3" /> {t.property.name}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">{t.assignee?.fullName || "Unassigned"}</td>
                  <td className="px-4 py-3">{formatDate(t.dueDate)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={t.priority} />
                  </td>
                  <td
                    className="px-4 py-3"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <select
                      value={t.status}
                      onChange={(e) => changeStatus(t.id, e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-2.5 py-1 text-xs"
                    >
                      {["TODO", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"].map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="inline-flex items-center gap-0.5 font-medium text-[#064E3B]">
                      Open <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Task Detail & Edit Modal */}
      <Modal
        open={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Task Details & Workflow"
        size="lg"
      >
        {selectedTask && (
          <form onSubmit={saveTaskEdits} className="space-y-4 text-xs">
            {/* Metadata Summary Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <User className="h-3.5 w-3.5 text-[#064E3B]" /> Assigned To
                </div>
                <div className="mt-1 font-semibold text-[var(--ink-primary)]">
                  {selectedTask.assignee?.fullName || "Unassigned"}
                </div>
                {selectedTask.createdBy && (
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Created by {selectedTask.createdBy.fullName}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Building2 className="h-3.5 w-3.5 text-[#064E3B]" /> Property / Department
                </div>
                <div className="mt-1 font-semibold text-[var(--ink-primary)]">
                  {selectedTask.property?.name || "Portfolio-Wide"}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Briefcase className="h-3 w-3" /> {selectedTask.department?.name || "Operations"}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Calendar className="h-3.5 w-3.5 text-[#064E3B]" /> Schedule & State
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <StatusBadge status={selectedTask.priority} />
                  <StatusBadge status={selectedTask.status} />
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  Due: {formatDate(selectedTask.dueDate)}
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div>
              <label className="mb-1 block font-medium text-[var(--ink-primary)]">Task Title</label>
              <input
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-sm font-medium"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-[var(--ink-primary)]">
                Detailed Instructions & Notes
              </label>
              <textarea
                rows={4}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                placeholder="Add action items, tenant context, or completion notes..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-medium">Priority</label>
                <select
                  value={editForm.priority}
                  onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Workflow Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REVIEW">In Review</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Due Date</label>
                <input
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex items-center gap-2">
                {selectedTask.property?.id && (
                  <Link
                    href={`/dashboard/properties/${selectedTask.property.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
                  >
                    View Property <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
                {selectedTask.status !== "COMPLETED" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await changeStatus(selectedTask.id, "COMPLETED");
                      setSelectedTask(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Create Task Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Task">
        <form onSubmit={createTask} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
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
              Save Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
