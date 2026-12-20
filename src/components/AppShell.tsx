"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Sparkles,
  Building2,
  Users,
  ShieldCheck,
  UserCog,
  Wrench,
  Landmark,
  HardDrive,
  FolderLock,
  Video,
  Calendar,
  MessageSquare,
  Mail,
  CheckSquare,
  BarChart3,
  Workflow,
  Settings,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  Briefcase,
  Radio,
  FolderUp,
  GraduationCap,
  Lock,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/format";
import { Permission } from "@/lib/permissions";
import { BeginnerModeBanner, TutorialCenter, useBeginnerMode } from "@/components/TutorialCenter";
import {
  PHASE_CHANGE_EVENT,
  PHASE_DEFINITIONS,
  RolloutPhase,
  getDefaultActivePhase,
  getPhaseMeta,
  getRoutePhase,
  readUnlockedPhase,
} from "@/lib/phases";

export interface ShellUser {
  id: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  roleName: string;
  roleSlug: string;
  permissions: string[];
  departmentName: string | null;
  organizationName: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  phase: RolloutPhase;
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  // Phase 1 — Core Rentals & Properties
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard:read", phase: 1 },
  { label: "Properties", href: "/dashboard/properties", icon: Building2, permission: "properties:read", phase: 1 },
  { label: "Tenants", href: "/dashboard/tenants", icon: Users, permission: "tenants:read", phase: 1 },
  { label: "Section 8", href: "/dashboard/section8", icon: ShieldCheck, permission: "section8:read", phase: 1 },
  { label: "Maintenance & Costs", href: "/dashboard/maintenance", icon: Wrench, permission: "maintenance:read", phase: 1 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings, permission: "settings:read", phase: 1 },

  // Phase 2 — AI Assistant & Growth
  { label: "AI Assistant", href: "/dashboard/ai", icon: Sparkles, permission: "ai:use", phase: 2 },
  { label: "Upload with AI", href: "/dashboard/ai-upload", icon: FolderUp, permission: "ai:use", phase: 2, phaseBadge: "AI" },
  { label: "Automations", href: "/dashboard/automations", icon: Workflow, permission: "automations:read", phase: 2 },
  { label: "Wealth Wednesday", href: "/dashboard/wealth-wednesday", icon: Radio, permission: "dashboard:read", phase: 2 },

  // Phase 3 — Finance, Team & Communications
  { label: "Finance", href: "/dashboard/finance", icon: Landmark, permission: "finance:read", phase: 3 },
  { label: "Messages", href: "/dashboard/messages", icon: MessageSquare, permission: "messages:read", phase: 3 },
  { label: "Email Campaigns", href: "/dashboard/campaigns", icon: Mail, permission: "campaigns:read", phase: 3 },
  { label: "Company Drive", href: "/dashboard/documents", icon: HardDrive, permission: "documents:read", phase: 3 },
  { label: "File Sharing", href: "/dashboard/file-sharing", icon: FolderLock, permission: "documents:read", phase: 3 },
  { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare, permission: "tasks:read", phase: 3 },
  { label: "Calendar", href: "/dashboard/calendar", icon: Calendar, permission: "calendar:read", phase: 3 },
  { label: "Meetings", href: "/dashboard/meetings", icon: Video, permission: "meetings:read", phase: 3 },
  { label: "Staff", href: "/dashboard/staff", icon: UserCog, permission: "staff:read", phase: 3 },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3, permission: "reports:read", phase: 3 },
];

