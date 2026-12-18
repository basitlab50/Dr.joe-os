"use client";

import React, { useEffect, useState, useCallback, use, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Archive,
  MapPin,
  Calendar,
  DollarSign,
  Users,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Mail,
  ShieldCheck,
  Wrench,
  Printer,
  Camera,
  Check,
  X,
  Sofa,
} from "lucide-react";
import { StatusBadge, Modal } from "@/components/ui/Primitives";
import { formatCurrency, formatDate } from "@/lib/format";
import { getPropertyImageUrl, getNextRentCollectionDate } from "@/lib/property-images";
import {
  FACILITY_GROUPS,
  PropertyInventoryPhoto,
  compressPropertyPhotoToDataUrl,
  encodePropertyNotes,
  parsePropertyNotes,
} from "@/lib/property-inventory";

interface PropertyDetail {
  id: string;
  name: string;
  propertyType: string;
  addressLine1: string;
  city: string;
  state: string;
  zipCode: string;
  ownershipInfo: string | null;
  currentValue: string | null;
  imageUrl: string | null;
  status: string;
  notes: string | null;
  manager: { id: string; fullName: string; email: string; phone: string | null } | null;
  units: Array<{
    id: string;
    unitNumber: string;
    bedrooms: number;
    bathrooms: string;
    squareFeet: number | null;
    marketRent: string;
    status: string;
    leases: Array<{
      id: string;
      monthlyRent: string;
      startDate: string;
      endDate: string;
      isSection8: boolean;
      status: string;
      tenant: { id: string; fullName: string; email: string | null; phone: string | null };
      section8Records?: Array<{
        voucherNumber: string | null;
        housingAuthority: string;
        hapAmount: string;
        tenantPortion: string;
      }>;
    }>;
  }>;
  maintenanceRequests: Array<{
    id: string;
    title: string;
    description: string;
    category: string | null;
    priority: string;
    status: string;
    estimatedCost: string | null;
    actualCost: string | null;
    completedAt: string | null;
    createdAt: string;
    unit: { unitNumber: string } | null;
    tenant: { fullName: string } | null;
    assignedStaff: { fullName: string } | null;
  }>;
  transactions: Array<{
    id: string;
    type: string;
    description: string;
    expectedAmount: string;
    paidAmount: string;
    dueDate: string;
    status: string;
    tenant: { fullName: string } | null;
  }>;
  section8Inspections?: Array<{
    id: string;
    scheduledDate: string;
    inspectorName: string | null;
    result: string;
    notes: string | null;
    unit: { unitNumber: string } | null;
  }>;
}

