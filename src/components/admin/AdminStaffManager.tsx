"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, UserPlus, Users } from "lucide-react";
import type { AdminStaffAccount } from "@/lib/data/types";
import { STAFF_ROLE_LABELS, type StaffRole } from "@/lib/security/admin-rbac";

export function AdminStaffManager() {
  const [staffAccounts, setStaffAccounts] = useState<AdminStaffAccount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    staff_role: "MANAGER" as StaffRole,
  });

  const load = async () => {
    const res = await fetch("/api/admin/staff");
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Forbidden");
      return;
    }
    setStaffAccounts(d.staffAccounts ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Could not add staff role.");
      return;
    }
    setMsg(`Added ${d.account.email} with role ${d.account.staff_role}.`);
    setForm({ full_name: "", email: "", staff_role: "MANAGER" });
    await load();
  };

  const toggleActive = async (acc: AdminStaffAccount) => {
    await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: acc.id, is_active: !acc.is_active }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
          <Users className="w-6 h-6 text-[#D6A746]" />
          Staff &amp; Granular Role Permissions
        </h1>
        <p className="text-sm text-[#59402D]">
          Public admin registration is disabled. Only <strong>Super Admin</strong> can create or modify staff permissions.
        </p>
      </div>

      {/* Role Matrix Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).map((role) => (
          <div key={role} className="rounded-2xl bg-white border border-[#12392B]/12 p-4 space-y-1">
            <p className="text-xs font-bold text-[#12392B]">{STAFF_ROLE_LABELS[role].label}</p>
            <p className="text-[11px] text-[#59402D]">{STAFF_ROLE_LABELS[role].summary}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-red-900">
          {error}
        </div>
      )}

      <form
        onSubmit={addStaff}
        className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <input
          required
          placeholder="Staff Full Name"
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          required
          type="email"
          placeholder="Staff Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <select
          value={form.staff_role}
          onChange={(e) => setForm({ ...form, staff_role: e.target.value as StaffRole })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        >
          {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).map((r) => (
            <option key={r} value={r}>
              {STAFF_ROLE_LABELS[r].label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-full bg-[#12392B] text-white px-5 py-2 text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Assign Role
        </button>
        {msg && <p className="sm:col-span-4 text-xs font-semibold text-emerald-800">{msg}</p>}
      </form>

      <div className="rounded-3xl bg-white border border-[#12392B]/15 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F1E9D8] text-[#12392B] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Name &amp; Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#12392B]/10">
            {staffAccounts.map((acc) => (
              <tr key={acc.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#12392B]">{acc.full_name}</p>
                  <p className="text-xs text-[#59402D]">{acc.email}</p>
                </td>
                <td className="px-4 py-3 text-xs font-bold">{acc.staff_role}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(acc)}
                    className={`rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                      acc.is_active ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {acc.is_active ? "Active" : "Suspended"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Secure First Super Admin Creation Guide */}
      <div className="rounded-3xl bg-[#12392B] text-[#FAF8F2] p-6 space-y-2 text-xs">
        <p className="font-bold text-[#D6A746] flex items-center gap-1.5 text-sm">
          <ShieldAlert className="w-4 h-4" />
          First Super Admin Setup in Supabase Auth (Secure Production Path)
        </p>
        <p className="opacity-85">
          1. In Supabase Dashboard → <strong>Authentication → Users → Add User</strong>, create the owner account with email &amp; strong password.<br />
          2. Run SQL in Supabase SQL Editor replacing the email &amp; UUID:
        </p>
        <pre className="rounded-xl bg-black/30 p-3 overflow-x-auto text-[11px] font-mono">
{`insert into public.admin_profiles (user_id, full_name, email, role, portal_role, is_active)
select id, 'Pragati Foods Owner', email, 'owner', 'SUPER_ADMIN', true
from auth.users where email = 'pragatifoodspvt@gmail.com'
on conflict (user_id) do update set portal_role = 'SUPER_ADMIN', is_active = true;`}
        </pre>
      </div>
    </div>
  );
}
