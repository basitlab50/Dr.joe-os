"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Video,
  Plus,
  Calendar,
  Users,
  Copy,
  Check,
  Clock,
  UserCheck,
  FileText,
  ExternalLink,
  ChevronRight,
  Save,
  CheckCircle2,
} from "lucide-react";
import { PageHeader, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";

interface MeetingItem {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  roomCode: string;
  attendeeNames: string | null;
  status: string;
  hostUser: { id?: string; fullName: string; email?: string | null; jobTitle?: string | null };
  attendeeUser?: { id: string; fullName: string; email?: string | null; jobTitle?: string | null } | null;
}

function getDurationMinutes(start: string, end: string): number {
  const diff = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  return diff > 0 ? diff : 45;
}

function parseAttendees(m: MeetingItem): Array<{ name: string; role: string }> {
  const list: Array<{ name: string; role: string }> = [];
  const seen = new Set<string>();

  if (m.hostUser?.fullName) {
    seen.add(m.hostUser.fullName.toLowerCase());
    list.push({
      name: m.hostUser.fullName,
      role: m.hostUser.jobTitle || "Meeting Host",
    });
  }

  if (m.attendeeUser?.fullName && !seen.has(m.attendeeUser.fullName.toLowerCase())) {
    seen.add(m.attendeeUser.fullName.toLowerCase());
    list.push({
      name: m.attendeeUser.fullName,
      role: m.attendeeUser.jobTitle || "Staff Participant",
    });
  }

  if (m.attendeeNames) {
    m.attendeeNames
      .split(/[,;&]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((name) => {
        if (!seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          list.push({ name, role: "Invited Attendee" });
        }
      });
  }

  return list;
}

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingItem | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [joinedRoomCode, setJoinedRoomCode] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [form, setForm] = useState({
    title: "",
    description: "",
    startTime: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    durationMinutes: "45",
    attendeeNames: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/meetings");
    if (res.ok) {
      const d = await res.json();
      const list: MeetingItem[] = d.meetings || [];
      setMeetings(list);
      setSelectedMeeting((prev) => (prev ? list.find((item) => item.id === prev.id) || prev : null));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined" || meetings.length === 0) return;
    const roomParam = new URLSearchParams(window.location.search).get("room");
    if (roomParam) {
      const match = meetings.find((m) => m.roomCode === roomParam);
      if (match) {
        setSelectedMeeting(match);
        setNotesDraft(match.description || "");
      }
    }
  }, [meetings]);

  const openMeetingDetail = (m: MeetingItem) => {
    setSelectedMeeting(m);
    setNotesDraft(m.description || "");
    setJoinedRoomCode(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/meetings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        durationMinutes: Number(form.durationMinutes || 45),
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ ...form, title: "", description: "", attendeeNames: "" });
      load();
    }
  };

  const handleUpdateMeeting = async (id: string, updates: { status?: string; description?: string }) => {
    setSavingNotes(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...updates }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.meeting) {
          setSelectedMeeting(d.meeting);
          setMeetings((prev) => prev.map((m) => (m.id === id ? d.meeting : m)));
        }
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const copyLink = (id: string, roomCode: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}/dashboard/meetings?room=${roomCode}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredMeetings =
    statusFilter === "ALL" ? meetings : meetings.filter((m) => m.status === statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings & Rooms"
        subtitle="Click any meeting to inspect full schedule, attendees, agenda, and private room controls."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Schedule Meeting
          </button>
        }
      />

      {meetings.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((st) => {
            const count = st === "ALL" ? meetings.length : meetings.filter((m) => m.status === st).length;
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
                {st === "ALL" ? "All Meetings" : st.replace(/_/g, " ")} ({count})
              </button>
            );
          })}
        </div>
      )}

      {filteredMeetings.length === 0 ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title="No meetings scheduled"
          description="Schedule a meeting here or ask Dr. Joe AI: 'Schedule a meeting with the social media manager tomorrow at 10 AM'."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredMeetings.map((m) => {
            const attendees = parseAttendees(m);
            const duration = getDurationMinutes(m.startTime, m.endTime);
            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => openMeetingDetail(m)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openMeetingDetail(m);
                  }
                }}
                className="group flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#064E3B]/60 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                      {m.title}
                    </h3>
                    <StatusBadge status={m.status} />
                  </div>
                  {m.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-[var(--ink-secondary)]">
                      {m.description}
                    </p>
                  )}
                  <div className="mt-3 space-y-1.5 text-xs text-[var(--ink-muted)]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#064E3B]" />
                      <span>
                        {new Date(m.startTime).toLocaleString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="text-[var(--ink-muted)]">• {duration} min</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#064E3B]" />
                      <span className="truncate">
                        {attendees.length} participant{attendees.length === 1 ? "" : "s"}:{" "}
                        {attendees.map((a) => a.name).join(", ")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-[#064E3B]">
                    View meeting details <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                  <button
                    type="button"
                    onClick={(e) => copyLink(m.id, m.roomCode, e)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" /> Copied Link
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Room Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Meeting Detail Modal */}
      <Modal
        open={!!selectedMeeting}
        onClose={() => {
          setSelectedMeeting(null);
          setJoinedRoomCode(null);
        }}
        title={selectedMeeting?.title || "Meeting Details"}
        size="lg"
      >
        {selectedMeeting && (
          <div className="space-y-5 text-xs">
            {/* Top summary bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <Calendar className="h-4 w-4 text-[#064E3B]" />
                  {new Date(selectedMeeting.startTime).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
                <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                  <Clock className="h-3.5 w-3.5 text-[#064E3B]" />
                  {new Date(selectedMeeting.startTime).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  –{" "}
                  {new Date(selectedMeeting.endTime).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  ({getDurationMinutes(selectedMeeting.startTime, selectedMeeting.endTime)} minutes)
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedMeeting.status} />
                <select
                  value={selectedMeeting.status}
                  onChange={(e) => handleUpdateMeeting(selectedMeeting.id, { status: e.target.value })}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Who is coming / Participants */}
            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <UserCheck className="h-4 w-4 text-[#064E3B]" /> Who Is Attending (
                  {parseAttendees(selectedMeeting).length})
                </h4>
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  Room: {selectedMeeting.roomCode}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {parseAttendees(selectedMeeting).map((person, idx) => (
                  <div
                    key={`${person.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-semibold text-white">
                        {person.name
                          .split(" ")
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--ink-primary)]">
                          {person.name}
                        </div>
                        <div className="truncate text-[11px] text-[var(--ink-muted)]">
                          {person.role}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Confirmed
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Agenda & Notes */}
            <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <FileText className="h-4 w-4 text-[#064E3B]" /> Meeting Agenda & Notes
              </h4>
              <textarea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Add talking points, decisions, or follow-up items for this meeting..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={() => handleUpdateMeeting(selectedMeeting.id, { description: notesDraft })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5 text-[#064E3B]" />
                  {savingNotes ? "Saving..." : "Save Agenda / Notes"}
                </button>
              </div>
            </div>

            {/* Live Room Ready Banner */}
            {joinedRoomCode === selectedMeeting.roomCode && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold flex items-center gap-2">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-600" />
                    Private Meeting Room Ready ({selectedMeeting.roomCode})
                  </div>
                  <span className="text-[11px] font-medium text-emerald-800">Host: {selectedMeeting.hostUser.fullName}</span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-900">
                  Your private conference link is active. Share the room link with attendees so they can join immediately.
                </p>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => copyLink(selectedMeeting.id, selectedMeeting.roomCode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                {copiedId === selectedMeeting.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" /> Room Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Room Link
                  </>
                )}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setJoinedRoomCode(selectedMeeting.roomCode);
                    if (selectedMeeting.status === "SCHEDULED") {
                      handleUpdateMeeting(selectedMeeting.id, { status: "IN_PROGRESS" });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
                >
                  <Video className="h-3.5 w-3.5" />
                  {joinedRoomCode === selectedMeeting.roomCode ? "Room Active" : "Launch Meeting Room"}
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Meeting">
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Meeting Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. Q4 Wealth Building Social Strategy"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Date & Time *</label>
              <input
                required
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Duration (min)</label>
              <input
                type="number"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Attendees</label>
            <input
              value={form.attendeeNames}
              onChange={(e) => setForm({ ...form, attendeeNames: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="e.g. Maya Lin, Sarah Jenkins"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Agenda / Notes</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Schedule Meeting
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
