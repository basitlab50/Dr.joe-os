"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  X,
  CheckCircle2,
  Circle,
  Sparkles,
  GraduationCap,
  Compass,
  Lightbulb,
  FolderUp,
  FileText,
  Building2,
  Shield,
  MessageCircle,
  Mail,
  AlertTriangle,
  Plus,
  ExternalLink,
  Video,
  ChevronRight,
  Radio,
} from "lucide-react";
import {
  TUTORIAL_LESSONS,
  GUIDED_TOUR_STEPS,
  SETUP_CHECKLIST,
  PAGE_GUIDES,
  TutorialScene,
} from "@/lib/tutorial-data";

const BEGINNER_KEY = "drjoe_beginner_mode_v1";
const CHECKLIST_KEY = "drjoe_tutorial_checklist_v1";
const CUSTOM_VIDEO_KEY = "drjoe_custom_tutorial_video_v1";

function toEmbedUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  if (url.includes("youtube.com/watch?v=")) {
    const id = new URL(url).searchParams.get("v");
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (url.includes("youtu.be/")) {
    const id = url.split("youtu.be/")[1]?.split(/[?&]/)[0];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (url.includes("loom.com/share/")) {
    return url.replace("/share/", "/embed/");
  }
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return null;
}

/** Rich animated visual UI mockup rendered inside the Video Lesson Player (zero external video files required!) */
function LessonVisualStage({ scene, playing }: { scene: TutorialScene; playing: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-emerald-900/20 bg-gradient-to-br from-[#064E3B] via-[#085c46] to-[#0B1320] p-5 text-white min-h-[250px] flex flex-col justify-between">
      {/* Top animated status bar */}
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-emerald-100 backdrop-blur-xs">
          <span className={`h-2 w-2 rounded-full bg-emerald-300 ${playing ? "animate-ping" : ""}`} />
          {scene.badge}
        </span>
        <span className="font-mono text-[10px] text-emerald-200/80">DR. JOE BUSINESS OS • INTERACTIVE DEMO</span>
      </div>

      {/* Center visual mockup tailored per scene */}
      <div className="my-4">
        {scene.visualKey === "ai-chat-voice" && (
          <div className="mx-auto max-w-md space-y-2.5 text-xs">
            <div className="ml-auto w-fit rounded-2xl bg-emerald-400/25 border border-emerald-300/30 px-3.5 py-2 text-emerald-50">
              “Check overdue tenants, create a follow-up task, and draft reminder emails.”
            </div>
            <div className="rounded-2xl bg-white/95 p-3 text-slate-900 shadow-lg space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#064E3B]">
                <Sparkles className="h-3.5 w-3.5" /> Dr. Joe AI — 3 Actions Completed
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">✓ Checked Overdue Rent</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">✓ Created Task</span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">✓ Drafted Emails</span>
              </div>
            </div>
          </div>
        )}

        {scene.visualKey === "ai-plus-upload" && (
          <div className="mx-auto max-w-md rounded-xl bg-white/95 p-3.5 text-slate-900 shadow-lg space-y-2.5 text-xs">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Ready to send (2 files) — Tap any file to preview
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <FileText className="h-4 w-4 text-red-600" />
                <span className="font-semibold">Oakwood_Property.pdf</span>
                <span className="text-slate-400">×</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <img src="/properties/emerald-oaks.jpg" alt="Property" className="h-6 w-6 rounded object-cover" />
                <span className="font-semibold">Oakwood_Photo.png</span>
                <span className="text-slate-400">×</span>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-emerald-600/40 bg-emerald-50/60 px-2.5 py-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#064E3B] text-white">
                <Plus className="h-3.5 w-3.5" />
              </span>
              <span className="flex-1 text-[11px] text-slate-700">Import this property + photo into Properties...</span>
              <span className="rounded-md bg-[#064E3B] px-2.5 py-1 text-[10px] font-semibold text-white">Send</span>
            </div>
          </div>
        )}

        {scene.visualKey === "ai-folder-sort" && (
          <div className="mx-auto max-w-md grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-xl bg-white/15 p-3 text-center border border-white/20">
              <FolderUp className="mx-auto mb-1 h-5 w-5 text-emerald-300" />
              <div className="font-semibold">1 Mixed Folder</div>
              <div className="text-[10px] text-emerald-200">PDF + CSV + Photos</div>
            </div>
            <div className="flex items-center justify-center">
              <div className="rounded-full bg-emerald-400/25 px-3 py-1.5 font-semibold text-emerald-100 animate-pulse">
                AI Sorting →
              </div>
            </div>
            <div className="space-y-1 text-[10px]">
              <div className="rounded-lg bg-white/95 px-2 py-1 font-semibold text-[#064E3B]">✓ Properties Tab</div>
              <div className="rounded-lg bg-white/95 px-2 py-1 font-semibold text-[#064E3B]">✓ Tenants Tab</div>
              <div className="rounded-lg bg-white/95 px-2 py-1 font-semibold text-[#064E3B]">✓ Wealth Wednesday</div>
            </div>
          </div>
        )}

        {scene.visualKey === "ai-duplicate-alert" && (
          <div className="mx-auto max-w-md rounded-xl border border-red-300 bg-white p-3.5 text-slate-900 shadow-lg space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-red-700">
              <AlertTriangle className="h-4 w-4" /> Duplicate Detected — Oakwood Apartments
            </div>
            <p className="text-[11px] text-slate-600">
              This property already exists in your portfolio. Choose how to proceed:
            </p>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-red-700 px-2.5 py-1 text-white">Skip Duplicate</span>
              <span className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-red-900">Update Existing</span>
              <span className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-700">Keep Both</span>
            </div>
          </div>
        )}

        {(scene.visualKey === "property-dossier" || scene.visualKey === "property-pnl") && (
          <div className="mx-auto max-w-md overflow-hidden rounded-xl bg-white text-slate-900 shadow-lg grid grid-cols-12">
            <img src="/properties/emerald-oaks.jpg" alt="Emerald Oaks" className="col-span-5 h-32 w-full object-cover" />
            <div className="col-span-7 p-3 space-y-1.5 text-xs">
              <div className="font-bold text-[#064E3B] flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" /> Emerald Oaks Apartments
              </div>
              <div className="text-[10px] text-slate-500">12 Units • Section 8 + Market Rent</div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
                <div className="rounded bg-emerald-50 p-1.5">
                  <div className="text-slate-500">Monthly Rent</div>
                  <div className="font-bold text-emerald-800">$18,450</div>
                </div>
                <div className="rounded bg-slate-100 p-1.5">
                  <div className="text-slate-500">P&L Export</div>
                  <div className="font-bold text-[#064E3B]">1-Page PDF →</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {scene.visualKey === "costs-insurance" && (
          <div className="mx-auto max-w-md rounded-xl bg-white/95 p-3.5 text-slate-900 shadow-lg space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-[#064E3B]">
              <span className="flex items-center gap-1.5"><Shield className="h-4 w-4" /> Unified Property Costs</span>
              <span className="rounded-md bg-[#064E3B] px-2 py-0.5 text-[10px] text-white">+ Add Cost</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
              <div className="rounded-lg bg-slate-100 p-2"><div className="text-slate-500">Maintenance</div><div className="font-bold text-slate-900">$2,480</div></div>
              <div className="rounded-lg bg-emerald-50 p-2"><div className="text-slate-500">Insurance</div><div className="font-bold text-emerald-800">$1,850</div></div>
              <div className="rounded-lg bg-amber-50 p-2"><div className="text-slate-500">Custom Costs</div><div className="font-bold text-amber-800">$940</div></div>
            </div>
          </div>
        )}

        {(scene.visualKey === "tenant-pdf-whatsapp" || scene.visualKey === "tenant-bulk-yearly") && (
          <div className="mx-auto max-w-md rounded-xl bg-white/95 p-3.5 text-slate-900 shadow-lg space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">Tenant Dossier — 2026 Yearly Report</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">Verified</span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#064E3B] px-2.5 py-1 text-white">
                <FileText className="h-3 w-3" /> Yearly Report PDF
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-white">
                <Mail className="h-3 w-3" /> Email Tenant
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2.5 py-1 text-white">
                <MessageCircle className="h-3 w-3" /> Share WhatsApp
              </span>
            </div>
          </div>
        )}

        {(scene.visualKey === "wealth-wednesday" || scene.visualKey === "csv-campaigns" || scene.visualKey === "overview-kpis") && (
          <div className="mx-auto max-w-md rounded-xl bg-white/95 p-3.5 text-slate-900 shadow-lg space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-[#064E3B]">
              <span className="flex items-center gap-1.5">
                {scene.visualKey === "csv-campaigns" ? <Mail className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
                {scene.visualKey === "csv-campaigns" ? "CSV Bulk Email Campaigns" : "Wealth Wednesday Live Guide"}
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px]">Ready</span>
            </div>
            <div className="text-[11px] text-slate-600">
              {scene.visualKey === "csv-campaigns"
                ? "Upload CSV contacts → Filter by Investors / Tenants / Leads → Send Direct or Bulk Emails in 1 click."
                : "Click any upcoming Wednesday episode to open Dr. Joe's full AI-prepared Speaker & Q&A Sheet."}
            </div>
          </div>
        )}
      </div>

      {/* Bottom caption bar */}
      <div className="rounded-lg bg-black/35 px-3.5 py-2.5 backdrop-blur-xs">
        <div className="text-xs font-bold text-white">{scene.title}</div>
        <div className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/95">{scene.caption}</div>
      </div>
    </div>
  );
}

/** Beginner Mode Guided Helper Strip shown at top of pages when Beginner Mode is ON */
export function BeginnerModeBanner({
  enabled,
  onDisable,
  onOpenLesson,
  onStartTour,
}: {
  enabled: boolean;
  onDisable: () => void;
  onOpenLesson: (lessonId: string) => void;
  onStartTour: () => void;
}) {
  const pathname = usePathname();
  if (!enabled) return null;

  const matchedKey =
    Object.keys(PAGE_GUIDES).find((k) => k === pathname) ||
    Object.keys(PAGE_GUIDES).find((k) => k !== "/dashboard" && pathname.startsWith(k)) ||
    "/dashboard";
  const guide = PAGE_GUIDES[matchedKey];
  if (!guide) return null;

  return (
    <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/85 px-4 py-3 text-xs text-emerald-950 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 rounded-lg bg-[#064E3B] p-1.5 text-white shrink-0">
            <Lightbulb className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-semibold text-white">
                Beginner Mode
              </span>
              <span className="font-semibold text-emerald-950">{guide.title}</span>
              <span className="text-emerald-900/80">— {guide.summary}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-emerald-900">
              {guide.tips.map((tip, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-[#064E3B]" /> {tip}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenLesson(guide.lessonId)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#056B4B]"
          >
            <Play className="h-3 w-3" /> Watch Guide
          </button>
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100"
          >
            <Compass className="h-3 w-3" /> 2-Min Tour
          </button>
          <button
            type="button"
            onClick={onDisable}
            title="Turn off Beginner Mode"
            className="rounded-lg p-1.5 text-emerald-800 hover:bg-emerald-200/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Main Tutorial Center Modal + Live Interactive Guided Tour */
export function TutorialCenter({
  open,
  onClose,
  initialLessonId,
  beginnerMode,
  onToggleBeginnerMode,
  tourOpen,
  setTourOpen,
}: {
  open: boolean;
  onClose: () => void;
  initialLessonId?: string | null;
  beginnerMode: boolean;
  onToggleBeginnerMode: (next: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<"videos" | "checklist" | "custom">("videos");
  const [selectedLessonId, setSelectedLessonId] = useState<string>(TUTORIAL_LESSONS[0].id);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);

  // Guided Tour state
  const [tourIndex, setTourIndex] = useState(0);
  const [tourVoice, setTourVoice] = useState(false);

  // Checklist state
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  // Optional custom YouTube/Loom/MP4 video link
  const [customVideoUrl, setCustomVideoUrl] = useState("");
  const [savedVideoUrl, setSavedVideoUrl] = useState("");

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (initialLessonId) {
      setSelectedLessonId(initialLessonId);
      setSceneIndex(0);
      setProgress(0);
      setActiveTab("videos");
    }
  }, [initialLessonId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(CHECKLIST_KEY);
      if (raw) setCompletedIds(JSON.parse(raw));
      const vid = localStorage.getItem(CUSTOM_VIDEO_KEY);
      if (vid) {
        setSavedVideoUrl(vid);
        setCustomVideoUrl(vid);
      }
    } catch {
      // ignore
    }
  }, []);

  // Auto-check checklist milestones when visiting pages
  useEffect(() => {
    const match = SETUP_CHECKLIST.find((c) => pathname.startsWith(c.matchPath));
    if (match) {
      setCompletedIds((prev) => {
        if (prev.includes(match.id)) return prev;
        const next = [...prev, match.id];
        try {
          localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, [pathname]);

  const lesson = TUTORIAL_LESSONS.find((l) => l.id === selectedLessonId) || TUTORIAL_LESSONS[0];
  const scene = lesson.scenes[sceneIndex] || lesson.scenes[0];

  const stopNarration = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakNarration = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    },
    []
  );

  // Stop playback when modal closes
  useEffect(() => {
    if (!open) {
      setPlaying(false);
      stopNarration();
    }
  }, [open, stopNarration]);

  // Playback timer & auto-advance scenes like a real video player
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!playing || !open) return;

    if (voiceOn) {
      speakNarration(scene.narration);
    }

    const totalMs = (scene.durationSec || 7) * 1000;
    const stepMs = 100;
    let elapsed = 0;
    setProgress(0);

    timerRef.current = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setProgress(pct);
      if (elapsed >= totalMs) {
        if (timerRef.current) clearInterval(timerRef.current);
        if (sceneIndex + 1 < lesson.scenes.length) {
          setSceneIndex((idx) => idx + 1);
        } else {
          setPlaying(false);
        }
      }
    }, stepMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, open, scene, sceneIndex, lesson.scenes.length, voiceOn, speakNarration]);

  // Guided Tour voiceover
  useEffect(() => {
    if (!tourOpen) {
      stopNarration();
      return;
    }
    const step = GUIDED_TOUR_STEPS[tourIndex];
    if (tourVoice && step) {
      speakNarration(`${step.title}. ${step.description}`);
    }
  }, [tourOpen, tourIndex, tourVoice, speakNarration, stopNarration]);

  const toggleChecklistItem = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const tourStep = GUIDED_TOUR_STEPS[tourIndex] || GUIDED_TOUR_STEPS[0];
  const embedUrl = toEmbedUrl(savedVideoUrl);

  return (
    <>
      {/* Main Tutorial Center Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-2xl">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[#064E3B] px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-white/15 p-2">
                  <GraduationCap className="h-5 w-5 text-emerald-200" />
                </div>
                <div>
                  <h2 className="text-base font-bold">Dr. Joe Business OS — Interactive Tutorial &amp; Guide</h2>
                  <p className="text-[11px] text-emerald-200">
                    Visual walkthroughs, 2-minute guided tour, Beginner Mode, and quick-start checklist
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleBeginnerMode(!beginnerMode)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    beginnerMode
                      ? "bg-emerald-300 text-[#064E3B]"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Beginner Mode: {beginnerMode ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setTourIndex(0);
                    setTourOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-emerald-50"
                >
                  <Compass className="h-3.5 w-3.5" /> Start 2-Min Tour
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/15"
                  aria-label="Close tutorial"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] px-6 py-2.5 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("videos")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                    activeTab === "videos"
                      ? "bg-[#064E3B] text-white"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  }`}
                >
                  <Play className="h-3.5 w-3.5" /> Visual Video Walkthroughs (6)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("checklist")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                    activeTab === "checklist"
                      ? "bg-[#064E3B] text-white"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Quick-Start Checklist ({completedIds.length}/
                  {SETUP_CHECKLIST.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("custom")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${
                    activeTab === "custom"
                      ? "bg-[#064E3B] text-white"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  }`}
                >
                  <Video className="h-3.5 w-3.5" /> Custom Video Link
                </button>
              </div>
            </div>

            {/* Tab 1: Visual Video Walkthrough Player */}
            {activeTab === "videos" && (
              <div className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-12">
                {/* Left: Interactive Visual Player */}
                <div className="space-y-3 lg:col-span-7">
                  <LessonVisualStage scene={scene} playing={playing} />

                  {/* Video Controls Bar */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-2.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                      <div
                        className="h-full bg-[#064E3B] transition-all duration-100"
                        style={{ width: `${playing ? progress : Math.round(((sceneIndex + 1) / lesson.scenes.length) * 100)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPlaying(false);
                            stopNarration();
                            setSceneIndex((i) => Math.max(0, i - 1));
                          }}
                          disabled={sceneIndex === 0}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 disabled:opacity-40"
                          title="Previous scene"
                        >
                          <SkipBack className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (playing) {
                              setPlaying(false);
                              stopNarration();
                            } else {
                              if (sceneIndex >= lesson.scenes.length - 1 && progress >= 100) {
                                setSceneIndex(0);
                              }
                              setPlaying(true);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-1.5 font-semibold text-white hover:bg-[#056B4B]"
                        >
                          {playing ? (
                            <>
                              <Pause className="h-3.5 w-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" /> Play Walkthrough
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPlaying(false);
                            stopNarration();
                            setSceneIndex((i) => Math.min(lesson.scenes.length - 1, i + 1));
                          }}
                          disabled={sceneIndex >= lesson.scenes.length - 1}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 disabled:opacity-40"
                          title="Next scene"
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !voiceOn;
                            setVoiceOn(next);
                            if (!next) stopNarration();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[11px] font-medium"
                        >
                          {voiceOn ? (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-[#064E3B]" /> Voice ON
                            </>
                          ) : (
                            <>
                              <VolumeX className="h-3.5 w-3.5 text-[var(--ink-muted)]" /> Muted
                            </>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          router.push(lesson.href);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#064E3B]/30 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100"
                      >
                        {lesson.actionLabel} <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: 6-Lesson Playlist */}
                <div className="space-y-2 lg:col-span-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Interactive Walkthrough Lessons
                  </div>
                  <div className="space-y-1.5">
                    {TUTORIAL_LESSONS.map((item) => {
                      const active = item.id === lesson.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setPlaying(false);
                            stopNarration();
                            setSelectedLessonId(item.id);
                            setSceneIndex(0);
                            setProgress(0);
                          }}
                          className={`flex w-full items-start justify-between gap-2 rounded-xl border p-3 text-left text-xs transition-all ${
                            active
                              ? "border-[#064E3B] bg-emerald-50/70 shadow-2xs"
                              : "border-[var(--border-subtle)] bg-[var(--surface)] hover:bg-[var(--linen-soft)]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                active ? "bg-[#064E3B] text-white" : "bg-[var(--linen-warm)] text-[#064E3B]"
                              }`}
                            >
                              {item.number}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-[var(--ink-primary)]">{item.title}</div>
                              <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--ink-muted)]">
                                {item.summary}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-[var(--ink-muted)]">
                            {item.duration}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Quick-Start Checklist */}
            {activeTab === "checklist" && (
              <div className="p-6 space-y-4 text-xs">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center justify-between font-semibold text-emerald-950">
                    <span>First-Time Explorer Progress</span>
                    <span>
                      {completedIds.length} of {SETUP_CHECKLIST.length} Completed
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-200">
                    <div
                      className="h-full bg-[#064E3B] transition-all"
                      style={{ width: `${Math.round((completedIds.length / SETUP_CHECKLIST.length) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {SETUP_CHECKLIST.map((item) => {
                    const done = completedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                          done
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-[var(--border-subtle)] bg-[var(--surface)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleChecklistItem(item.id)}
                          className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B]" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                          )}
                          <div>
                            <div className={`font-semibold ${done ? "line-through text-[var(--ink-muted)]" : "text-[var(--ink-primary)]"}`}>
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)]">{item.description}</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            router.push(item.href);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-50"
                        >
                          Try Now <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 3: Optional Custom Video Embed */}
            {activeTab === "custom" && (
              <div className="p-6 space-y-4 text-xs">
                <p className="text-[var(--ink-secondary)]">
                  Want to embed a personal screen-recording walkthrough later? Paste any <strong>YouTube</strong>,{" "}
                  <strong>Loom</strong>, or direct <strong>MP4</strong> link below and it will play right inside the Tutorial Center.
                </p>
                <div className="flex gap-2">
                  <input
                    value={customVideoUrl}
                    onChange={(e) => setCustomVideoUrl(e.target.value)}
                    placeholder="https://www.loom.com/share/... or https://youtu.be/..."
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSavedVideoUrl(customVideoUrl.trim());
                      try {
                        localStorage.setItem(CUSTOM_VIDEO_KEY, customVideoUrl.trim());
                      } catch {
                        // ignore
                      }
                    }}
                    className="rounded-lg bg-[#064E3B] px-4 py-2 font-semibold text-white hover:bg-[#056B4B]"
                  >
                    Save Video
                  </button>
                </div>

                {embedUrl ? (
                  embedUrl.endsWith(".mp4") ? (
                    <video src={embedUrl} controls className="w-full rounded-xl border border-[var(--border-subtle)] max-h-[380px]" />
                  ) : (
                    <iframe
                      src={embedUrl}
                      title="Custom Walkthrough Video"
                      allowFullScreen
                      className="h-[360px] w-full rounded-xl border border-[var(--border-subtle)]"
                    />
                  )
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--linen-soft)] p-10 text-center text-[var(--ink-muted)]">
                    No custom video link saved yet — the 6 built-in interactive visual walkthroughs work out of the box!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Floating 2-Minute Guided Spotlight Tour */}
      {tourOpen && (
        <div className="fixed bottom-5 right-5 z-50 w-[370px] max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[#064E3B] bg-[var(--surface)] p-5 shadow-2xl text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B]">
              <Compass className="h-3.5 w-3.5" />
              Guided Tour • Step {tourStep.stepNumber} of {GUIDED_TOUR_STEPS.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const next = !tourVoice;
                  setTourVoice(next);
                  if (!next) stopNarration();
                }}
                className="rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                title={tourVoice ? "Mute tour voice" : "Read tour steps aloud"}
              >
                {tourVoice ? <Volume2 className="h-3.5 w-3.5 text-[#064E3B]" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTourOpen(false);
                  stopNarration();
                }}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--linen-warm)]"
                aria-label="Close tour"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <h3 className="mt-3 text-sm font-bold text-[var(--ink-primary)]">{tourStep.title}</h3>
          <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">{tourStep.description}</p>

          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-950">
            <strong>Try this:</strong> {tourStep.tryItTip}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => router.push(tourStep.href)}
              className="inline-flex items-center gap-1 font-semibold text-[#064E3B] hover:underline"
            >
              Open {tourStep.moduleName} <ExternalLink className="h-3 w-3" />
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={tourIndex === 0}
                onClick={() => {
                  const prevIdx = Math.max(0, tourIndex - 1);
                  setTourIndex(prevIdx);
                  router.push(GUIDED_TOUR_STEPS[prevIdx].href);
                }}
                className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 font-medium disabled:opacity-40"
              >
                Back
              </button>
              {tourIndex < GUIDED_TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = tourIndex + 1;
                    setTourIndex(nextIdx);
                    router.push(GUIDED_TOUR_STEPS[nextIdx].href);
                  }}
                  className="rounded-lg bg-[#064E3B] px-3.5 py-1.5 font-semibold text-white hover:bg-[#056B4B]"
                >
                  Next Step →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTourOpen(false);
                    stopNarration();
                  }}
                  className="rounded-lg bg-[#064E3B] px-3.5 py-1.5 font-semibold text-white hover:bg-[#056B4B]"
                >
                  Finish Tour ✓
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function useBeginnerMode() {
  const [beginnerMode, setBeginnerMode] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(BEGINNER_KEY);
    // Default ON for brand-new users so Dr. Joe sees helpful tips right away!
    if (saved === null) {
      setBeginnerMode(true);
    } else {
      setBeginnerMode(saved === "true");
    }
  }, []);

  const toggleBeginnerMode = useCallback((next: boolean) => {
    setBeginnerMode(next);
    try {
      localStorage.setItem(BEGINNER_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  return { beginnerMode, toggleBeginnerMode };
}
