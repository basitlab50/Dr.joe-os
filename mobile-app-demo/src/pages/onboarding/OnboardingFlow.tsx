import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Mail, Lock, User as UserIcon, CheckCircle2 } from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { DEMO_USERS } from "../../data/mockData";

export function OnboardingFlow() {
  const { hasSeenSplash, finishSplash, loginAsRole, registerDemoUser } = useAppState();
  const navigate = useNavigate();

  const [step, setStep] = useState<"splash" | "welcome" | "login" | "signup" | "forgot">(
    hasSeenSplash ? "welcome" : "splash"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("alex.morgan@example.com");
  const [password, setPassword] = useState("••••••••••");
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (step === "splash") {
      const t = setTimeout(() => {
        finishSplash();
        setStep("welcome");
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [step, finishSplash]);

  if (step === "splash") {
    return (
      <div
        style={{
          minHeight: "100%",
          height: "956px",
          background: "linear-gradient(160deg, #060b14 0%, #0d1c33 58%, #060d18 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
          textAlign: "center",
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          style={{
            background: "#ffffff",
            borderRadius: 26,
            padding: "20px 28px",
            boxShadow: "0 24px 60px rgba(41,182,246,0.28)",
          }}
        >
          <img src="/dr-joe-logo.png" alt="Dr. Joe" style={{ height: 54, width: "auto" }} />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          style={{ marginTop: 22, fontSize: 12, letterSpacing: "0.14em", color: "#7dd3fc", fontWeight: 700 }}
        >
          BUILD WEALTH · DO GOOD
        </motion.div>
      </div>
    );
  }

  if (step === "welcome") {
    return (
      <div style={{ position: "relative", minHeight: "956px", background: "#070e1a", color: "#fff", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        {/* Full-bleed real Dr. Joe portrait */}
        <img
          src="/drjoe/drjoe-portrait.jpg"
          alt="Dr. Joe Asamoah"
          style={{ position: "absolute", inset: 0, width: "100%", height: "66%", objectFit: "cover", objectPosition: "center 18%" }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to bottom, rgba(7,14,26,0.25) 0%, rgba(7,14,26,0.55) 42%, #070e1a 64%, #070e1a 100%)",
          }}
        />

        <div style={{ position: "relative", zIndex: 2, padding: "24px 24px 44px", display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "10px 16px", alignSelf: "flex-start" }}>
            <img src="/dr-joe-logo.png" alt="Dr. Joe" style={{ height: 30, width: "auto" }} />
          </div>

          <div>
            <h1 className="font-editorial" style={{ fontSize: 34, lineHeight: 1.12, fontWeight: 600 }}>
              Your Property.
              <br />
              <span style={{ color: "#29b6f6" }}>Your Wealth.</span>
            </h1>
            <p style={{ marginTop: 10, fontSize: 14, color: "#cbd5e1", lineHeight: 1.55 }}>
              One refined app for Dr. Joe’s Academy, AI Advisor, Consultations, Store, and Private Resident Portal.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              className="lux-btn-blue"
              style={{ width: "100%", padding: "15px", fontSize: 14 }}
              onClick={() => setStep("login")}
            >
              Sign In <ArrowRight size={17} />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => setStep("signup")}
              style={{
                width: "100%",
                padding: "14px",
                borderRadius: 14,
                border: "1px solid rgba(255,255,255,0.22)",
                background: "rgba(255,255,255,0.06)",
                color: "#fff",
                fontSize: 13.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Create Account
            </motion.button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "58px 22px 34px", minHeight: "956px", background: "var(--bg-canvas)" }}>
      <img src="/dr-joe-logo.png" alt="Dr. Joe" style={{ height: 34, width: "auto", marginBottom: 22 }} />

      {step === "login" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <h2 style={{ fontSize: 24, fontWeight: 800 }}>Sign In</h2>
            <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginTop: 3 }}>
              One account — your permissions open the right space automatically.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loginAsRole("general");
              navigate("/home");
            }}
            className="lux-card"
            style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div style={{ position: "relative" }}>
              <Mail size={15} style={{ position: "absolute", left: 13, top: 13, color: "var(--ink-muted)" }} />
              <input className="lux-input" style={{ paddingLeft: 38 }} value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div style={{ position: "relative" }}>
              <Lock size={15} style={{ position: "absolute", left: 13, top: 13, color: "var(--ink-muted)" }} />
              <input type="password" className="lux-input" style={{ paddingLeft: 38 }} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button type="submit" className="lux-btn-primary" style={{ width: "100%", padding: 14 }}>
              Continue <ArrowRight size={15} />
            </button>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
              <button type="button" onClick={() => setStep("forgot")} style={{ background: "none", border: "none", color: "var(--blue-ink)", fontWeight: 600, cursor: "pointer" }}>
                Forgot password?
              </button>
              <button type="button" onClick={() => setStep("signup")} style={{ background: "none", border: "none", color: "var(--ink-primary)", fontWeight: 700, cursor: "pointer" }}>
                New user? Sign up
              </button>
            </div>
          </form>

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-muted)", marginBottom: 10 }}>
              1-Tap Demo Accounts
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
              {DEMO_USERS.map((u) => (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  key={u.id}
                  type="button"
                  onClick={() => {
                    loginAsRole(u.role);
                    navigate(u.accessMode === "tenant" ? "/tenant" : "/home");
                  }}
                  className="lux-card"
                  style={{ padding: "12px", textAlign: "left", cursor: "pointer" }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800, color: "var(--ink-primary)" }}>{u.fullName}</div>
                  <div style={{ fontSize: 10.5, color: "var(--blue-ink)", fontWeight: 700, marginTop: 2 }}>
                    {u.accessBadge}
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      )}

      {step === "signup" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerDemoUser(fullName || "Alex Morgan", email);
            navigate("/home");
          }}
          className="lux-card"
          style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Create Account</h2>
          <div style={{ position: "relative" }}>
            <UserIcon size={15} style={{ position: "absolute", left: 13, top: 13, color: "var(--ink-muted)" }} />
            <input className="lux-input" style={{ paddingLeft: 38 }} placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <input type="email" className="lux-input" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button type="submit" className="lux-btn-blue" style={{ width: "100%", padding: 14 }}>
            Create & Enter <ArrowRight size={15} />
          </button>
          <button type="button" onClick={() => setStep("login")} style={{ background: "none", border: "none", fontSize: 12, color: "var(--ink-secondary)", cursor: "pointer" }}>
            Back to Sign In
          </button>
        </form>
      )}

      {step === "forgot" && (
        <div className="lux-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>Reset Password</h2>
          <input className="lux-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          {resetSent ? (
            <div className="lux-pill lux-pill-success" style={{ padding: 10, borderRadius: 12 }}>
              <CheckCircle2 size={14} /> Verification link sent (Demo).
            </div>
          ) : (
            <button type="button" className="lux-btn-primary" onClick={() => setResetSent(true)}>
              Send Reset Link
            </button>
          )}
          <button type="button" onClick={() => { setResetSent(false); setStep("login"); }} style={{ background: "none", border: "none", fontSize: 12, color: "var(--blue-ink)", fontWeight: 700, cursor: "pointer" }}>
            Back to Sign In
          </button>
        </div>
      )}
    </div>
  );
}
