"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import type { DeliveryPersonnel, Order, OrderStatus } from "@/lib/data/types";
import { formatIstDateTime } from "@/lib/notifications/service";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import type { AdminSession } from "@/lib/security/admin-auth";
import { formatINR } from "@/lib/utils/format";

export function AdminOrderDetailClient({
  session,
  initialOrder,
  personnel,
  supabaseUrl,
  supabasePublishableKey,
}: {
  session: AdminSession;
  initialOrder: Order;
  personnel: DeliveryPersonnel[];
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<Order>(initialOrder);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [selectedStaff, setSelectedStaff] = useState(
    order.assigned_personnel_id || ""
  );
  const [scheduledDate, setScheduledDate] = useState(
    order.expected_delivery_date || ""
  );
  const [adminNote, setAdminNote] = useState(order.admin_notes || "");
  const [slipMode, setSlipMode] = useState<"none" | "packing" | "delivery">("none");

  // Refund confirmation modal state
  const [refundOpen, setRefundOpen] = useState(false);
  const alreadyRefundedPaise = (order.refunds ?? [])
    .filter((r) => r.status !== "refund_failed")
    .reduce((s, r) => s + r.amount_paise, 0);
  const remainingRefundablePaise = Math.max(0, order.total_paise - alreadyRefundedPaise);
  const [refundRupees, setRefundRupees] = useState(remainingRefundablePaise / 100);
  const [refundReason, setRefundReason] = useState("");
  const [restoreStock, setRestoreStock] = useState(false);
  const [confirmRefundCheck, setConfirmRefundCheck] = useState(false);
  const [refundLoading, setRefundLoading] = useState(false);

  const notify = (type: "ok" | "err", text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 5000);
  };

  const handleStatusTransition = async (nextStatus: OrderStatus) => {
    const res = await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderStatus: nextStatus,
        note: adminNote,
        expectedDeliveryDate: scheduledDate || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Status update failed");
      return;
    }
    setOrder((o) => ({ ...o, order_status: nextStatus }));
    notify("ok", `Order marked ${nextStatus}.`);
    router.refresh();
  };

  const handleAssignStaff = async () => {
    const res = await fetch("/api/admin/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign_order",
        data: {
          orderId: order.id,
          personnelId: selectedStaff || null,
          scheduledDate: scheduledDate || null,
          deliveryNotes: adminNote,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Assignment failed");
      return;
    }
    setOrder((o) => ({
      ...o,
      assigned_personnel_id: selectedStaff || null,
      expected_delivery_date: scheduledDate || null,
    }));
    notify("ok", "Delivery assignment saved.");
  };

  const handleReconcile = async () => {
    const res = await fetch("/api/admin/payments/reconcile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Reconciliation failed");
      return;
    }
    notify("ok", data.status || "Reconciled.");
    router.refresh();
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmRefundCheck) return;
    setRefundLoading(true);
    try {
      const res = await fetch("/api/admin/refunds/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          amountPaise: Math.round(refundRupees * 100),
          reason: refundReason,
          restoreInventory: restoreStock,
          confirmedByAdmin: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Refund failed");
      } else {
        setRefundOpen(false);
        notify("ok", `Refund status: ${data.refund.status}`);
        router.refresh();
      }
    } finally {
      setRefundLoading(false);
    }
  };

  const waUrl = order.customer_phone_snapshot
    ? buildWhatsAppUrl(
        order.customer_phone_snapshot,
        `Namaskar ${order.customer_name_snapshot}, update regarding your VIRAT AATA Order #${order.order_number}.`
      )
    : null;

  return (
    <div className="min-h-screen bg-ivory">
      <div className="print:hidden">
        <AdminSubNav
          session={session}
          supabaseUrl={supabaseUrl}
          supabasePublishableKey={supabasePublishableKey}
        />
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Orders
          </Link>

          <div className="flex flex-wrap gap-2">
            {order.receipt && (
              <a
                href={`/api/receipts/download?order=${encodeURIComponent(order.order_number)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5 text-wheat" />
                Download PDF Receipt
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setSlipMode("packing");
                setTimeout(() => window.print(), 150);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-earth/25 bg-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Packing Slip
            </button>
            <button
              type="button"
              onClick={() => {
                setSlipMode("delivery");
                setTimeout(() => window.print(), 150);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-earth/25 bg-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Delivery Slip
            </button>
            {order.customer_phone_snapshot && (
              <a
                href={`tel:${order.customer_phone_snapshot}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-forest text-forest bg-white px-3.5 py-2 text-xs font-semibold"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Customer
              </a>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-agri text-white px-3.5 py-2 text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Customer
              </a>
            )}
          </div>
        </div>

        {msg && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-semibold border print:hidden ${
              msg.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-forest"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Printable Slip / Summary Header */}
        <div className="rounded-3xl bg-white border border-earth/20 p-6 space-y-5">
          <div className="flex flex-wrap justify-between gap-4 border-b border-earth/15 pb-4">
            <div>
              <p className="text-xs font-bold text-earth uppercase">
                {slipMode === "packing"
                  ? "VIRAT AATA — PACKING SLIP"
                  : slipMode === "delivery"
                    ? "VIRAT AATA — LOCAL DELIVERY SLIP"
                    : "ORDER RECORD"}
              </p>
              <h1 className="font-display text-2xl font-bold text-forest">
                {order.order_number}
              </h1>
              <p className="text-xs text-ink-muted">
                Placed: {formatIstDateTime(order.created_at)} • Payment:{" "}
                <strong>{order.payment_status}</strong> • Order:{" "}
                <strong>{order.order_status}</strong>
              </p>
            </div>
            <div className="text-right text-sm">
              <p className="font-bold text-xl text-forest">{formatINR(order.total_paise)}</p>
              {order.razorpay_payment_id && (
                <p className="text-xs text-ink-muted">Pay ID: {order.razorpay_payment_id}</p>
              )}
              {order.razorpay_order_id && (
                <p className="text-xs text-ink-muted">RZP Order: {order.razorpay_order_id}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-2xl bg-ivory p-4 border border-earth/15 space-y-1">
              <p className="text-xs font-bold text-earth">CUSTOMER &amp; ADDRESS</p>
              <p className="font-bold text-forest">{order.customer_name_snapshot}</p>
              <p className="text-xs">
                Phone: {order.customer_phone_snapshot}
                {order.alternate_phone ? ` / Alt: ${order.alternate_phone}` : ""}
              </p>
              {order.customer_email && <p className="text-xs">Email: {order.customer_email}</p>}
              <p className="text-xs text-charcoal pt-1">
                {order.address_line}, {order.village_or_town_snapshot}, {order.taluka_snapshot},{" "}
                {order.district_snapshot} — PIN {order.pincode_snapshot}
              </p>
              {order.customer_notes && (
                <p className="text-xs text-amber-900 pt-1">
                  <strong>Instructions:</strong> {order.customer_notes}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-ivory p-4 border border-earth/15 space-y-2">
              <p className="text-xs font-bold text-earth">ITEMS</p>
              <ul className="space-y-1.5 text-xs">
                {(order.items ?? []).map((i) => (
                  <li key={i.id} className="flex justify-between">
                    <span>
                      {i.product_name_snapshot} ({i.pack_label_snapshot}) × {i.quantity}
                    </span>
                    <span className="font-bold">{formatINR(i.line_total_paise)}</span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-earth/15 pt-2 text-xs flex justify-between font-bold text-forest">
                <span>Delivery: {formatINR(order.delivery_fee_paise)}</span>
                <span>Total: {formatINR(order.total_paise)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Admin Operations Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:hidden">
          <div className="rounded-2xl bg-white border border-earth/20 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-forest">
              Fulfilment &amp; Internal Rider Assignment
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-earth mb-1">
                  Assign Internal Delivery Staff
                </label>
                <select
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                >
                  <option value="">Unassigned</option>
                  {personnel.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.staff_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">
                  Scheduled Delivery Date
                </label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Internal notes / packing note..."
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-xs"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAssignStaff}
                className="rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Save Rider &amp; Schedule
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("PREPARING")}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Mark Preparing
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("PACKED")}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Mark Packed
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("OUT_FOR_DELIVERY")}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Out for Delivery
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("DELIVERED")}
                className="rounded-xl bg-emerald-700 text-white px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Mark Delivered
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("DELIVERY_FAILED")}
                className="rounded-xl bg-amber-100 text-amber-950 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Record Failed Delivery
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("RESCHEDULED")}
                className="rounded-xl bg-amber-50 text-amber-900 border border-amber-200 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Reschedule
              </button>
              <button
                type="button"
                onClick={() => handleStatusTransition("CANCELLED")}
                className="rounded-xl bg-red-50 text-red-800 border border-red-200 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel Order
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-earth/20 p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-forest">
              Gateway Reconciliation, Refunds &amp; Timeline
            </h2>

            <div className="flex flex-wrap gap-2">
              {order.razorpay_order_id && (
                <button
                  type="button"
                  onClick={handleReconcile}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-forest text-forest px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Status from Razorpay
                </button>
              )}
              {order.razorpay_payment_id && remainingRefundablePaise > 0 && (
                <button
                  type="button"
                  onClick={() => setRefundOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Initiate Refund ({formatINR(remainingRefundablePaise)} refundable)
                </button>
              )}
            </div>

            {order.refunds && order.refunds.length > 0 && (
              <div className="rounded-xl bg-purple-50 border border-purple-200 p-3 text-xs space-y-1">
                <p className="font-bold text-purple-950">Refund History</p>
                {order.refunds.map((rf) => (
                  <p key={rf.id}>
                    {rf.razorpay_refund_id || rf.id} — {formatINR(rf.amount_paise)} ({rf.status}) •{" "}
                    {rf.reason}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-1.5 text-xs max-h-56 overflow-y-auto">
              {(order.history ?? []).map((h) => (
                <div key={h.id} className="border-l-2 border-forest/40 pl-3 py-0.5">
                  <p className="font-bold text-charcoal">
                    {h.title}{" "}
                    <span className="font-normal text-ink-muted">
                      ({formatIstDateTime(h.created_at)})
                    </span>
                  </p>
                  {h.note && <p className="text-ink-muted">{h.note}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Refund Confirmation Modal */}
      {refundOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Razorpay Refund"
        >
          <form
            onSubmit={handleSubmitRefund}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-earth/20 text-sm"
          >
            <h2 className="font-display text-xl font-bold text-red-800">
              Confirm Razorpay Refund
            </h2>

            <div className="rounded-xl bg-ivory p-3.5 space-y-1 text-xs border border-earth/15">
              <p>
                <strong>Order ID:</strong> {order.order_number}
              </p>
              <p>
                <strong>Original Payment Amount:</strong> {formatINR(order.total_paise)}
              </p>
              <p>
                <strong>Previously Refunded:</strong> {formatINR(alreadyRefundedPaise)}
              </p>
              <p>
                <strong>Remaining Refundable:</strong> {formatINR(remainingRefundablePaise)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-earth mb-1">
                Proposed Refund Amount (INR)
              </label>
              <input
                type="number"
                required
                min={1}
                max={remainingRefundablePaise / 100}
                step="0.01"
                value={refundRupees}
                onChange={(e) => setRefundRupees(Number(e.target.value))}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-earth mb-1">
                Cancellation / Refund Reason *
              </label>
              <textarea
                required
                minLength={4}
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
            </div>

            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={restoreStock}
                onChange={(e) => setRestoreStock(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Restore stock quantities back into inventory (check ONLY if packs are
                physically undamaged and verified returned)
              </span>
            </label>

            <label className="flex items-start gap-2 text-xs font-semibold text-red-900 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={confirmRefundCheck}
                onChange={(e) => setConfirmRefundCheck(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I confirm issuing this Razorpay refund of ₹{refundRupees} for{" "}
                {order.order_number}.
              </span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundOpen(false)}
                className="flex-1 rounded-xl border border-earth/25 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={refundLoading || !confirmRefundCheck}
                className="flex-1 rounded-xl bg-red-700 text-white py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {refundLoading ? "Processing..." : "Process Refund"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
