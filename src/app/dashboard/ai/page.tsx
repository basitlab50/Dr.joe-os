"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Mic,
  MicOff,
  AudioLines,
  Send,
  Volume2,
  VolumeX,
  Sparkles,
  Plus,
  CheckCircle2,
  XCircle,
  Square,
  MessageSquare,
  ShieldAlert,
  Radio,
  PhoneOff,
  BookOpen,
  Trash2,
  Download,
  Mail,
  FolderUp,
  Upload,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react";
import Link from "next/link";
import { PageHeader, StatusBadge, Modal } from "@/components/ui/Primitives";
import { cn, formatDate } from "@/lib/format";
import { AnalyzedIntakeItem, INTAKE_DESTINATIONS, IntakeDestination } from "@/lib/ai/intake-types";

interface DraftPreview {
  kind: "letter" | "campaign";
  recipientName?: string;
  recipientEmail?: string;
  targetGroup?: string;
  recipientCount?: number;
  letterType?: string;
  subject: string;
  body: string;
}

interface ParsedToolCall {
  toolName: string;
  requiresConfirmation?: boolean;
  pendingActionId?: string;
  draftPreview?: DraftPreview;
  downloadUrl?: string;
}

interface SentAttachmentBadge {
  name: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl?: string | null;
}

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  attachments?: SentAttachmentBadge[];
  toolCallsJson?: string | null;
  createdAt?: string;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 900_000) return file;
  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82)
    );
    if (!blob) return file;
    const newName = file.name.replace(/\.[^.]+$/, ".jpg");
    return new File([blob], newName, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

interface ConversationSummary {
  id: string;
  title: string;
  mode: string;
  updatedAt: string;
}

interface AiActionLog {
  id: string;
  toolName: string;
  status: string;
  summary: string;
  createdAt: string;
}

interface PlaybookRule {
  id: string;
  title: string;
  category: string;
  instruction: string;
  isActive: boolean;
  createdAt: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult:
    | ((e: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface PendingAttachment {
  id: string;
  file: File;
  relativePath: string;
  previewUrl: string | null;
  textPreview: string | null;
  ready: boolean;
}

const STORAGE_DRAFT_KEY = "drjoe_ai_draft_input_v1";
const STORAGE_CONV_KEY = "drjoe_ai_active_conv_v1";
const STORAGE_STAGED_KEY = "drjoe_ai_staged_files_v1";
const STORAGE_LOCAL_MSGS_KEY = "drjoe_ai_local_msgs_v1";

function readLocalMsgs(convKey: string): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_MSGS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ChatMessage[]>;
    return Array.isArray(map[convKey]) ? map[convKey] : [];
  } catch {
    return [];
  }
}

function appendLocalMsgs(convKey: string, nextMsgs: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_MSGS_KEY);
    const map: Record<string, ChatMessage[]> = raw ? JSON.parse(raw) : {};
    const existing = Array.isArray(map[convKey]) ? map[convKey] : [];
    const seen = new Set(existing.map((m) => m.id));
    const merged = [...existing];
    for (const m of nextMsgs) {
      if (!seen.has(m.id)) {
        // Strip transient blob previewUrl so it serializes cleanly
        merged.push({
          ...m,
          createdAt: m.createdAt || new Date().toISOString(),
          attachments: m.attachments?.map((a) => ({ ...a, previewUrl: null })),
        });
      }
    }
    map[convKey] = merged.slice(-40);
    localStorage.setItem(STORAGE_LOCAL_MSGS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

const SUGGESTED_PROMPTS = [
  "What is the social media manager doing right now?",
  "Assign a task to the social media manager to make two posts on social media about wealth building by Friday.",
  "Schedule a meeting with the social media manager tomorrow at 10 AM about wealth building.",
  "Find Marcus Vance's email and draft an eviction notice letter for him.",
  "Send a bulk email to all my contacts about our wealth building program.",
  "Give me a monthly financial report.",
  "Add a new tenant named James Carter, email james@example.com, phone 202-555-0199.",
  "Show me the outstanding maintenance requests.",
];

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export default function AIAssistantPage() {
  const [activeTab, setActiveTab] = useState<"assistant" | "playbook">("assistant");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [recentActions, setRecentActions] = useState<AiActionLog[]>([]);
  const [aiProvider, setAiProvider] = useState<"groq" | "openai" | "local">("local");
  const [whisperEnabled, setWhisperEnabled] = useState(false);

  // Playbook state
  const [rules, setRules] = useState<PlaybookRule[]>([]);
  const [ruleForm, setRuleForm] = useState({ title: "", category: "Operations", instruction: "" });
  const [savingRule, setSavingRule] = useState(false);

  // Editable draft overrides keyed by pendingActionId
  const [draftEdits, setDraftEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [resolvedActions, setResolvedActions] = useState<Record<string, string>>({});

  // Composer & Dictation
  const [input, setInput] = useState("");
  const [isDictating, setIsDictating] = useState(false);
  const [sending, setSending] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);

  // Interactive Voice Mode (comfortable 2.4s auto-send default + manual Send Now + optional unlimited pause)
  const [interactiveOpen, setInteractiveOpen] = useState(false);
  const [interactiveListening, setInteractiveListening] = useState(false);
  const [autoSendOnPause, setAutoSendOnPause] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("Tap to start speaking");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>("");
  const [confirmBusyId, setConfirmBusyId] = useState<string | null>(null);

  // Inline AI Upload & File Sorting (+ button right in the AI text bar)
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<PendingAttachment | null>(null);
  const [stagedFiles, setStagedFiles] = useState<AnalyzedIntakeItem[]>([]);
  const [analyzingFiles, setAnalyzingFiles] = useState(false);
  const [committingFiles, setCommittingFiles] = useState(false);
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);
  const chatFolderInputRef = useRef<HTMLInputElement | null>(null);

  const dictateRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const dictatePrefixRef = useRef<string>("");
  const whisperRecorderRef = useRef<MediaRecorder | null>(null);
  const whisperStreamRef = useRef<MediaStream | null>(null);
  const vadIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const vadAudioCtxRef = useRef<AudioContext | null>(null);
  const interactiveRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const interactiveTranscriptRef = useRef<string>("");
  const sentForSessionRef = useRef<boolean>(false);
  const interactiveOpenRef = useRef<boolean>(false);
  const autoSendOnPauseRef = useRef<boolean>(true);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    interactiveOpenRef.current = interactiveOpen;
  }, [interactiveOpen]);

  useEffect(() => {
    autoSendOnPauseRef.current = autoSendOnPause;
  }, [autoSendOnPause]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices(list);
        setSelectedVoiceName((prev) => {
          if (prev) return prev;
          const preferred =
            list.find(
              (v) =>
                v.lang.startsWith("en-US") &&
                /natural|aria|guy|jenny|google us english|samantha|david|zira/i.test(v.name)
            ) ||
            list.find((v) => v.lang.startsWith("en")) ||
            list[0];
          return preferred?.name || "";
        });
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const loadHistory = useCallback(async (convId?: string | null) => {
    const targetConv =
      convId !== undefined
        ? convId
        : typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_CONV_KEY)
          : null;
    const qs = targetConv ? `?conversationId=${encodeURIComponent(targetConv)}` : "";
    const res = await fetch(`/api/ai/chat${qs}`);
    if (res.ok) {
      const data = await res.json();
      setAiProvider(data.aiProvider || (data.openaiConfigured ? "openai" : "local"));
      setWhisperEnabled(Boolean(data.whisperEnabled));
      setConversations(data.conversations || []);
      const resolvedId: string | null = data.activeConversationId || null;
      setActiveConvId(resolvedId);
      if (typeof window !== "undefined" && resolvedId) {
        localStorage.setItem(STORAGE_CONV_KEY, resolvedId);
      }

      const dbMsgs: ChatMessage[] = data.messages || [];
      const localKey = resolvedId || "default";
      const localExtras = [
        ...readLocalMsgs(localKey),
        ...(resolvedId ? readLocalMsgs("default") : []),
      ];
      const dbIds = new Set(dbMsgs.map((m) => m.id));
      const merged = [
        ...dbMsgs,
        ...localExtras.filter((m) => !dbIds.has(m.id)),
      ].sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return ta - tb;
      });
      setMessages(merged);
      setRecentActions(data.recentActions || []);
    }
  }, []);

  // Restore draft text & staged upload queue when returning from another tab
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedDraft = localStorage.getItem(STORAGE_DRAFT_KEY);
      if (savedDraft) setInput(savedDraft);
      const savedStaged = localStorage.getItem(STORAGE_STAGED_KEY);
      if (savedStaged) {
        const parsed = JSON.parse(savedStaged);
        if (Array.isArray(parsed) && parsed.length > 0) setStagedFiles(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persist draft text as you type so switching tabs never erases it
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (input) localStorage.setItem(STORAGE_DRAFT_KEY, input);
      else localStorage.removeItem(STORAGE_DRAFT_KEY);
    } catch {
      // ignore
    }
  }, [input]);

  // Persist staged sorting queue across tab switches
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (stagedFiles.length > 0) {
        localStorage.setItem(STORAGE_STAGED_KEY, JSON.stringify(stagedFiles));
      } else {
        localStorage.removeItem(STORAGE_STAGED_KEY);
      }
    } catch {
      // ignore
    }
  }, [stagedFiles]);

  const loadPlaybook = useCallback(async () => {
    const res = await fetch("/api/ai/playbook");
    if (res.ok) {
      const data = await res.json();
      setRules(data.rules || []);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    loadPlaybook();
  }, [loadHistory, loadPlaybook]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveTranscript]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      dictateRecRef.current?.abort();
      interactiveRecRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearSilenceTimer]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, []);

  const startInteractiveListeningRef = useRef<() => void>(() => {});

  const speakText = useCallback(
    (text: string, autoContinueInteractive = false) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const clean = text.trim();
      if (!clean) return;

      const synth = window.speechSynthesis;
      const wasSpeaking = synth.speaking || synth.pending;
      if (wasSpeaking) synth.cancel();

      const run = () => {
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.lang = "en-US";
        utterance.rate = 1.04;
        utterance.volume = 1.0;

        const available = synth.getVoices();
        const chosen =
          available.find((v) => v.name === selectedVoiceName) ||
          available.find((v) => v.lang.startsWith("en-US")) ||
          available.find((v) => v.lang.startsWith("en")) ||
          available[0];
        if (chosen) utterance.voice = chosen;

        utteranceRef.current = utterance;
        utterance.onstart = () => {
          setIsSpeaking(true);
          setVoiceStatus("Dr. Joe AI is speaking...");
        };
        utterance.onend = () => {
          setIsSpeaking(false);
          utteranceRef.current = null;
          if (autoContinueInteractive && interactiveOpenRef.current) {
            setVoiceStatus("Listening for your next instruction...");
            // 650ms echo guard so laptop speaker decay never triggers the mic
            setTimeout(() => startInteractiveListeningRef.current(), 650);
          } else {
            setVoiceStatus("Tap the orb to speak");
          }
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          utteranceRef.current = null;
        };

        synth.resume();
        synth.speak(utterance);
      };

      if (wasSpeaking) setTimeout(run, 70);
      else run();
    },
    [selectedVoiceName]
  );

  const commitStagedFiles = useCallback(
    async (overrideItems?: AnalyzedIntakeItem[], mode: "TEXT" | "VOICE" = "TEXT") => {
      const list = overrideItems || stagedFiles;
      const ready = list.filter((it) => it.selected && it.destination !== "NEEDS_CLARIFICATION");
      if (ready.length === 0) {
        const msg =
          "Some attached files still need your input on where to place them. Pick a destination in the tray or tell me where to put them.";
        setMessages((prev) => [...prev, { id: `intake-warn-${Date.now()}`, role: "ASSISTANT", content: msg }]);
        if (mode === "VOICE" || voiceReplyEnabled) speakText(msg, mode === "VOICE");
        return;
      }

      setCommittingFiles(true);
      try {
        const res = await fetch("/api/ai/intake/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: list }),
        });
        let data: Record<string, unknown> = {};
        try {
          data = await res.json();
        } catch {
          data = { error: `Server returned status ${res.status} while saving files.` };
        }
        if (!res.ok) {
          const errMsg = `I ran into an error while saving your files: ${String(data.error || `HTTP ${res.status}`)}. Please try again or check the file format.`;
          setVoiceError(errMsg);
          setMessages((prev) => [...prev, { id: `intake-err-${Date.now()}`, role: "ASSISTANT", content: errMsg }]);
          return;
        }

        const committedIds = new Set(
          ((data.results || []) as Array<{ id: string }>).map((r) => r.id)
        );
        setStagedFiles((prev) => prev.filter((it) => !committedIds.has(it.id)));

        const summaryLines = ((data.results || []) as Array<{ fileName: string; destinationLabel: string; detail: string }>)
          .map((r) => `• ${r.fileName} → ${r.destinationLabel} (${r.detail})`)
          .join("\n");
        const reply = `Done! I uploaded and sorted ${data.totalFilesProcessed} file${data.totalFilesProcessed === 1 ? "" : "s"} (${data.totalRecordsCreated} database records created, ${data.totalFilesArchived} files archived):\n${summaryLines}`;

        const doneMsg: ChatMessage = {
          id: `intake-done-${Date.now()}`,
          role: "ASSISTANT",
          content: reply,
          createdAt: new Date().toISOString(),
        };
        appendLocalMsgs(activeConvId || "default", [doneMsg]);
        setMessages((prev) => [...prev, doneMsg]);
        const spoken = `Done! I uploaded and sorted ${data.totalFilesProcessed} files into their right places.`;
        if (mode === "VOICE") speakText(spoken, true);
        else if (voiceReplyEnabled) speakText(spoken, false);
        loadHistory(activeConvId || undefined);
      } catch {
        setVoiceError("Network error while committing uploaded files.");
      } finally {
        setCommittingFiles(false);
      }
    },
    [stagedFiles, voiceReplyEnabled, speakText, activeConvId]
  );

  const handleChatFilesSelected = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachMenuOpen(false);
    setVoiceError(null);

    const files = Array.from(fileList).filter(
      (f) => !f.name.startsWith(".") && f.name.toLowerCase() !== "thumbs.db"
    );
    if (files.length === 0) return;

    // 1. Add immediately in "loading" state in the composer box (do NOT send to AI yet!)
    const initial: PendingAttachment[] = files.map((file, idx) => ({
      id: `att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      previewUrl: null,
      textPreview: null,
      ready: false,
    }));
    setPendingAttachments((prev) => [...prev, ...initial]);

    // 2. Prepare instant local previews (blob URL for images/PDFs, text snippet for CSV/TXT/JSON)
    for (const item of initial) {
      const lower = item.file.name.toLowerCase();
      let previewUrl: string | null = null;
      let textPreview: string | null = null;

      if (item.file.type.startsWith("image/") || item.file.type === "application/pdf" || lower.endsWith(".pdf")) {
        previewUrl = URL.createObjectURL(item.file);
      } else if (
        item.file.type.startsWith("text/") ||
        lower.endsWith(".csv") ||
        lower.endsWith(".txt") ||
        lower.endsWith(".md") ||
        lower.endsWith(".json")
      ) {
        try {
          const txt = await item.file.text();
          textPreview = txt.slice(0, 4000);
        } catch {
          textPreview = null;
        }
      }

      setPendingAttachments((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, previewUrl, textPreview, ready: true } : p))
      );
    }
  }, []);

  const removePendingAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }, []);

  const sendMessage = useCallback(
    async (text: string, mode: "TEXT" | "VOICE" = "TEXT") => {
      const trimmed = text.trim();
      const hasPendingFiles = pendingAttachments.length > 0;
      if ((!trimmed && !hasPendingFiles) || sending) return;

      clearSilenceTimer();
      stopSpeaking();
      setSending(true);
      if (mode === "TEXT") setInput("");
      setLiveTranscript("");
      interactiveTranscriptRef.current = "";
      setVoiceStatus("Executing...");

      // 1. If user has files staged in the composer box, send files one-by-one (avoids Vercel 4.5MB limit!) + show visual file cards!
      if (hasPendingFiles) {
        const filesToSend = [...pendingAttachments];
        const attachmentBadges: SentAttachmentBadge[] = filesToSend.map((p) => ({
          name: p.file.name,
          sizeBytes: p.file.size,
          mimeType: p.file.type,
          previewUrl: p.file.type.startsWith("image/") ? p.previewUrl : null,
        }));

        const userUploadMsg: ChatMessage = {
          id: `u-att-${Date.now()}`,
          role: "USER",
          content: trimmed,
          attachments: attachmentBadges,
          createdAt: new Date().toISOString(),
        };
        appendLocalMsgs(activeConvId || "default", [userUploadMsg]);
        setMessages((prev) => [...prev, userUploadMsg]);
        setPendingAttachments([]);
        setAnalyzingFiles(true);

        try {
          const allNewItems: AnalyzedIntakeItem[] = [];
          const fileErrors: string[] = [];

          for (const p of filesToSend) {
            const uploadFile = await compressImageIfNeeded(p.file);
            const fd = new FormData();
            fd.append("files", uploadFile);
            fd.append("paths", p.relativePath);
            if (trimmed) fd.append("instruction", trimmed);

            const res = await fetch("/api/ai/intake/analyze", { method: "POST", body: fd });
            let data: { items?: AnalyzedIntakeItem[]; aiMessage?: string; error?: string } = {};
            try {
              data = await res.json();
            } catch {
              data = {
                error:
                  res.status === 413
                    ? `"${p.file.name}" exceeds Vercel's 4.5 MB limit.`
                    : `Server returned status ${res.status} for "${p.file.name}".`,
              };
            }
            if (!res.ok) {
              fileErrors.push(data.error || `Could not read "${p.file.name}" (HTTP ${res.status}).`);
            } else if (Array.isArray(data.items)) {
              allNewItems.push(...data.items);
            }
          }

          if (allNewItems.length === 0) {
            const errMsg = `I couldn't process your uploaded files:\n${fileErrors.join("\n") || "Unknown error."}`;
            setVoiceError(errMsg);
            setMessages((prev) => [
              ...prev,
              { id: `ai-intake-err-${Date.now()}`, role: "ASSISTANT", content: errMsg },
            ]);
            return;
          }

          const combined = [...stagedFiles, ...allNewItems];
          setStagedFiles(combined);

          const wantsImmediateImport =
            /\b(upload|import|add|put|save|fill|create|go ahead|sort all)\b/i.test(trimmed);
          const confusedItems = allNewItems.filter(
            (it) => it.needsClarification || it.destination === "NEEDS_CLARIFICATION"
          );

          // If there's a property doc + a sibling image, auto-mark the image as PROPERTIES too so it doesn't pause unnecessarily!
          const hasPropDoc = allNewItems.some((it) => it.destination === "PROPERTIES" && it.fileKind !== "image");
          const normalizedCombined = hasPropDoc
            ? combined.map((it) =>
                it.fileKind === "image" && (it.needsClarification || it.destination === "NEEDS_CLARIFICATION")
                  ? { ...it, destination: "PROPERTIES" as IntakeDestination, needsClarification: false, confidence: "HIGH" as const }
                  : it
              )
            : combined;
          if (hasPropDoc) setStagedFiles(normalizedCombined);

          const remainingConfused = normalizedCombined.filter(
            (it) => it.needsClarification || it.destination === "NEEDS_CLARIFICATION"
          );
          const duplicatesFound = normalizedCombined.filter((it) => it.isDuplicate);

          if (wantsImmediateImport && remainingConfused.length === 0 && duplicatesFound.length === 0) {
            setAnalyzingFiles(false);
            setSending(false);
            await commitStagedFiles(normalizedCombined, mode);
            return;
          }

          const destLabel = (d: string) =>
            INTAKE_DESTINATIONS.find((opt) => opt.value === d)?.label || d;
          const lines: string[] = [
            `I finished reading ${allNewItems.length} file${allNewItems.length === 1 ? "" : "s"}:`,
            ...normalizedCombined
              .filter((it) => allNewItems.some((n) => n.id === it.id))
              .map(
                (r) =>
                  `• ${r.fileName} → ${destLabel(r.destination)}${r.recordCount > 0 ? ` (${r.recordCount} record${r.recordCount === 1 ? "" : "s"} extracted)` : ""}${r.isDuplicate ? " [DUPLICATE DETECTED]" : ""}`
              ),
          ];
          if (fileErrors.length > 0) {
            lines.push(`\nIssues:\n• ${fileErrors.join("\n• ")}`);
          }
          if (duplicatesFound.length > 0) {
            lines.push(`\n⚠️ Duplicate Alert — ${duplicatesFound.length} item${duplicatesFound.length === 1 ? "" : "s"} already exist in your system:`);
            duplicatesFound.forEach((d) => {
              lines.push(`• ${d.fileName}: ${d.duplicateReason}`);
            });
            lines.push(`Use the Duplicate Action selector below each flagged file to choose "Skip Duplicate", "Update Existing", or "Keep Both", then click "Upload & Sort All".`);
          }
          if (remainingConfused.length > 0) {
            lines.push(`\nI need your direction on ${remainingConfused.length} file${remainingConfused.length === 1 ? "" : "s"}:`);
            remainingConfused.forEach((c) => {
              lines.push(`• ${c.fileName}: ${c.clarificationQuestion || "Where should I place this file?"}`);
            });
          } else if (duplicatesFound.length === 0) {
            lines.push(`\nEverything is ready! Click "Upload & Sort All" below or tell me "upload all the files" to save them into the system.`);
          }

          const aiMsg = lines.join("\n");
          const aiReplyMsg: ChatMessage = {
            id: `ai-intake-${Date.now()}`,
            role: "ASSISTANT",
            content: aiMsg,
            createdAt: new Date().toISOString(),
          };
          appendLocalMsgs(activeConvId || "default", [aiReplyMsg]);
          setMessages((prev) => [...prev, aiReplyMsg]);
          if (mode === "VOICE") speakText(aiMsg, true);
          else if (voiceReplyEnabled) speakText(aiMsg, false);
        } catch {
          const errMsg = "Network error while analyzing attached files. Please try sending them again.";
          setVoiceError(errMsg);
          setMessages((prev) => [
            ...prev,
            { id: `ai-intake-neterr-${Date.now()}`, role: "ASSISTANT", content: errMsg },
          ]);
        } finally {
          setAnalyzingFiles(false);
          setSending(false);
        }
        return;
      }

      const tempUserMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        role: "USER",
        content: trimmed,
      };
      setMessages((prev) => [...prev, tempUserMsg]);

      // 2. If analyzed files are already in the sorting tray, let AI sort/clarify/upload them directly!
      if (stagedFiles.length > 0) {
        try {
          const intakeRes = await fetch("/api/ai/intake/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: trimmed,
              items: stagedFiles,
              history: messages.slice(-6).map((m) => ({
                role: m.role === "USER" ? "user" : "assistant",
                content: m.content,
              })),
            }),
          });
          if (intakeRes.ok) {
            const intakeData = await intakeRes.json();
            let nextList = stagedFiles;
            if (Array.isArray(intakeData.updates) && intakeData.updates.length > 0) {
              const map = new Map<string, Record<string, unknown>>(
                intakeData.updates.map((u: Record<string, unknown>) => [String(u.id), u])
              );
              nextList = stagedFiles.map((it) => {
                const patch = map.get(it.id);
                return patch ? ({ ...it, ...patch } as AnalyzedIntakeItem) : it;
              });
              setStagedFiles(nextList);
            }

            if (intakeData.shouldCommit) {
              setSending(false);
              await commitStagedFiles(nextList, mode);
              return;
            }

            if (intakeData.reply) {
              setMessages((prev) => [
                ...prev,
                { id: `intake-chat-${Date.now()}`, role: "ASSISTANT", content: intakeData.reply },
              ]);
              if (mode === "VOICE") speakText(intakeData.reply, true);
              else if (voiceReplyEnabled) speakText(intakeData.reply, false);
              setSending(false);
              return;
            }
          }
        } catch {
          // fall through to normal AI chat if intake router fails
        }
      }

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeConvId,
            message: trimmed,
            mode,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setActiveConvId(data.conversationId);
          setMessages((prev) => [
            ...prev,
            {
              id: data.message.id,
              role: "ASSISTANT",
              content: data.message.content,
              toolCallsJson: data.message.toolCallsJson,
            },
          ]);
          const spoken = data.spokenReply || data.message.content;
          if (mode === "VOICE") {
            speakText(spoken, true);
          } else if (voiceReplyEnabled) {
            speakText(spoken, false);
          }
          loadHistory(data.conversationId);
        } else {
          setVoiceError(data.error || "AI request failed.");
          setVoiceStatus("Tap the orb to try again");
        }
      } catch {
        setVoiceError("Network error reaching Dr. Joe AI.");
        setVoiceStatus("Tap the orb to try again");
      } finally {
        setSending(false);
      }
    },
    [activeConvId, sending, clearSilenceTimer, stopSpeaking, speakText, voiceReplyEnabled, loadHistory, pendingAttachments, stagedFiles, messages, commitStagedFiles]
  );

  // Universal Whisper MediaRecorder + Hands-Free Voice Activity Detection (2.6s silence auto-send!)
  const cleanupVad = useCallback(() => {
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (vadAudioCtxRef.current) {
      vadAudioCtxRef.current.close().catch(() => {});
      vadAudioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopWhisperRecording = useCallback(() => {
    cleanupVad();
    if (whisperRecorderRef.current && whisperRecorderRef.current.state !== "inactive") {
      whisperRecorderRef.current.stop();
    }
  }, [cleanupVad]);

  const startWhisperRecording = useCallback(
    async (target: "dictate" | "interactive") => {
      setVoiceError(null);
      cleanupVad();
      stopSpeaking();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        whisperStreamRef.current = stream;
        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream);
        whisperRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          cleanupVad();
          whisperStreamRef.current?.getTracks().forEach((t) => t.stop());
          whisperStreamRef.current = null;
          whisperRecorderRef.current = null;

          if (target === "dictate") setIsDictating(false);
          else setInteractiveListening(false);

          const blob = new Blob(chunks, { type: "audio/webm" });
          if (blob.size < 400) {
            if (target === "interactive" && interactiveOpenRef.current) {
              setVoiceStatus("Listening — speak naturally...");
            }
            return;
          }

          if (target === "interactive") setVoiceStatus("Transcribing with Whisper...");
          const fd = new FormData();
          fd.append("audio", blob, "voice.webm");
          const res = await fetch("/api/ai/transcribe", { method: "POST", body: fd });
          const data = await res.json();
          if (res.ok && data.text) {
            if (target === "dictate") {
              setInput((prev) => (prev.trim() ? `${prev.trim()} ${data.text}` : data.text));
            } else {
              setLiveTranscript(data.text);
              sendMessage(data.text, "VOICE");
            }
          } else if (res.ok && data.ignoredNoise) {
            if (target === "interactive" && interactiveOpenRef.current) {
              setVoiceStatus("Listening — speak naturally...");
              setTimeout(() => startInteractiveListeningRef.current(), 350);
            }
          } else {
            if (target === "interactive" && interactiveOpenRef.current) {
              setVoiceStatus("Didn't catch that — tap orb to speak");
            } else {
              setVoiceError(data.error || "Transcription failed.");
            }
          }
        };

        if (target === "dictate") {
          setIsDictating(true);
        } else {
          setInteractiveListening(true);
          setVoiceStatus("Listening — speak naturally (auto-sends after 2.6s pause)");

          // Real-time Voice Activity Detection (VAD) so Dr. Joe never has to tap Stop!
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new AudioCtx();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            source.connect(analyser);
            vadAudioCtxRef.current = ctx;

            const buf = new Uint8Array(analyser.fftSize);
            let hasSpoken = false;
            let speechFrames = 0;
            let lastSpeechAt = Date.now();
            const startedAt = Date.now();

            vadIntervalRef.current = setInterval(() => {
              if (!autoSendOnPauseRef.current) return;
              if (!whisperRecorderRef.current || whisperRecorderRef.current.state !== "recording") {
                cleanupVad();
                return;
              }
              analyser.getByteTimeDomainData(buf);
              let sumSq = 0;
              for (let i = 0; i < buf.length; i++) {
                const v = (buf[i] - 128) / 128;
                sumSq += v * v;
              }
              const rms = Math.sqrt(sumSq / buf.length);
              setMicLevel(Math.min(1, rms * 10));

              // Require sustained human voice (rms > 0.045 for ~240ms) to ignore fan noise & echo
              if (rms > 0.045) {
                speechFrames += 1;
                if (!hasSpoken && speechFrames >= 3) {
                  hasSpoken = true;
                  setVoiceStatus("Hearing you — keep talking...");
                }
                if (hasSpoken) {
                  lastSpeechAt = Date.now();
                }
              } else {
                if (!hasSpoken) speechFrames = 0;
                if (hasSpoken && Date.now() - lastSpeechAt >= 2600) {
                  cleanupVad();
                  if (whisperRecorderRef.current && whisperRecorderRef.current.state === "recording") {
                    whisperRecorderRef.current.stop();
                  }
                } else if (!hasSpoken && Date.now() - startedAt > 25000) {
                  cleanupVad();
                  if (whisperRecorderRef.current && whisperRecorderRef.current.state === "recording") {
                    whisperRecorderRef.current.stop();
                  }
                }
              }
            }, 80);
          } catch {
            // If AudioContext unavailable, user can still tap orb to send
          }
        }
        recorder.start();
      } catch {
        cleanupVad();
        setVoiceError("Microphone access denied. Allow Microphone for http://localhost:3000.");
      }
    },
    [cleanupVad, sendMessage, stopSpeaking]
  );

  // MODE 1: Dictation directly into input box
  const toggleDictation = () => {
    setVoiceError(null);
    if (whisperEnabled) {
      if (isDictating) stopWhisperRecording();
      else startWhisperRecording("dictate");
      return;
    }
    if (isDictating) {
      try {
        dictateRecRef.current?.stop();
      } catch {
        // ignore
      }
      setIsDictating(false);
      return;
    }

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setVoiceError("Speech-to-text requires Google Chrome or Microsoft Edge at http://localhost:3000.");
      return;
    }

    stopSpeaking();
    dictatePrefixRef.current = input.trim() ? input.trim() + " " : "";

    try {
      dictateRecRef.current?.abort();
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onstart = () => setIsDictating(true);
      rec.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += piece + " ";
          else interimText += piece;
        }
        setInput((dictatePrefixRef.current + finalText + interimText).trimStart());
      };
      rec.onerror = (e) => {
        setIsDictating(false);
        if (e.error === "not-allowed") {
          setVoiceError("Microphone blocked. Allow Microphone for http://localhost:3000.");
        } else if (e.error === "network") {
          setVoiceError("Speech-to-text needs an active internet connection in Chrome/Edge.");
        } else if (e.error !== "aborted" && e.error !== "no-speech") {
          setVoiceError(`Dictation error: ${e.error}`);
        }
      };
      rec.onend = () => setIsDictating(false);

      dictateRecRef.current = rec;
      rec.start();
    } catch {
      setIsDictating(false);
      setVoiceError("Could not start dictation microphone.");
    }
  };

  // MODE 2: Interactive Voice Conversation with STRICT single-send lock (zero duplicates!)
  const stopAndSendInteractive = useCallback(() => {
    if (whisperEnabled) {
      stopWhisperRecording();
      return;
    }
    if (sentForSessionRef.current) return;
    clearSilenceTimer();
    const captured = interactiveTranscriptRef.current.trim();
    sentForSessionRef.current = true;
    interactiveTranscriptRef.current = "";
    try {
      if (interactiveRecRef.current) {
        interactiveRecRef.current.onstart = null;
        interactiveRecRef.current.onresult = null;
        interactiveRecRef.current.onerror = null;
        interactiveRecRef.current.onend = null;
        interactiveRecRef.current.abort();
        interactiveRecRef.current = null;
      }
    } catch {
      // ignore
    }
    setInteractiveListening(false);
    if (captured) {
      sendMessage(captured, "VOICE");
    } else {
      setVoiceStatus("No words captured yet — tap the orb and speak");
    }
  }, [clearSilenceTimer, sendMessage, stopWhisperRecording, whisperEnabled]);

  const startInteractiveListening = useCallback(() => {
    setVoiceError(null);
    if (whisperEnabled) {
      startWhisperRecording("interactive");
      return;
    }
    clearSilenceTimer();
    stopSpeaking();
    sentForSessionRef.current = false;
    interactiveTranscriptRef.current = "";
    setLiveTranscript("");

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setVoiceError("Interactive Voice requires Google Chrome or Microsoft Edge at http://localhost:3000.");
      return;
    }

    try {
      if (interactiveRecRef.current) {
        interactiveRecRef.current.onstart = null;
        interactiveRecRef.current.onresult = null;
        interactiveRecRef.current.onerror = null;
        interactiveRecRef.current.onend = null;
        interactiveRecRef.current.abort();
        interactiveRecRef.current = null;
      }
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onstart = () => {
        setInteractiveListening(true);
        setVoiceStatus("Listening — speak naturally...");
      };

      rec.onresult = (event) => {
        if (sentForSessionRef.current) return;
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += piece + " ";
          else interimText += piece;
        }
        const combined = (finalText + interimText).trim();
        interactiveTranscriptRef.current = combined;
        setLiveTranscript(combined);

        // Comfortable 2.4s pause auto-send (long enough not to cut off breathing, snappy enough to reply hands-free)
        clearSilenceTimer();
        if (autoSendOnPauseRef.current && combined.length > 0) {
          silenceTimerRef.current = setTimeout(() => {
            stopAndSendInteractive();
          }, 2400);
        }
      };

      rec.onerror = (e) => {
        clearSilenceTimer();
        setInteractiveListening(false);
        if (e.error === "not-allowed") {
          setVoiceError("Microphone permission blocked. Allow Microphone in browser settings.");
        } else if (e.error === "network") {
          setVoiceError("Browser voice recognition requires an internet connection in Chrome/Edge.");
        } else if (e.error === "no-speech") {
          setVoiceStatus("Didn't hear anything — tap the orb to speak");
        } else if (e.error !== "aborted") {
          setVoiceError(`Voice error: ${e.error}`);
        }
      };

      rec.onend = () => {
        clearSilenceTimer();
        setInteractiveListening(false);
        if (!sentForSessionRef.current) {
          const spoken = interactiveTranscriptRef.current.trim();
          if (spoken) {
            sentForSessionRef.current = true;
            interactiveTranscriptRef.current = "";
            sendMessage(spoken, "VOICE");
          }
        }
      };

      interactiveRecRef.current = rec;
      rec.start();
    } catch {
      setInteractiveListening(false);
      setVoiceError("Unable to start voice conversation.");
    }
  }, [clearSilenceTimer, sendMessage, startWhisperRecording, stopAndSendInteractive, stopSpeaking, whisperEnabled]);

  useEffect(() => {
    startInteractiveListeningRef.current = startInteractiveListening;
  }, [startInteractiveListening]);

  const openInteractiveVoice = () => {
    setActiveTab("assistant");
    if (isDictating) {
      dictateRecRef.current?.stop();
      setIsDictating(false);
    }
    setInteractiveOpen(true);
    interactiveOpenRef.current = true;
    startInteractiveListening();
  };

  const closeInteractiveVoice = () => {
    clearSilenceTimer();
    sentForSessionRef.current = true;
    interactiveOpenRef.current = false;
    setInteractiveOpen(false);
    interactiveTranscriptRef.current = "";
    try {
      if (interactiveRecRef.current) {
        interactiveRecRef.current.onstart = null;
        interactiveRecRef.current.onresult = null;
        interactiveRecRef.current.onerror = null;
        interactiveRecRef.current.onend = null;
        interactiveRecRef.current.abort();
        interactiveRecRef.current = null;
      }
    } catch {
      // ignore
    }
    setInteractiveListening(false);
    stopSpeaking();
  };

  const handleConfirmAction = async (
    actionId: string,
    decision: "CONFIRM" | "REJECT",
    draft?: DraftPreview
  ) => {
    setConfirmBusyId(actionId);
    const edited = draftEdits[actionId];
    try {
      const res = await fetch("/api/ai/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionId,
          decision,
          overrides:
            edited || draft
              ? {
                  subject: edited?.subject ?? draft?.subject,
                  body: edited?.body ?? draft?.body,
                }
              : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setResolvedActions((prev) => ({ ...prev, [actionId]: decision }));
        setMessages((prev) => [
          ...prev,
          { id: `confirm-${Date.now()}`, role: "ASSISTANT", content: data.summary },
        ]);
        if (voiceReplyEnabled || interactiveOpen) {
          speakText(data.spokenSummary || data.summary, interactiveOpen);
        }
        loadHistory(activeConvId);
      }
    } finally {
      setConfirmBusyId(null);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    const res = await fetch("/api/ai/playbook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ruleForm),
    });
    setSavingRule(false);
    if (res.ok) {
      setRuleForm({ title: "", category: "Operations", instruction: "" });
      loadPlaybook();
    }
  };

  const toggleRule = async (rule: PlaybookRule) => {
    await fetch("/api/ai/playbook", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
    });
    loadPlaybook();
  };

  const deleteRule = async (id: string) => {
    await fetch(`/api/ai/playbook?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadPlaybook();
  };

  const startNewChat = () => {
    closeInteractiveVoice();
    setActiveConvId(null);
    setMessages([]);
  };

  const activeRuleCount = rules.filter((r) => r.isActive).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dr. Joe AI Assistant"
        subtitle="Fast, single-send interactive voice & dictation — inspect staff, delegate tasks, schedule meetings, draft & send letters, and launch bulk campaigns."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" />
              {aiProvider === "groq"
                ? "Groq GPT-120B + Whisper Active"
                : aiProvider === "openai"
                  ? "OpenAI GPT-4o + Whisper Active"
                  : "Executive Voice + Live DB Engine"}
            </span>
            <button
              type="button"
              onClick={() =>
                speakText("Hello Dr. Joe! Your AI assistant speaker is working clearly.", false)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#064E3B]" />
              Test Speaker
            </button>
            <button
              type="button"
              onClick={interactiveOpen ? closeInteractiveVoice : openInteractiveVoice}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
                interactiveOpen
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "bg-[#064E3B] text-white hover:bg-[#056B4B]"
              )}
            >
              <AudioLines className="h-3.5 w-3.5" />
              {interactiveOpen ? "End Voice Conversation" : "Interactive Voice Mode"}
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("assistant")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
            activeTab === "assistant"
              ? "bg-[#064E3B] text-white"
              : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" /> AI Assistant
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("playbook")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
            activeTab === "playbook"
              ? "bg-[#064E3B] text-white"
              : "text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
          )}
        >
          <BookOpen className="h-3.5 w-3.5" /> AI Brain & Company Playbook ({activeRuleCount} active)
        </button>
      </div>

      {activeTab === "playbook" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddRule}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 space-y-3.5 text-sm lg:col-span-1 h-fit"
          >
            <div>
              <h3 className="text-sm font-semibold">Teach Dr. Joe AI a Company Rule</h3>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Add SOPs, team assignments, Section 8 priorities, and policies.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Rule Title *</label>
              <input
                required
                value={ruleForm.title}
                onChange={(e) => setRuleForm({ ...ruleForm, title: e.target.value })}
                placeholder="e.g. Late Fee Policy"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={ruleForm.category}
                onChange={(e) => setRuleForm({ ...ruleForm, category: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              >
                <option value="Operations">Operations</option>
                <option value="Section 8">Section 8</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Finance">Finance</option>
                <option value="Leasing">Leasing</option>
                <option value="Staff">Staff</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Detailed Instruction *</label>
              <textarea
                required
                rows={4}
                value={ruleForm.instruction}
                onChange={(e) => setRuleForm({ ...ruleForm, instruction: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={savingRule}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingRule ? "Saving..." : "Save Rule to AI Brain"}
            </button>
          </form>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold">Active Company Playbook Rules ({rules.length})</h3>
            {rules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--ink-muted)]">
                No custom playbook rules yet.
              </div>
            ) : (
              <div className="space-y-3">
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{r.title}</span>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                            {r.category}
                          </span>
                          <StatusBadge status={r.isActive ? "ACTIVE" : "SUSPENDED"} />
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">
                          {r.instruction}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleRule(r)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[11px] font-medium"
                        >
                          {r.isActive ? "Pause" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRule(r.id)}
                          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
          {/* Left Sidebar */}
          <div className="space-y-4 lg:col-span-1">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <button
                type="button"
                onClick={startNewChat}
                className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
              >
                <Plus className="h-3.5 w-3.5" /> New Conversation
              </button>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                Recent Threads
              </div>
              <div className="space-y-1 max-h-52 overflow-y-auto">
                {conversations.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)] py-2">No saved threads yet.</p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => loadHistory(c.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                        activeConvId === c.id
                          ? "bg-emerald-50 font-semibold text-[#064E3B]"
                          : "hover:bg-[var(--linen-warm)] text-[var(--ink-secondary)]"
                      )}
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{c.title}</span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                AI Action Audit Log
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {recentActions.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">Actions executed by AI appear here.</p>
                ) : (
                  recentActions.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-semibold text-[#064E3B]">
                          {a.toolName}
                        </span>
                        <StatusBadge status={a.status} />
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                        {formatDate(a.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Main Chat + Pinned Bottom Siri-Style Voice Dock */}
          <div className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs lg:col-span-3 h-[calc(100vh-215px)] min-h-[540px] overflow-hidden">

            {voiceError && (
              <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 flex items-center justify-between gap-2">
                <span>{voiceError}</span>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  className="text-red-700 font-semibold hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-5 text-center space-y-5">
                  <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#064E3B]">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold">
                      How can I help run your business today, Dr. Joe?
                    </h3>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      Click any live operational command below, dictate with the Mic, or open Interactive Voice Mode.
                    </p>
                  </div>
                  <div className="mx-auto grid max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2 text-left">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt, "TEXT")}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3.5 py-2.5 text-xs text-[var(--ink-primary)] transition-colors hover:border-[#064E3B] hover:bg-emerald-50/50"
                      >
                        “{prompt}”
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => {
                  let parsedTools: ParsedToolCall[] = [];
                  if (m.toolCallsJson) {
                    try {
                      parsedTools = JSON.parse(m.toolCallsJson);
                    } catch {
                      parsedTools = [];
                    }
                  }
                  const pendingTool = parsedTools.find(
                    (t) => t.requiresConfirmation && t.pendingActionId
                  );
                  const downloadTool = parsedTools.find((t) => t.downloadUrl);
                  const draft = pendingTool?.draftPreview;
                  const actionId = pendingTool?.pendingActionId;
                  const resolved = actionId ? resolvedActions[actionId] : undefined;
                  const currentSubject =
                    (actionId && draftEdits[actionId]?.subject) ?? draft?.subject ?? "";
                  const currentBody =
                    (actionId && draftEdits[actionId]?.body) ?? draft?.body ?? "";

                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex flex-col max-w-[90%]",
                        m.role === "USER" ? "ml-auto items-end" : "mr-auto items-start"
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line",
                          m.role === "USER"
                            ? "bg-[#064E3B] text-white"
                            : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-primary)]"
                        )}
                      >
                        {m.attachments && m.attachments.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-2">
                            {m.attachments.map((att, idx) => {
                              const isImg = att.mimeType.startsWith("image/");
                              const isPdf = att.mimeType === "application/pdf" || att.name.toLowerCase().endsWith(".pdf");
                              const isSheet = /\.(csv|xlsx|xls|tsv)$/i.test(att.name);
                              return (
                                <div
                                  key={`${att.name}-${idx}`}
                                  className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white"
                                >
                                  {isImg && att.previewUrl ? (
                                    <img
                                      src={att.previewUrl}
                                      alt={att.name}
                                      className="h-9 w-9 shrink-0 rounded-lg object-cover border border-white/25"
                                    />
                                  ) : (
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                                      {isSheet ? (
                                        <FileSpreadsheet className="h-4 w-4 text-emerald-200" />
                                      ) : isPdf ? (
                                        <FileText className="h-4 w-4 text-red-200" />
                                      ) : (
                                        <FileText className="h-4 w-4 text-sky-200" />
                                      )}
                                    </div>
                                  )}
                                  <div className="min-w-0 max-w-[190px]">
                                    <div className="truncate font-semibold">{att.name}</div>
                                    <div className="text-[10px] text-emerald-100/80">
                                      {Math.max(1, Math.round(att.sizeBytes / 1024))} KB •{" "}
                                      {isImg ? "Image" : isPdf ? "PDF" : isSheet ? "Spreadsheet" : "File"}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {m.content}
                      </div>

                      {m.role === "ASSISTANT" && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => speakText(m.content, false)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#064E3B] hover:underline"
                          >
                            <Volume2 className="h-3 w-3" /> Read Aloud
                          </button>
                          {downloadTool?.downloadUrl && (
                            <a
                              href={downloadTool.downloadUrl}
                              className="inline-flex items-center gap-1 rounded-md bg-[#064E3B] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#056B4B]"
                            >
                              <Download className="h-3 w-3" /> Download Excel Report
                            </a>
                          )}
                          {parsedTools.map((t, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-800"
                            >
                              <Sparkles className="h-2.5 w-2.5" /> {t.toolName}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Interactive Editable Letter / Bulk Campaign Preview Card */}
                      {actionId && !resolved && (
                        <div className="mt-3 w-full rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-semibold">
                              {draft ? (
                                <Mail className="h-4 w-4 text-[#064E3B]" />
                              ) : (
                                <ShieldAlert className="h-4 w-4 text-amber-700" />
                              )}
                              {draft?.kind === "letter"
                                ? `Editable Letter Preview — To: ${draft.recipientName} (${draft.recipientEmail})`
                                : draft?.kind === "campaign"
                                  ? `Bulk Email Campaign Preview — ${draft.recipientCount} Contacts (${draft.targetGroup})`
                                  : "Explicit Confirmation Required"}
                            </div>
                            {draft && (
                              <button
                                type="button"
                                onClick={() => speakText(`${currentSubject}. ${currentBody}`, false)}
                                className="inline-flex items-center gap-1 rounded-md bg-white border border-amber-300 px-2 py-1 text-[11px] font-medium text-[#064E3B] hover:bg-emerald-50"
                              >
                                <Volume2 className="h-3 w-3" /> Read Draft Aloud
                              </button>
                            )}
                          </div>

                          {draft ? (
                            <div className="space-y-2.5">
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold">
                                  Subject (editable)
                                </label>
                                <input
                                  value={currentSubject}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({
                                      ...prev,
                                      [actionId]: { subject: e.target.value, body: currentBody },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-[#111827]"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold">
                                  Message Body (editable)
                                </label>
                                <textarea
                                  rows={6}
                                  value={currentBody}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({
                                      ...prev,
                                      [actionId]: { subject: currentSubject, body: e.target.value },
                                    }))
                                  }
                                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-[#111827] leading-relaxed"
                                />
                              </div>
                            </div>
                          ) : (
                            <p className="text-amber-900">
                              Sensitive operational changes require your approval before modifying business records.
                            </p>
                          )}

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={confirmBusyId === actionId}
                              onClick={() => handleConfirmAction(actionId, "CONFIRM", draft)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 font-semibold text-white hover:bg-[#056B4B] disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {draft?.kind === "letter"
                                ? "Approve & Send Letter"
                                : draft?.kind === "campaign"
                                  ? `Approve & Send to ${draft.recipientCount} Contacts`
                                  : "Confirm & Execute"}
                            </button>
                            <button
                              type="button"
                              disabled={confirmBusyId === actionId}
                              onClick={() => handleConfirmAction(actionId, "REJECT", draft)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-3 py-2 font-medium text-amber-900 hover:bg-amber-100"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Pinned Siri-Style Floating Voice Dock (always visible right above the text box — zero scrolling!) */}
            {interactiveOpen && (
              <div className="border-t border-emerald-900/20 bg-[#064E3B] px-4 py-3 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {/* Left: Glowing Siri Orb + Flickering Real-Time Signal Bars + Live Status */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={
                        interactiveListening
                          ? stopAndSendInteractive
                          : isSpeaking
                            ? () => {
                                stopSpeaking();
                                startInteractiveListening();
                              }
                            : startInteractiveListening
                      }
                      style={{
                        transform: interactiveListening
                          ? `scale(${(1 + micLevel * 0.16).toFixed(2)})`
                          : undefined,
                        boxShadow: interactiveListening
                          ? `0 0 ${Math.round(12 + micLevel * 28)}px rgba(52, 211, 153, ${0.45 + micLevel * 0.5})`
                          : isSpeaking
                            ? "0 0 20px rgba(52, 211, 153, 0.7)"
                            : undefined,
                      }}
                      className={cn(
                        "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-75",
                        interactiveListening
                          ? "bg-gradient-to-tr from-emerald-400 via-teal-300 to-amber-300 text-[#064E3B]"
                          : isSpeaking
                            ? "bg-emerald-400 text-[#064E3B] animate-pulse"
                            : "bg-[#FBF8F3] text-[#064E3B] hover:scale-105"
                      )}
                      title={interactiveListening ? "Tap to send now" : "Tap to speak"}
                    >
                      {interactiveListening ? (
                        <AudioLines className="h-6 w-6" />
                      ) : (
                        <Mic className="h-5 w-5" />
                      )}
                    </button>

                    {/* 7 Real-Time Flickering Signal Bars */}
                    <div className="flex h-8 items-center gap-1 shrink-0">
                      {[0.45, 0.8, 1.0, 0.7, 0.95, 0.65, 0.5].map((w, i) => {
                        const barH = interactiveListening
                          ? Math.max(5, Math.round((0.18 + micLevel * 0.95) * w * 28))
                          : isSpeaking
                            ? Math.round(w * 24)
                            : 5;
                        return (
                          <span
                            key={i}
                            className={cn(
                              "w-1 rounded-full transition-all duration-75",
                              interactiveListening
                                ? "bg-emerald-300"
                                : isSpeaking
                                  ? "bg-amber-300 animate-pulse"
                                  : "bg-emerald-200/35"
                            )}
                            style={{
                              height: `${barH}px`,
                              animationDelay: `${i * 75}ms`,
                            }}
                          />
                        );
                      })}
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{voiceStatus}</div>
                      <div className="text-[11px] text-emerald-200/85 truncate max-w-[340px]">
                        {liveTranscript
                          ? `“${liveTranscript}”`
                          : autoSendOnPause
                            ? "Hands-free active — stops & responds after 2.6s pause"
                            : "Tap orb when done speaking"}
                      </div>
                    </div>
                  </div>

                  {/* Right: Compact Inline Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {interactiveListening && (
                      <button
                        type="button"
                        onClick={stopAndSendInteractive}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-600"
                      >
                        <Send className="h-3 w-3" /> Send Now
                      </button>
                    )}
                    {isSpeaking && (
                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          startInteractiveListening();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 hover:bg-white/25"
                      >
                        <Square className="h-3 w-3" /> Interrupt
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSendOnPause}
                        onChange={(e) => setAutoSendOnPause(e.target.checked)}
                        className="accent-emerald-300"
                      />
                      Auto
                    </label>
                    {voices.length > 0 && (
                      <select
                        value={selectedVoiceName}
                        onChange={(e) => setSelectedVoiceName(e.target.value)}
                        className="max-w-[130px] rounded-lg bg-white/15 px-2 py-1.5 text-[11px] text-white focus:outline-none"
                      >
                        {voices
                          .filter((v) => v.lang.startsWith("en"))
                          .map((v) => (
                            <option key={v.name} value={v.name} className="text-black">
                              {v.name}
                            </option>
                          ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={closeInteractiveVoice}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600/90 px-2.5 py-1.5 font-medium text-white hover:bg-red-700"
                    >
                      <PhoneOff className="h-3 w-3" /> End
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Attached & Sorted Files Tray (above the text box) */}
            {(stagedFiles.length > 0 || analyzingFiles) && (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3.5 py-2.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                    {analyzingFiles ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#064E3B]" />
                        Reading & sorting your files...
                      </>
                    ) : (
                      <>
                        <FolderUp className="h-3.5 w-3.5 text-[#064E3B]" />
                        {stagedFiles.length} file{stagedFiles.length === 1 ? "" : "s"} ready to sort
                      </>
                    )}
                  </div>
                  {stagedFiles.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStagedFiles([])}
                        className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        disabled={committingFiles}
                        onClick={() => commitStagedFiles()}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
                      >
                        {committingFiles ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" /> Uploading...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Upload & Sort All (
                            {stagedFiles.filter((f) => f.selected && f.destination !== "NEEDS_CLARIFICATION").length})
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {stagedFiles.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {stagedFiles.map((f) => {
                      const isConfused = f.needsClarification || f.destination === "NEEDS_CLARIFICATION";
                      return (
                        <div
                          key={f.id}
                          className={cn(
                            "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5",
                            isConfused
                              ? "border-amber-300 bg-amber-50"
                              : "border-[var(--border-subtle)] bg-white"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {f.fileKind === "spreadsheet" ? (
                              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                            ) : f.fileKind === "image" ? (
                              <ImageIcon className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                            )}
                            <span className="truncate font-medium text-[var(--ink-primary)]">
                              {f.fileName}
                            </span>
                            {isConfused && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950 shrink-0">
                                <AlertTriangle className="h-2.5 w-2.5" /> Needs Input
                              </span>
                            )}
                            {f.isDuplicate && (
                              <span
                                title={f.duplicateReason || "Duplicate detected"}
                                className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-800 shrink-0"
                              >
                                <AlertTriangle className="h-2.5 w-2.5" /> Duplicate
                              </span>
                            )}
                            {f.recordCount > 0 && (
                              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 shrink-0">
                                {f.recordCount} rows
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {f.isDuplicate && (
                              <select
                                value={f.duplicateAction || "SKIP"}
                                onChange={(e) => {
                                  const nextAction = e.target.value as "SKIP" | "OVERWRITE" | "KEEP_BOTH";
                                  setStagedFiles((prev) =>
                                    prev.map((it) =>
                                      it.id === f.id ? { ...it, duplicateAction: nextAction } : it
                                    )
                                  );
                                }}
                                className="rounded-md border border-red-300 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-900"
                              >
                                <option value="SKIP">Skip Duplicate</option>
                                <option value="OVERWRITE">Update Existing</option>
                                <option value="KEEP_BOTH">Keep Both</option>
                              </select>
                            )}
                            <select
                              value={f.destination}
                              onChange={(e) => {
                                const nextDest = e.target.value as IntakeDestination;
                                setStagedFiles((prev) =>
                                  prev.map((it) =>
                                    it.id === f.id
                                      ? {
                                          ...it,
                                          destination: nextDest,
                                          needsClarification: nextDest === "NEEDS_CLARIFICATION",
                                          confidence: nextDest === "NEEDS_CLARIFICATION" ? "LOW" : "HIGH",
                                        }
                                      : it
                                  )
                                );
                              }}
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-2 py-0.5 text-[11px] font-medium"
                            >
                              {INTAKE_DESTINATIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setStagedFiles((prev) => prev.filter((it) => it.id !== f.id))}
                              className="rounded p-0.5 text-[var(--ink-muted)] hover:bg-red-50 hover:text-red-700"
                              title="Remove file"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Hidden File & Folder Inputs for the + Button */}
            <input
              ref={chatFileInputRef}
              type="file"
              multiple
              accept=".pdf,.csv,.tsv,.xlsx,.xls,.docx,.txt,.md,.json,.jpg,.jpeg,.png,.webp,.gif"
              onChange={(e) => {
                handleChatFilesSelected(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <input
              ref={chatFolderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              onChange={(e) => {
                handleChatFilesSelected(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />

            {/* Bottom Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isDictating) {
                  dictateRecRef.current?.stop();
                  setIsDictating(false);
                }
                sendMessage(input, "TEXT");
              }}
              className="relative border-t border-[var(--border-subtle)] bg-[var(--surface)] p-3.5"
            >
              {isDictating && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
                    Dictating live into the text box — speak now, then press Send...
                  </span>
                  <button type="button" onClick={toggleDictation} className="font-semibold underline">
                    Stop Dictating
                  </button>
                </div>
              )}

              {/* + Upload Popover Menu */}
              {attachMenuOpen && (
                <div className="absolute bottom-16 left-3.5 z-30 w-64 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-1.5 shadow-xl text-xs">
                  <button
                    type="button"
                    onClick={() => chatFileInputRef.current?.click()}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
                  >
                    <Upload className="h-4 w-4 text-[#064E3B]" />
                    <div>
                      <div>Upload Files & Images</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">PDF, CSV, Excel, Word, TXT, JPG/PNG</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => chatFolderInputRef.current?.click()}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
                  >
                    <FolderUp className="h-4 w-4 text-[#064E3B]" />
                    <div>
                      <div>Upload Entire Folder</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">AI sorts every file to its right place</div>
                    </div>
                  </button>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <Link
                    href="/dashboard/ai-upload"
                    onClick={() => setAttachMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-medium text-[#064E3B] hover:bg-emerald-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    Open Full Upload with AI Page
                  </Link>
                </div>
              )}

              {/* Pending Attachments Box (loads files here BEFORE sending — tap any file to preview, click X to remove) */}
              {pendingAttachments.length > 0 && (
                <div className="mb-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      Ready to send ({pendingAttachments.length} file{pendingAttachments.length === 1 ? "" : "s"}) — click any file to preview, then add instructions below
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        pendingAttachments.forEach((p) => {
                          if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
                        });
                        setPendingAttachments([]);
                      }}
                      className="text-[11px] font-medium text-red-700 hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pendingAttachments.map((att) => {
                      const isImg = att.file.type.startsWith("image/");
                      const isPdf = att.file.type === "application/pdf" || att.file.name.toLowerCase().endsWith(".pdf");
                      const isSheet = /\.(csv|xlsx|xls|tsv)$/i.test(att.file.name);
                      return (
                        <div
                          key={att.id}
                          className="group flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs shadow-2xs transition-colors hover:border-[#064E3B]"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            className="flex items-center gap-2 text-left min-w-0 max-w-[210px]"
                            title="Click to preview file before sending"
                          >
                            {!att.ready ? (
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#064E3B]" />
                            ) : isImg && att.previewUrl ? (
                              <img
                                src={att.previewUrl}
                                alt={att.file.name}
                                className="h-7 w-7 shrink-0 rounded object-cover border border-[var(--border-subtle)]"
                              />
                            ) : isSheet ? (
                              <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" />
                            ) : isPdf ? (
                              <FileText className="h-4 w-4 shrink-0 text-red-700" />
                            ) : (
                              <FileText className="h-4 w-4 shrink-0 text-blue-700" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                                {att.file.name}
                              </div>
                              <div className="text-[10px] text-[var(--ink-muted)]">
                                {!att.ready
                                  ? "Loading..."
                                  : `${Math.max(1, Math.round(att.file.size / 1024))} KB • Tap to preview`}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => removePendingAttachment(att.id)}
                            title="Remove file"
                            className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-red-50 hover:text-red-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAttachMenuOpen((o) => !o)}
                  disabled={analyzingFiles}
                  title="Attach images, files, or an entire folder for AI sorting"
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                    attachMenuOpen || stagedFiles.length > 0 || pendingAttachments.length > 0
                      ? "border-[#064E3B] bg-[#064E3B] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[#064E3B] hover:bg-emerald-50"
                  )}
                >
                  {analyzingFiles ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-5 w-5" />
                  )}
                </button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    isDictating
                      ? "Listening... your words will appear here as you speak"
                      : pendingAttachments.length > 0
                        ? "Add instructions for these files (e.g. 'Import this property into Properties') and press Enter..."
                        : stagedFiles.length > 0
                          ? "Tell AI where to put a file or say 'Upload all the files'..."
                          : "Message Dr. Joe AI — or tap + to attach files, images & folders..."
                  }
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-4 py-2.5 text-sm focus:border-[#064E3B] focus:bg-white focus:outline-none"
                />

                <button
                  type="button"
                  onClick={toggleDictation}
                  title={isDictating ? "Stop dictating" : "Dictate (speech-to-text into input box)"}
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                    isDictating
                      ? "border-red-500 bg-red-600 text-white animate-pulse"
                      : "border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[#064E3B] hover:bg-emerald-50"
                  )}
                >
                  {isDictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={interactiveOpen ? closeInteractiveVoice : openInteractiveVoice}
                  title="Interactive Voice Mode (talk back-and-forth with AI)"
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                    interactiveOpen
                      ? "border-amber-500 bg-amber-500 text-white"
                      : "border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[#064E3B] hover:bg-emerald-50"
                  )}
                >
                  <AudioLines className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceReplyEnabled;
                    setVoiceReplyEnabled(next);
                    if (!next) stopSpeaking();
                  }}
                  title={voiceReplyEnabled ? "Spoken replies ON" : "Spoken replies muted"}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                >
                  {voiceReplyEnabled ? (
                    <Volume2 className="h-4 w-4 text-[#064E3B]" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="submit"
                  disabled={
                    sending ||
                    (!input.trim() && pendingAttachments.length === 0) ||
                    pendingAttachments.some((p) => !p.ready)
                  }
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-medium text-white hover:bg-[#056B4B] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? "Running..." : "Send"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pre-Send File Preview Modal (Images, PDFs, CSV/TXT) */}
      <Modal
        open={!!previewAttachment}
        onClose={() => setPreviewAttachment(null)}
        title={previewAttachment ? `Preview: ${previewAttachment.file.name}` : "File Preview"}
        size="xl"
      >
        {previewAttachment && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--linen-soft)] px-3 py-2 text-[11px] text-[var(--ink-muted)]">
              <span>
                Path: <strong>{previewAttachment.relativePath}</strong> •{" "}
                {Math.max(1, Math.round(previewAttachment.file.size / 1024))} KB
              </span>
              <button
                type="button"
                onClick={() => {
                  removePendingAttachment(previewAttachment.id);
                  setPreviewAttachment(null);
                }}
                className="font-semibold text-red-700 hover:underline"
              >
                Remove from attachments
              </button>
            </div>

            {previewAttachment.file.type.startsWith("image/") && previewAttachment.previewUrl ? (
              <div className="flex justify-center rounded-xl border border-[var(--border-subtle)] bg-black/5 p-3">
                <img
                  src={previewAttachment.previewUrl}
                  alt={previewAttachment.file.name}
                  className="max-h-[60vh] rounded-lg object-contain"
                />
              </div>
            ) : (previewAttachment.file.type === "application/pdf" ||
                previewAttachment.file.name.toLowerCase().endsWith(".pdf")) &&
              previewAttachment.previewUrl ? (
              <iframe
                src={previewAttachment.previewUrl}
                title={previewAttachment.file.name}
                className="h-[62vh] w-full rounded-xl border border-[var(--border-subtle)]"
              />
            ) : previewAttachment.textPreview ? (
              <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-4 font-mono text-[11px] text-[var(--ink-primary)]">
                {previewAttachment.textPreview}
              </pre>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-8 text-center text-[var(--ink-secondary)]">
                <strong>{previewAttachment.file.name}</strong> is loaded and ready to send to Dr. Joe AI for full parsing.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
