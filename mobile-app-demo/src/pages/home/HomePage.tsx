import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bell,
  GraduationCap,
  Sparkles,
  ShoppingBag,
  Video,
  CheckCheck,
  Radio,
  Users,
  Crown,
  ChevronRight,
  Play,
} from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { COURSES, EVENTS, PRODUCTS } from "../../data/mockData";

export function HomePage() {
  const { currentUser, notifications, markNotificationRead, markAllNotificationsRead, bookings, completedLessons, cart } =
    useAppState();
  const navigate = useNavigate();
  const [showNotifs, setShowNotifs] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const nextBooking = bookings.find((b) => b.status === "Confirmed" || b.status === "Rescheduled");
  const cartQty = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Clean Minimal Top Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => navigate("/profile")}
            style={{
              width: 44,
              height: 44,
              borderRadius: 15,
              background: "var(--bg-obsidian)",
              color: "#fff",
              border: "2px solid var(--blue-primary)",
              fontWeight: 800,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {currentUser.avatarInitials}
          </motion.button>
          <div>
            <div style={{ fontSize: 11.5, color: "var(--ink-muted)", fontWeight: 600 }}>
              Hello, {currentUser.fullName.split(" ")[0]}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 1 }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: "var(--ink-primary)" }}>Dr. Joe</span>
              <span className="lux-pill lux-pill-blue" style={{ fontSize: 9.5, padding: "2px 8px" }}>
                <Crown size={9} /> {currentUser.membership}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => navigate("/store")}
            style={{
              position: "relative",
              width: 40,
              height: 40,
              borderRadius: 13,
              border: "1px solid var(--border-hairline)",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <ShoppingBag size={18} color="#0f172a" />
            {cartQty > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  minWidth: 18,
                  height: 18,
                  borderRadius: 99,
                  background: "var(--blue-primary)",
                  color: "#061321",
                  fontSize: 10,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {cartQty}
              </span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => setShowNotifs((v) => !v)}
            style={{
              position: "relative",
              width: 40,
              height: 40,
              borderRadius: 13,
              border: "1px solid var(--border-hairline)",
              background: showNotifs ? "var(--blue-soft)" : "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <Bell size={18} color="#0f172a" />
            {unreadCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  minWidth: 18,
                  height: 18,
                  borderRadius: 99,
                  background: "#0b1320",
                  color: "#7dd3fc",
                  fontSize: 10,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {unreadCount}
              </span>
            )}
          </motion.button>
        </div>
      </div>

      {/* Inline Notification Drawer */}
      {showNotifs && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="lux-card"
          style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 800 }}>Notifications</span>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              style={{ background: "none", border: "none", fontSize: 11, fontWeight: 700, color: "var(--blue-ink)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <CheckCheck size={13} /> Clear
            </button>
          </div>
          {notifications.slice(0, 4).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => markNotificationRead(n.id)}
              style={{
                textAlign: "left",
                border: "1px solid var(--border-hairline)",
                background: n.read ? "#fff" : "var(--blue-soft)",
                borderRadius: 12,
                padding: "9px 11px",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
                <span>{n.title}</span>
                <span style={{ fontSize: 10, color: "var(--ink-muted)" }}>{n.time}</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-secondary)", marginTop: 2 }}>{n.body}</div>
            </button>
          ))}
        </motion.div>
      )}

      {/* Full-Bleed Luxury Visual Hero Banner */}
      <motion.div
        whileHover={{ scale: 1.005 }}
        style={{
          position: "relative",
          height: 224,
          borderRadius: 24,
          overflow: "hidden",
          boxShadow: "0 16px 36px rgba(11,19,32,0.22)",
        }}
      >
        <img
          src="/drjoe/drjoe-portrait.jpg"
          alt="Dr. Joe Asamoah"
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%" }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(to top, rgba(7,13,24,0.92) 0%, rgba(7,13,24,0.35) 55%, rgba(7,13,24,0.12) 100%)",
          }}
        />
        <button
          type="button"
          onClick={() => navigate("/dr-joe")}
          style={{
            position: "absolute",
            top: 13,
            left: 13,
            background: "rgba(11,19,32,0.72)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(125,211,252,0.35)",
            color: "#e0f2fe",
            borderRadius: 99,
            padding: "5px 11px",
            fontSize: 10.5,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            cursor: "pointer",
          }}
        >
          <Play size={10} fill="#29b6f6" color="#29b6f6" /> Meet Dr. Joe
        </button>

        <div style={{ position: "absolute", bottom: 16, left: 16, right: 16, color: "#fff" }}>
          <h2 className="font-editorial" style={{ fontSize: 24, lineHeight: 1.15 }}>
            Build Wealth. Do Good.
          </h2>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              className="lux-btn-blue"
              style={{ flex: 1, padding: "10px 12px", fontSize: 12 }}
              onClick={() => navigate("/ai")}
            >
              <Sparkles size={14} /> Ask AI Advisor
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => navigate("/bookings")}
              style={{
                background: "rgba(255,255,255,0.14)",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(255,255,255,0.28)",
                color: "#fff",
                borderRadius: 14,
                padding: "10px 13px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Book Call
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Clean 4-Icon Quick Dock */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 9 }}>
        {[
          { label: "Academy", icon: GraduationCap, to: "/academy" },
          { label: "Store", icon: ShoppingBag, to: "/store" },
          { label: "Events", icon: Radio, to: "/events" },
          { label: "Community", icon: Users, to: "/community" },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <motion.button
              whileTap={{ scale: 0.94 }}
              key={q.label}
              type="button"
              onClick={() => navigate(q.to)}
              className="lux-card"
              style={{
                padding: "13px 6px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 7,
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  background: "var(--blue-soft)",
                  color: "var(--blue-deep)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size={19} />
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ink-primary)" }}>{q.label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Horizontal Swipeable Featured Courses Carousel */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h3 style={{ fontSize: 15, fontWeight: 800 }}>Featured Academy</h3>
          <button
            type="button"
            onClick={() => navigate("/academy")}
            style={{ background: "none", border: "none", fontSize: 12, fontWeight: 700, color: "var(--blue-ink)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 2 }}
          >
            See all <ChevronRight size={14} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4, scrollSnapType: "x mandatory" }}>
          {COURSES.slice(0, 4).map((c) => {
            const done = (completedLessons[c.id] || []).length;
            const pct = Math.round((done / c.lessons.length) * 100);
            return (
              <motion.div
                whileTap={{ scale: 0.97 }}
                key={c.id}
                onClick={() => navigate(`/academy/${c.id}`)}
                className="lux-card"
                style={{
                  minWidth: 236,
                  overflow: "hidden",
                  cursor: "pointer",
                  scrollSnapAlign: "start",
                  flexShrink: 0,
                }}
              >
                <div style={{ position: "relative", height: 126 }}>
                  <img src={c.imageUrl} alt={c.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(11,19,32,0.8), transparent 60%)" }} />
                  <span className="lux-pill lux-pill-dark" style={{ position: "absolute", top: 9, left: 9, fontSize: 9.5 }}>
                    {c.level}
                  </span>
                  <span className="lux-pill lux-pill-blue" style={{ position: "absolute", top: 9, right: 9, fontSize: 10.5 }}>
                    ${c.price}
                  </span>
                  <div style={{ position: "absolute", bottom: 9, left: 11, right: 11, color: "#fff", fontSize: 13, fontWeight: 800, lineHeight: 1.25 }}>
                    {c.title}
                  </div>
                </div>
                <div style={{ padding: "10px 12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--ink-muted)" }}>
                    <span>{c.duration}</span>
                    <span style={{ color: "var(--blue-deep)", fontWeight: 700 }}>{pct > 0 ? `${pct}% done` : "Start →"}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Wealth Wednesday Visual Event Banner */}
      <motion.div
        whileTap={{ scale: 0.98 }}
        onClick={() => navigate("/events")}
        style={{
          position: "relative",
          height: 132,
          borderRadius: 20,
          overflow: "hidden",
          cursor: "pointer",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <img src="/media/events-stage.jpg" alt="Wealth Wednesday Live" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(95deg, rgba(7,13,24,0.92) 0%, rgba(7,13,24,0.5) 100%)" }} />
        <div style={{ position: "absolute", inset: 0, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#fff" }}>
          <span className="lux-pill" style={{ alignSelf: "flex-start", background: "rgba(41,182,246,0.22)", color: "#7dd3fc" }}>
            <Radio size={10} /> LIVE THIS WEDNESDAY
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{EVENTS[0].title}</div>
            <div style={{ fontSize: 11.5, color: "#cbd5e1", marginTop: 2 }}>
              {EVENTS[0].date} · {EVENTS[0].time} · Free for Members
            </div>
          </div>
        </div>
      </motion.div>

      {/* Upcoming Consultation Strip */}
      {nextBooking && (
        <motion.div
          whileTap={{ scale: 0.98 }}
          className="lux-obsidian-card"
          style={{ padding: 15, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#7dd3fc", letterSpacing: "0.08em" }}>NEXT 1-ON-1 CALL</div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{nextBooking.title}</div>
            <div style={{ fontSize: 11.5, color: "#cbd5e1", marginTop: 2 }}>
              {nextBooking.date} · {nextBooking.timeSlot}
            </div>
          </div>
          <button
            type="button"
            className="lux-btn-blue"
            style={{ padding: "10px 13px", fontSize: 11.5, flexShrink: 0 }}
            onClick={() => navigate(`/video-room/${nextBooking.id}`)}
          >
            <Video size={14} /> Join
          </button>
        </motion.div>
      )}

      {/* Horizontal Swipeable Store Highlights */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h3 style={{ fontSize: 15, fontWeight: 800 }}>Executive Store</h3>
          <button
            type="button"
            onClick={() => navigate("/store")}
            style={{ background: "none", border: "none", fontSize: 12, fontWeight: 700, color: "var(--blue-ink)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 2 }}
          >
            Shop all <ChevronRight size={14} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 11, overflowX: "auto", paddingBottom: 4 }}>
          {PRODUCTS.map((p) => (
            <motion.div
              whileTap={{ scale: 0.97 }}
              key={p.id}
              onClick={() => navigate("/store")}
              className="lux-card"
              style={{ minWidth: 162, overflow: "hidden", cursor: "pointer", flexShrink: 0 }}
            >
              <img src={p.imageUrl} alt={p.name} style={{ width: "100%", height: 104, objectFit: "cover" }} />
              <div style={{ padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.25 }}>{p.name}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--blue-deep)", marginTop: 5 }}>${p.price}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
