import React from "react";
import { Check, Crown } from "lucide-react";
import { SUBSCRIPTION_PLANS } from "../../data/mockData";
import { useAppState } from "../../hooks/useAppState";

export function MembershipPage() {
  const { currentUser, billingCycle, setBillingCycle, upgradeMembership } = useAppState();

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Member Subscriptions</h1>
        <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
          Current Plan: <strong>{currentUser.membership}</strong> · Renews Jan 1, 2027 (Demo)
        </p>
      </div>

      {/* Monthly / Annual Billing Switch */}
      <div
        className="lux-card"
        style={{ padding: 5, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}
      >
        <button
          type="button"
          onClick={() => setBillingCycle("monthly")}
          style={{
            padding: "9px",
            borderRadius: 12,
            border: "none",
            background: billingCycle === "monthly" ? "var(--bg-obsidian)" : "transparent",
            color: billingCycle === "monthly" ? "#fff" : "var(--ink-secondary)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Monthly
        </button>
        <button
          type="button"
          onClick={() => setBillingCycle("annual")}
          style={{
            padding: "9px",
            borderRadius: 12,
            border: "none",
            background: billingCycle === "annual" ? "var(--bg-obsidian)" : "transparent",
            color: billingCycle === "annual" ? "#fff" : "var(--ink-secondary)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Annual (Save 20%)
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = currentUser.membership === plan.id;
          const price = billingCycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
          return (
            <div
              key={plan.id}
              className={plan.highlighted ? "lux-obsidian-card" : "lux-card"}
              style={{ padding: 16 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <Crown size={15} color={plan.highlighted ? "#29b6f6" : "#0284c7"} />
                  <span style={{ fontSize: 16, fontWeight: 800 }}>{plan.name}</span>
                </div>
                {plan.highlighted && (
                  <span
                    style={{
                      background: "rgba(41,182,246,0.2)",
                      color: "#7dd3fc",
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "3px 9px",
                      borderRadius: 99,
                    }}
                  >
                    POPULAR
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  color: plan.highlighted ? "#cbd5e1" : "var(--ink-muted)",
                  marginTop: 3,
                }}
              >
                {plan.tagline}
              </div>

              <div style={{ marginTop: 10, display: "flex", alignItems: "baseline", gap: 4 }}>
                <span style={{ fontSize: 26, fontWeight: 800 }}>${price}</span>
                <span style={{ fontSize: 11.5, color: plan.highlighted ? "#94a3b8" : "var(--ink-muted)" }}>
                  / month
                </span>
              </div>

              <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                {plan.features.map((f) => (
                  <div
                    key={f}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      fontSize: 12,
                      color: plan.highlighted ? "#e2e8f0" : "var(--ink-secondary)",
                    }}
                  >
                    <Check size={14} color="#29b6f6" style={{ flexShrink: 0 }} />
                    <span>{f}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => upgradeMembership(plan.id)}
                className={plan.highlighted ? "lux-btn-blue" : "lux-btn-primary"}
                style={{
                  width: "100%",
                  marginTop: 14,
                  opacity: isCurrent ? 0.55 : 1,
                  cursor: isCurrent ? "default" : "pointer",
                }}
              >
                {isCurrent ? "Current Active Plan" : `Switch to ${plan.name} (Demo)`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
