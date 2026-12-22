"use client";

import React, { useEffect, useState } from "react";
import { Activity, Database, ShieldCheck } from "lucide-react";
import type { AdminActivityLog } from "@/lib/data/types";

export function AdminActivityLogsClient() {
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);

  const load = async () => {
    const res = await fetch("/api/admin/auth/recovery");
    if (res.ok) {
      const d = await res.json();
      setLogs(d.activityLogs ?? []);
      setTwoFactorEnabled(Boolean(d.twoFactorEnabled));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggle2FA = async () => {
    const next = !twoFactorEnabled;
    const res = await fetch("/api/admin/auth/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_2fa", enabled: next }),
    });
    if (res.ok) await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#D6A746]" />
            Activity Logs, 2FA &amp; Backup Recovery
          </h1>
          <p className="text-sm text-[#59402D]">
            Every sensitive admin, staff role, inventory, refund, and CMS change is recorded with actor &amp; IST timestamp.
          </p>
        </div>

        <button
          type="button"
          onClick={toggle2FA}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
            twoFactorEnabled
              ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
              : "bg-white border border-[#12392B]/20 text-[#12392B]"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Admin 2FA Enforcement: {twoFactorEnabled ? "ON" : "OFF"}
        </button>
      </div>

      <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-3">
        <h2 className="font-display text-lg font-bold text-[#12392B]">Audit Trail</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[#59402D]">No activity events recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#12392B]/10 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded bg-[#F1E9D8] px-2 py-0.5 font-mono font-bold text-[#12392B]">
                    {l.action}
                  </span>{" "}
                  <strong>{l.actor_email}</strong> ({l.actor_role}) — {l.details}
                </div>
                <span className="text-[#59402D]">
                  {new Date(l.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-[#F1E9D8] border border-[#12392B]/15 p-6 space-y-2 text-xs text-[#12392B]">
        <p className="font-bold flex items-center gap-1.5 text-sm">
          <Database className="w-4 h-4" />
          Database Backup &amp; Recovery Policy
        </p>
        <p className="text-[#59402D]">
          • Supabase automated daily backups &amp; Point-in-Time Recovery (PITR) protect orders, payments, and audit history.<br />
          • Export weekly CSV/PDF backups from Analytics, Orders, and Customers pages before any major promotion.
        </p>
      </div>
    </div>
  );
}
