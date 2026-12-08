"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Folder,
  FolderPlus,
  FileText,
  Upload,
  Lock,
  Users,
  UserCheck,
  Globe,
  Search,
  ChevronRight,
  Download,
  Eye,
  Trash2,
  Share2,
  Film,
  Image as ImageIcon,
  File,
  Save,
  KeyRound,
} from "lucide-react";
import { PageHeader, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

interface StaffOption {
  id: string;
  fullName: string;
  jobTitle: string | null;
  email: string;
}

interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
  visibility: "ALL_STAFF" | "SPECIFIC_STAFF" | "ONLY_ME";
  sharedWithIds: string[];
  hasPassword: boolean;
  createdByName: string;
  createdAt: string;
  fileCount: number;
  subfolderCount: number;
}

interface FileItem {
  id: string;
  folderId: string | null;
  name: string;
  fileKind: "UPLOAD" | "TEXT_NOTE";
  mimeType: string;
  sizeBytes: number;
  textContent: string | null;
  visibility: "ALL_STAFF" | "SPECIFIC_STAFF" | "ONLY_ME";
  sharedWithIds: string[];
  hasPassword: boolean;
  uploadedByName: string;
  createdAt: string;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function VisibilityPill({ visibility, count }: { visibility: string; count: number }) {
  if (visibility === "ONLY_ME") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
        <UserCheck className="h-3 w-3" /> Only Me
      </span>
    );
  }
  if (visibility === "SPECIFIC_STAFF") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
        <Users className="h-3 w-3" /> {count} Staff
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
      <Globe className="h-3 w-3" /> All Staff
    </span>
  );
}

function FileIcon({ mime, kind }: { mime: string; kind: string }) {
  if (kind === "TEXT_NOTE") return <FileText className="h-5 w-5 text-[#064E3B]" />;
  if (mime.startsWith("video/")) return <Film className="h-5 w-5 text-purple-600" />;
  if (mime.startsWith("image/")) return <ImageIcon className="h-5 w-5 text-sky-600" />;
  return <File className="h-5 w-5 text-amber-700" />;
}

