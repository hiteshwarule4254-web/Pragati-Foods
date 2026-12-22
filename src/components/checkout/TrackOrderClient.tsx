"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  MessageCircle,
  PackageCheck,
  Search,
  Truck,
  AlertTriangle,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category } from "@/lib/data/types";
import { formatIstDateTime } from "@/lib/notifications/service";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import { formatINR } from "@/lib/utils/format";

interface TrackingData {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  deliveryStatus: string;
  deliveryFailureReason: string;
  expectedDeliveryDate: string | null;
  totalPaise: number;
  addressSummary: string;
  items: Array<{ id: string; name: string; packLabel: string; quantity: number }>;
  history: Array<{ id: string; status: string; title: string; note: string; created_at: string }>;
  receiptAvailable: boolean;
  receiptToken?: string;
}

const STEPS = [
  { key: "CONFIRMED", label: "Order Confirmed" },
  { key: "PAID", label: "Payment Received" },
  { key: "PREPARING", label: "Preparing Your Order" },
  { key: "PACKED", label: "Packed" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
];

export function TrackOrderClient({
  initialOrder,
  initialToken,
  announcementText,
  categories,
  isDemoMode,
}: {
  initialOrder: string;
  initialToken: string;
  announcementText: string;
  categories: Category[];
  isDemoMode: boolean;
}) {
  const { settings } = useStore();
  const [orderInput, setOrderInput] = useState(initialOrder);
  const [phoneInput, setPhoneInput] = useState("");
  const [token] = useState(initialToken);
  const [loading, setLoading] = useState(Boolean(initialOrder && initialToken));
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<TrackingData | null>(null);

  const lookup = async (ord: string, tok: string, phone: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ order: ord.trim() });
      if (tok) qs.set("token", tok);
      if (phone) qs.set("phone", phone.trim());
      const res = await fetch(`/api/orders/secure-status?${qs.toString()}`);
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Order not found or verification mismatch.");
        setTracking(null);
      } else {
        setTracking(body as TrackingData);
      }
    } catch {
      setError("Network error retrieving order tracking.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder && initialToken) {
      lookup(initialOrder, initialToken, "");
    }
  }, [initialOrder, initialToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookup(orderInput, "", phoneInput);
  };

  const progressIndex = (() => {
    if (!tracking) return -1;
    const st = tracking.orderStatus.toUpperCase();
    if (st === "DELIVERED") return 5;
    if (st === "OUT_FOR_DELIVERY") return 4;
    if (st === "PACKED" || st === "READY_FOR_DELIVERY") return 3;
    if (st === "PREPARING" || st === "PROCESSING") return 2;
    if (tracking.paymentStatus === "PAID") return 1;
    if (st === "CONFIRMED") return 0;
    return -1;
  })();

  const isAlertState =
    tracking &&
    ["CANCELLED", "RETURNED", "DELIVERY_FAILED", "RESCHEDULED", "AWAITING_PAYMENT"].includes(
      tracking.orderStatus.toUpperCase()
    );

  const waUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Namaskar VIRAT AATA, I am checking delivery status for Order ${
          tracking?.orderNumber || orderInput
        }.`
      )
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold text-forest">
            Track Your VIRAT AATA Order
          </h1>
          <p className="text-sm text-ink-muted">
            Enter your Order ID and the 10-digit mobile number used at checkout (or open your
            personal tracking link from your email/confirmation page).
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white border border-earth/20 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-earth mb-1">Order ID</label>
            <input
              type="text"
              required
              placeholder="e.g. VA-2026-000001"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-earth mb-1">
              Registered Mobile Number
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="10-digit mobile"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            <Search className="w-4 h-4 text-wheat" />
            {loading ? "Checking..." : "Track Order"}
          </button>
        </form>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {tracking && (
          <div className="rounded-3xl bg-white border border-earth/20 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-earth/15">
              <div>
                <p className="text-xs text-ink-muted">Order Number</p>
                <h2 className="font-display text-2xl font-bold text-forest">
                  {tracking.orderNumber}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Payment: <strong>{tracking.paymentStatus}</strong> • Total:{" "}
                  <strong>{formatINR(tracking.totalPaise)}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {tracking.receiptAvailable && tracking.receiptToken && (
                  <a
                    href={`/api/receipts/download?order=${encodeURIComponent(
                      tracking.orderNumber
                    )}&token=${encodeURIComponent(tracking.receiptToken)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 text-wheat" />
                    PDF Receipt
                  </a>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest text-forest px-4 py-2 text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Delivery Enquiry
                  </a>
                )}
              </div>
            </div>

            {isAlertState && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-2.5 text-sm text-amber-950">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Current Status: {tracking.orderStatus.replace(/_/g, " ")} (
                    {tracking.deliveryStatus})
                  </p>
                  {tracking.deliveryFailureReason && (
                    <p className="text-xs mt-1">Note: {tracking.deliveryFailureReason}</p>
                  )}
                </div>
              </div>
            )}

            {/* 6-Step Progress Timeline */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {STEPS.map((step, idx) => {
                const done = progressIndex >= idx;
                return (
                  <div
                    key={step.key}
                    className={`rounded-2xl p-3 border text-center space-y-1.5 ${
                      done
                        ? "bg-emerald-50 border-emerald-300 text-forest"
                        : "bg-ivory border-earth/15 text-ink-muted"
                    }`}
                  >
                    <div className="mx-auto w-7 h-7 rounded-full flex items-center justify-center bg-white border border-current">
                      {idx === 4 ? (
                        <Truck className="w-3.5 h-3.5" />
                      ) : idx === 3 ? (
                        <PackageCheck className="w-3.5 h-3.5" />
                      ) : done ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <p className="text-[11px] font-bold leading-tight">{step.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl bg-ivory p-4 space-y-1.5 border border-earth/15">
                <p className="font-bold text-forest text-sm">Delivery Address</p>
                <p className="text-charcoal">{tracking.addressSummary}</p>
                {tracking.expectedDeliveryDate && (
                  <p className="text-forest font-semibold pt-1">
                    Scheduled Delivery: {tracking.expectedDeliveryDate}
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-ivory p-4 space-y-1.5 border border-earth/15">
                <p className="font-bold text-forest text-sm">Activity Timeline (IST)</p>
                <ul className="space-y-1.5">
                  {tracking.history.map((h) => (
                    <li key={h.id} className="border-l-2 border-forest/40 pl-2.5">
                      <span className="font-bold text-charcoal">{h.title}</span>{" "}
                      <span className="text-ink-muted">({formatIstDateTime(h.created_at)})</span>
                      {h.note && <p className="text-ink-muted">{h.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
