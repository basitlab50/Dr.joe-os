import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MapPin,
  CreditCard,
  Wrench,
  FileText,
  Calendar,
  Send,
  CheckCircle2,
  Star,
  Plus,
  Camera,
  Phone,
  ShieldCheck,
  Building2,
  ClipboardCheck,
  RefreshCw,
  LogOut,
} from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { MaintenanceCategory, MaintenanceRequest } from "../../types";

function PropertySwitcherBar() {
  const { properties, selectedPropertyId, setSelectedPropertyId } = useAppState();
  return (
    <div style={{ display: "flex", gap: 7, overflowX: "auto", paddingBottom: 2 }}>
      {properties.map((p) => {
        const active = p.id === selectedPropertyId;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedPropertyId(p.id)}
            style={{
              whiteSpace: "nowrap",
              padding: "7px 12px",
              borderRadius: 99,
              border: active ? "none" : "1px solid var(--border-hairline)",
              background: active ? "var(--bg-obsidian)" : "#fff",
              color: active ? "#7dd3fc" : "var(--ink-secondary)",
              fontSize: 11.5,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Building2 size={12} /> {p.name} ({p.unitNumber})
          </button>
        );
      })}
    </div>
  );
}

export function TenantHomePage() {
  const { currentUser, properties, selectedPropertyId, maintenance, inspections, logout } = useAppState();
  const navigate = useNavigate();
  const prop = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const openRepairs = maintenance.filter((m) => m.propertyId === prop.id && m.status !== "Closed" && m.status !== "Completed");
  const nextInsp = inspections.find((i) => i.propertyId === prop.id && i.status !== "Completed");

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Clean Resident Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 11.5, color: "var(--ink-muted)", fontWeight: 600 }}>Resident Portal</div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>Hi, {currentUser.fullName.split(" ")[0]}</div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (currentUser.accessMode === "tenant") {
              logout();
              navigate("/");
            } else {
              navigate("/profile");
            }
          }}
          className="lux-btn-outline"
          style={{ padding: "7px 11px", fontSize: 11 }}
        >
          {currentUser.accessMode === "tenant" ? <><LogOut size={13} /> Sign Out</> : currentUser.avatarInitials}
        </button>
      </div>

      {/* Multi-Property Switcher */}
      <PropertySwitcherBar />

      {/* Full-Bleed Residence Hero Photo */}
      <motion.div
        whileTap={{ scale: 0.98 }}
        onClick={() => navigate("/tenant/property")}
        style={{ position: "relative", height: 196, borderRadius: 24, overflow: "hidden", cursor: "pointer", boxShadow: "var(--shadow-float)" }}
      >
        <img src={prop.imageUrl} alt={prop.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(7,13,24,0.92), rgba(7,13,24,0.12) 60%)" }} />
        <span className="lux-pill" style={{ position: "absolute", top: 12, left: 12, background: "rgba(11,19,32,0.78)", color: "#7dd3fc" }}>
          {prop.unitNumber} · {prop.bedrooms}bd / {prop.bathrooms}ba
        </span>
        <div style={{ position: "absolute", bottom: 14, left: 16, right: 16, color: "#fff" }}>
          <div style={{ fontSize: 19, fontWeight: 800 }}>{prop.name}</div>
          <div style={{ fontSize: 11.5, color: "#cbd5e1", display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
            <MapPin size={12} color="#29b6f6" /> {prop.address}
          </div>
        </div>
      </motion.div>

      {/* Rent Balance Hero Card */}
      <div className="lux-obsidian-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 10.5, color: "#7dd3fc", fontWeight: 700, letterSpacing: "0.08em" }}>
            {prop.outstandingBalance > 0 ? `DUE ${prop.nextRentDueDate.toUpperCase()}` : "BALANCE CLEAR"}
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>
            ${prop.outstandingBalance.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: "#cbd5e1" }}>Monthly Rent: ${prop.monthlyRent.toLocaleString()}</div>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          className="lux-btn-blue"
          style={{ padding: "11px 16px" }}
          onClick={() => navigate("/tenant/rent")}
        >
          <CreditCard size={15} /> {prop.outstandingBalance > 0 ? "Pay Rent" : "Receipts"}
        </motion.button>
      </div>

      {/* 3 Simple Action Tiles */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 9 }}>
        {[
          { icon: Wrench, label: "Repairs", badge: `${openRepairs.length} Open`, to: "/tenant/repairs" },
          { icon: FileText, label: "Documents", badge: `${prop.documents.length} Files`, to: "/tenant/property?tab=docs" },
          { icon: ClipboardCheck, label: "Inspections", badge: nextInsp ? nextInsp.date.split(",")[0] : "None", to: "/tenant/property?tab=inspections" },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <motion.button
              whileTap={{ scale: 0.95 }}
              key={t.label}
              type="button"
              onClick={() => navigate(t.to)}
              className="lux-card"
              style={{ padding: "13px 8px", textAlign: "center", cursor: "pointer" }}
            >
              <div style={{ width: 38, height: 38, borderRadius: 12, background: "var(--blue-soft)", color: "var(--blue-deep)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto" }}>
                <Icon size={18} />
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, marginTop: 7 }}>{t.label}</div>
              <div style={{ fontSize: 10, color: "var(--blue-ink)", fontWeight: 700, marginTop: 2 }}>{t.badge}</div>
            </motion.button>
          );
        })}
      </div>

      {/* Latest Announcement */}
      {prop.announcements[0] && (
        <div className="lux-card" style={{ padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="lux-pill lux-pill-blue">{prop.announcements[0].tag}</span>
            <span style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{prop.announcements[0].date}</span>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 7 }}>{prop.announcements[0].title}</div>
          <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>{prop.announcements[0].body}</div>
        </div>
      )}
    </div>
  );
}

