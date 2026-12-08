"use client";

import React, { useEffect, useState, useCallback } from "react";
import { CheckSquare, Wrench, UserCheck, Plus } from "lucide-react";
import { PageHeader, StatCard, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  property: { name: string } | null;
}

interface MaintItem {
  id: string;
  title: string;
  priority: string;
  status: string;
  property: { name: string };
}

export default function PersonalWorkspacePage() {
  const [me, setMe] = useState<{
    fullName: string;
    roleName: string;
    departmentName: string | null;
    email: string;
  } | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [jobs, setJobs] = useState<MaintItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState("");

  const loadWorkspace = useCallback(async () => {
    const [meRes, taskRes, maintRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/tasks?mine=true"),
      fetch("/api/maintenance?mine=true"),
    ]);
    if (meRes.ok) {
      const d = await meRes.json();
      setMe(d.user);
    }
    if (taskRes.ok) {
      const d = await taskRes.json();
      setTasks(d.tasks || []);
    }
    if (maintRes.ok) {
      const d = await maintRes.json();
      setJobs(d.requests || []);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, priority, dueDate: dueDate || null }),
    });
    if (res.ok) {
      setTitle("");
      setDueDate("");
      setModalOpen(false);
      loadWorkspace();
    }
  };

  const toggleTask = async (id: string, currentStatus: string) => {
    const next = currentStatus === "COMPLETED" ? "TODO" : "COMPLETED";
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: next }),
    });
    loadWorkspace();
  };

  const openTasks = tasks.filter((t) => t.status !== "COMPLETED" && t.status !== "CANCELLED");

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Personal Workspace${me ? ` — ${me.fullName}` : ""}`}
        subtitle={
          me
            ? `${me.roleName}${me.departmentName ? ` • ${me.departmentName} Department` : ""}`
            : "Your assigned tasks, maintenance jobs, and personal accountability overview."
        }
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Personal Task
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="My Open Tasks"
          value={openTasks.length}
          subtext={`${tasks.length - openTasks.length} completed`}
          icon={<CheckSquare className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Assigned Maintenance Jobs"
          value={jobs.filter((j) => j.status !== "COMPLETED").length}
          subtext={`${jobs.length} total assigned`}
          icon={<Wrench className="h-4 w-4" />}
        />
        <StatCard
          label="Account Role"
          value={me?.roleName || "—"}
          subtext={me?.departmentName || "Company Staff"}
          icon={<UserCheck className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <h3 className="mb-3 text-sm font-semibold">My Assigned Tasks</h3>
          {tasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No tasks assigned to you yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-xs">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={t.status === "COMPLETED"}
                      onChange={() => toggleTask(t.id, t.status)}
                      className="h-4 w-4 accent-[#064E3B]"
                    />
                    <div>
                      <div
                        className={
                          t.status === "COMPLETED"
                            ? "line-through text-[var(--ink-muted)]"
                            : "font-medium"
                        }
                      >
                        {t.title}
                      </div>
                      <div className="text-[var(--ink-muted)]">
                        Due {formatDate(t.dueDate)}
                        {t.property ? ` • ${t.property.name}` : ""}
                      </div>
                    </div>
                  </label>
                  <StatusBadge status={t.priority} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
          <h3 className="mb-3 text-sm font-semibold">My Assigned Maintenance Jobs</h3>
          {jobs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
              No maintenance jobs currently assigned to you.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-medium">{j.title}</div>
                    <div className="text-[var(--ink-muted)]">{j.property.name}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={j.priority} />
                    <StatusBadge status={j.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Personal Task">
        <form onSubmit={createTask} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Task Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. Follow up on Section 8 recertification packet"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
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
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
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
              Create Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
