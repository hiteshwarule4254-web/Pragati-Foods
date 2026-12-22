"use client";

import React, { useEffect, useState } from "react";
import { Plus, TicketPercent, Trash2 } from "lucide-react";
import type { CouponRecord, ProductWithDetails } from "@/lib/data/types";

export function AdminCouponsManager({ products }: { products: ProductWithDetails[] }) {
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    title: "",
    discount_type: "percentage" as CouponRecord["discount_type"],
    discount_value: "10",
    min_order_rupees: "500",
    max_discount_rupees: "150",
    first_order_only: false,
    product_id: "",
    usage_limit: "",
    expires_at: "",
  });

  const load = async () => {
    const res = await fetch("/api/admin/coupons");
    if (res.ok) {
      const d = await res.json();
      setCoupons(d.coupons ?? []);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.code,
        title: form.title,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value || 0),
        min_order_paise: Math.round(Number(form.min_order_rupees || 0) * 100),
        max_discount_paise: form.max_discount_rupees
          ? Math.round(Number(form.max_discount_rupees) * 100)
          : null,
        first_order_only: form.first_order_only,
        product_id: form.product_id || null,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        is_active: true,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "Could not create coupon.");
      return;
    }
    setMsg(`Coupon ${d.coupon.code} created & active for server-side validation.`);
    setForm({ ...form, code: "", title: "" });
    await load();
  };

  const toggleActive = async (c: CouponRecord) => {
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, is_active: !c.is_active }),
    });
    await load();
  };

  const removeCoupon = async (id: string) => {
    await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
          <TicketPercent className="w-6 h-6 text-[#D6A746]" />
          Coupons &amp; Marketing Offers
        </h1>
        <p className="text-sm text-[#59402D]">
          Create percentage, flat INR, free-delivery, first-order, and product-specific offers verified server-side.
        </p>
      </div>

      <form
        onSubmit={createCoupon}
        className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <input
          required
          placeholder="Code (e.g. NANDURBAR10)"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-mono uppercase"
        />
        <input
          required
          placeholder="Campaign Title (e.g. Festival Offer)"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <select
          value={form.discount_type}
          onChange={(e) =>
            setForm({ ...form, discount_type: e.target.value as CouponRecord["discount_type"] })
          }
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        >
          <option value="percentage">Percentage Discount (%)</option>
          <option value="fixed">Fixed INR Discount</option>
          <option value="free_delivery">Free 15 km Delivery</option>
        </select>
        <input
          type="number"
          min="0"
          placeholder="Value (% or INR)"
          value={form.discount_value}
          onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          placeholder="Min Order (INR)"
          value={form.min_order_rupees}
          onChange={(e) => setForm({ ...form, min_order_rupees: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          placeholder="Max Discount Cap (INR)"
          value={form.max_discount_rupees}
          onChange={(e) => setForm({ ...form, max_discount_rupees: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <select
          value={form.product_id}
          onChange={(e) => setForm({ ...form, product_id: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        >
          <option value="">All Products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_en}
            </option>
          ))}
        </select>
        <input
          type="date"
          title="Expiry date"
          value={form.expires_at}
          onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <label className="sm:col-span-2 lg:col-span-4 flex items-center gap-2 text-xs font-semibold text-[#12392B]">
          <input
            type="checkbox"
            checked={form.first_order_only}
            onChange={(e) => setForm({ ...form, first_order_only: e.target.checked })}
          />
          First-order customers only
        </label>
        <button
          type="submit"
          className="sm:col-span-2 lg:col-span-4 rounded-full bg-[#12392B] text-white py-2.5 text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#0D2B20] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Server-Validated Coupon
        </button>
        {msg && <p className="sm:col-span-2 lg:col-span-4 text-xs font-semibold text-emerald-800">{msg}</p>}
      </form>

      <div className="rounded-3xl bg-white border border-[#12392B]/15 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm min-w-[700px]">
          <thead className="bg-[#F1E9D8] text-[#12392B] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Code / Campaign</th>
              <th className="px-4 py-3">Offer</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#12392B]/10">
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#59402D]">
                  No coupons created yet. Create a real promotional offer above when ready.
                </td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#12392B]">{c.code}</p>
                    <p className="text-xs text-[#59402D]">{c.title}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {c.discount_type === "percentage"
                      ? `${c.discount_value}% OFF`
                      : c.discount_type === "fixed"
                      ? `INR ${c.discount_value} OFF`
                      : "Free Delivery"}
                    {c.first_order_only ? " • First Order" : ""}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {c.used_count} {c.usage_limit ? `/ ${c.usage_limit}` : "uses"}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#59402D]">
                    {c.expires_at ? c.expires_at.slice(0, 10) : "No expiry"}
                  </td>
                  <td className="px-4 py-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        c.is_active ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {c.is_active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCoupon(c.id)}
                      aria-label="Delete coupon"
                      className="text-[#A54F35] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
