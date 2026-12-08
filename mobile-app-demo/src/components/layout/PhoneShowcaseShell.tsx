import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Compass,
  Sparkles,
  Calendar,
  User,
  Smartphone,
  Maximize2,
  RotateCcw,
  Wifi,
  Battery,
  Signal,
  Check,
  Building2,
  CreditCard,
  Wrench,
  MessageSquare,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAppState } from "../../hooks/useAppState";
import { DEMO_USERS } from "../../data/mockData";

export function PhoneShowcaseShell({ children }: { children: React.ReactNode }) {
  const {
    isAuthenticated,
    currentUser,
    activePortal,
    setActivePortal,
    deviceMode,
    setDeviceMode,
    loginAsRole,
    resetDemoData,
    notifications,
  } = useAppState();
  const location = useLocation();
  const navigate = useNavigate();
  const [showControls, setShowControls] = useState(true);

  // Scale exact iPhone 18 Pro Max (458×974 outer / 440×956 display) cleanly to fit any laptop height
  const [phoneScale, setPhoneScale] = useState(1);
  useEffect(() => {
    const compute = () => {
      if (window.innerWidth <= 820) {
        setPhoneScale(1);
        return;
      }
      const availH = window.innerHeight - 28;
      const s = Math.min(1, Math.max(0.55, availH / 974));
      setPhoneScale(s);
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);

  const frameW = deviceMode === "samsung" ? 446 : 458;
  const frameH = 974;

  const hideBottomNav =
    !isAuthenticated ||
    location.pathname.startsWith("/video-room") ||
    location.pathname.startsWith("/ai/voice");

  const isDarkStatus =
    !isAuthenticated ||
    location.pathname.startsWith("/video-room") ||
    location.pathname.startsWith("/ai/voice");

  const unreadCount = notifications.filter((n) => !n.read).length;

  const mainNav = [
    { to: "/home", label: "Home", icon: Home },
    { to: "/explore", label: "Explore", icon: Compass },
    { to: "/ai", label: "AI", icon: Sparkles },
    { to: "/bookings", label: "Bookings", icon: Calendar },
    { to: "/profile", label: "Profile", icon: User },
  ];

  const tenantNav = [
    { to: "/tenant", label: "Home", icon: Home },
    { to: "/tenant/property", label: "My Home", icon: Building2 },
    { to: "/tenant/rent", label: "Rent", icon: CreditCard },
    { to: "/tenant/repairs", label: "Repairs", icon: Wrench },
    { to: "/tenant/messages", label: "Messages", icon: MessageSquare },
  ];

  const navItems = activePortal === "tenant" ? tenantNav : mainNav;

  return (
    <div className="studio-stage" style={{ position: "relative" }}>
      {/* Discreet Top-Right Floating Button when Presenter Panel is Hidden */}
      <AnimatePresence>
        {deviceMode !== "full" && !showControls && (
          <motion.button
            key="show-controls-btn"
            initial={{ opacity: 0, y: -10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.92 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setShowControls(true)}
            className="desktop-only-toggle"
            style={{
              position: "fixed",
              top: 20,
              right: 24,
              zIndex: 70,
              background: "rgba(15, 23, 42, 0.78)",
              backdropFilter: "blur(14px)",
              border: "1px solid rgba(41, 182, 246, 0.35)",
              color: "#e0f2fe",
              borderRadius: 99,
              padding: "9px 15px",
              fontSize: 12,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              cursor: "pointer",
              boxShadow: "0 10px 28px rgba(0, 0, 0, 0.38)",
            }}
          >
            <SlidersHorizontal size={14} color="#29b6f6" /> Controls
          </motion.button>
        )}
      </AnimatePresence>

      {/* Discreet Presenter Control Panel (Desktop Only — Collapsible with Smooth Animation) */}
      <AnimatePresence mode="popLayout">
        {deviceMode !== "full" && showControls && (
          <motion.aside
            key="presenter-panel"
            layout
            initial={{ opacity: 0, x: -28, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -28, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="presenter-panel"
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div className="presenter-logo-wrap">
                <img src="/dr-joe-logo.png" alt="Dr. Joe Asamoah" />
              </div>
              <button
                type="button"
                onClick={() => setShowControls(false)}
                title="Hide controls & center phone"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(148,163,184,0.22)",
                  color: "#cbd5e1",
                  borderRadius: 10,
                  padding: "7px 10px",
                  fontSize: 11,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  cursor: "pointer",
                }}
              >
                <X size={13} /> Hide
              </button>
            </div>

          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>
              Dr. Joe Mobile App
            </div>
            <p style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 4, lineHeight: 1.5 }}>
              One unified app. Permissions automatically show Main Access, Tenant Access, or Both.
            </p>
          </div>

          <div>
            <div className="presenter-section-label">Device Preview</div>
            <div className="device-toggle-row">
              <button
                type="button"
                className={`device-btn ${deviceMode === "iphone" ? "active" : ""}`}
                onClick={() => setDeviceMode("iphone")}
                title="iPhone 18 Pro Max (6.9-inch · 440×956)"
              >
                <Smartphone size={13} /> 18 Pro Max
              </button>
              <button
                type="button"
                className={`device-btn ${deviceMode === "samsung" ? "active" : ""}`}
                onClick={() => setDeviceMode("samsung")}
              >
                <Smartphone size={13} /> Samsung
              </button>
              <button
                type="button"
                className="device-btn"
                onClick={() => setDeviceMode("full")}
              >
                <Maximize2 size={13} /> Full
              </button>
            </div>
            <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 6 }}>
              Active Frame:{" "}
              <strong style={{ color: "#e2e8f0" }}>
                {deviceMode === "iphone" ? 'iPhone 18 Pro Max (6.9")' : "Samsung Galaxy Ultra"}
              </strong>
            </div>
          </div>

          <div>
            <div className="presenter-section-label">Switch Live User Access</div>
            <div className="persona-list">
              {DEMO_USERS.map((u) => {
                const isActive = isAuthenticated && currentUser.id === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`persona-btn ${isActive ? "active" : ""}`}
                    onClick={() => {
                      loginAsRole(u.role);
                      navigate(u.accessMode === "tenant" ? "/tenant" : "/home");
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{u.fullName}</div>
                      <div style={{ fontSize: 10.5, color: "#7dd3fc", fontWeight: 600 }}>
                        {u.accessBadge}
                      </div>
                    </div>
                    {isActive && <Check size={15} color="#29b6f6" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid rgba(148,163,184,0.16)",
              paddingTop: 14,
            }}
          >
            <span style={{ fontSize: 10, fontWeight: 700, color: "#7dd3fc", letterSpacing: "0.08em" }}>
              LIVE PROTOTYPE
            </span>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                navigate("/home");
              }}
              style={{
                background: "transparent",
                border: "1px solid rgba(148,163,184,0.25)",
                color: "#cbd5e1",
                borderRadius: 10,
                padding: "6px 10px",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <RotateCcw size={12} /> Reset
            </button>
          </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Interactive Smartphone Hardware Frame — Exact 440×956 iPhone 18 Pro Max glides smoothly to center */}
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        className="phone-scale-stage"
        style={
          deviceMode === "full"
            ? undefined
            : {
                width: Math.round(frameW * phoneScale),
                height: Math.round(frameH * phoneScale),
              }
        }
      >
        <div
          className={`phone-frame ${deviceMode}`}
          style={
            deviceMode === "full"
              ? undefined
              : {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  transform: `scale(${phoneScale})`,
                }
          }
        >
          <div className="phone-screen">
            {deviceMode === "full" && (
              <button
                type="button"
                onClick={() => setDeviceMode("iphone")}
                style={{
                  position: "absolute",
                  top: 10,
                  right: 12,
                  zIndex: 60,
                  background: "rgba(11,19,32,0.85)",
                  color: "#fff",
                  border: "1px solid rgba(41,182,246,0.4)",
                  borderRadius: 99,
                  padding: "4px 10px",
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Show Phone Frame
              </button>
            )}

            {/* Realistic Mobile Status Bar */}
            {deviceMode !== "full" && (
              <div
                className="phone-statusbar"
                style={{
                  color: isDarkStatus ? "#ffffff" : "#0f172a",
                  background: isDarkStatus ? "transparent" : "var(--bg-canvas)",
                  position: isDarkStatus ? "absolute" : "relative",
                  left: 0,
                  right: 0,
                  top: 0,
                }}
              >
                <span>9:41</span>
                {deviceMode === "iphone" ? (
                  <div className="dynamic-island">
                    <div className="dynamic-island-cam" />
                  </div>
                ) : (
                  <div className="samsung-punch" />
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <Signal size={13} />
                  <Wifi size={13} />
                  <Battery size={15} />
                </div>
              </div>
            )}

            {/* Dual-Access Pill Switcher (Visible ONLY for Users Who Have Both Main + Tenant Access) */}
            {isAuthenticated && currentUser.accessMode === "both" && !hideBottomNav && (
              <div
                style={{
                  padding: "6px 16px 6px",
                  background: "var(--bg-canvas)",
                  flexShrink: 0,
                  zIndex: 25,
                }}
              >
                <div
                  style={{
                    background: "#e7eef7",
                    borderRadius: 99,
                    padding: 3,
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 4,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActivePortal("main");
                      navigate("/home");
                    }}
                    style={{
                      border: "none",
                      borderRadius: 99,
                      padding: "7px 10px",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: activePortal === "main" ? "var(--bg-obsidian)" : "transparent",
                      color: activePortal === "main" ? "#ffffff" : "var(--ink-secondary)",
                      transition: "all 0.2s ease",
                    }}
                  >
                    Dr. Joe Main
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePortal("tenant");
                      navigate("/tenant");
                    }}
                    style={{
                      border: "none",
                      borderRadius: 99,
                      padding: "7px 10px",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: activePortal === "tenant" ? "var(--bg-obsidian)" : "transparent",
                      color: activePortal === "tenant" ? "#7dd3fc" : "var(--ink-secondary)",
                      transition: "all 0.2s ease",
                    }}
                  >
                    My Residence
                  </button>
                </div>
              </div>
            )}

            {/* Main App Viewport with Smooth Page Transitions */}
            <div
              className="app-scroll"
              style={{
                paddingBottom: hideBottomNav || location.pathname === "/ai" || location.pathname === "/tenant/messages" ? 0 : 92,
                overflowY: location.pathname === "/ai" || location.pathname === "/tenant/messages" ? "hidden" : "auto",
                display: location.pathname === "/ai" || location.pathname === "/tenant/messages" ? "flex" : "block",
                flexDirection: "column",
              }}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  style={{
                    minHeight: "100%",
                    height: location.pathname === "/ai" || location.pathname === "/tenant/messages" ? "100%" : "auto",
                    display: location.pathname === "/ai" || location.pathname === "/tenant/messages" ? "flex" : "block",
                    flexDirection: "column",
                    flex: 1,
                  }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Adaptive 5-Item Bottom Navigation Bar */}
            {!hideBottomNav && (
              <nav className="bottom-nav" aria-label="Primary Navigation">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    location.pathname === item.to ||
                    (item.to === "/explore" &&
                      ["/academy", "/store", "/membership", "/coaching", "/events", "/community", "/dr-joe"].some((p) =>
                        location.pathname.startsWith(p)
                      ));
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={`bottom-nav-item ${isActive ? "active" : ""}`}
                    >
                      <div className="bottom-nav-icon-wrap" style={{ position: "relative" }}>
                        {isActive && (
                          <motion.div
                            layoutId="activeNavBg"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            style={{
                              position: "absolute",
                              inset: 0,
                              borderRadius: 14,
                              background: "var(--blue-soft)",
                              zIndex: 0,
                            }}
                          />
                        )}
                        <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} style={{ position: "relative", zIndex: 1 }} />
                      </div>
                      <span>{item.label}</span>
                      {item.to === "/home" && unreadCount > 0 && (
                        <span
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 20,
                            width: 7,
                            height: 7,
                            borderRadius: 99,
                            background: "var(--blue-primary)",
                          }}
                        />
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            )}

            {deviceMode !== "full" && <div className="home-indicator" />}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
