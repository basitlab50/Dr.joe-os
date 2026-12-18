"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  MessageSquare,
  Plus,
  Search,
  Send,
  Hash,
  Megaphone,
  User,
  Home,
  Building2,
  Trash2,
  Smartphone,
} from "lucide-react";
import { PageHeader, Modal, EmptyState } from "@/components/ui/Primitives";

interface MessageItem {
  id: string;
  senderName: string;
  senderRole: string;
  body: string;
  isFromOwner: boolean;
  createdAt: string;
}

interface ThreadItem {
  id: string;
  title: string;
  threadType: "DIRECT" | "CHANNEL" | "TENANT" | "ANNOUNCEMENT";
  participantNames: string;
  linkedProperty: string | null;
  unreadCount: number;
  updatedAt: string;
  messages: MessageItem[];
}

interface OptionItem {
  id: string;
  fullName?: string;
  jobTitle?: string | null;
  phone?: string | null;
  name?: string;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ThreadIcon({ type }: { type: ThreadItem["threadType"] }) {
  if (type === "CHANNEL") return <Hash className="h-4 w-4 text-[#064E3B]" />;
  if (type === "ANNOUNCEMENT") return <Megaphone className="h-4 w-4 text-amber-600" />;
  if (type === "TENANT") return <Home className="h-4 w-4 text-emerald-700" />;
  return <User className="h-4 w-4 text-[#064E3B]" />;
}

export default function MessagesPage() {
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [staff, setStaff] = useState<OptionItem[]>([]);
  const [tenants, setTenants] = useState<OptionItem[]>([]);
  const [properties, setProperties] = useState<OptionItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replySendSms, setReplySendSms] = useState(false);
  const [replySmsPhone, setReplySmsPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    threadType: "DIRECT" as ThreadItem["threadType"],
    title: "",
    participantNames: "",
    linkedProperty: "",
    body: "",
    sendViaSms: false,
    smsPhone: "",
  });

  const endRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (typeFilter) params.set("type", typeFilter);
    const res = await fetch(`/api/messages?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      const list: ThreadItem[] = d.threads || [];
      setThreads(list);
      setStaff(d.staff || []);
      setTenants(d.tenants || []);
      setProperties(d.properties || []);
      setSelectedId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id || null;
      });
    }
  }, [search, typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.id, activeThread?.messages.length]);

  useEffect(() => {
    if (!activeThread) {
      setReplySmsPhone("");
      return;
    }
    const hay = `${activeThread.title} ${activeThread.participantNames}`.toLowerCase();
    const matchedTenant = tenants.find((t) => t.fullName && hay.includes(t.fullName.toLowerCase()));
    const matchedStaff = staff.find((s) => s.fullName && hay.includes(s.fullName.toLowerCase()));
    setReplySmsPhone(matchedTenant?.phone || matchedStaff?.phone || "");
  }, [activeThread, tenants, staff]);

  const selectThread = async (t: ThreadItem) => {
    setSelectedId(t.id);
    if (t.unreadCount > 0) {
      await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: t.id }),
      });
      setThreads((prev) => prev.map((item) => (item.id === t.id ? { ...item, unreadCount: 0 } : item)));
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim() || sending) return;
    setSending(true);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadId: activeThread.id,
        body: replyText.trim(),
        sendViaSms: replySendSms,
        smsPhone: replySendSms ? replySmsPhone.trim() : null,
      }),
    });
    setSending(false);
    if (res.ok) {
      setReplyText("");
      load();
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.body.trim()) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threadType: newForm.threadType,
        title: newForm.title || newForm.participantNames || "New Conversation",
        participantNames: newForm.participantNames || newForm.title,
        linkedProperty: newForm.linkedProperty || null,
        body: newForm.body.trim(),
        sendViaSms: newForm.sendViaSms,
        smsPhone: newForm.sendViaSms ? newForm.smsPhone.trim() : null,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setModalOpen(false);
      setNewForm({
        threadType: "DIRECT",
        title: "",
        participantNames: "",
        linkedProperty: "",
        body: "",
        sendViaSms: false,
        smsPhone: "",
      });
      await load();
      if (d.thread?.id) setSelectedId(d.thread.id);
    }
  };

  const handleDeleteThread = async (id: string) => {
    await fetch(`/api/messages?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setSelectedId(null);
    load();
  };

  const totalUnread = threads.reduce((s, t) => s + t.unreadCount, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Company & Tenant Messages"
        subtitle={`Direct staff messages, department channels, tenant conversations, and announcements${totalUnread > 0 ? ` • ${totalUnread} unread` : ""}.`}
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> New Message
          </button>
        }
      />

      <div className="grid h-[calc(100vh-205px)] min-h-[540px] grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs lg:grid-cols-12">
        {/* Left Sidebar: Threads */}
        <div className="flex flex-col border-b border-[var(--border-subtle)] lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5 border-b border-[var(--border-subtle)] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search messages, staff, tenants..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] py-2 pl-8 pr-3 text-xs focus:border-[#064E3B] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {[
                { key: "", label: "All" },
                { key: "DIRECT", label: "Direct" },
                { key: "CHANNEL", label: "Channels" },
                { key: "TENANT", label: "Tenants" },
                { key: "ANNOUNCEMENT", label: "News" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    typeFilter === tab.key
                      ? "bg-[#064E3B] text-white"
                      : "bg-[var(--linen-soft)] text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {threads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--ink-muted)]">
                No conversations yet. Click <strong>New Message</strong> to start one.
              </div>
            ) : (
              threads.map((t) => {
                const last = t.messages[t.messages.length - 1];
                const isSelected = t.id === selectedId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectThread(t)}
                    className={`w-full p-3.5 text-left transition ${
                      isSelected ? "bg-emerald-50/80 border-l-4 border-l-[#064E3B]" : "hover:bg-[var(--linen-soft)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ThreadIcon type={t.threadType} />
                        <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                          {t.title}
                        </span>
                      </div>
                      {t.unreadCount > 0 && (
                        <span className="rounded-full bg-[#064E3B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                    {t.linkedProperty && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-100/70 px-1.5 py-0.5 text-[10px] font-medium text-[#064E3B]">
                        <Building2 className="h-2.5 w-2.5" /> {t.linkedProperty}
                      </div>
                    )}
                    {last && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="font-medium text-[var(--ink-secondary)]">{last.senderName}:</span>{" "}
                        {last.body}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Conversation */}
        <div className="flex flex-col lg:col-span-8">
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title="Select a conversation"
                description="Choose a staff chat, channel, or tenant message on the left — or start a new conversation."
              />
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--linen-soft)]/50 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ThreadIcon type={activeThread.threadType} />
                    <h2 className="truncate text-sm font-bold text-[var(--ink-primary)]">
                      {activeThread.title}
                    </h2>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                      {activeThread.threadType}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                    <span>{activeThread.participantNames}</span>
                    {activeThread.linkedProperty && (
                      <>
                        <span>•</span>
                        <span className="font-medium text-[#064E3B]">{activeThread.linkedProperty}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteThread(activeThread.id)}
                  className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                  title="Delete conversation"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Message Stream */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--linen-soft)]/30 p-5">
                {activeThread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.isFromOwner ? "items-end" : "items-start"}`}
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
                      <span className="font-semibold text-[var(--ink-secondary)]">{m.senderName}</span>
                      <span>({m.senderRole})</span>
                      <span>•</span>
                      <span>{formatTime(m.createdAt)}</span>
                    </div>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-xs ${
                        m.isFromOwner
                          ? "bg-[#064E3B] text-white rounded-br-sm"
                          : "border border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] rounded-bl-sm"
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              {/* Reply Bar */}
              <form
                onSubmit={handleSendReply}
                className="space-y-2 border-t border-[var(--border-subtle)] bg-[var(--surface)] p-3.5"
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-sky-900">
                    <input
                      type="checkbox"
                      checked={replySendSms}
                      onChange={(e) => setReplySendSms(e.target.checked)}
                      className="accent-sky-700"
                    />
                    <Smartphone className="h-3.5 w-3.5 text-sky-700" />
                    Also deliver via SMS API
                  </label>
                  {replySendSms && (
                    <input
                      value={replySmsPhone}
                      onChange={(e) => setReplySmsPhone(e.target.value)}
                      placeholder="Recipient phone (e.g. +1 301 555 0199)"
                      className="w-56 rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-1 text-[11px] focus:border-sky-600 focus:outline-none"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Message ${activeThread.title}...`}
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3.5 py-2.5 text-xs focus:border-[#064E3B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim() || (replySendSms && !replySmsPhone.trim())}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> {replySendSms ? "Send + SMS" : "Send"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Start New Conversation">
        <form onSubmit={handleCreateThread} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Conversation Type</label>
            <select
              value={newForm.threadType}
              onChange={(e) =>
                setNewForm({ ...newForm, threadType: e.target.value as ThreadItem["threadType"] })
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="DIRECT">Direct Message (Staff)</option>
              <option value="TENANT">Tenant Message</option>
              <option value="CHANNEL">Team Channel</option>
              <option value="ANNOUNCEMENT">Company Announcement</option>
            </select>
          </div>

          {newForm.threadType === "DIRECT" && staff.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium">Select Staff Member</label>
              <select
                onChange={(e) => {
                  const chosen = staff.find((s) => s.id === e.target.value);
                  if (chosen?.fullName) {
                    setNewForm({
                      ...newForm,
                      title: `${chosen.fullName}${chosen.jobTitle ? ` — ${chosen.jobTitle}` : ""}`,
                      participantNames: `Dr. Joe Asamoah, ${chosen.fullName}`,
                      smsPhone: chosen.phone || newForm.smsPhone,
                    });
                  }
                }}
                defaultValue=""
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="">Choose a team member...</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} {s.jobTitle ? `(${s.jobTitle})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {newForm.threadType === "TENANT" && tenants.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium">Select Tenant</label>
              <select
                onChange={(e) => {
                  const chosen = tenants.find((t) => t.id === e.target.value);
                  if (chosen?.fullName) {
                    setNewForm({
                      ...newForm,
                      title: `${chosen.fullName} (Tenant)`,
                      participantNames: `Dr. Joe Asamoah, ${chosen.fullName}`,
                      smsPhone: chosen.phone || newForm.smsPhone,
                    });
                  }
                }}
                defaultValue=""
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="">Choose a tenant...</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">Title / Channel Name *</label>
            <input
              required
              value={newForm.title}
              onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
              placeholder={
                newForm.threadType === "CHANNEL"
                  ? "e.g. #section8-compliance"
                  : "e.g. Maya Lin — Social Media"
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Link to Property (Optional)</label>
            <select
              value={newForm.linkedProperty}
              onChange={(e) => setNewForm({ ...newForm, linkedProperty: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="">None</option>
              {properties.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Message *</label>
            <textarea
              required
              rows={3}
              value={newForm.body}
              onChange={(e) => setNewForm({ ...newForm, body: e.target.value })}
              placeholder="Write your message..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-sky-950">
              <input
                type="checkbox"
                checked={newForm.sendViaSms}
                onChange={(e) => setNewForm({ ...newForm, sendViaSms: e.target.checked })}
                className="accent-sky-700"
              />
              <Smartphone className="h-3.5 w-3.5 text-sky-700" />
              Also deliver this message via SMS API
            </label>
            {newForm.sendViaSms && (
              <input
                required
                value={newForm.smsPhone}
                onChange={(e) => setNewForm({ ...newForm, smsPhone: e.target.value })}
                placeholder="Recipient mobile phone (e.g. +1 301 555 0199)"
                className="w-full rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs"
              />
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
              Send Message
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
