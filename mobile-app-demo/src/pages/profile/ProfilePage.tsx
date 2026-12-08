import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Crown,
  LogOut,
  RotateCcw,
  Save,
  Bell,
  Shield,
  ShoppingBag,
  Calendar,
  GraduationCap,
  Bookmark,
} from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { DEMO_USERS } from "../../data/mockData";

export function ProfilePage() {
  const {
    currentUser,
    updateProfile,
    logout,
    loginAsRole,
    orders,
    bookings,
    completedLessons,
    conversations,
    notifSettings,
    toggleNotifSetting,
    resetDemoData,
  } = useAppState();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser.fullName);
  const [phone, setPhone] = useState(currentUser.phone);
  const [location, setLocation] = useState(currentUser.location);
  const [savedNotice, setSavedNotice] = useState(false);

  const totalCompletedLessons = Object.values(completedLessons).reduce((s, arr) => s + arr.length, 0);
  const savedChats = conversations.filter((c) => c.saved).length;

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Profile Hero */}
      <div className="lux-obsidian-card" style={{ padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              background: "var(--blue-primary)",
              color: "#061321",
              fontSize: 19,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {currentUser.avatarInitials}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{currentUser.fullName}</div>
            <div style={{ fontSize: 11.5, color: "#cbd5e1" }}>{currentUser.email}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <span
                style={{
                  background: "rgba(41,182,246,0.2)",
                  color: "#7dd3fc",
                  padding: "3px 9px",
                  borderRadius: 99,
                  fontSize: 10,
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Crown size={10} /> {currentUser.membership}
              </span>
              <span style={{ fontSize: 10.5, color: "#94a3b8", alignSelf: "center" }}>
                {currentUser.location}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Activity Counters */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7 }}>
        {[
          { icon: GraduationCap, label: "Lessons", val: totalCompletedLessons, to: "/academy" },
          { icon: Calendar, label: "Bookings", val: bookings.length, to: "/bookings" },
          { icon: ShoppingBag, label: "Orders", val: orders.length, to: "/store" },
          { icon: Bookmark, label: "AI Saved", val: savedChats, to: "/ai" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => navigate(s.to)}
              className="lux-card"
              style={{ padding: "10px 4px", textAlign: "center", cursor: "pointer" }}
            >
              <Icon size={15} color="#0284c7" style={{ margin: "0 auto" }} />
              <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{s.val}</div>
              <div style={{ fontSize: 9.5, color: "var(--ink-muted)" }}>{s.label}</div>
            </button>
          );
        })}
      </div>

      {/* Edit Profile */}
      <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 13.5, fontWeight: 800 }}>Account Information</span>
          <button
            type="button"
            onClick={() => {
              setName(currentUser.fullName);
              setPhone(currentUser.phone);
              setLocation(currentUser.location);
              setEditing((v) => !v);
            }}
            style={{ background: "none", border: "none", color: "var(--blue-ink)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
          >
            {editing ? "Cancel" : "Edit"}
          </button>
        </div>

        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile({ fullName: name, phone, location });
              setEditing(false);
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2000);
            }}
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
          >
            <input className="lux-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" />
            <input className="lux-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
            <input className="lux-input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" />
            <button type="submit" className="lux-btn-blue">
              <Save size={14} /> Save Profile
            </button>
          </form>
        ) : (
          <div style={{ fontSize: 12, color: "var(--ink-secondary)", display: "flex", flexDirection: "column", gap: 5 }}>
            <div><strong>Phone:</strong> {currentUser.phone}</div>
            <div><strong>Location:</strong> {currentUser.location}</div>
            <div><strong>Member Since:</strong> {currentUser.joinedDate}</div>
            {savedNotice && <span className="lux-pill lux-pill-success">Profile saved!</span>}
          </div>
        )}
      </div>

      {/* Switch Demo Persona (Handy on Mobile Too) */}
      <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 800 }}>Switch Demo Account</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
          {DEMO_USERS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => loginAsRole(u.role)}
              className="lux-btn-outline"
              style={{
                padding: "8px 9px",
                fontSize: 11,
                borderColor: currentUser.id === u.id ? "var(--blue-primary)" : undefined,
                background: currentUser.id === u.id ? "var(--blue-soft)" : undefined,
              }}
            >
              {u.fullName.split(" ")[0]} · {u.roleLabel.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="lux-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800 }}>
          <Bell size={14} color="#0284c7" /> Notification Preferences
        </div>
        {(["rent", "academy", "events", "community"] as const).map((k) => (
          <label
            key={k}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, textTransform: "capitalize" }}
          >
            <span>{k} Updates</span>
            <input type="checkbox" checked={notifSettings[k]} onChange={() => toggleNotifSetting(k)} />
          </label>
        ))}
      </div>

      {/* Privacy, Reset & Logout */}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="lux-btn-outline"
          style={{ flex: 1, fontSize: 12 }}
          onClick={resetDemoData}
        >
          <RotateCcw size={14} /> Reset Demo
        </button>
        <button
          type="button"
          className="lux-btn-primary"
          style={{ flex: 1, fontSize: 12 }}
          onClick={() => {
            logout();
            navigate("/");
          }}
        >
          <LogOut size={14} /> Sign Out
        </button>
      </div>

      <div style={{ textAlign: "center", fontSize: 10.5, color: "var(--ink-muted)", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
        <Shield size={12} /> Dr. Joe Privacy & Help Center · support@drjoe.example
      </div>
    </div>
  );
}