export default function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialLessonId, setTutorialLessonId] = useState<string | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [unlockedPhase, setUnlockedPhase] = useState<RolloutPhase>(getDefaultActivePhase());
  const { beginnerMode, toggleBeginnerMode } = useBeginnerMode();

  useEffect(() => {
    setUnlockedPhase(readUnlockedPhase());
    const syncPhase = () => setUnlockedPhase(readUnlockedPhase());
    window.addEventListener(PHASE_CHANGE_EVENT, syncPhase);
    window.addEventListener("storage", syncPhase);
    return () => {
      window.removeEventListener(PHASE_CHANGE_EVENT, syncPhase);
      window.removeEventListener("storage", syncPhase);
    };
  }, []);

  const currentRoutePhase = getRoutePhase(pathname);
  const isCurrentRouteLocked = currentRoutePhase > unlockedPhase;
  const lockedPhaseMeta = getPhaseMeta(currentRoutePhase);

  const toggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || user.permissions.includes(item.permission)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#064E3B] text-emerald-50">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="rounded-xl bg-white px-2.5 py-1.5 shadow-xs">
            <img
              src="/dr-joe-logo.png"
              alt="Dr. Joe"
              className="h-8 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-wide text-white">Dr. Joe</div>
            <div className="text-[10px] text-emerald-200/80 truncate max-w-[110px]">
              Business OS
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-emerald-200 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        <Link
          href="/dashboard/workspace"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            pathname === "/dashboard/workspace"
              ? "bg-[#FBF8F3] text-[#064E3B]"
              : "bg-white/5 text-emerald-100 hover:bg-white/10"
          )}
        >
          <span className="flex items-center gap-2.5">
            <Briefcase className="h-4 w-4" />
            My Personal Workspace
          </span>
        </Link>

        {PHASE_DEFINITIONS.map((phaseDef) => {
          const items = visibleItems.filter((item) => item.phase === phaseDef.phase);
          if (items.length === 0) return null;
          const isLocked = phaseDef.phase > unlockedPhase;

          return (
            <div key={phaseDef.phase} className="space-y-1">
              <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
                    {phaseDef.label}
                  </div>
                  <div className="truncate text-[10px] text-emerald-200/60">
                    {phaseDef.shortTitle}
                  </div>
                </div>
                {isLocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/20 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-200">
                    <Lock className="h-2.5 w-2.5" /> Locked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-200">
                    Active
                  </span>
                )}
              </div>

              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/dashboard" || item.href === "/dashboard/ai"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isLocked
                          ? active
                            ? "bg-white/15 text-amber-100"
                            : "text-emerald-100/50 hover:bg-white/5 hover:text-emerald-100/80"
                          : active
                            ? "bg-[#FBF8F3] text-[#064E3B] shadow-xs"
                            : "text-emerald-100/90 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={cn("h-4 w-4 shrink-0", isLocked && "opacity-60")} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {isLocked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-200/75" />
                      ) : (
                        item.phaseBadge && (
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                              active
                                ? "bg-emerald-900/10 text-[#064E3B]"
                                : "bg-white/10 text-emerald-200"
                            )}
                          >
                            {item.phaseBadge}
                          </span>
                        )
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-xs font-semibold text-white">
            {user.fullName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-white">{user.fullName}</div>
            <div className="truncate text-[11px] text-emerald-200/80">{user.roleName}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:bg-white/10"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--linen-soft)] text-[var(--ink-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/45"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface)]/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              <span className="font-medium text-[#064E3B]">
                {unlockedPhase === 1
                  ? "Phase 1 Active (Core Rentals)"
                  : unlockedPhase === 2
                    ? "Phases 1–2 Active"
                    : "All Phases Active (1–3)"}
              </span>
              <span className="text-[var(--border-subtle)]">|</span>
              <span className="font-medium text-[var(--ink-secondary)]">
                {user.organizationName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTutorialLessonId(null);
                setTutorialOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-xs hover:bg-amber-100"
            >
              <GraduationCap className="h-3.5 w-3.5 text-[#064E3B]" />
              Tutorial
            </button>
            {unlockedPhase >= 2 && (
              <>
                <Link
                  href="/dashboard/ai-upload"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#064E3B] shadow-xs hover:bg-emerald-100"
                >
                  <FolderUp className="h-3.5 w-3.5" />
                  Upload with AI
                </Link>
                <Link
                  href="/dashboard/ai"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-[#056B4B]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Assistant
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={toggleDark}
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {isCurrentRouteLocked ? (
            <div className="mx-auto my-10 max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center shadow-sm">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-700">
                <Lock className="h-7 w-7" />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                {lockedPhaseMeta.label} • Locked
              </div>
              <h1 className="mt-3 text-xl font-bold text-[var(--ink-primary)]">
                {lockedPhaseMeta.label}: {lockedPhaseMeta.shortTitle}
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
                We are currently focused on <strong>Phase 1 (Core Rentals &amp; Properties)</strong>.{" "}
                {lockedPhaseMeta.label} will unlock right after Phase 1 sign-off.
              </p>

              <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4 text-left">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Included in {lockedPhaseMeta.label}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {lockedPhaseMeta.modules.map((mod) => (
                    <span
                      key={mod}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]"
                    >
                      <CheckCircle2 className="h-3 w-3 text-[#064E3B]" /> {mod}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B4B]"
                >
                  Back to Phase 1 Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/dashboard/settings"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#064E3B]" /> Manage Phases in Settings
                </Link>
              </div>
            </div>
          ) : (
            <>
              <BeginnerModeBanner
                enabled={beginnerMode}
                onDisable={() => toggleBeginnerMode(false)}
                onOpenLesson={(lessonId) => {
                  setTutorialLessonId(lessonId);
                  setTutorialOpen(true);
                }}
                onStartTour={() => setTourOpen(true)}
              />
              {children}
            </>
          )}
        </main>
      </div>

      <TutorialCenter
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        initialLessonId={tutorialLessonId}
        beginnerMode={beginnerMode}
        onToggleBeginnerMode={toggleBeginnerMode}
        tourOpen={tourOpen}
        setTourOpen={setTourOpen}
      />
    </div>
  );
}