export default function FileSharingPage() {
  const [folderId, setFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Modals
  const [folderModal, setFolderModal] = useState(false);
  const [textModal, setTextModal] = useState(false);
  const [uploadModal, setUploadModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<{
    type: "folder" | "file";
    id: string;
    name: string;
    visibility: string;
    sharedWithIds: string[];
    hasPassword: boolean;
  } | null>(null);

  // Unlock & Preview
  const [unlockTarget, setUnlockTarget] = useState<{
    type: "folder" | "file";
    item: FolderItem | FileItem;
  } | null>(null);
  const [unlockPass, setUnlockPass] = useState("");
  const [unlockErr, setUnlockErr] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{ file: FileItem; password?: string; editableText?: string } | null>(
    null
  );

  // Form states
  const [folderForm, setFolderForm] = useState({
    name: "",
    visibility: "ALL_STAFF",
    sharedWithIds: [] as string[],
    password: "",
  });
  const [textForm, setTextForm] = useState({
    name: "",
    textContent: "",
    visibility: "ALL_STAFF",
    sharedWithIds: [] as string[],
    password: "",
  });
  const [uploadForm, setUploadForm] = useState({
    file: null as File | null,
    visibility: "ALL_STAFF",
    sharedWithIds: [] as string[],
    password: "",
  });
  const [sharePassword, setSharePassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (folderId) params.set("folderId", folderId);
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`/api/file-sharing?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setFolders(d.folders || []);
      setFiles(d.files || []);
      setStaff(d.staff || []);
      setBreadcrumbs(d.breadcrumbs || []);
    }
    setLoading(false);
  }, [folderId, search]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStaffId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/file-sharing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_folder",
        parentId: folderId,
        ...folderForm,
      }),
    });
    if (res.ok) {
      setFolderModal(false);
      setFolderForm({ name: "", visibility: "ALL_STAFF", sharedWithIds: [], password: "" });
      load();
    }
  };

  const handleCreateText = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/file-sharing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_text",
        folderId,
        ...textForm,
      }),
    });
    if (res.ok) {
      setTextModal(false);
      setTextForm({ name: "", textContent: "", visibility: "ALL_STAFF", sharedWithIds: [], password: "" });
      load();
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadForm.file) return;
    const fd = new FormData();
    fd.append("file", uploadForm.file);
    if (folderId) fd.append("folderId", folderId);
    fd.append("visibility", uploadForm.visibility);
    fd.append("sharedWithIds", JSON.stringify(uploadForm.sharedWithIds));
    if (uploadForm.password) fd.append("password", uploadForm.password);
    const res = await fetch("/api/file-sharing", { method: "POST", body: fd });
    if (res.ok) {
      setUploadModal(false);
      setUploadForm({ file: null, visibility: "ALL_STAFF", sharedWithIds: [], password: "" });
      load();
    }
  };

  const openFolder = (f: FolderItem) => {
    if (f.hasPassword) {
      setUnlockTarget({ type: "folder", item: f });
      setUnlockPass("");
      setUnlockErr(null);
    } else {
      setFolderId(f.id);
    }
  };

  const openFile = (f: FileItem) => {
    if (f.hasPassword) {
      setUnlockTarget({ type: "file", item: f });
      setUnlockPass("");
      setUnlockErr(null);
    } else {
      setPreviewFile({ file: f, editableText: f.textContent || "" });
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    setUnlockErr(null);
    const res = await fetch("/api/file-sharing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "unlock",
        targetType: unlockTarget.type,
        id: unlockTarget.item.id,
        password: unlockPass,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setUnlockErr(d.error || "Incorrect password.");
      return;
    }
    if (unlockTarget.type === "folder") {
      setFolderId(unlockTarget.item.id);
    } else {
      const f = unlockTarget.item as FileItem;
      setPreviewFile({
        file: { ...f, textContent: d.textContent ?? f.textContent },
        password: unlockPass,
        editableText: d.textContent ?? "",
      });
    }
    setUnlockTarget(null);
  };

  const handleSaveTextEdit = async () => {
    if (!previewFile) return;
    await fetch("/api/file-sharing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "file",
        id: previewFile.file.id,
        textContent: previewFile.editableText ?? "",
      }),
    });
    setPreviewFile(null);
    load();
  };

  const handleSaveShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTarget) return;
    await fetch("/api/file-sharing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: shareTarget.type,
        id: shareTarget.id,
        visibility: shareTarget.visibility,
        sharedWithIds: shareTarget.sharedWithIds,
        password: sharePassword || undefined,
        clearPassword,
      }),
    });
    setShareTarget(null);
    setSharePassword("");
    setClearPassword(false);
    load();
  };

  const handleDelete = async (type: "folder" | "file", id: string) => {
    await fetch(`/api/file-sharing?type=${type}&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff File Sharing & Secure Vault"
        subtitle="Create folders, write text documents, upload videos & files, share with specific staff, and lock sensitive items with a password."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFolderModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <FolderPlus className="h-3.5 w-3.5 text-[#064E3B]" /> New Folder
            </button>
            <button
              type="button"
              onClick={() => setTextModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--linen-warm)]"
            >
              <FileText className="h-3.5 w-3.5 text-[#064E3B]" /> New Text File
            </button>
            <button
              type="button"
              onClick={() => setUploadModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              <Upload className="h-3.5 w-3.5" /> Upload File / Video
            </button>
          </div>
        }
      />

      {/* Breadcrumbs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setFolderId(null)}
            className={`rounded-md px-2 py-1 ${!folderId ? "bg-[#064E3B] text-white" : "text-[#064E3B] hover:bg-emerald-50"}`}
          >
            All Vault Files
          </button>
          {breadcrumbs.map((b) => (
            <React.Fragment key={b.id}>
              <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <button
                type="button"
                onClick={() => setFolderId(b.id)}
                className="rounded-md px-2 py-1 text-[#064E3B] hover:bg-emerald-50"
              >
                {b.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search folders, docs, videos..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] py-2 pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      {/* Folders Grid */}
      {folders.length > 0 && (
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Folders ({folders.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {folders.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-xs hover:border-[#064E3B]"
              >
                <button
                  type="button"
                  onClick={() => openFolder(f)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <div className="shrink-0 rounded-xl bg-emerald-50 p-2.5 text-[#064E3B]">
                    <Folder className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                      <span className="truncate">{f.name}</span>
                      {f.hasPassword && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                      <span>{f.fileCount} files</span>
                      <span>•</span>
                      <VisibilityPill visibility={f.visibility} count={f.sharedWithIds.length} />
                    </div>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShareTarget({
                        type: "folder",
                        id: f.id,
                        name: f.name,
                        visibility: f.visibility,
                        sharedWithIds: f.sharedWithIds,
                        hasPassword: f.hasPassword,
                      });
                      setSharePassword("");
                      setClearPassword(false);
                    }}
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:bg-[var(--linen-warm)]"
                    title="Share & Password"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete("folder", f.id)}
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                    title="Delete folder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Files List */}
      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          Files, Videos & Text Notes ({files.length})
        </h3>
        {!loading && folders.length === 0 && files.length === 0 ? (
          <EmptyState
            icon={<Folder className="h-6 w-6" />}
            title="This folder is empty"
            description="Create a folder, write a text note, or upload documents, images, and videos to share securely with your team."
            action={
              <button
                type="button"
                onClick={() => setUploadModal(true)}
                className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
              >
                Upload First File
              </button>
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
            {files.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-[var(--linen-soft)] p-2.5">
                    <FileIcon mime={f.mimeType} kind={f.fileKind} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                      <span className="truncate">{f.name}</span>
                      {f.hasPassword && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Lock className="h-2.5 w-2.5" /> Locked
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                      <span>{formatBytes(f.sizeBytes)}</span>
                      <span>•</span>
                      <span>By {f.uploadedByName}</span>
                      <span>•</span>
                      <span>{formatDate(f.createdAt)}</span>
                      <VisibilityPill visibility={f.visibility} count={f.sharedWithIds.length} />
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openFile(f)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
                  >
                    <Eye className="h-3.5 w-3.5" /> {f.hasPassword ? "Unlock" : "Open"}
                  </button>
                  {!f.hasPassword && (
                    <a
                      href={`/api/file-sharing/${f.id}/download`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShareTarget({
                        type: "file",
                        id: f.id,
                        name: f.name,
                        visibility: f.visibility,
                        sharedWithIds: f.sharedWithIds,
                        hasPassword: f.hasPassword,
                      });
                      setSharePassword("");
                      setClearPassword(false);
                    }}
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--linen-warm)]"
                    title="Share & Password"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete("file", f.id)}
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    title="Delete file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Folder Modal */}
      <Modal open={folderModal} onClose={() => setFolderModal(false)} title="Create New Folder">
        <form onSubmit={handleCreateFolder} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Folder Name *</label>
            <input
              required
              value={folderForm.name}
              onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })}
              placeholder="e.g. Wealth Wednesday Videos"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Who Can Access?</label>
            <select
              value={folderForm.visibility}
              onChange={(e) => setFolderForm({ ...folderForm, visibility: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="ALL_STAFF">All Company Staff</option>
              <option value="SPECIFIC_STAFF">Specific Staff Members Only</option>
              <option value="ONLY_ME">Only Me (Private)</option>
            </select>
          </div>
          {folderForm.visibility === "SPECIFIC_STAFF" && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-1.5">
              <div className="text-xs font-semibold">Select Staff Members:</div>
              {staff.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={folderForm.sharedWithIds.includes(s.id)}
                    onChange={() =>
                      setFolderForm({
                        ...folderForm,
                        sharedWithIds: toggleStaffId(folderForm.sharedWithIds, s.id),
                      })
                    }
                  />
                  <span>{s.fullName} {s.jobTitle ? `(${s.jobTitle})` : ""}</span>
                </label>
              ))}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Optional Folder Password</label>
            <input
              type="password"
              value={folderForm.password}
              onChange={(e) => setFolderForm({ ...folderForm, password: e.target.value })}
              placeholder="Leave blank for no password"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFolderModal(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white">Create Folder</button>
          </div>
        </form>
      </Modal>

      {/* Create Text File Modal */}
      <Modal open={textModal} onClose={() => setTextModal(false)} title="Create & Save Text File">
        <form onSubmit={handleCreateText} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">File Name *</label>
            <input
              required
              value={textForm.name}
              onChange={(e) => setTextForm({ ...textForm, name: e.target.value })}
              placeholder="e.g. Q4 Tenant Screening Notes"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Text Content *</label>
            <textarea
              required
              rows={6}
              value={textForm.textContent}
              onChange={(e) => setTextForm({ ...textForm, textContent: e.target.value })}
              placeholder="Write your notes, SOP, or script..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Who Can Access?</label>
            <select
              value={textForm.visibility}
              onChange={(e) => setTextForm({ ...textForm, visibility: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="ALL_STAFF">All Company Staff</option>
              <option value="SPECIFIC_STAFF">Specific Staff Members Only</option>
              <option value="ONLY_ME">Only Me (Private)</option>
            </select>
          </div>
          {textForm.visibility === "SPECIFIC_STAFF" && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-1.5">
              {staff.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={textForm.sharedWithIds.includes(s.id)}
                    onChange={() =>
                      setTextForm({ ...textForm, sharedWithIds: toggleStaffId(textForm.sharedWithIds, s.id) })
                    }
                  />
                  <span>{s.fullName}</span>
                </label>
              ))}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Optional Password Lock</label>
            <input
              type="password"
              value={textForm.password}
              onChange={(e) => setTextForm({ ...textForm, password: e.target.value })}
              placeholder="Leave blank for no password"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTextModal(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white">Save Text File</button>
          </div>
        </form>
      </Modal>

      {/* Upload File / Video Modal */}
      <Modal open={uploadModal} onClose={() => setUploadModal(false)} title="Upload Document, Image or Video">
        <form onSubmit={handleUpload} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Choose File (PDF, Doc, Video, Image — up to 100 MB) *</label>
            <input
              required
              type="file"
              onChange={(e) => setUploadForm({ ...uploadForm, file: e.target.files?.[0] || null })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Who Can Access?</label>
            <select
              value={uploadForm.visibility}
              onChange={(e) => setUploadForm({ ...uploadForm, visibility: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              <option value="ALL_STAFF">All Company Staff</option>
              <option value="SPECIFIC_STAFF">Specific Staff Members Only</option>
              <option value="ONLY_ME">Only Me (Private)</option>
            </select>
          </div>
          {uploadForm.visibility === "SPECIFIC_STAFF" && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-1.5">
              {staff.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={uploadForm.sharedWithIds.includes(s.id)}
                    onChange={() =>
                      setUploadForm({
                        ...uploadForm,
                        sharedWithIds: toggleStaffId(uploadForm.sharedWithIds, s.id),
                      })
                    }
                  />
                  <span>{s.fullName}</span>
                </label>
              ))}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Optional Password Lock</label>
            <input
              type="password"
              value={uploadForm.password}
              onChange={(e) => setUploadForm({ ...uploadForm, password: e.target.value })}
              placeholder="Leave blank for no password"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUploadModal(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white">Upload to Vault</button>
          </div>
        </form>
      </Modal>

      {/* Password Unlock Modal */}
      <Modal open={Boolean(unlockTarget)} onClose={() => setUnlockTarget(null)} title="Password Protected Item">
        <form onSubmit={handleUnlock} className="space-y-3.5 text-sm">
          <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <KeyRound className="h-4 w-4 text-amber-600" />
            Enter the password to unlock <strong>{unlockTarget?.item.name}</strong>.
          </div>
          {unlockErr && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{unlockErr}</div>}
          <input
            required
            type="password"
            value={unlockPass}
            onChange={(e) => setUnlockPass(e.target.value)}
            placeholder="Enter password..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUnlockTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white">Unlock</button>
          </div>
        </form>
      </Modal>

      {/* Share & Password Settings Modal */}
      <Modal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title={`Share & Security — ${shareTarget?.name || ""}`}
      >
        {shareTarget && (
          <form onSubmit={handleSaveShare} className="space-y-3.5 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium">Access Level</label>
              <select
                value={shareTarget.visibility}
                onChange={(e) => setShareTarget({ ...shareTarget, visibility: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="ALL_STAFF">All Company Staff</option>
                <option value="SPECIFIC_STAFF">Specific Staff Members Only</option>
                <option value="ONLY_ME">Only Me (Private)</option>
              </select>
            </div>
            {shareTarget.visibility === "SPECIFIC_STAFF" && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 space-y-1.5">
                {staff.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={shareTarget.sharedWithIds.includes(s.id)}
                      onChange={() =>
                        setShareTarget({
                          ...shareTarget,
                          sharedWithIds: toggleStaffId(shareTarget.sharedWithIds, s.id),
                        })
                      }
                    />
                    <span>{s.fullName} {s.jobTitle ? `(${s.jobTitle})` : ""}</span>
                  </label>
                ))}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium">Set / Change Password</label>
              <input
                type="password"
                value={sharePassword}
                onChange={(e) => setSharePassword(e.target.value)}
                placeholder={shareTarget.hasPassword ? "Enter new password to replace existing" : "Add optional password lock"}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            {shareTarget.hasPassword && (
              <label className="flex items-center gap-2 text-xs text-red-700">
                <input type="checkbox" checked={clearPassword} onChange={(e) => setClearPassword(e.target.checked)} />
                Remove existing password lock
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShareTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white">Save Access</button>
            </div>
          </form>
        )}
      </Modal>

      {/* File / Video / Text Preview Modal */}
      <Modal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.file.name || "Preview"}
      >
        {previewFile && (
          <div className="space-y-3 text-sm">
            {previewFile.file.fileKind === "TEXT_NOTE" ? (
              <>
                <textarea
                  rows={10}
                  value={previewFile.editableText ?? ""}
                  onChange={(e) => setPreviewFile({ ...previewFile, editableText: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3 font-mono text-xs"
                />
                <div className="flex justify-between">
                  <a
                    href={`/api/file-sharing/${previewFile.file.id}/download${previewFile.password ? `?password=${encodeURIComponent(previewFile.password)}` : ""}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Download .txt
                  </a>
                  <button
                    type="button"
                    onClick={handleSaveTextEdit}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
                  >
                    <Save className="h-3.5 w-3.5" /> Save Changes
                  </button>
                </div>
              </>
            ) : (
              <>
                {previewFile.file.mimeType.startsWith("image/") && (
                  <img
                    src={`/api/file-sharing/${previewFile.file.id}/download?inline=1${previewFile.password ? `&password=${encodeURIComponent(previewFile.password)}` : ""}`}
                    alt={previewFile.file.name}
                    className="max-h-80 w-full rounded-lg object-contain bg-slate-50"
                  />
                )}
                {previewFile.file.mimeType.startsWith("video/") && (
                  <video
                    controls
                    src={`/api/file-sharing/${previewFile.file.id}/download?inline=1${previewFile.password ? `&password=${encodeURIComponent(previewFile.password)}` : ""}`}
                    className="max-h-80 w-full rounded-lg bg-black"
                  />
                )}
                <div className="flex justify-end">
                  <a
                    href={`/api/file-sharing/${previewFile.file.id}/download${previewFile.password ? `?password=${encodeURIComponent(previewFile.password)}` : ""}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Download File
                  </a>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
