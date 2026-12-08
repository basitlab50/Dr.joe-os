import React from "react";
import Link from "next/link";
import { Layers, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui/Primitives";

export function PhaseModuleNotice({
  title,
  phase,
  description,
  envRequirements,
  capabilities,
}: {
  title: string;
  phase: string;
  description: string;
  envRequirements: string[];
  capabilities: string[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={description} />

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#064E3B] border border-emerald-200">
          <Layers className="h-3.5 w-3.5" />
          Scheduled for {phase} — Architecture Reserved & Auth-Protected
        </div>

        <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
          Per the PROPWISE AI Master Blueprint (Section 30), modules are never mocked with fake
          functionality. This module is wired into the shared RBAC navigation and ready for full
          backend implementation in <strong>{phase}</strong>.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              Planned Production Capabilities
            </h3>
            <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)] list-disc pl-4">
              {capabilities.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              Required Environment Configuration
            </h3>
            <ul className="space-y-1.5 font-mono text-xs text-[var(--ink-secondary)]">
              {envRequirements.map((env) => (
                <li key={env}>{env}</li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:underline"
          >
            Check Integration Status in Settings <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