export function TenantPropertyPage() {
  const { properties, selectedPropertyId, inspections, signPropertyDocument, confirmInspection, updateRenewalStatus } = useAppState();
  const prop = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const [sub, setSub] = useState<"home" | "docs" | "inspections" | "renewal">("home");
  const [photoView, setPhotoView] = useState<"ext" | "int">("int");

  const propInspections = inspections.filter((i) => i.propertyId === prop.id);

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 14 }}>
      <PropertySwitcherBar />

      {/* Switchable Exterior / Interior Photo */}
      <div style={{ position: "relative", height: 185, borderRadius: 22, overflow: "hidden" }}>
        <img
          src={photoView === "int" ? prop.interiorImageUrl : prop.imageUrl}
          alt={prop.name}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        <div style={{ position: "absolute", bottom: 10, right: 10, display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => setPhotoView("int")}
            style={{ padding: "5px 10px", borderRadius: 99, border: "none", background: photoView === "int" ? "#29b6f6" : "rgba(11,19,32,0.7)", color: photoView === "int" ? "#061321" : "#fff", fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}
          >
            Interior
          </button>
          <button
            type="button"
            onClick={() => setPhotoView("ext")}
            style={{ padding: "5px 10px", borderRadius: 99, border: "none", background: photoView === "ext" ? "#29b6f6" : "rgba(11,19,32,0.7)", color: photoView === "ext" ? "#061321" : "#fff", fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}
          >
            Exterior
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
        {[
          { id: "home", label: "Details" },
          { id: "docs", label: "Docs" },
          { id: "inspections", label: "Visits" },
          { id: "renewal", label: "Renewal" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id as typeof sub)}
            style={{
              padding: "9px 4px",
              borderRadius: 12,
              border: "1px solid var(--border-hairline)",
              background: sub === t.id ? "var(--bg-obsidian)" : "#fff",
              color: sub === t.id ? "#fff" : "var(--ink-secondary)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === "home" && (
        <div className="lux-card" style={{ padding: 15, display: "flex", flexDirection: "column", gap: 11 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{prop.name} · {prop.unitNumber}</div>
            <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{prop.address}</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {prop.amenities.map((a) => (
              <span key={a} className="lux-pill lux-pill-blue">{a}</span>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "var(--ink-secondary)", display: "flex", flexDirection: "column", gap: 5 }}>
            <div><strong>Parking:</strong> {prop.parkingInfo}</div>
            <div><strong>Utilities:</strong> {prop.utilitiesInfo}</div>
            <div><strong>Lease:</strong> {prop.leaseStart} – {prop.leaseEnd}</div>
            <div><strong>Manager:</strong> {prop.managerName} · {prop.managerPhone}</div>
            <div style={{ color: "#dc2626", fontWeight: 700 }}>
              <Phone size={11} style={{ verticalAlign: "-1px" }} /> Emergency: {prop.emergencyPhone}
            </div>
          </div>
        </div>
      )}

      {sub === "docs" && (
        <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Tenancy Documents & E-Sign</div>
          {prop.documents.map((d) => (
            <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 11px", borderRadius: 12, background: "var(--bg-canvas)", border: "1px solid var(--border-hairline)" }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>{d.title}</div>
                <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{d.type}</div>
              </div>
              {d.signed ? (
                <span className="lux-pill lux-pill-success">Signed</span>
              ) : (
                <button
                  type="button"
                  className="lux-btn-blue"
                  style={{ padding: "6px 10px", fontSize: 10.5 }}
                  onClick={() => signPropertyDocument(prop.id, d.id)}
                >
                  E-Sign
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {sub === "inspections" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {propInspections.map((i) => (
            <div key={i.id} className="lux-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="lux-pill lux-pill-blue"><Calendar size={11} /> {i.date}</span>
                <span className={`lux-pill ${i.status === "Completed" || i.status === "Confirmed" ? "lux-pill-success" : "lux-pill-warn"}`}>
                  {i.status}
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, marginTop: 8 }}>{i.title}</div>
              <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 2 }}>{i.time} · {i.inspector}</div>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 6 }}>
                {i.reportSummary || i.instructions}
              </div>
              {i.status === "Scheduled" && (
                <button
                  type="button"
                  className="lux-btn-blue"
                  style={{ width: "100%", marginTop: 10, padding: 10 }}
                  onClick={() => confirmInspection(i.id)}
                >
                  Confirm Availability
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {sub === "renewal" && (
        <div className="lux-card" style={{ padding: 15, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 14.5, fontWeight: 800 }}>Lease Renewal & Move-Out</span>
            <span className="lux-pill lux-pill-blue">{prop.renewalStatus}</span>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
            Current lease ends <strong>{prop.leaseEnd}</strong>. Renew for 12 months at <strong>${prop.renewalOfferRent.toLocaleString()}/mo</strong>.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="lux-btn-blue"
              style={{ flex: 1, fontSize: 12 }}
              onClick={() => updateRenewalStatus(prop.id, "Renewal Requested")}
            >
              <RefreshCw size={14} /> Request Renewal
            </button>
            <button
              type="button"
              className="lux-btn-outline"
              style={{ flex: 1, fontSize: 12 }}
              onClick={() => updateRenewalStatus(prop.id, "Notice Submitted")}
            >
              Notice to Vacate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TenantRentPage() {
  const { properties, selectedPropertyId, rentHistory, payRentAmount } = useAppState();
  const prop = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const [receiptRef, setReceiptRef] = useState<string | null>(null);
  const history = rentHistory.filter((r) => r.propertyId === prop.id);

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 14 }}>
      <PropertySwitcherBar />

      <div className="lux-obsidian-card" style={{ padding: 18 }}>
        <div style={{ fontSize: 11, color: "#7dd3fc", fontWeight: 700 }}>OUTSTANDING BALANCE</div>
        <div style={{ fontSize: 30, fontWeight: 800, marginTop: 3 }}>${prop.outstandingBalance.toLocaleString()}</div>
        <div style={{ fontSize: 12, color: "#cbd5e1" }}>Due {prop.nextRentDueDate} · {prop.name}</div>

        {prop.outstandingBalance > 0 && (
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button
              type="button"
              className="lux-btn-blue"
              style={{ flex: 2, fontSize: 12 }}
              onClick={() => {
                const r = payRentAmount(prop.id, prop.outstandingBalance, "ACH Bank Transfer");
                setReceiptRef(r.reference);
              }}
            >
              Pay Full (${prop.outstandingBalance.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => {
                const half = Math.round(prop.outstandingBalance / 2);
                const r = payRentAmount(prop.id, half, "Partial Debit Payment");
                setReceiptRef(r.reference);
              }}
              style={{
                flex: 1,
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.25)",
                background: "rgba(255,255,255,0.08)",
                color: "#fff",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Pay 50%
            </button>
          </div>
        )}
      </div>

      {receiptRef && (
        <div className="lux-pill lux-pill-success" style={{ padding: "10px 13px", borderRadius: 14, justifyContent: "space-between", width: "100%" }}>
          <span><CheckCircle2 size={14} style={{ verticalAlign: "-2px" }} /> Paid! Receipt #{receiptRef} (Demo)</span>
        </div>
      )}

      <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 14, fontWeight: 800 }}>Rent Ledger & Receipts</div>
        {history.map((r) => (
          <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 9, borderBottom: "1px solid var(--border-hairline)" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{r.month}</div>
              <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{r.paidDate} · {r.reference}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>${r.amount.toLocaleString()}</div>
              <span className={`lux-pill ${r.status === "Paid" ? "lux-pill-success" : "lux-pill-blue"}`}>{r.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CATEGORIES: MaintenanceCategory[] = [
  "Plumbing",
  "Electrical",
  "Heating & Cooling",
  "Roofing",
  "Doors & Windows",
  "Appliances",
  "Pest Control",
  "General Repairs",
  "Other",
];

export function TenantRepairsPage() {
  const { selectedPropertyId, maintenance, addMaintenanceRequest, rateMaintenanceRequest } = useAppState();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    category: "Plumbing" as MaintenanceCategory,
    priority: "Standard" as MaintenanceRequest["priority"],
    title: "",
    description: "",
    preferredAccessTime: "Weekdays 10 AM – 2 PM",
  });

  const list = maintenance.filter((m) => m.propertyId === selectedPropertyId);

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 14 }}>
      <PropertySwitcherBar />

      <button type="button" className="lux-btn-blue" style={{ width: "100%" }} onClick={() => setShowForm((v) => !v)}>
        <Plus size={16} /> {showForm ? "Close Form" : "New Maintenance Request"}
      </button>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            addMaintenanceRequest({
              propertyId: selectedPropertyId,
              category: form.category,
              priority: form.priority,
              title: form.title.trim(),
              description: form.description.trim() || "Submitted from Dr. Joe Resident App.",
              preferredAccessTime: form.preferredAccessTime,
              photoLabel: "resident_photo.jpg",
            });
            setForm({ category: "Plumbing", priority: "Standard", title: "", description: "", preferredAccessTime: "Weekdays 10 AM – 2 PM" });
            setShowForm(false);
          }}
          className="lux-card"
          style={{ padding: 15, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <select className="lux-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as MaintenanceCategory })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="lux-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as MaintenanceRequest["priority"] })}>
              <option value="Standard">Standard</option>
              <option value="Urgent">Urgent</option>
              <option value="Emergency">Emergency</option>
            </select>
          </div>
          <input className="lux-input" placeholder="What needs repair?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea className="lux-textarea" rows={2} placeholder="Short details..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input className="lux-input" placeholder="Preferred access time" value={form.preferredAccessTime} onChange={(e) => setForm({ ...form, preferredAccessTime: e.target.value })} />
          <div style={{ fontSize: 11.5, color: "var(--blue-ink)", display: "flex", alignItems: "center", gap: 6 }}>
            <Camera size={14} /> Photo & video upload ready (Demo)
          </div>
          <button type="submit" className="lux-btn-primary">Submit Request</button>
        </form>
      )}

      {list.map((m) => (
        <div key={m.id} className="lux-card" style={{ padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="lux-pill lux-pill-blue">{m.refNumber} · {m.category}</span>
            <span className={`lux-pill ${m.status === "Completed" || m.status === "Closed" ? "lux-pill-success" : "lux-pill-dark"}`}>
              {m.status}
            </span>
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, marginTop: 8 }}>{m.title}</div>
          <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>{m.description}</div>
          <div style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 7 }}>
            Access: {m.preferredAccessTime} {m.technician ? `· ${m.technician}` : ""}
          </div>
          {m.status === "Completed" && !m.rating && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 700 }}>Rate service:</span>
              {[1, 2, 3, 4, 5].map((st) => (
                <button key={st} type="button" onClick={() => rateMaintenanceRequest(m.id, st)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                  <Star size={16} color="#0284c7" />
                </button>
              ))}
            </div>
          )}
          {m.rating && (
            <div style={{ fontSize: 11, color: "var(--success)", fontWeight: 700, marginTop: 7 }}>
              Rated {m.rating}/5 ★ — Thank you!
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function TenantMessagesPage() {
  const { properties, selectedPropertyId, tenantMessages, sendTenantMessage } = useAppState();
  const prop = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const [text, setText] = useState("");
  const msgs = tenantMessages.filter((m) => m.propertyId === prop.id);

  return (
    <div style={{ padding: "12px 18px 16px", display: "flex", flexDirection: "column", height: "100%", gap: 12 }}>
      <div className="lux-card" style={{ padding: 13, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{prop.managerName}</div>
          <div style={{ fontSize: 11, color: "var(--blue-ink)", fontWeight: 600 }}>Property Manager · {prop.name}</div>
        </div>
        <ShieldCheck size={20} color="#0284c7" />
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 9, overflowY: "auto" }}>
        {msgs.map((m) => (
          <div key={m.id} style={{ alignSelf: m.fromTenant ? "flex-end" : "flex-start", maxWidth: "85%" }}>
            <div
              style={{
                padding: "11px 13px",
                borderRadius: m.fromTenant ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                background: m.fromTenant ? "var(--bg-obsidian)" : "#fff",
                color: m.fromTenant ? "#fff" : "var(--ink-primary)",
                border: m.fromTenant ? "none" : "1px solid var(--border-hairline)",
                fontSize: 12.5,
                lineHeight: 1.5,
              }}
            >
              {m.body}
            </div>
            <div style={{ fontSize: 9.5, color: "var(--ink-muted)", marginTop: 3, textAlign: m.fromTenant ? "right" : "left" }}>
              {m.senderName} · {m.time}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          sendTenantMessage(prop.id, text.trim());
          setText("");
        }}
        style={{ display: "flex", gap: 8 }}
      >
        <input className="lux-input" placeholder="Message property management..." value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="lux-btn-blue" style={{ padding: "0 14px" }}>
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
