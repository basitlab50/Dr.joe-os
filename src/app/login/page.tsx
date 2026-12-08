"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("dr.joe@propwise.ai");
  const [password, setPassword] = useState("Propwise2026!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loginWithCredentials = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please ensure the server is running.");
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await loginWithCredentials(email, password);
  };

  return (
    <div className="flex min-h-screen bg-[#FBF8F3]">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-[#064E3B] p-12 text-emerald-50">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm">
            <img
              src="/dr-joe-logo.png"
              alt="Dr. Joe Asamoah"
              className="h-10 w-auto object-contain"
            />
          </div>
          <div>
            <div className="text-lg font-semibold tracking-wide text-white">Dr. Joe</div>
            <div className="text-xs text-emerald-200/80">Real Estate Business Operating System</div>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100">
            <ShieldCheck className="h-3.5 w-3.5" />
            Enterprise Multi-Tenant Architecture
          </div>
          <h1 className="text-4xl font-semibold leading-tight text-white">
            One unified command center for your entire real estate company.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-100/85">
            Manage properties, units, tenants, Section 8 Housing Choice Vouchers, maintenance
            workflows, staff permissions, financial statements, and company documents — built for
            real-time operational clarity.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs text-emerald-200/75">
          <span className="flex items-center gap-1.5">
            <Building2 className="h-4 w-4" /> US Residential & Section 8
          </span>
          <span>PostgreSQL Multi-Tenant Isolation</span>
          <span>RBAC & Audit Logged</span>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex flex-1 items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md rounded-2xl border border-[#E7E2D8] bg-white p-8 shadow-sm">
          <div className="mb-6">
            <div className="mb-4 flex items-center lg:hidden">
              <img
                src="/dr-joe-logo.png"
                alt="Dr. Joe"
                className="h-10 w-auto object-contain"
              />
            </div>
            <h2 className="text-2xl font-semibold text-[#111827]">Sign in to Dr. Joe</h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Enter your company credentials to access your workspace.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#4B5563]">
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#E7E2D8] bg-[#FBF8F3]/60 py-2 pl-9 pr-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                  placeholder="dr.joe@propwise.ai"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#4B5563]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E7E2D8] bg-[#FBF8F3]/60 py-2 pl-9 pr-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#056B4B] disabled:opacity-60"
            >
              {loading ? "Authenticating..." : "Access Executive Command Center"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-[#E7E2D8] bg-[#FBF8F3] p-3.5 text-xs text-[#4B5563] space-y-2.5">
            <div>
              <div className="font-semibold text-[#064E3B]">Owner Credentials</div>
              <div className="mt-1 font-mono text-[11px]">
                dr.joe@propwise.ai / Propwise2026!
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setError(null);
                setLoading(true);
                try {
                  const res = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      email: "dr.joe@propwise.ai",
                      password: "Propwise2026!",
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setError(data.error || "Quick sign-in failed.");
                    setLoading(false);
                    return;
                  }
                  router.push("/dashboard");
                  router.refresh();
                } catch {
                  setError("Network error. Please ensure the server is running.");
                  setLoading(false);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#064E3B]/30 bg-white px-3 py-2 text-xs font-semibold text-[#064E3B] transition-colors hover:bg-emerald-50 disabled:opacity-60"
            >
              Skip Login — Enter as Dr. Joe (1-Click)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
