export type RolloutPhase = 1 | 2 | 3;

export interface PhaseDefinition {
  phase: RolloutPhase;
  label: string;
  shortTitle: string;
  subtitle: string;
  modules: string[];
}

export const PHASE_DEFINITIONS: PhaseDefinition[] = [
  {
    phase: 1,
    label: "Phase 1",
    shortTitle: "Core Rentals & Properties",
    subtitle: "Properties, Tenants, Section 8, Maintenance & Costs, and core Settings.",
    modules: ["Overview", "Properties", "Tenants", "Section 8", "Maintenance & Costs", "Settings"],
  },
  {
    phase: 2,
    label: "Phase 2",
    shortTitle: "AI Assistant & Growth",
    subtitle: "AI Assistant (Text + Voice), Upload with AI, Automations, and Wealth Wednesday.",
    modules: ["AI Assistant", "Upload with AI", "Automations", "Wealth Wednesday"],
  },
  {
    phase: 3,
    label: "Phase 3",
    shortTitle: "Finance, Team & Comms",
    subtitle: "Finance Ledger, Messages, Email & SMS Campaigns, Drive, Tasks, Calendar, Meetings, Staff & Reports.",
    modules: [
      "Finance",
      "Messages",
      "Email Campaigns",
      "Company Drive",
      "File Sharing",
      "Tasks",
      "Calendar",
      "Meetings",
      "Staff",
      "Reports",
    ],
  },
];

export const PHASE_STORAGE_KEY = "drjoe_active_rollout_phase_v1";
export const PHASE_CHANGE_EVENT = "drjoe-phase-changed";

export function getDefaultActivePhase(): RolloutPhase {
  const envVal = Number(process.env.NEXT_PUBLIC_ACTIVE_PHASE || "1");
  if (envVal === 2) return 2;
  if (envVal === 3) return 3;
  return 1;
}

export function readUnlockedPhase(): RolloutPhase {
  const fallback = getDefaultActivePhase();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PHASE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function writeUnlockedPhase(phase: RolloutPhase): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PHASE_STORAGE_KEY, String(phase));
    window.dispatchEvent(new CustomEvent(PHASE_CHANGE_EVENT, { detail: phase }));
  } catch {
    // ignore storage errors
  }
}

export function getPhaseMeta(phase: RolloutPhase): PhaseDefinition {
  return PHASE_DEFINITIONS.find((p) => p.phase === phase) || PHASE_DEFINITIONS[0];
}

export function getRoutePhase(pathname: string): RolloutPhase {
  if (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/workspace") ||
    pathname.startsWith("/dashboard/properties") ||
    pathname.startsWith("/dashboard/tenants") ||
    pathname.startsWith("/dashboard/section8") ||
    pathname.startsWith("/dashboard/maintenance") ||
    pathname.startsWith("/dashboard/settings")
  ) {
    return 1;
  }

  if (
    pathname.startsWith("/dashboard/ai") ||
    pathname.startsWith("/dashboard/automations") ||
    pathname.startsWith("/dashboard/wealth-wednesday") ||
    pathname.startsWith("/dashboard/world-wednesday")
  ) {
    return 2;
  }

  // Finance, Messages, Campaigns, Documents, File Sharing, Tasks, Calendar, Meetings, Staff, Reports
  return 3;
}
