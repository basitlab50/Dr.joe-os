"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Video,
  ShieldCheck,
  FileText,
  ChevronRight,
  MapPin,
  Users,
  Clock,
  Building2,
  ExternalLink,
  Copy,
  Check,
  Mail,
  Phone,
  ClipboardCheck,
} from "lucide-react";
import { PageHeader, StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatDate, formatCurrency } from "@/lib/format";

interface MeetingPayload {
  id: string;
  title: string;
  description: string | null;
  attendeeNames: string | null;
  startTime: string;
  endTime: string;
  roomCode: string;
  status: string;
  hostUser?: { fullName: string; jobTitle?: string | null };
  attendeeUser?: { fullName: string; jobTitle?: string | null } | null;
}

interface InspectionPayload {
  id: string;
  scheduledDate: string;
  result: string;
  inspectorName?: string | null;
  inspectionType?: string | null;
  notes?: string | null;
  deficiencies?: string | null;
  property: { id: string; name: string; addressLine1?: string | null; city?: string | null; state?: string | null };
  unit: { id?: string; unitNumber: string } | null;
}

interface LeasePayload {
  id: string;
  startDate?: string;
  endDate: string;
  monthlyRent?: number | string;
  status: string;
  tenant: { id: string; fullName: string; email?: string | null; phone?: string | null };
  property: { id: string; name: string; addressLine1?: string | null };
  unit?: { unitNumber: string } | null;
}

