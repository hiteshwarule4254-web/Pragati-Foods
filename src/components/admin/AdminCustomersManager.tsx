"use client";

import React, { useMemo, useState } from "react";
import { Download, Search, Users } from "lucide-react";
import type { CustomerSummary } from "@/lib/data/types";
import { formatINR } from "@/lib/utils/format";

export function AdminCustomersManager({
  customers,
  canExport,
}: {
  customers: CustomerSummary[];
  canExport: boolean;
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (typeFilter !== "all" && c.customer_type !== typeFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.village_or_town.toLowerCase().includes(q) ||
        c.pincode.includes(q)
      );
    });
  }, [customers, query, typeFilter]);

  const exportCsv = () => {
    if (!canExport) return;
    const rows = [
      ["Name", "Phone", "Type", "Village/Town", "Taluka", "District", "PIN", "Orders", "Spent INR"],
      ...filtered.map((c) => [
        c.full_name,
        c.phone,
        c.customer_type,
        c.village_or_town,
        c.taluka,
        c.district,
        c.pincode,
        String(c.order_count ?? 0),
        String(((c.total_spent_paise ?? 0) / 100).toFixed(2)),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Pragati-Foods-Customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#D6A746]" />
            Customer Directory
          </h1>
          <p className="text-sm text-[#59402D]">
            Purchase history, local Maharashtra addresses, and customer spend (protected PII).
          </p>
        </div>

        {canExport && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#12392B] text-white px-5 py-2 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Customers CSV
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#59402D]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, village, PIN..."
            className="w-full rounded-full bg-white border border-[#12392B]/20 pl-9 pr-4 py-2 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-full bg-white border border-[#12392B]/20 px-4 py-2 text-xs font-semibold"
        >
          <option value="all">All Types</option>
          <option value="household">Household</option>
          <option value="retailer">Kirana / Retailer</option>
          <option value="hotel_restaurant">Hotel / Restaurant</option>
        </select>
      </div>

      <div className="rounded-3xl bg-white border border-[#12392B]/15 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm min-w-[700px]">
          <thead className="bg-[#F1E9D8] text-[#12392B] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Total Spend</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#12392B]/10">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#59402D]">
                  No real customers match your search yet.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#12392B]">{c.full_name}</p>
                    <p className="text-[11px] capitalize text-[#59402D]">{c.customer_type}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{c.phone}</td>
                  <td className="px-4 py-3 text-xs">
                    {c.village_or_town}, {c.taluka}, {c.district} — {c.pincode}
                  </td>
                  <td className="px-4 py-3 font-bold">{c.order_count ?? 0}</td>
                  <td className="px-4 py-3 font-bold text-[#12392B]">
                    {formatINR(c.total_spent_paise ?? 0)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
