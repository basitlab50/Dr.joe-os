"use client";

import React from "react";
import { cn } from "@/lib/format";
import { X } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "default",
  onClick,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "default" | "emerald" | "amber" | "danger";
  onClick?: () => void;
}) {
  const toneStyles = {
    default: "border-[var(--border-subtle)] bg-[var(--surface)]",
    emerald: "border-emerald-900/20 bg-emerald-950 text-white",
    amber: "border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/30",
    danger: "border-red-200 bg-red-50/70 dark:border-red-900/40 dark:bg-red-950/30",
  };

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "rounded-xl border p-5 shadow-xs transition-all",
        onClick
          ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#064E3B]/60 hover:shadow-md active:translate-y-0"
          : "hover:shadow-sm",
        toneStyles[tone]
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "text-xs font-medium uppercase tracking-wider",
            tone === "emerald" ? "text-emerald-200" : "text-[var(--ink-muted)]"
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              "rounded-lg p-1.5",
              tone === "emerald"
                ? "bg-white/10 text-emerald-100"
                : "bg-[var(--linen-warm)] text-[#064E3B] dark:text-emerald-400"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div
        className={cn(
          "mt-3 text-2xl font-semibold tracking-tight",
          tone === "emerald" ? "text-white" : "text-[var(--ink-primary)]"
        )}
      >
        {value}
      </div>
      {subtext && (
        <p
          className={cn(
            "mt-1 text-xs",
            tone === "emerald" ? "text-emerald-200/90" : "text-[var(--ink-muted)]"
          )}
        >
          {subtext}
        </p>
      )}
      {onClick && (
        <div
          className={cn(
            "mt-2.5 text-[11px] font-semibold",
            tone === "emerald" ? "text-emerald-300" : "text-[#064E3B]"
          )}
        >
          View details →
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  let cls = "bg-stone-100 text-stone-700 border-stone-200";
  if (["ACTIVE", "OCCUPIED", "PAID", "COMPLETED", "PASSED", "CONNECTED", "CONFIGURED"].includes(normalized)) {
    cls = "bg-emerald-50 text-emerald-800 border-emerald-200";
  } else if (["VACANT", "PENDING", "SCHEDULED", "IN_PROGRESS", "PARTIAL", "EXPIRING", "ASSIGNED", "APPROVED"].includes(normalized)) {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (["URGENT", "EMERGENCY", "OVERDUE", "FAILED", "SUSPENDED", "EVICTION", "REINSPECTION_REQUIRED"].includes(normalized)) {
    cls = "bg-red-50 text-red-800 border-red-200";
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        cls
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: "md" | "lg" | "xl";
  children: React.ReactNode;
}) {
  if (!open) return null;
  const maxW =
    size === "xl" ? "max-w-3xl" : size === "lg" ? "max-w-2xl" : "max-w-xl";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-2xl",
          maxW
        )}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--linen-warm)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] px-6 py-12 text-center">
      <div className="mb-3 rounded-xl bg-[var(--linen-warm)] p-3 text-[#064E3B] dark:text-emerald-400">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[var(--ink-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--ink-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
