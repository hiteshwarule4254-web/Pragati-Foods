"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Flag, MessageSquare, Star, XCircle } from "lucide-react";
import type { CustomerReview, ReviewStatus } from "@/lib/data/types";

export function AdminReviewsManager() {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reviews");
      if (res.ok) {
        const d = await res.json();
        setReviews(d.reviews ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const moderate = async (
    id: string,
    payload: { status?: ReviewStatus; admin_reply?: string; is_spam?: boolean }
  ) => {
    await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    await load();
  };

  const approved = reviews.filter((r) => r.status === "approved");
  const avgRating =
    approved.length > 0
      ? (approved.reduce((s, r) => s + r.rating, 0) / approved.length).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
            <Star className="w-6 h-6 text-[#D6A746]" />
            Reviews &amp; Ratings Moderation
          </h1>
          <p className="text-sm text-[#59402D]">
            Approve genuine buyer feedback, reply publicly, and flag spam. Zero fake reviews are ever generated.
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#12392B]/15 px-5 py-3 text-right">
          <p className="text-[11px] text-[#59402D]">Approved Average Rating</p>
          <p className="font-display text-xl font-bold text-[#12392B]">
            {avgRating} ★ ({approved.length} approved)
          </p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#59402D]">
          Loading customer reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#12392B]/15 p-10 text-center text-sm text-[#59402D]">
          No customer reviews submitted yet. Reviews submitted on product pages appear here for approval.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <article
              key={r.id}
              className="rounded-2xl bg-white border border-[#12392B]/15 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#12392B]">
                    {r.reviewer_name}{" "}
                    <span className="text-xs font-normal text-[#59402D]">
                      {r.reviewer_location ? `(${r.reviewer_location})` : ""}
                    </span>
                  </p>
                  <p className="text-xs text-[#D6A746] font-bold">
                    {"★".repeat(r.rating)}{" "}
                    <span className="ml-2 uppercase text-[10px] px-2 py-0.5 rounded-full bg-[#F1E9D8] text-[#12392B]">
                      {r.status}
                    </span>
                    {r.is_verified_buyer && (
                      <span className="ml-1.5 text-[10px] text-emerald-800 font-bold">
                        ✓ Verified Buyer
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => moderate(r.id, { status: "approved", is_spam: false })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate(r.id, { status: "rejected" })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#12392B]/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reply = window.prompt("Official Pragati Foods reply:", r.admin_reply || "");
                      if (reply !== null) void moderate(r.id, { admin_reply: reply });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#12392B]/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate(r.id, { is_spam: true, status: "rejected" })}
                    className="inline-flex items-center gap-1 rounded-lg text-[#A54F35] border border-[#A54F35]/25 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Spam
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#20251F]">{r.comment}</p>
              {r.admin_reply && (
                <p className="rounded-xl bg-[#FAF8F2] border border-[#D6A746]/30 px-3 py-2 text-xs text-[#12392B]">
                  <strong>Pragati Foods Reply:</strong> {r.admin_reply}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
