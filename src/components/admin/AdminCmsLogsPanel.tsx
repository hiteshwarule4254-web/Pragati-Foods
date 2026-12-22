"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Globe, Shield, ShieldCheck } from "lucide-react";
import type { AdminActivityLog, BusinessSettings } from "@/lib/data/types";

export function AdminCmsLogsPanel({
  initialSettings,
}: {
  initialSettings: BusinessSettings;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth/recovery")
      .then((r) => r.json())
      .then((d) => {
        setLogs(d.activityLogs ?? []);
        setTwoFactorEnabled(Boolean(d.twoFactorEnabled));
      })
      .catch(() => null);
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const d = await res.json();
        setNotice(d.error || "Could not publish website settings.");
      } else {
        setNotice("Live website settings published! Customer site will reflect updates automatically.");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggle2FA = async () => {
    const next = !twoFactorEnabled;
    const res = await fetch("/api/admin/auth/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_2fa", enabled: next }),
    });
    if (res.ok) {
      setTwoFactorEnabled(next);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#102A20] flex items-center gap-2">
          <Globe className="w-6 h-6 text-[#C89B4B]" />
          Website Management (Live CMS) & Security Logs
        </h1>
        <p className="text-sm text-[#59402D]">
          Publish banners, brand contact details, WhatsApp number, FSSAI number, and storefront copy without editing code.
        </p>
      </div>

      <form
        onSubmit={saveSettings}
        className="rounded-3xl bg-white border border-[#59402D]/15 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#102A20]">Storefront Branding & Banners</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field
            label="Brand Name"
            value={settings.brand_name}
            onChange={(v) => setSettings({ ...settings, brand_name: v })}
          />
          <Field
            label="Logo Image URL (optional)"
            value={settings.logo_url}
            onChange={(v) => setSettings({ ...settings, logo_url: v })}
          />
          <Field
            label="Desktop Hero Banner URL"
            value={settings.hero_banner_url || ""}
            onChange={(v) => setSettings({ ...settings, hero_banner_url: v })}
          />
          <Field
            label="Mobile Hero Banner URL"
            value={settings.hero_mobile_banner_url || ""}
            onChange={(v) => setSettings({ ...settings, hero_mobile_banner_url: v })}
          />
          <Field
            label="WhatsApp Number (91XXXXXXXXXX)"
            value={settings.whatsapp_number}
            onChange={(v) => setSettings({ ...settings, whatsapp_number: v })}
          />
          <Field
            label="Contact Phone"
            value={settings.contact_phone}
            onChange={(v) => setSettings({ ...settings, contact_phone: v })}
          />
          <Field
            label="Contact Email"
            value={settings.contact_email}
            onChange={(v) => setSettings({ ...settings, contact_email: v })}
          />
          <Field
            label="FSSAI Registration Number (Verified Only)"
            value={settings.fssai_number}
            onChange={(v) => setSettings({ ...settings, fssai_number: v })}
          />
          <Field
            label="Business Address"
            value={settings.business_address}
            onChange={(v) => setSettings({ ...settings, business_address: v })}
          />
          <Field
            label="Live Announcement / Offer Banner (EN)"
            value={settings.offer_banner_en || ""}
            onChange={(v) => setSettings({ ...settings, offer_banner_en: v })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#173F2B] text-white px-6 py-2.5 text-sm font-bold hover:bg-[#102A20] cursor-pointer disabled:opacity-60"
          >
            {saving ? "Publishing..." : "Publish Changes to Customer Website"}
          </button>
          {notice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              {notice}
            </span>
          )}
        </div>
      </form>

      <div className="rounded-3xl bg-white border border-[#59402D]/15 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#173F2B]" />
            <h2 className="font-display text-lg font-bold text-[#102A20]">
              Security & Optional Two-Factor Authentication
            </h2>
          </div>
          <button
            type="button"
            onClick={toggle2FA}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
              twoFactorEnabled
                ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                : "bg-[#F2EBDD] text-[#242621] border border-[#59402D]/20"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Optional 2FA: {twoFactorEnabled ? "ENABLED" : "DISABLED"}
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#59402D]">
            Administrator & Worker Activity Logs
          </h3>
          {logs.length === 0 ? (
            <p className="text-xs text-[#59402D]">No security events logged yet.</p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-[#59402D]/10 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded bg-[#F2EBDD] px-1.5 py-0.5 font-mono font-bold text-[#102A20]">
                      {l.action}
                    </span>{" "}
                    <strong>{l.actor_email}</strong> ({l.actor_role}) — {l.details}
                  </div>
                  <span className="text-[#59402D]">
                    {new Date(l.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="space-y-1 text-xs font-semibold text-[#102A20]">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[#59402D]/20 bg-[#FAF7EF]/50 px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#173F2B]"
      />
    </label>
  );
}
