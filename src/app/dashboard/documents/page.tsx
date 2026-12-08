"use client";

import React, { useEffect, useState, useCallback } from "react";
import { FileText, Upload, Download, Lock } from "lucide-react";
import { PageHeader, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatBytes, formatDate } from "@/lib/format";

interface DocItem {
  id: string;
  name: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  isConfidential: boolean;
  version: number;
  createdAt: string;
  uploadedBy: { fullName: string };
}

const CATEGORIES = [
  "COMPANY",
  "PROPERTY",
  "TENANT",
  "STAFF",
  "FINANCIAL",
  "MAINTENANCE",
  "CONTRACT",
  "SECTION8",
  "MEETING",
  "MARKETING",
];

export default function DocumentsPage() {
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("COMPANY");
  const [isConfidential, setIsConfidential] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const qs = categoryFilter ? `?category=${encodeURIComponent(categoryFilter)}` : "";
    const res = await fetch(`/api/documents${qs}`);
    if (res.ok) {
      const d = await res.json();
      setDocs(d.documents || []);
    }
  }, [categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", category);
    fd.append("isConfidential", String(isConfidential));

    const res = await fetch("/api/documents", { method: "POST", body: fd });
    setUploading(false);
    if (res.ok) {
      setModalOpen(false);
      setFile(null);
      setIsConfidential(false);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company Drive & Document Records"
        subtitle="Upload, categorize, and download property contracts, leases, Section 8 packets, and company files."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Upload className="h-3.5 w-3.5" /> Upload Document
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("")}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
            categoryFilter === ""
              ? "bg-[#064E3B] text-white border-[#064E3B]"
              : "bg-[var(--surface)] border-[var(--border-subtle)]"
          }`}
        >
          All Categories
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategoryFilter(c)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
              categoryFilter === c
                ? "bg-[#064E3B] text-white border-[#064E3B]"
                : "bg-[var(--surface)] border-[var(--border-subtle)]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {docs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No documents uploaded"
          description="Upload lease agreements, inspection reports, invoices, or corporate policies. Full S3/R2 versioning & sharing arrives in Phase 4."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white"
            >
              Upload First Document
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Uploaded By</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {docs.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#064E3B]" />
                      {d.name}
                      {d.isConfidential && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-700 border border-red-200">
                          <Lock className="h-2.5 w-2.5" /> Confidential
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">{d.category}</td>
                  <td className="px-4 py-3">{formatBytes(d.sizeBytes)}</td>
                  <td className="px-4 py-3">{d.uploadedBy.fullName}</td>
                  <td className="px-4 py-3">{formatDate(d.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={`/api/documents/${d.id}/download`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--linen-warm)]"
                    >
                      <Download className="h-3 w-3" /> Download
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Upload Document">
        <form onSubmit={handleUpload} className="space-y-4 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Select File (max 25 MB) *</label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={isConfidential}
              onChange={(e) => setIsConfidential(e.target.checked)}
              className="accent-[#064E3B]"
            />
            Mark as Confidential (restricted to Owner, Admins, and Finance)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B] disabled:opacity-60"
            >
              {uploading ? "Uploading..." : "Upload File"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
