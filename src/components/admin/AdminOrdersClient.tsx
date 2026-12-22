"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Eye, Search } from "lucide-react";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import type { AdminOverviewStats, Order } from "@/lib/data/types";
import { formatIstDateTime } from "@/lib/notifications/service";
import type { AdminSession } from "@/lib/security/admin-auth";
import { formatINR } from "@/lib/utils/format";

export function AdminOrdersClient({
  session,
  overview,
  orders,
  supabaseUrl,
  supabasePublishableKey,
}: {
  session: AdminSession;
  overview: AdminOverviewStats;
  orders: Order[];
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("all");

  const districts = useMemo(
    () => Array.from(new Set(orders.map((o) => o.district_snapshot).filter(Boolean))),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (paymentFilter !== "all" && o.payment_status !== paymentFilter) return false;
      if (statusFilter !== "all" && o.order_status !== statusFilter) return false;
      if (districtFilter !== "all" && o.district_snapshot !== districtFilter) return false;
      if (dateFilter) {
        const istDate = new Date(o.created_at).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        });
        if (istDate !== dateFilter) return false;
      }
      if (q) {
        const hay = [
          o.order_number,
          o.razorpay_payment_id || "",
          o.razorpay_order_id || "",
          o.customer_name_snapshot,
          o.customer_phone_snapshot,
          o.address_line,
          o.village_or_town_snapshot,
          o.taluka_snapshot,
          o.district_snapshot,
          o.pincode_snapshot,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, query, dateFilter, paymentFilter, statusFilter, districtFilter]);

  const metricCards = [
    { label: "Today's Orders", val: String(overview.todayOrdersCount) },
    { label: "Today's Captured Payments", val: formatINR(overview.todayCapturedPaise) },
    { label: "Pending Payments", val: formatINR(overview.pendingPaymentsPaise) },
    { label: "Total Confirmed Orders", val: String(overview.totalConfirmedOrders) },
    { label: "Awaiting Packing", val: String(overview.awaitingPackingCount) },
    { label: "Ready for Delivery", val: String(overview.readyForDeliveryCount) },
    { label: "Out for Delivery", val: String(overview.outForDeliveryCount) },
    { label: "Delivered Orders", val: String(overview.deliveredOrders) },
    { label: "Cancelled Orders", val: String(overview.cancelledCount) },
    { label: "Total Refunds", val: formatINR(overview.refundsTotalPaise) },
    { label: "Pending Settlements", val: formatINR(overview.pendingSettlementsPaise) },
    { label: "Verified Settlements", val: formatINR(overview.verifiedSettlementsPaise) },
    { label: "Monthly Gross Sales (Not Profit)", val: formatINR(overview.monthlySalesPaise) },
  ];

  return (
    <div className="min-h-screen bg-ivory">
      <AdminSubNav
        session={session}
        supabaseUrl={supabaseUrl}
        supabasePublishableKey={supabasePublishableKey}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
              Order &amp; Fulfilment Management
            </h1>
            <p className="text-xs text-ink-muted">
              Manage Razorpay-confirmed &amp; WhatsApp enquiry orders. Dates displayed in IST.
            </p>
          </div>
          <a
            href="/api/admin/orders?format=csv"
            className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold"
          >
            <Download className="w-4 h-4 text-wheat" />
            Export Orders CSV
          </a>
        </div>

        {/* 13 Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {metricCards.map((m) => (
            <div
              key={m.label}
              className="rounded-2xl bg-white border border-earth/15 p-3.5 shadow-2xs"
            >
              <p className="text-[11px] font-medium text-ink-muted">{m.label}</p>
              <p className="text-lg font-bold text-forest mt-1">{m.val}</p>
            </div>
          ))}
        </div>

        {/* Multi-Field Filters */}
        <div className="rounded-2xl bg-white border border-earth/15 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="flex items-center rounded-xl border border-earth/25 bg-ivory px-3 py-1.5">
            <Search className="w-4 h-4 text-ink-muted shrink-0" />
            <input
              type="search"
              placeholder="Order, Pay ID, name, PIN..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent px-2 focus:outline-none"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by order date"
            className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
          />
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
          >
            <option value="all">All Payment Statuses</option>
            <option value="PAID">PAID</option>
            <option value="PENDING">PENDING</option>
            <option value="AUTHORIZED">AUTHORIZED</option>
            <option value="FAILED">FAILED</option>
            <option value="PARTIALLY_REFUNDED">PARTIALLY REFUNDED</option>
            <option value="REFUNDED">REFUNDED</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
          >
            <option value="all">All Order Statuses</option>
            <option value="AWAITING_PAYMENT">AWAITING PAYMENT</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="PREPARING">PREPARING</option>
            <option value="PACKED">PACKED</option>
            <option value="READY_FOR_DELIVERY">READY FOR DELIVERY</option>
            <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="DELIVERY_FAILED">DELIVERY FAILED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
          >
            <option value="all">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Orders Table */}
        <div className="rounded-2xl bg-white border border-earth/15 overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-ivory border-b border-earth/15 text-xs text-earth">
              <tr>
                <th className="p-3.5">Order ID</th>
                <th className="p-3.5">Customer &amp; Address</th>
                <th className="p-3.5">Products</th>
                <th className="p-3.5">Total</th>
                <th className="p-3.5">Payment &amp; Gateway ID</th>
                <th className="p-3.5">Delivery Status</th>
                <th className="p-3.5">Date (IST)</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-ink-muted">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-ivory/40">
                    <td className="p-3.5 font-bold text-forest">
                      <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                        {o.order_number}
                      </Link>
                      {o.late_payment_review_required && (
                        <span className="block text-[10px] text-red-700 font-bold">
                          Late Pay Stock Check
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-charcoal">{o.customer_name_snapshot}</p>
                      <p className="text-xs text-ink-muted">{o.customer_phone_snapshot}</p>
                      {o.address_line && (
                        <p className="text-xs text-charcoal/85 mt-0.5">{o.address_line}</p>
                      )}
                      <p className="text-[11px] text-ink-muted">
                        {o.village_or_town_snapshot}, {o.taluka_snapshot}, {o.district_snapshot} (
                        {o.pincode_snapshot})
                      </p>
                    </td>
                    <td className="p-3.5 text-xs max-w-xs">
                      {(o.items ?? [])
                        .map((i) => `${i.product_name_snapshot} ×${i.quantity}`)
                        .join(", ")}
                    </td>
                    <td className="p-3.5 font-bold text-forest">
                      {formatINR(o.total_paise)}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          o.payment_status === "PAID"
                            ? "bg-emerald-100 text-forest"
                            : o.payment_status.includes("REFUND")
                              ? "bg-purple-100 text-purple-900"
                              : o.payment_status === "FAILED"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {o.payment_status}
                      </span>
                      {o.razorpay_payment_id && (
                        <p className="text-[11px] font-mono text-charcoal mt-1">
                          {o.razorpay_payment_id}
                        </p>
                      )}
                      {!o.razorpay_payment_id && o.razorpay_order_id && (
                        <p className="text-[11px] font-mono text-ink-muted mt-1">
                          {o.razorpay_order_id}
                        </p>
                      )}
                    </td>
                    <td className="p-3.5 text-xs font-semibold text-charcoal">
                      {o.delivery?.delivery_status || o.order_status}
                    </td>
                    <td className="p-3.5 text-xs text-ink-muted whitespace-nowrap">
                      {formatIstDateTime(o.created_at)}
                    </td>
                    <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-forest text-ivory px-3 py-1.5 text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </Link>
                      {o.receipt && (
                        <a
                          href={`/api/receipts/download?order=${encodeURIComponent(o.order_number)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-earth/25 px-2.5 py-1.5 text-xs font-semibold text-forest"
                        >
                          PDF
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
