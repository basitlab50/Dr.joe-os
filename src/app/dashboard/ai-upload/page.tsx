"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  FolderUp,
  Upload,
  Sparkles,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File,
  AlertTriangle,
  CheckCircle2,
  Send,
  Mic,
  MicOff,
  Loader2,
  Trash2,
  ExternalLink,
  Eye,
  Volume2,
  VolumeX,
  Check,
} from "lucide-react";
import { PageHeader, Modal } from "@/components/ui/Primitives";
import { AnalyzedIntakeItem, INTAKE_DESTINATIONS, IntakeDestination } from "@/lib/ai/intake-types";

interface ChatMsg {
  id: string;
  role: "assistant" | "user";
  content: string;
}

interface CommitResultItem {
  id: string;
  fileName: string;
  destination: string;
  destinationLabel: string;
  href: string;
  recordsCreated: number;
  fileArchived: boolean;
  detail: string;
}

interface CommitResponse {
  results: CommitResultItem[];
  totalFilesProcessed: number;
  totalRecordsCreated: number;
  totalFilesArchived: number;
}

// Recursively traverse dropped folders via FileSystemEntry API
async function collectDroppedFiles(dataTransfer: DataTransfer): Promise<Array<{ file: File; path: string }>> {
  const results: Array<{ file: File; path: string }> = [];

  const readEntry = async (entry: FileSystemEntry, prefix = ""): Promise<void> => {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      await new Promise<void>((resolve) => {
        fileEntry.file(
          (f) => {
            results.push({ file: f, path: prefix ? `${prefix}/${f.name}` : f.name });
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const readAll = async (): Promise<FileSystemEntry[]> => {
        const all: FileSystemEntry[] = [];
        while (true) {
          const batch = await new Promise<FileSystemEntry[]>((resolve) => {
            reader.readEntries(
              (entries) => resolve(entries),
              () => resolve([])
            );
          });
          if (batch.length === 0) break;
          all.push(...batch);
        }
        return all;
      };
      const entries = await readAll();
      for (const child of entries) {
        await readEntry(child, nextPrefix);
      }
    }
  };

  const dtItems = Array.from(dataTransfer.items || []);
  const entries = dtItems
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => Boolean(e));

  if (entries.length > 0) {
    for (const entry of entries) {
      await readEntry(entry);
    }
    return results;
  }

  return Array.from(dataTransfer.files || []).map((file) => ({
    file,
    path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
  }));
}

export default function AiUploadPage() {
  const [items, setItems] = useState<AnalyzedIntakeItem[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [upfrontHint, setUpfrontHint] = useState("");
  const [previewItem, setPreviewItem] = useState<AnalyzedIntakeItem | null>(null);
  const [commitSummary, setCommitSummary] = useState<CommitResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Conversational AI panel
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to Upload with AI! Drop an entire folder or select PDFs, CSVs, Excel spreadsheets, Word docs, or images on the left. I will read every file, sort properties, tenants, Wealth Wednesday topics, email contacts, and documents into their right places — and ask you whenever anything is unclear.",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [voiceReply, setVoiceReply] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const speakText = (text: string) => {
    if (!voiceReply || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[•\n]+/g, ". "));
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  };

  const uploadAndAnalyze = async (entries: Array<{ file: File; path: string }>) => {
    if (entries.length === 0) return;
    setErrorMsg(null);
    setCommitSummary(null);
    setAnalyzing(true);

    try {
      const fd = new FormData();
      entries.forEach(({ file, path }) => {
        fd.append("files", file);
        fd.append("paths", path);
      });
      if (upfrontHint.trim()) {
        fd.append("instruction", upfrontHint.trim());
      }

      const res = await fetch("/api/ai/intake/analyze", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to analyze files.");
        return;
      }

      const newItems: AnalyzedIntakeItem[] = data.items || [];
      setItems((prev) => [...prev, ...newItems]);

      if (data.aiMessage) {
        setChatMessages((prev) => [
          ...prev,
          { id: `ai-${Date.now()}`, role: "assistant", content: data.aiMessage },
        ]);
        speakText(data.aiMessage);
      }
    } catch {
      setErrorMsg("Network error while analyzing files.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    const entries = fileList.map((file) => ({
      file,
      path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
    e.target.value = "";
    uploadAndAnalyze(entries);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const entries = await collectDroppedFiles(e.dataTransfer);
    uploadAndAnalyze(entries);
  };

  const updateItemDestination = (id: string, destination: IntakeDestination) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              destination,
              needsClarification: destination === "NEEDS_CLARIFICATION",
              confidence: destination === "NEEDS_CLARIFICATION" ? "LOW" : "HIGH",
              clarificationQuestion: destination === "NEEDS_CLARIFICATION" ? it.clarificationQuestion : null,
            }
          : it
      )
    );
  };

  const toggleItemSelected = (id: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const commitSortedItems = async (overrideItems?: AnalyzedIntakeItem[]) => {
    const list = overrideItems || items;
    const ready = list.filter((it) => it.selected && it.destination !== "NEEDS_CLARIFICATION");
    if (ready.length === 0) {
      setErrorMsg("Please resolve any items marked 'Needs Your Input' or select at least one ready file.");
      return;
    }

    setCommitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/intake/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: list }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save sorted files.");
        return;
      }

      setCommitSummary(data);
      const committedIds = new Set((data.results || []).map((r: CommitResultItem) => r.id));
      setItems((prev) => prev.filter((it) => !committedIds.has(it.id)));

      const doneMsg = `Done! I sorted ${data.totalFilesProcessed} file${data.totalFilesProcessed === 1 ? "" : "s"} — created ${data.totalRecordsCreated} database record${data.totalRecordsCreated === 1 ? "" : "s"} and archived ${data.totalFilesArchived} original file${data.totalFilesArchived === 1 ? "" : "s"} into their proper places.`;
      setChatMessages((prev) => [
        ...prev,
        { id: `done-${Date.now()}`, role: "assistant", content: doneMsg },
      ]);
      speakText(doneMsg);
    } catch {
      setErrorMsg("Failed to commit sorted files.");
    } finally {
      setCommitting(false);
    }
  };

  const sendChatMessage = async (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (!text || chatSending) return;
    setChatInput("");
    setChatSending(true);
    setErrorMsg(null);

    const nextHistory: ChatMsg[] = [
      ...chatMessages,
      { id: `u-${Date.now()}`, role: "user", content: text },
    ];
    setChatMessages(nextHistory);

    try {
      const res = await fetch("/api/ai/intake/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          items,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "AI could not process that instruction.");
        return;
      }

      let updatedList = items;
      if (Array.isArray(data.updates) && data.updates.length > 0) {
        const updateMap = new Map<string, Record<string, unknown>>(
          data.updates.map((u: Record<string, unknown>) => [String(u.id), u])
        );
        updatedList = items.map((it) => {
          const patch = updateMap.get(it.id);
          return patch ? ({ ...it, ...patch } as AnalyzedIntakeItem) : it;
        });
        setItems(updatedList);
      }

      if (data.reply) {
        setChatMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", content: data.reply },
        ]);
        speakText(data.reply);
      }

      if (data.shouldCommit) {
        await commitSortedItems(updatedList);
      }
    } catch {
      setErrorMsg("Network error communicating with AI assistant.");
    } finally {
      setChatSending(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 1000) return;
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "intake-voice.webm");
          const res = await fetch("/api/ai/transcribe", { method: "POST", body: fd });
          if (res.ok) {
            const d = await res.json();
            if (d.text && d.text.trim()) {
              await sendChatMessage(d.text.trim());
            }
          }
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg("Microphone access was denied. You can still type instructions to the AI.");
    }
  };

  const fileIcon = (kind: AnalyzedIntakeItem["fileKind"]) => {
    if (kind === "spreadsheet") return <FileSpreadsheet className="h-4 w-4 text-emerald-700" />;
    if (kind === "pdf" || kind === "word" || kind === "text") return <FileText className="h-4 w-4 text-blue-700" />;
    if (kind === "image") return <ImageIcon className="h-4 w-4 text-amber-700" />;
    return <File className="h-4 w-4 text-[var(--ink-muted)]" />;
  };

  const readyCount = items.filter((it) => it.selected && it.destination !== "NEEDS_CLARIFICATION").length;
  const confusedCount = items.filter((it) => it.selected && it.destination === "NEEDS_CLARIFICATION").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upload with AI — Smart Folder & File Sorter"
        subtitle="Drop entire folders or mixed files (PDF, CSV, Excel, Word, TXT, Images). Dr. Joe AI reads every file, sorts data to the right module, and asks you if anything is unclear."
      />

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {commitSummary && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-5 text-xs text-emerald-950 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              AI Smart Sort Completed — {commitSummary.totalFilesProcessed} Files Processed (
              {commitSummary.totalRecordsCreated} DB Records Created, {commitSummary.totalFilesArchived} Files Archived)
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {commitSummary.results.map((r) => (
              <Link
                key={r.id}
                href={r.href}
                className="flex items-center justify-between rounded-lg border border-emerald-200 bg-white px-3 py-2.5 hover:border-[#064E3B]"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--ink-primary)]">{r.fileName}</div>
                  <div className="text-[11px] text-emerald-800">
                    {r.destinationLabel} • {r.detail}
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#064E3B]" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Drop Zone + Smart Sorting Queue */}
        <div className="space-y-5 xl:col-span-7">
          {/* Hidden Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.csv,.tsv,.xlsx,.xls,.docx,.txt,.md,.json,.jpg,.jpeg,.png,.webp,.gif"
            onChange={handleFileInputChange}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            webkitdirectory=""
            onChange={handleFileInputChange}
            className="hidden"
          />

          {/* Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              dragActive
                ? "border-[#064E3B] bg-emerald-50/70"
                : "border-[var(--border-subtle)] bg-[var(--surface)]"
            }`}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--linen-warm)] text-[#064E3B]">
              {analyzing ? <Loader2 className="h-6 w-6 animate-spin" /> : <FolderUp className="h-6 w-6" />}
            </div>
            <h3 className="text-base font-semibold text-[var(--ink-primary)]">
              {analyzing
                ? "Dr. Joe AI is reading and sorting your files..."
                : "Drop an Entire Folder or Mixed Files Here"}
            </h3>
            <p className="mx-auto mt-1 max-w-lg text-xs text-[var(--ink-muted)]">
              Supports Folders, PDF, CSV, Excel (.xlsx), Word (.docx), TXT, JSON, and Images. Properties, Tenants, Wealth Wednesday topics, Email Lists, Finance & Docs are sorted automatically.
            </p>

            <div className="mx-auto mt-4 max-w-md">
              <input
                value={upfrontHint}
                onChange={(e) => setUpfrontHint(e.target.value)}
                placeholder="Optional note for AI (e.g. 'These files are for Emerald Oaks')"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
              >
                <FolderUp className="h-4 w-4" /> Select Entire Folder
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--linen-warm)] disabled:opacity-50"
              >
                <Upload className="h-4 w-4 text-[#064E3B]" /> Select Multiple Files
              </button>
            </div>
          </div>

          {/* Smart Sorting Queue */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  AI Smart Sorting Queue ({items.length})
                </h3>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {readyCount} ready to import
                  {confusedCount > 0 ? ` • ${confusedCount} waiting for your input` : ""}
                </p>
              </div>
              {items.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setItems([])}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    disabled={readyCount === 0 || committing}
                    onClick={() => commitSortedItems()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
                  >
                    {committing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Sorting & Saving...
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" /> Approve & Sort All ({readyCount})
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {items.length === 0 ? (
              <div className="p-10 text-center text-xs text-[var(--ink-muted)]">
                No files in the queue yet. Select a folder or drop files above to let Dr. Joe AI inspect and sort them.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {items.map((item) => {
                  const isConfused =
                    item.needsClarification || item.destination === "NEEDS_CLARIFICATION";
                  return (
                    <div
                      key={item.id}
                      className={`p-4 text-xs transition-colors ${
                        isConfused ? "bg-amber-50/50" : "bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => toggleItemSelected(item.id)}
                            className="mt-1"
                          />
                          <div className="mt-0.5 shrink-0">{fileIcon(item.fileKind)}</div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[var(--ink-primary)] truncate">
                                {item.fileName}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  isConfused
                                    ? "bg-amber-100 text-amber-900"
                                    : item.confidence === "HIGH"
                                    ? "bg-emerald-100 text-emerald-900"
                                    : "bg-blue-100 text-blue-900"
                                }`}
                              >
                                {isConfused ? "Needs Your Input" : `${item.confidence} Confidence`}
                              </span>
                              {item.recordCount > 0 && (
                                <span className="rounded-full bg-[var(--linen-warm)] px-2 py-0.5 text-[10px] font-medium text-[#064E3B]">
                                  {item.recordCount} record{item.recordCount === 1 ? "" : "s"} extracted
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--ink-muted)] truncate">
                              Path: {item.relativePath} • {Math.max(1, Math.round(item.sizeBytes / 1024))} KB
                            </div>
                            <p className="mt-1 text-[var(--ink-secondary)]">{item.summary}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            title="Preview extracted content"
                            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            title="Remove from queue"
                            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Destination Selector Row */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 pl-6">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                          Destination:
                        </span>
                        <select
                          value={item.destination}
                          onChange={(e) =>
                            updateItemDestination(item.id, e.target.value as IntakeDestination)
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            isConfused
                              ? "border-amber-400 bg-amber-50 text-amber-950"
                              : "border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-primary)]"
                          }`}
                        >
                          {INTAKE_DESTINATIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Duplicate Alert Banner when file/record already exists */}
                      {item.isDuplicate && (
                        <div className="mt-3 ml-6 rounded-xl border border-red-200 bg-red-50 p-3 text-red-950 space-y-2">
                          <div className="flex items-start gap-2 font-medium">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                            <span>
                              <strong>Duplicate Detected:</strong> {item.duplicateReason}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(
                              [
                                { val: "SKIP", label: "Skip Duplicate" },
                                { val: "OVERWRITE", label: "Update Existing" },
                                { val: "KEEP_BOTH", label: "Keep Both" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((it) =>
                                      it.id === item.id ? { ...it, duplicateAction: opt.val } : it
                                    )
                                  )
                                }
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  (item.duplicateAction || "SKIP") === opt.val
                                    ? "bg-red-700 text-white"
                                    : "border border-red-300 bg-white text-red-900 hover:bg-red-100"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Clarification Prompt when AI is confused */}
                      {isConfused && (
                        <div className="mt-3 ml-6 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 space-y-2">
                          <div className="flex items-start gap-2 font-medium">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                            <span>
                              {item.clarificationQuestion ||
                                `Where should "${item.fileName}" go? Pick below or tell me in the AI chat.`}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {item.suggestedDestinations
                              .filter((d) => d !== "NEEDS_CLARIFICATION")
                              .slice(0, 4)
                              .map((dest) => {
                                const meta = INTAKE_DESTINATIONS.find((o) => o.value === dest);
                                return (
                                  <button
                                    key={dest}
                                    type="button"
                                    onClick={() => updateItemDestination(item.id, dest)}
                                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-50"
                                  >
                                    → Send to {meta?.label || dest}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Live Voice + Text AI Intake Assistant */}
        <div className="flex h-[680px] flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#064E3B] px-4 py-3.5 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-300" />
              <div>
                <div className="text-sm font-semibold">Talk to Dr. Joe AI</div>
                <div className="text-[11px] text-emerald-200">
                  Guide sorting by voice or text • Ask questions
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVoiceReply((v) => !v)}
              title={voiceReply ? "Mute AI voice replies" : "Enable AI voice replies"}
              className="rounded-lg bg-white/10 p-2 text-emerald-100 hover:bg-white/20"
            >
              {voiceReply ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {chatMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#064E3B] text-white"
                      : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-primary)]"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {(chatSending || transcribing) && (
              <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#064E3B]" />
                {transcribing ? "Transcribing your voice..." : "Dr. Joe AI is updating the queue..."}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2">
            {[
              "Approve and sort all",
              "Put unclear files in Company Drive",
              "Move email lists to Email Campaigns",
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendChatMessage(chip)}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[#064E3B] hover:text-[#064E3B]"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Voice + Text Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChatMessage();
            }}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-3"
          >
            <button
              type="button"
              onClick={toggleVoiceRecording}
              disabled={transcribing || chatSending}
              title={recording ? "Stop recording & send" : "Speak to AI"}
              className={`shrink-0 rounded-xl p-2.5 transition-colors ${
                recording
                  ? "animate-pulse bg-red-600 text-white"
                  : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[#064E3B] hover:bg-[var(--linen-warm)]"
              }`}
            >
              {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                recording
                  ? "Listening... click mic again to send"
                  : "Tell AI where to put a file or say 'Approve and sort all'..."
              }
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatSending}
              className="shrink-0 rounded-xl bg-[#064E3B] p-2.5 text-white hover:bg-[#056B4B] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Extracted Data Preview Modal */}
      <Modal
        open={!!previewItem}
        onClose={() => setPreviewItem(null)}
        title={previewItem ? `Extracted Preview: ${previewItem.fileName}` : "Preview"}
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3.5 space-y-1">
              <div className="font-semibold text-[var(--ink-primary)]">{previewItem.summary}</div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                AI Reasoning: {previewItem.reasoning}
              </div>
            </div>

            {previewItem.extractedRecords.length > 0 && (
              <div>
                <div className="mb-1.5 font-semibold text-[var(--ink-primary)]">
                  Structured Records Ready to Import ({previewItem.extractedRecords.length})
                </div>
                <div className="max-h-56 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 font-mono text-[11px] space-y-1.5">
                  {previewItem.extractedRecords.slice(0, 15).map((r, idx) => (
                    <div key={idx} className="border-b border-[var(--border-subtle)] pb-1 last:border-0">
                      {JSON.stringify(r)}
                    </div>
                  ))}
                  {previewItem.extractedRecords.length > 15 && (
                    <div className="text-[var(--ink-muted)]">
                      + {previewItem.extractedRecords.length - 15} more rows...
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 font-semibold text-[var(--ink-primary)]">
                Raw Text Content Sample
              </div>
              <pre className="max-h-52 overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 text-[11px] text-[var(--ink-secondary)]">
                {previewItem.extractedTextPreview || "No text preview available."}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
