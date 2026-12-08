"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/format";
import { Permission } from "@/lib/permissions";
import { BeginnerModeBanner, TutorialCenter, useBeginnerMode } from "@/components/TutorialCenter";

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
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard:read" },
  { label: "AI Assistant", href: "/dashboard/ai", icon: Sparkles, permission: "ai:use" },
  { label: "Upload with AI", href: "/dashboard/ai-upload", icon: FolderUp, permission: "ai:use", phaseBadge: "AI" },
  { label: "Wealth Wednesday", href: "/dashboard/wealth-wednesday", icon: Radio, permission: "dashboard:read" },
  { label: "Properties", href: "/dashboard/properties", icon: Building2, permission: "properties:read" },
  { label: "Tenants", href: "/dashboard/tenants", icon: Users, permission: "tenants:read" },
  { label: "Section 8", href: "/dashboard/section8", icon: ShieldCheck, permission: "section8:read" },
  { label: "Staff", href: "/dashboard/staff", icon: UserCog, permission: "staff:read" },
  { label: "Maintenance & Costs", href: "/dashboard/maintenance", icon: Wrench, permission: "maintenance:read" },
  { label: "Finance", href: "/dashboard/finance", icon: Landmark, permission: "finance:read" },
  { label: "Company Drive", href: "/dashboard/documents", icon: HardDrive, permission: "documents:read" },
  { label: "File Sharing", href: "/dashboard/file-sharing", icon: FolderLock, permission: "documents:read" },
  { label: "Meetings", href: "/dashboard/meetings", icon: Video, permission: "meetings:read" },
  { label: "Calendar", href: "/dashboard/calendar", icon: Calendar, permission: "calendar:read" },
  { label: "Messages", href: "/dashboard/messages", icon: MessageSquare, permission: "messages:read" },
  { label: "Email Campaigns", href: "/dashboard/campaigns", icon: Mail, permission: "campaigns:read" },
  { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare, permission: "tasks:read" },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3, permission: "reports:read" },
  { label: "Automations", href: "/dashboard/automations", icon: Workflow, permission: "automations:read" },
  { label: "Settings", href: "/dashboard/settings", icon: Settings, permission: "settings:read" },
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
  const { beginnerMode, toggleBeginnerMode } = useBeginnerMode();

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

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <Link
          href="/dashboard/workspace"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "mb-2 flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors",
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

        {visibleItems.map((item) => {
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
                active
                  ? "bg-[#FBF8F3] text-[#064E3B] shadow-xs"
                  : "text-emerald-100/90 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.phaseBadge && (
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
              )}
            </Link>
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
              <span>Phase 1 Core OS Active</span>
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
