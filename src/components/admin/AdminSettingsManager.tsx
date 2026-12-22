"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, HeartPulse, Settings, ShieldCheck } from "lucide-react";
import type { BusinessSettings } from "@/lib/data/types";

interface IntegrationHealth {
  mode: string;
  integrations?: {
    supabasePublicReady: boolean;
    supabaseServiceReady: boolean;
    supabaseLiveReachable: boolean;
    razorpayReady: boolean;
    razorpayMode: string;
    googleRoutesReady: boolean;
    dispatchCoordsReady: boolean;
    emailReady: boolean;
  };
}

export function AdminSettingsManager({
  initialSettings,
}: {
  initialSettings: BusinessSettings;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const d = await res.json();
      setMsg(res.ok ? "Business settings saved & published." : d.error || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#D6A746]" />
          Business Settings &amp; Integration Health
        </h1>
        <p className="text-sm text-[#59402D]">
          Manage legal details, GSTIN, FSSAI licence, 15 km delivery options, taxes, invoice prefix, and integration readiness.
        </p>
      </div>

      {/* Live Integration Health Card (Zero secret values exposed!) */}
      <div className="rounded-3xl bg-[#12392B] text-[#FAF8F2] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-[#D6A746]" />
            Integration Health Diagnostics
          </h2>
          <span className="rounded-full bg-[#D6A746] text-[#12392B] px-3 py-0.5 text-[11px] font-bold uppercase">
            Runtime: {health?.mode || "checking"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <HealthTile
            label="Supabase Auth & Keys"
            ok={Boolean(health?.integrations?.supabasePublicReady && health?.integrations?.supabaseServiceReady)}
          />
          <HealthTile
            label="Supabase Live Schema"
            ok={Boolean(health?.integrations?.supabaseLiveReachable)}
          />
          <HealthTile
            label={`Razorpay (${health?.integrations?.razorpayMode || "test"})`}
            ok={Boolean(health?.integrations?.razorpayReady)}
          />
          <HealthTile
            label="15 km Google Routes API"
            ok={Boolean(health?.integrations?.googleRoutesReady && health?.integrations?.dispatchCoordsReady)}
          />
        </div>
      </div>

      <form
        onSubmit={save}
        className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Business Website Name"
            value={settings.brand_name}
            onChange={(v) => setSettings({ ...settings, brand_name: v })}
          />
          <Input
            label="Support Phone"
            value={settings.contact_phone}
            onChange={(v) => setSettings({ ...settings, contact_phone: v })}
          />
          <Input
            label="Support Email"
            value={settings.contact_email}
            onChange={(v) => setSettings({ ...settings, contact_email: v })}
          />
          <Input
            label="WhatsApp Business Number"
            value={settings.whatsapp_number}
            onChange={(v) => setSettings({ ...settings, whatsapp_number: v })}
          />
          <Input
            label="FSSAI Registration Number (Verified Only)"
            value={settings.fssai_number}
            onChange={(v) => setSettings({ ...settings, fssai_number: v })}
          />
          <Input
            label="GSTIN (Only if registered)"
            value={settings.gstin || ""}
            onChange={(v) => setSettings({ ...settings, gstin: v })}
          />
          <Input
            label="Invoice / Receipt Prefix"
            value={settings.invoice_prefix || "PF-VA"}
            onChange={(v) => setSettings({ ...settings, invoice_prefix: v })}
          />
          <Input
            label="Free Delivery Threshold (Paise)"
            value={String(settings.free_delivery_threshold_paise ?? 0)}
            onChange={(v) =>
              setSettings({ ...settings, free_delivery_threshold_paise: Number(v) || 0 })
            }
          />
          <div className="md:col-span-2">
            <Input
              label="Verified Business Address"
              value={settings.business_address}
              onChange={(v) => setSettings({ ...settings, business_address: v })}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-2 text-xs font-bold text-[#12392B]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.cod_enabled}
              onChange={(e) => setSettings({ ...settings, cod_enabled: e.target.checked })}
            />
            Cash on Delivery Enabled
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(settings.tax_enabled)}
              onChange={(e) => setSettings({ ...settings, tax_enabled: e.target.checked })}
            />
            Tax Calculation Enabled (Only when GST configured)
          </label>
          <label className="flex items-center gap-2 text-[#A54F35]">
            <input
              type="checkbox"
              checked={Boolean(settings.maintenance_mode)}
              onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })}
            />
            Maintenance Mode
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#12392B] text-white px-6 py-2.5 text-sm font-bold hover:bg-[#0D2B20] cursor-pointer"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {msg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              {msg}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="space-y-1 text-xs font-bold text-[#12392B] block">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
      />
    </label>
  );
}

function HealthTile({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="rounded-2xl bg-white/10 p-3 flex items-center justify-between gap-2">
      <span>{label}</span>
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
          ok ? "bg-emerald-400 text-[#12392B]" : "bg-amber-300 text-[#12392B]"
        }`}
      >
        <ShieldCheck className="w-3 h-3" />
        {ok ? "READY" : "PENDING"}
      </span>
    </div>
  );
}
