"use client";

import React, { useEffect, useState } from "react";
import { MessageSquareWarning, RefreshCw } from "lucide-react";
import type { ComplaintStatus, CustomerComplaint } from "@/lib/data/types";

export function AdminComplaintsTab() {
  const [items, setItems] = useState<CustomerComplaint[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/complaints");
      const data = await res.json();
      setItems(data.complaints ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (id: string, status: ComplaintStatus) => {
    const note = window.prompt("Optional resolution note for this ticket:") || "";
    await fetch("/api/admin/complaints", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, adminResolutionNote: note }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#102A20] flex items-center gap-2">
            <MessageSquareWarning className="w-6 h-6 text-[#A74D32]" />
            Customer Complaints & Support Tickets
          </h1>
          <p className="text-sm text-[#59402D]">
            Review issues submitted from customer accounts and record resolution status.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#173F2B]/25 px-4 py-2 text-xs font-bold text-[#173F2B] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#59402D]">
          Loading complaints...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#59402D]/15 p-10 text-center text-sm text-[#59402D]">
          No customer complaints reported yet. Zero open tickets.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <article
              key={c.id}
              className="rounded-2xl bg-white border border-[#59402D]/15 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#173F2B]">
                      {c.ticket_number}
                    </span>
                    <span className="rounded-full bg-[#F2EBDD] px-2.5 py-0.5 text-[11px] font-bold capitalize">
                      {c.category}
                    </span>
                    <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold capitalize">
                      {c.status.replace("_", " ")}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#102A20] mt-1">
                    {c.subject}
                  </h2>
                  <p className="text-xs text-[#59402D]">
                    {c.customer_name} • {c.customer_phone}
                    {c.order_number ? ` • Order: ${c.order_number}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(["in_progress", "resolved", "closed"] as ComplaintStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateStatus(c.id, st)}
                      className="rounded-lg border border-[#173F2B]/25 px-3 py-1.5 text-xs font-bold text-[#173F2B] hover:bg-[#173F2B] hover:text-white cursor-pointer capitalize"
                    >
                      Mark {st.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-sm text-[#242621]">{c.message}</p>
              {c.admin_resolution_note && (
                <p className="rounded-xl bg-[#FAF7EF] border border-[#C89B4B]/30 px-3 py-2 text-xs text-[#173F2B]">
                  <strong>Resolution Note:</strong> {c.admin_resolution_note}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
