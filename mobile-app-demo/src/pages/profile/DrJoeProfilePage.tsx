import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Play, Award, Youtube, Facebook, Instagram, Calendar } from "lucide-react";

export function DrJoeProfilePage() {
  const navigate = useNavigate();
  const [playingIntro, setPlayingIntro] = useState(false);

  return (
    <div style={{ padding: "12px 18px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
      <button
        type="button"
        onClick={() => navigate(-1)}
        style={{ background: "none", border: "none", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--blue-ink)", cursor: "pointer", alignSelf: "flex-start" }}
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Hero Photo & Intro Video */}
      <div style={{ position: "relative", height: 220, borderRadius: 24, overflow: "hidden", boxShadow: "var(--shadow-float)" }}>
        <img src="/drjoe/drjoe-portrait.jpg" alt="Dr. Joe Asamoah" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 18%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(7,13,24,0.92), transparent 55%)" }} />
        <button
          type="button"
          onClick={() => setPlayingIntro((v) => !v)}
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -65%)",
            width: 58,
            height: 58,
            borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.5)",
            background: "rgba(41,182,246,0.9)",
            color: "#061321",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 0 32px rgba(41,182,246,0.55)",
          }}
        >
          <Play size={22} fill="#061321" />
        </button>
        <div style={{ position: "absolute", bottom: 16, left: 16, right: 16, color: "#fff" }}>
          <div className="font-editorial" style={{ fontSize: 23, fontWeight: 700 }}>Dr. Joe Asamoah</div>
          <div style={{ fontSize: 12, color: "#7dd3fc", fontWeight: 600 }}>Real Estate Investor · Educator · Author</div>
        </div>
      </div>

      {playingIntro && (
        <div className="lux-obsidian-card" style={{ padding: 14, fontSize: 12, color: "#e0f2fe" }}>
          🎬 Playing Dr. Joe’s Welcome Video (Demo Preview): “Welcome! My mission is simple — help you build lasting real estate wealth while providing safe, dignified homes.”
        </div>
      )}

      {/* Bold Metric Trio */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 9 }}>
        {[
          { val: "25+ Yrs", lbl: "Experience" },
          { val: "100+", lbl: "Units Owned" },
          { val: "15K+", lbl: "Students" },
        ].map((m) => (
          <div key={m.lbl} className="lux-card" style={{ padding: "12px 6px", textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "var(--blue-deep)" }}>{m.val}</div>
            <div style={{ fontSize: 10.5, color: "var(--ink-muted)", marginTop: 2 }}>{m.lbl}</div>
          </div>
        ))}
      </div>

      {/* Short Clean Bio */}
      <div className="lux-card" style={{ padding: 15 }}>
        <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>About Dr. Joe</div>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.55 }}>
          Founder of the Build Wealth + Do Good movement, Dr. Joe has helped thousands of US and international investors acquire cash-flowing rental properties and master Section 8 Housing Choice Voucher portfolios.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {["Section 8 Mastery", "Portfolio Scaling", "Tenant Systems", "Wealth Mindset"].map((tag) => (
            <span key={tag} className="lux-pill lux-pill-blue">{tag}</span>
          ))}
        </div>
      </div>

      {/* Testimonial */}
      <div className="lux-card" style={{ padding: 15 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, marginBottom: 6 }}>
          <Award size={15} color="#0284c7" /> Student Story
        </div>
        <p style={{ fontSize: 12.5, fontStyle: "italic", color: "var(--ink-secondary)", lineHeight: 1.5 }}>
          “Dr. Joe’s blueprint helped me go from zero properties to 4 cash-flowing units in 14 months with complete peace of mind.”
        </p>
        <div style={{ fontSize: 11, fontWeight: 700, marginTop: 6 }}>— Michael B., Elite Member</div>
      </div>

      {/* Socials + Book CTA */}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="lux-btn-outline" style={{ flex: 1, padding: 10 }}>
          <Youtube size={16} color="#0284c7" /> YouTube
        </button>
        <button type="button" className="lux-btn-outline" style={{ flex: 1, padding: 10 }}>
          <Facebook size={16} color="#0284c7" /> Facebook
        </button>
        <button type="button" className="lux-btn-outline" style={{ flex: 1, padding: 10 }}>
          <Instagram size={16} color="#0284c7" /> IG
        </button>
      </div>

      <button type="button" className="lux-btn-blue" style={{ width: "100%", padding: 14 }} onClick={() => navigate("/bookings")}>
        <Calendar size={16} /> Book 1-on-1 Consultation
      </button>
    </div>
  );
}
