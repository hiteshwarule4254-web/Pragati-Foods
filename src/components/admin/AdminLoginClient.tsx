"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Lock, ShieldCheck, ArrowLeft } from "lucide-react";

export function AdminLoginClient({
  isDemoMode,
  supabaseUrl,
  supabasePublishableKey,
  brandName,
}: {
  isDemoMode: boolean;
  supabaseUrl: string;
  supabasePublishableKey: string;
  brandName: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const rateRes = await fetch("/api/admin/login-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!rateRes.ok) {
        const rateData = await rateRes.json().catch(() => ({}));
        setError(rateData.error || "Too many login attempts. Please wait a few minutes.");
        return;
      }
      const supabase = createBrowserClient(supabaseUrl, supabasePublishableKey);
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authErr) {
        setError(authErr.message);
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid passcode.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Login request failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-earth/20 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2 text-center">
          <div className="w-12 h-12 rounded-2xl bg-forest text-wheat flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-forest">
            Administrator Sign In
          </h1>
          <p className="text-xs text-ink-muted">{brandName}</p>
        </div>

        {isDemoMode ? (
          <form onSubmit={handleDemoLogin} className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
                Demonstration Mode Active
              </p>
              <p>
                Supabase credentials are not configured yet. Enter your{" "}
                <code>DEMO_ADMIN_PASSCODE</code> from <code>.env.local</code> (default local demo
                passcode is documented in <code>ADMIN_GUIDE.md</code>).
              </p>
            </div>

            <div>
              <label
                htmlFor="demo-passcode"
                className="block text-xs font-semibold text-earth mb-1"
              >
                Demo Admin Passcode
              </label>
              <input
                id="demo-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5 text-sm"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-forest text-ivory py-3 text-sm font-semibold hover:bg-forest-deep cursor-pointer"
            >
              {loading ? "Verifying..." : "Open Demo Admin Dashboard"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSupabaseLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-earth mb-1"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-earth mb-1"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5 text-sm"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-forest text-ivory py-3 text-sm font-semibold hover:bg-forest-deep cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign In with Supabase Auth"}
            </button>
          </form>
        )}

        <div className="space-y-3 pt-2 border-t border-earth/10">
          <button
            type="button"
            onClick={async () => {
              const targetEmail = email || window.prompt("Enter admin email for recovery instructions:") || "";
              if (!targetEmail) return;
              const res = await fetch("/api/admin/auth/recovery", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "request_reset", email: targetEmail }),
              });
              const d = await res.json();
              setError(d.message || d.error || "Recovery request recorded.");
            }}
            className="w-full text-center text-xs font-semibold text-earth hover:text-forest cursor-pointer"
          >
            Forgot password / Request recovery
          </button>
          <p className="text-center text-[11px] text-ink-muted">
            Protected ERP Console • Roles: <strong>SUPER_ADMIN</strong> / <strong>ADMIN</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