export default function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [unitModal, setUnitModal] = useState(false);
  const [unitForm, setUnitForm] = useState({
    unitNumber: "",
    bedrooms: "2",
    bathrooms: "1",
    squareFeet: "",
    marketRent: "1500",
  });
  const [facilitiesModalOpen, setFacilitiesModalOpen] = useState(false);
  const [editFacilities, setEditFacilities] = useState<string[]>([]);
  const [customFacilityInput, setCustomFacilityInput] = useState("");
  const [zoomPhoto, setZoomPhoto] = useState<PropertyInventoryPhoto | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const heroUploadRef = useRef<HTMLInputElement | null>(null);
  const conditionUploadRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/properties/${id}`);
    if (res.ok) {
      const data = await res.json();
      setProperty(data.property);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const addUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/properties/${id}/units`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitNumber: unitForm.unitNumber,
        bedrooms: Number(unitForm.bedrooms),
        bathrooms: Number(unitForm.bathrooms),
        squareFeet: unitForm.squareFeet ? Number(unitForm.squareFeet) : null,
        marketRent: Number(unitForm.marketRent),
      }),
    });
    if (res.ok) {
      setUnitModal(false);
      setUnitForm({ unitNumber: "", bedrooms: "2", bathrooms: "1", squareFeet: "", marketRent: "1500" });
      load();
    }
  };

  const toggleArchive = async () => {
    if (!property) return;
    const nextStatus = property.status === "ARCHIVED" ? "ACTIVE" : "ARCHIVED";
    await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    load();
  };

  const saveInventoryUpdate = async (nextFacilities: string[], nextPhotos: PropertyInventoryPhoto[], plainNotes: string) => {
    if (!property) return;
    const encoded = encodePropertyNotes({
      plainNotes,
      facilities: nextFacilities,
      inventoryPhotos: nextPhotos,
    });
    const res = await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: encoded }),
    });
    if (res.ok) {
      await load();
    }
  };

  const handleUploadNewHeroPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !property) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressPropertyPhotoToDataUrl(file, 1200, 0.8);
      await fetch(`/api/properties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: dataUrl }),
      });
      await load();
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadConditionPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0 || !property) return;
    setUploadingPhoto(true);
    try {
      const parsed = parsePropertyNotes(property.notes);
      const added: PropertyInventoryPhoto[] = [];
      for (const file of files.slice(0, 6)) {
        const dataUrl = await compressPropertyPhotoToDataUrl(file, 960, 0.72);
        added.push({
          id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
          dataUrl,
          uploadedAt: new Date().toISOString(),
        });
      }
      await saveInventoryUpdate(
        parsed.facilities,
        [...parsed.inventoryPhotos, ...added].slice(0, 16),
        parsed.plainNotes
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (!property) {
    return <div className="p-6 text-sm text-[var(--ink-muted)]">Loading property details...</div>;
  }

  const photoUrl = getPropertyImageUrl(property);
  const nextRentDate = getNextRentCollectionDate();

  const occupiedUnits = property.units.filter((u) => u.status === "OCCUPIED");
  const activeLeases = property.units.flatMap((u) =>
    u.leases.map((l) => ({ ...l, unitNumber: u.unitNumber }))
  );
  const monthlyRentRoll = activeLeases.reduce((sum, l) => sum + Number(l.monthlyRent), 0);
  const occupancyPct =
    property.units.length > 0 ? Math.round((occupiedUnits.length / property.units.length) * 100) : 0;

  const openIssues = property.maintenanceRequests.filter(
    (m) => !["COMPLETED", "CANCELLED"].includes(m.status)
  );
  const pastMaintenance = property.maintenanceRequests.filter(
    (m) => m.status === "COMPLETED"
  );

  const parsedInventory = parsePropertyNotes(property.notes);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/properties"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#064E3B] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Property Portfolio
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={property.status} />
          <a
            href={`/api/properties/${property.id}/pnl`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100"
          >
            <Printer className="h-3.5 w-3.5" /> Export Property P&amp;L (PDF)
          </a>
          <button
            type="button"
            onClick={toggleArchive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--linen-warm)]"
          >
            <Archive className="h-3.5 w-3.5" />
            {property.status === "ARCHIVED" ? "Restore" : "Archive"}
          </button>
          <button
            type="button"
            onClick={() => setUnitModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#056B4B]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Unit
          </button>
        </div>
      </div>

      {/* Hero Property Card with Exterior Photo */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative h-64 lg:col-span-5 lg:h-auto">
            <img
              src={photoUrl}
              alt={`${property.name} exterior`}
              className="h-full w-full object-cover"
            />
            <input
              ref={heroUploadRef}
              type="file"
              accept="image/*"
              onChange={handleUploadNewHeroPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => heroUploadRef.current?.click()}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs hover:bg-[#064E3B]"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploadingPhoto ? "Uploading..." : "Change Photo"}
            </button>
            <div className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur-xs">
              {property.propertyType.replace(/_/g, " ")}
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 lg:col-span-7">
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink-primary)]">{property.name}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--ink-muted)]">
                <MapPin className="h-4 w-4 text-[#064E3B]" />
                {property.addressLine1}, {property.city}, {property.state} {property.zipCode}
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--ink-secondary)]">
                {property.ownershipInfo && <span>Owner: <strong>{property.ownershipInfo}</strong></span>}
                {property.manager && (
                  <span>
                    Property Manager: <strong>{property.manager.fullName}</strong>
                  </span>
                )}
                {property.currentValue && (
                  <span>
                    Property Value: <strong>{formatCurrency(property.currentValue)}</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Executive Snapshot KPIs */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <DollarSign className="h-3.5 w-3.5 text-[#064E3B]" /> Monthly Rent Roll
                </div>
                <div className="mt-1 text-lg font-bold text-[#064E3B]">
                  {formatCurrency(monthlyRentRoll)}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Calendar className="h-3.5 w-3.5 text-[#064E3B]" /> Next Rent Collection
                </div>
                <div className="mt-1 text-base font-bold text-[var(--ink-primary)]">
                  {formatDate(nextRentDate)}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--linen-soft)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Users className="h-3.5 w-3.5 text-[#064E3B]" /> Occupancy
                </div>
                <div className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
                  {occupancyPct}% <span className="text-xs font-normal text-[var(--ink-muted)]">({occupiedUnits.length}/{property.units.length})</span>
                </div>
              </div>
              <div className={`rounded-xl p-3 ${openIssues.length > 0 ? "bg-amber-50 border border-amber-200" : "bg-emerald-50 border border-emerald-200"}`}>
                <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                  <Wrench className="h-3.5 w-3.5" /> Open Issues
                </div>
                <div className={`mt-1 text-lg font-bold ${openIssues.length > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                  {openIssues.length} {openIssues.length === 1 ? "Issue" : "Issues"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Facilities, Appliances & Move-In Rental Condition Photos */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--ink-primary)]">
              <Sofa className="h-4 w-4 text-[#064E3B]" />
              Facilities, Appliances &amp; Move-In Condition Photos
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Included amenities, furnishings, appliances, and visual proof of condition at rental time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditFacilities(parsedInventory.facilities);
                setCustomFacilityInput("");
                setFacilitiesModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--linen-warm)]"
            >
              <Plus className="h-3.5 w-3.5 text-[#064E3B]" /> Manage Facilities
            </button>
            <input
              ref={conditionUploadRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleUploadConditionPhotos}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => conditionUploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#056B4B] disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploadingPhoto ? "Uploading..." : "Upload Condition Photos"}
            </button>
          </div>
        </div>

        {/* Facilities Chips */}
        {parsedInventory.facilities.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {parsedInventory.facilities.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900"
              >
                <Check className="h-3 w-3 text-[#064E3B]" /> {item}
              </span>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--linen-soft)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            No facilities or furnishings listed yet. Click <strong>Manage Facilities</strong> to tap-add items like Gym, Swimming Pool, Refrigerator, Beds, Sofa, or Kitchen Utensils.
          </div>
        )}

        {/* Condition Photos Grid */}
        {parsedInventory.inventoryPhotos.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold text-[var(--ink-secondary)]">
              Rental / Move-In Condition Photos ({parsedInventory.inventoryPhotos.length})
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {parsedInventory.inventoryPhotos.map((ph) => (
                <div
                  key={ph.id}
                  className="group relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)]"
                >
                  <button
                    type="button"
                    onClick={() => setZoomPhoto(ph)}
                    className="block w-full text-left"
                  >
                    <img
                      src={ph.dataUrl}
                      alt={ph.label}
                      className="h-32 w-full object-cover transition-transform group-hover:scale-105"
                    />
                    <div className="px-2.5 py-2">
                      <div className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                        {ph.label || "Condition Photo"}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        Added {formatDate(ph.uploadedAt)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveInventoryUpdate(
                        parsedInventory.facilities,
                        parsedInventory.inventoryPhotos.filter((p) => p.id !== ph.id),
                        parsedInventory.plainNotes
                      )
                    }
                    className="absolute right-2 top-2 rounded-full bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-600"
                    title="Delete photo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Who Rents This Property — Tenants, Rent Amounts & Collection Dates */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Who Rents This Property — Units, Tenants & Rent Schedule ({property.units.length} Units)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Current renters, monthly rent prices, Section 8 voucher splits, contact info, and next rent collection date.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#064E3B]">
            Next Collection: {formatDate(nextRentDate)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {property.units.map((u) => {
            const lease = u.leases[0];
            const parsedInventory = parsePropertyNotes(property.notes);

  return (
              <div
                key={u.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)]/60 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">
                        Unit {u.unitNumber}
                      </span>
                      <StatusBadge status={u.status} />
                      {lease?.isSection8 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> Section 8
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      {u.bedrooms} bd / {u.bathrooms} ba{u.squareFeet ? ` • ${u.squareFeet} sq ft` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold text-[#064E3B]">
                      {formatCurrency(lease ? lease.monthlyRent : u.marketRent)}
                      <span className="text-xs font-normal text-[var(--ink-muted)]">/mo</span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {lease ? "Active Rent" : "Market Rent"}
                    </div>
                  </div>
                </div>

                {lease ? (
                  <div className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                    <div className="font-semibold text-[var(--ink-primary)]">
                      Tenant: {lease.tenant.fullName}
                    </div>
                    <div className="flex flex-wrap gap-3 text-[var(--ink-muted)]">
                      {lease.tenant.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {lease.tenant.phone}
                        </span>
                      )}
                      {lease.tenant.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" /> {lease.tenant.email}
                        </span>
                      )}
                    </div>
                    {lease.section8Records?.[0] && (
                      <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900">
                        <strong>{lease.section8Records[0].housingAuthority}</strong>: HAP pays{" "}
                        <strong>{formatCurrency(lease.section8Records[0].hapAmount)}</strong> • Tenant pays{" "}
                        <strong>{formatCurrency(lease.section8Records[0].tenantPortion)}</strong>
                      </div>
                    )}
                    <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-[var(--ink-secondary)]">
                      <span>
                        Next Rent Due: <strong className="text-[#064E3B]">{formatDate(nextRentDate)}</strong>
                      </span>
                      <span>
                        Lease Ends: <strong>{formatDate(lease.endDate)}</strong>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-amber-700">
                    Currently vacant / available to lease at {formatCurrency(u.marketRent)}/month.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* What's Wrong Right Now vs. Past Maintenance Completed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Open Issues */}
        <div className="rounded-2xl border border-amber-200 bg-[var(--surface)] p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              What&apos;s Wrong Right Now ({openIssues.length})
            </h3>
            <Link href="/dashboard/maintenance" className="text-xs font-medium text-[#064E3B] hover:underline">
              Manage Work Orders
            </Link>
          </div>
          {openIssues.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 p-4 text-xs text-emerald-800">
              All clear! There are no open maintenance issues on this property right now.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {openIssues.map((m) => (
                <div key={m.id} className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-[var(--ink-primary)]">{m.title}</div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={m.priority} />
                      <StatusBadge status={m.status} />
                    </div>
                  </div>
                  <p className="mt-1 text-[var(--ink-secondary)] leading-relaxed">{m.description}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
                    <span>{m.unit ? `Unit ${m.unit.unitNumber}` : "Common Area"}</span>
                    <span>•</span>
                    <span>Assigned: {m.assignedStaff?.fullName ?? "Unassigned"}</span>
                    {m.estimatedCost && (
                      <>
                        <span>•</span>
                        <span>Est. Cost: {formatCurrency(m.estimatedCost)}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>Reported {formatDate(m.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Past Completed Maintenance */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Past Maintenance Completed ({pastMaintenance.length})
            </h3>
          </div>
          {pastMaintenance.length === 0 ? (
            <p className="py-4 text-xs text-[var(--ink-muted)]">No completed repairs recorded yet.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {pastMaintenance.map((m) => (
                <div key={m.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--linen-soft)]/60 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-[var(--ink-primary)]">{m.title}</div>
                    <span className="font-semibold text-[#064E3B] shrink-0">
                      {m.actualCost ? formatCurrency(m.actualCost) : m.estimatedCost ? formatCurrency(m.estimatedCost) : "Completed"}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--ink-secondary)] leading-relaxed">{m.description}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
                    <span>{m.unit ? `Unit ${m.unit.unitNumber}` : "Common Area"}</span>
                    <span>•</span>
                    <span>Completed by: {m.assignedStaff?.fullName ?? "Maintenance Team"}</span>
                    <span>•</span>
                    <span>Done {formatDate(m.completedAt || m.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rent Collection & Financial Ledger */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            Rent Collection & Financial History ({property.transactions.length})
          </h3>
          <span className="text-xs text-[var(--ink-muted)]">
            Next scheduled collection: <strong className="text-[#064E3B]">{formatDate(nextRentDate)}</strong>
          </span>
        </div>
        {property.transactions.length === 0 ? (
          <p className="py-4 text-xs text-[var(--ink-muted)]">No financial transactions yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {property.transactions.slice(0, 12).map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-medium text-[var(--ink-primary)]">{tx.description}</div>
                  <div className="text-[var(--ink-muted)]">
                    {tx.type.replace(/_/g, " ")}
                    {tx.tenant ? ` • ${tx.tenant.fullName}` : ""} • Due {formatDate(tx.dueDate)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">
                    {formatCurrency(tx.paidAmount || tx.expectedAmount)}
                  </div>
                  <StatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={unitModal} onClose={() => setUnitModal(false)} title="Add Unit to Property">
        <form onSubmit={addUnit} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Unit Number *</label>
              <input
                required
                value={unitForm.unitNumber}
                onChange={(e) => setUnitForm({ ...unitForm, unitNumber: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
                placeholder="e.g. 202"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Market Rent ($) *</label>
              <input
                required
                type="number"
                value={unitForm.marketRent}
                onChange={(e) => setUnitForm({ ...unitForm, marketRent: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Bedrooms</label>
              <input
                type="number"
                value={unitForm.bedrooms}
                onChange={(e) => setUnitForm({ ...unitForm, bedrooms: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Bathrooms</label>
              <input
                type="number"
                step="0.5"
                value={unitForm.bathrooms}
                onChange={(e) => setUnitForm({ ...unitForm, bathrooms: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Sq Ft</label>
              <input
                type="number"
                value={unitForm.squareFeet}
                onChange={(e) => setUnitForm({ ...unitForm, squareFeet: e.target.value })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUnitModal(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#056B4B]"
            >
              Add Unit
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Facilities & Appliances Modal */}
      <Modal
        open={facilitiesModalOpen}
        onClose={() => setFacilitiesModalOpen(false)}
        title="Manage Property Facilities, Appliances & Items"
        size="lg"
      >
        <div className="space-y-4 text-xs">
          {FACILITY_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1.5">
              <div className="font-semibold text-[var(--ink-muted)]">{grp.group}</div>
              <div className="flex flex-wrap gap-1.5">
                {grp.items.map((item) => {
                  const active = editFacilities.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setEditFacilities((prev) =>
                          prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                        active
                          ? "bg-[#064E3B] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--linen-soft)] text-[var(--ink-secondary)] hover:border-[#064E3B]"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex gap-2">
            <input
              value={customFacilityInput}
              onChange={(e) => setCustomFacilityInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const clean = customFacilityInput.trim();
                  if (clean && !editFacilities.includes(clean)) {
                    setEditFacilities((prev) => [...prev, clean]);
                  }
                  setCustomFacilityInput("");
                }
              }}
              placeholder="Add custom item (e.g. Patio Grill, Smart Thermostat...)"
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--linen-soft)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const clean = customFacilityInput.trim();
                if (clean && !editFacilities.includes(clean)) {
                  setEditFacilities((prev) => [...prev, clean]);
                }
                setCustomFacilityInput("");
              }}
              className="rounded-lg border border-[#064E3B]/35 bg-emerald-50 px-3 py-2 font-semibold text-[#064E3B]"
            >
              + Add
            </button>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setFacilitiesModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await saveInventoryUpdate(
                  editFacilities,
                  parsedInventory.inventoryPhotos,
                  parsedInventory.plainNotes
                );
                setFacilitiesModalOpen(false);
              }}
              className="rounded-lg bg-[#064E3B] px-4 py-2 font-semibold text-white hover:bg-[#056B4B]"
            >
              Save Facilities
            </button>
          </div>
        </div>
      </Modal>

      {/* Condition Photo Zoom Modal */}
      <Modal
        open={Boolean(zoomPhoto)}
        onClose={() => setZoomPhoto(null)}
        title={zoomPhoto?.label || "Condition Photo"}
        size="xl"
      >
        {zoomPhoto && (
          <div className="space-y-2 text-center">
            <img
              src={zoomPhoto.dataUrl}
              alt={zoomPhoto.label}
              className="mx-auto max-h-[68vh] rounded-xl object-contain"
            />
            <div className="text-xs text-[var(--ink-muted)]">
              Uploaded {formatDate(zoomPhoto.uploadedAt)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
