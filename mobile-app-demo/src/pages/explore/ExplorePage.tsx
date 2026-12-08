import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  GraduationCap,
  ShoppingBag,
  Crown,
  Users,
  Radio,
  Compass,
  Mic,
  Video,
  Award,
} from "lucide-react";

const TILES = [
  { title: "Academy", sub: "E-Courses", to: "/academy", icon: GraduationCap, img: "/drjoe/store-1.png" },
  { title: "Store", sub: "Toolkits", to: "/store", icon: ShoppingBag, img: "/drjoe/store-7.jpg" },
  { title: "JV Program", sub: "Mentorship", to: "/coaching", icon: Radio, img: "/drjoe/jv-program.jpg" },
  { title: "Meet Dr. Joe", sub: "Bio & Video", to: "/dr-joe", icon: Award, img: "/drjoe/drjoe-portrait.jpg" },
  { title: "AI Voice", sub: "Hands-Free", to: "/ai/voice", icon: Mic },
  { title: "Coaching", sub: "Mentorship", to: "/coaching", icon: Compass },
  { title: "Community", sub: "Discussions", to: "/community", icon: Users },
  { title: "Membership", sub: "Pro & Elite", to: "/membership", icon: Crown },
  { title: "Consultations", sub: "1-on-1 Video", to: "/bookings", icon: Video },
];

export function ExplorePage() {
  const navigate = useNavigate();

  return (
    <div style={{ padding: "14px 18px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 style={{ fontSize: 23, fontWeight: 800 }}>Explore</h1>

      {/* 4 Big Visual Image Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 11 }}>
        {TILES.slice(0, 4).map((t) => {
          const Icon = t.icon;
          return (
            <motion.button
              whileTap={{ scale: 0.96 }}
              key={t.title}
              type="button"
              onClick={() => navigate(t.to)}
              style={{
                position: "relative",
                height: 132,
                borderRadius: 20,
                overflow: "hidden",
                border: "none",
                cursor: "pointer",
                textAlign: "left",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <img src={t.img} alt={t.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(7,13,24,0.88), rgba(7,13,24,0.18))" }} />
              <div style={{ position: "absolute", bottom: 12, left: 12, right: 12, color: "#fff" }}>
                <Icon size={16} color="#29b6f6" />
                <div style={{ fontSize: 14, fontWeight: 800, marginTop: 4 }}>{t.title}</div>
                <div style={{ fontSize: 10.5, color: "#cbd5e1" }}>{t.sub}</div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Clean Icon Grid for Remaining Modules */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {TILES.slice(4).map((t) => {
          const Icon = t.icon;
          return (
            <motion.button
              whileTap={{ scale: 0.96 }}
              key={t.title}
              type="button"
              onClick={() => navigate(t.to)}
              className="lux-card"
              style={{ padding: 14, display: "flex", alignItems: "center", gap: 11, textAlign: "left", cursor: "pointer" }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: "var(--blue-soft)",
                  color: "var(--blue-deep)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={18} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--ink-primary)" }}>{t.title}</div>
                <div style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>{t.sub}</div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
