"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  ArrowUpRight,
  Users,
  Wrench,
  Calendar,
} from "lucide-react";
import { PageHeader, StatusBadge, Modal, EmptyState } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  getPropertyImageUrl,
  getNextRentCollectionDate,
  PROPERTY_IMAGE_PRESETS,
} from "@/lib/property-images";

interface PropertyItem {
  id: string;
  name: string;
  propertyType: string;
  addressLine1: string;
  city: string;
  state: string;
  zipCode: string;
  currentValue: string | null;
  imageUrl: string | null;
  status: string;
  isDemo: boolean;
  manager: { fullName: string } | null;
  units: Array<{ id: string; unitNumber: string; status: string; marketRent: string }>;
  leases?: Array<{ id: string; monthlyRent: string; tenant: { fullName: string } }>;
  _count: { leases: number; maintenanceRequests: number };
}

export default function PropertiesPage() {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    propertyType: "MULTI_FAMILY",
    addressLine1: "",
    city: "",
    state: "",
    zipCode: "",
    ownershipInfo: "",
    currentValue: "",
    imageUrl: PROPERTY_IMAGE_PRESETS[0].url,
    initialUnitNumber: "101",
    initialUnitRent: "1500",
    initialUnitBeds: "2",
  });

  const loadProperties = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/properties?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setProperties(data.properties || []);
    }
    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name,
      propertyType: form.propertyType,
      addressLine1: form.addressLine1,
      city: form.city,
      state: form.state,
      zipCode: form.zipCode,
      ownershipInfo: form.ownershipInfo || null,
      currentValue: form.currentValue ? Number(form.currentValue) : null,
      imageUrl: form.imageUrl || null,
      initialUnits: form.initialUnitNumber
        ? [
            {
              unitNumber: form.initialUnitNumber,
              bedrooms: Number(form.initialUnitBeds || 1),
              bathrooms: 1,
              marketRent: Number(form.initialUnitRent || 0),
            },
          ]
        : [],
    };
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to add property");
      return;
    }
    setModalOpen(false);
    setForm({
      name: "",
      propertyType: "MULTI_FAMILY",
      addressLine1: "",
      city: "",
      state: "",
      zipCode: "",
      ownershipInfo: "",
      currentValue: "",
      imageUrl: PROPERTY_IMAGE_PRESETS[0].url,
      initialUnitNumber: "101",
      initialUnitRent: "1500",
      initialUnitBeds: "2",
    });
    loadProperties();
  };

  const nextRentDate = getNextRentCollectionDate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Portfolio"
        subtitle="Click any house below to inspect tenants, rent amounts, next collection date, open issues, and maintenance history."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Property
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by property name, street, city, or state..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm focus:border-[#064E3B] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="UNDER_RENOVATION">Under Renovation</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-[var(--linen-warm)]" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No properties found"
          description="Add your first real estate property to begin managing units, tenants, Section 8 records, and finances."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Add Your First Property
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((p) => {
            const occupied = p.units.filter((u) => u.status === "OCCUPIED").length;
            const vacant = p.units.filter((u) => u.status === "VACANT").length;
            const activeRent =
              p.leases && p.leases.length > 0
                ? p.leases.reduce((s, l) => s + Number(l.monthlyRent), 0)
                : p.units.reduce((s, u) => s + Number(u.marketRent), 0);
            const openIssues = p._count.maintenanceRequests;
            const photoUrl = getPropertyImageUrl(p);
            const tenantNames = (p.leases || []).map((l) => l.tenant.fullName.replace(/\s*\(DEMO\)/i, ""));

            return (
              <Link
                key={p.id}
                href={`/dashboard/properties/${p.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs transition-all hover:border-[#064E3B] hover:shadow-lg"
              >
                {/* Exterior House Photo */}
                <div className="relative h-48 w-full overflow-hidden bg-emerald-950/10">
                  <img
                    src={photoUrl}
                    alt={`${p.name} exterior`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-xs">
                      {p.propertyType.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="absolute right-3 top-3">
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white">
                    <span className="font-semibold drop-shadow-xs">
                      {formatCurrency(activeRent)}/mo Rent Roll
                    </span>
                    {openIssues > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Wrench className="h-3 w-3" /> {openIssues} Open {openIssues === 1 ? "Issue" : "Issues"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--ink-primary)] group-hover:text-[#064E3B]">
                      {p.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-[var(--ink-muted)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {p.addressLine1}, {p.city}, {p.state} {p.zipCode}
                      </span>
                    </p>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[var(--linen-soft)] p-2.5 text-center text-xs">
                      <div>
                        <div className="font-semibold text-[var(--ink-primary)]">{p.units.length}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">Units</div>
                      </div>
                      <div>
                        <div className="font-semibold text-emerald-700">{occupied}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">Occupied</div>
                      </div>
                      <div>
                        <div className="font-semibold text-amber-700">{vacant}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">Vacant</div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-[var(--ink-secondary)]">
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#064E3B] shrink-0" />
                        <span className="truncate">
                          {tenantNames.length > 0
                            ? `Renters: ${tenantNames.slice(0, 2).join(", ")}${tenantNames.length > 2 ? ` +${tenantNames.length - 2} more` : ""}`
                            : "No active tenants yet"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#064E3B] shrink-0" />
                        <span>Next Rent Due: {formatDate(nextRentDate)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                    <span className="text-[var(--ink-muted)]">
                      {p.currentValue ? `Est. Value: ${formatCurrency(p.currentValue)}` : "View full dossier"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#064E3B]">
                      View Details <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Property">
        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Property Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="e.g. Oakridge Residences"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Property Type</label>
              <select
                value={form.propertyType}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              >
                <option value="SINGLE_FAMILY">Single Family (1-Unit)</option>
                <option value="DUPLEX">Two-Unit (Duplex)</option>
                <option value="MULTI_FAMILY">Multi-Family (3+ Units)</option>
                <option value="APARTMENT">Apartment Building</option>
                <option value="TOWNHOUSE">Townhouse</option>
                <option value="COMMERCIAL">Commercial</option>
                <option value="MIXED_USE">Mixed Use</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">House Exterior Photo</label>
            <div className="grid grid-cols-4 gap-2">
              {PROPERTY_IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setForm({ ...form, imageUrl: preset.url })}
                  className={`overflow-hidden rounded-lg border-2 text-left transition ${
                    form.imageUrl === preset.url
                      ? "border-[#064E3B] ring-2 ring-emerald-500/30"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={preset.url} alt={preset.label} className="h-12 w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Street Address *</label>
            <input
              required
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              placeholder="123 Main Street"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">City *</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">State *</label>
              <input
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="MD"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">ZIP *</label>
              <input
                required
                value={form.zipCode}
                onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Ownership Entity</label>
              <input
                value={form.ownershipInfo}
                onChange={(e) => setForm({ ...form, ownershipInfo: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="LLC or Owner Name"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Estimated Value (USD)</label>
              <input
                type="number"
                value={form.currentValue}
                onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="450000"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] p-3">
            <div className="mb-2 text-xs font-semibold text-[#064E3B]">
              Initial Unit (you can add unlimited units on the property page)
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px]">Unit #</label>
                <input
                  value={form.initialUnitNumber}
                  onChange={(e) => setForm({ ...form, initialUnitNumber: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]">Beds</label>
                <input
                  type="number"
                  value={form.initialUnitBeds}
                  onChange={(e) => setForm({ ...form, initialUnitBeds: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px]">Market Rent ($)</label>
                <input
                  type="number"
                  value={form.initialUnitRent}
                  onChange={(e) => setForm({ ...form, initialUnitRent: e.target.value })}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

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
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Create Property
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