interface CalendarEvent {
  id: string;
  kind: "MEETING" | "INSPECTION" | "LEASE";
  title: string;
  subtitle: string;
  date: string;
  status: string;
  meeting?: MeetingPayload;
  inspection?: InspectionPayload;
  lease?: LeasePayload;
}

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [filter, setFilter] = useState<"ALL" | "MEETING" | "INSPECTION" | "LEASE">("ALL");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [copiedRoom, setCopiedRoom] = useState(false);

  useEffect(() => {
    fetch("/api/meetings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const unified: CalendarEvent[] = [
          ...(d.meetings || []).map((m: MeetingPayload) => ({
            id: `m-${m.id}`,
            kind: "MEETING" as const,
            title: m.title,
            subtitle: `Meeting • ${m.attendeeNames || m.attendeeUser?.fullName || "Internal Team"}`,
            date: m.startTime,
            status: m.status,
            meeting: m,
          })),
          ...(d.inspections || []).map((i: InspectionPayload) => ({
            id: `i-${i.id}`,
            kind: "INSPECTION" as const,
            title: `Section 8 Inspection — ${i.property.name}${i.unit ? ` Unit ${i.unit.unitNumber}` : ""}`,
            subtitle: `${i.inspectionType || "Housing Choice Voucher Compliance"}${i.inspectorName ? ` • Inspector: ${i.inspectorName}` : ""}`,
            date: i.scheduledDate,
            status: i.result,
            inspection: i,
          })),
          ...(d.leases || []).map((l: LeasePayload) => ({
            id: `l-${l.id}`,
            kind: "LEASE" as const,
            title: `Lease Expiration — ${l.tenant.fullName}`,
            subtitle: `${l.property.name}${l.unit ? ` • Unit ${l.unit.unitNumber}` : ""}`,
            date: l.endDate,
            status: l.status,
            lease: l,
          })),
        ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        setEvents(unified);
      });
  }, []);

  const filtered = filter === "ALL" ? events : events.filter((e) => e.kind === filter);

  const copyMeetingLink = (roomCode: string) => {
    const url = `${window.location.origin}/dashboard/meetings?room=${roomCode}`;
    navigator.clipboard?.writeText(url);
    setCopiedRoom(true);
    setTimeout(() => setCopiedRoom(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Internal Company Calendar"
        subtitle="Click any meeting, Section 8 inspection, or lease renewal to view complete details and next actions."
      />

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: "All Events" },
            { key: "INSPECTION", label: "Section 8 Inspections" },
            { key: "MEETING", label: "Meetings" },
            { key: "LEASE", label: "Lease Renewals" },
          ] as const
        ).map((tab) => {
          const count = tab.key === "ALL" ? events.length : events.filter((e) => e.kind === tab.key).length;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.key
                  ? "bg-[#064E3B] text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] divide-y divide-[var(--border-subtle)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--ink-muted)]">
            No upcoming calendar events in this category.
          </div>
        ) : (
          filtered.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                setSelectedEvent(ev);
                setCopiedRoom(false);
              }}
              className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-xs transition-colors hover:bg-[var(--linen-soft)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-lg bg-[var(--linen-warm)] p-2.5 text-[#064E3B] shrink-0 transition-transform group-hover:scale-105">
                  {ev.kind === "MEETING" ? (
                    <Video className="h-4 w-4" />
                  ) : ev.kind === "INSPECTION" ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B] truncate">
                    {ev.title}
                  </div>
                  <div className="mt-0.5 text-[var(--ink-muted)] truncate">{ev.subtitle}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                  <CalendarIcon className="h-3.5 w-3.5 text-[#064E3B]" />
                  {formatDate(ev.date)}
                </span>
                <StatusBadge status={ev.status} />
                <ChevronRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[#064E3B]" />
              </div>
            </button>
          ))
        )}
      </div>

      {/* Calendar Event Full Details Modal */}
      <Modal
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || "Event Details"}
        size="lg"
      >
        {selectedEvent && selectedEvent.kind === "INSPECTION" && selectedEvent.inspection && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                  <ShieldCheck className="h-4 w-4 text-[#064E3B]" />
                  {selectedEvent.inspection.inspectionType || "HUD NSPIRE / Section 8 HQS Inspection"}
                </div>
                <div className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                  <CalendarIcon className="h-3.5 w-3.5 text-[#064E3B]" />
                  Scheduled for{" "}
                  {new Date(selectedEvent.inspection.scheduledDate).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </div>
              </div>
              <StatusBadge status={selectedEvent.inspection.result} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Property & Unit
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <Building2 className="h-3.5 w-3.5 text-[#064E3B]" />
                  {selectedEvent.inspection.property.name}
                  {selectedEvent.inspection.unit ? ` — Unit ${selectedEvent.inspection.unit.unitNumber}` : ""}
                </div>
                {selectedEvent.inspection.property.addressLine1 && (
                  <div className="mt-1 flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <MapPin className="h-3.5 w-3.5" />
                    {selectedEvent.inspection.property.addressLine1}
                    {selectedEvent.inspection.property.city ? `, ${selectedEvent.inspection.property.city}` : ""}
                    {selectedEvent.inspection.property.state ? `, ${selectedEvent.inspection.property.state}` : ""}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Inspector & Compliance Scope
                </div>
                <div className="mt-1.5 font-semibold text-[var(--ink-primary)]">
                  {selectedEvent.inspection.inspectorName || "Housing Authority Field Inspector"}
                </div>
                <div className="mt-1 text-[var(--ink-muted)]">
                  Smoke/CO detectors, electrical safety, plumbing pressure, egress windows & unit habitability.
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <ClipboardCheck className="h-4 w-4 text-[#064E3B]" /> Inspection Notes & Preparation
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                {selectedEvent.inspection.notes ||
                  "Ensure unit access is coordinated with the tenant 48 hours in advance, verify all smoke and carbon monoxide detectors have fresh batteries, and confirm no open plumbing or electrical work orders remain."}
              </p>
              {selectedEvent.inspection.deficiencies && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <span className="font-semibold">Noted Deficiencies: </span>
                  {selectedEvent.inspection.deficiencies}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href={`/dashboard/properties/${selectedEvent.inspection.property.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                <Building2 className="h-3.5 w-3.5" /> View Property Dossier
              </Link>
              <Link
                href="/dashboard/section8"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                Open Section 8 Hub <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {selectedEvent && selectedEvent.kind === "MEETING" && selectedEvent.meeting && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                  <Video className="h-4 w-4 text-[#064E3B]" />
                  {selectedEvent.meeting.title}
                </div>
                <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                  <Clock className="h-3.5 w-3.5 text-[#064E3B]" />
                  {new Date(selectedEvent.meeting.startTime).toLocaleString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </div>
              </div>
              <StatusBadge status={selectedEvent.meeting.status} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Host
                </div>
                <div className="mt-1.5 font-semibold text-[var(--ink-primary)]">
                  {selectedEvent.meeting.hostUser?.fullName || "Dr. Joe Asamoah"}
                </div>
                <div className="mt-0.5 text-[var(--ink-muted)]">
                  Room Code: <span className="font-mono">{selectedEvent.meeting.roomCode}</span>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Attendees
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  <Users className="h-3.5 w-3.5 text-[#064E3B]" />
                  {selectedEvent.meeting.attendeeNames ||
                    selectedEvent.meeting.attendeeUser?.fullName ||
                    "Executive Team"}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-1.5 font-semibold text-[var(--ink-primary)]">Agenda & Details</div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">
                {selectedEvent.meeting.description ||
                  "Internal strategy and operations review meeting scheduled via Dr. Joe Executive OS."}
              </p>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => copyMeetingLink(selectedEvent.meeting!.roomCode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                {copiedRoom ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" /> Copied Room Link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Room Link
                  </>
                )}
              </button>
              <Link
                href={`/dashboard/meetings?room=${selectedEvent.meeting.roomCode}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                Open in Meetings & Rooms <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {selectedEvent && selectedEvent.kind === "LEASE" && selectedEvent.lease && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                  <FileText className="h-4 w-4 text-[#064E3B]" />
                  Lease Renewal Review — {selectedEvent.lease.tenant.fullName}
                </div>
                <div className="text-[var(--ink-secondary)]">
                  Expires {formatDate(selectedEvent.lease.endDate)}
                  {selectedEvent.lease.monthlyRent
                    ? ` • Monthly Rent: ${formatCurrency(Number(selectedEvent.lease.monthlyRent))}`
                    : ""}
                </div>
              </div>
              <StatusBadge status={selectedEvent.lease.status} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Tenant Contact
                </div>
                <div className="mt-1.5 font-semibold text-[var(--ink-primary)]">
                  {selectedEvent.lease.tenant.fullName}
                </div>
                {selectedEvent.lease.tenant.email && (
                  <div className="mt-1 flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <Mail className="h-3.5 w-3.5" /> {selectedEvent.lease.tenant.email}
                  </div>
                )}
                {selectedEvent.lease.tenant.phone && (
                  <div className="mt-0.5 flex items-center gap-1.5 text-[var(--ink-muted)]">
                    <Phone className="h-3.5 w-3.5" /> {selectedEvent.lease.tenant.phone}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Property & Term
                </div>
                <div className="mt-1.5 font-semibold text-[var(--ink-primary)]">
                  {selectedEvent.lease.property.name}
                  {selectedEvent.lease.unit ? ` — Unit ${selectedEvent.lease.unit.unitNumber}` : ""}
                </div>
                <div className="mt-1 text-[var(--ink-muted)]">
                  {selectedEvent.lease.startDate ? `${formatDate(selectedEvent.lease.startDate)} → ` : "Ends "}
                  {formatDate(selectedEvent.lease.endDate)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href={`/dashboard/properties/${selectedEvent.lease.property.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
              >
                View Property
              </Link>
              <Link
                href="/dashboard/tenants"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                Open Tenants & Leases <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
