"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  MessageCircle,
  Printer,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category } from "@/lib/data/types";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import { formatINR } from "@/lib/utils/format";

interface SecureOrderPayload {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  razorpayPaymentId: string | null;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  expectedDeliveryDate: string | null;
  createdAt: string;
  customerName: string;
  addressSummary: string;
  items: Array<{
    id: string;
    name: string;
    packLabel: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  deliveryStatus: string;
  receiptAvailable: boolean;
  receiptToken?: string;
  supportWhatsapp: string;
}

export function OrderResultClient({
  mode,
  orderNumber,
  trackingToken,
  receiptToken,
  failureReason,
  announcementText,
  categories,
  isDemoMode,
}: {
  mode: "success" | "pending" | "failed";
  orderNumber: string;
  trackingToken: string;
  receiptToken?: string;
  failureReason?: string;
  announcementText: string;
  categories: Category[];
  isDemoMode: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { settings } = useStore();
  const router = useRouter();
  const [data, setData] = useState<SecureOrderPayload | null>(null);
  const [loading, setLoading] = useState(Boolean(orderNumber && trackingToken));
  const [pollCount, setPollCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchStatus = async (refreshFlag = false) => {
    if (!orderNumber || !trackingToken) return;
    try {
      const res = await fetch(
        `/api/orders/secure-status?order=${encodeURIComponent(
          orderNumber
        )}&token=${encodeURIComponent(trackingToken)}${refreshFlag ? "&refresh=1" : ""}`
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMsg(body.error || "Unable to verify order details.");
      } else {
        setData(body as SecureOrderPayload);
        if (mode === "pending" && body.paymentStatus === "PAID") {
          router.replace(
            `/order/success?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(
              trackingToken
            )}&rtoken=${encodeURIComponent(body.receiptToken || receiptToken || "")}`
          );
        } else if (mode === "pending" && body.paymentStatus === "FAILED") {
          router.replace(
            `/order/failed?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(
              trackingToken
            )}`
          );
        }
      }
    } catch {
      setErrorMsg("Network error checking status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus(false);
  }, [orderNumber, trackingToken]);

  // Automatic limited polling on pending page (max 5 attempts)
  useEffect(() => {
    if (mode !== "pending" || pollCount >= 5) return;
    const t = setTimeout(() => {
      setPollCount((c) => c + 1);
      fetchStatus(true);
    }, 3500);
    return () => clearTimeout(t);
  }, [mode, pollCount]);

  const effectiveReceiptToken = receiptToken || data?.receiptToken || "";
  const receiptUrl =
    data?.receiptAvailable && effectiveReceiptToken
      ? `/api/receipts/download?order=${encodeURIComponent(
          data.orderNumber
        )}&token=${encodeURIComponent(effectiveReceiptToken)}`
      : null;

  const trackUrl =
    orderNumber && trackingToken
      ? `/track-order?order=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(
          trackingToken
        )}`
      : "/track-order";

  const waSupport = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Namaskar VIRAT AATA, enquiry regarding Order #${orderNumber || "N/A"}.`
      )
    : null;

  const showVerifiedSuccess =
    mode === "success" && data && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(data.paymentStatus);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        {loading && (
          <div className="rounded-3xl bg-white border border-earth/20 p-10 text-center text-sm text-ink-muted">
            Verifying payment status with VIRAT AATA server...
          </div>
        )}

        {!loading && errorMsg && (
          <div className="rounded-3xl bg-white border border-red-200 p-8 text-center space-y-4">
            <XCircle className="w-12 h-12 text-red-700 mx-auto" />
            <h1 className="font-display text-2xl font-bold text-charcoal">
              Order Verification Issue
            </h1>
            <p className="text-sm text-ink-muted">{errorMsg}</p>
            <Link
              href="/track-order"
              className="inline-flex rounded-full bg-forest text-ivory px-6 py-2.5 text-sm font-semibold"
            >
              Track Order
            </Link>
          </div>
        )}

        {/* SUCCESS VIEW (Only shown after backend confirmation of PAID status) */}
        {!loading && !errorMsg && showVerifiedSuccess && data && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-white border border-earth/20 p-6 sm:p-8 space-y-6 shadow-xs"
          >
            <div className="text-center space-y-2 pb-6 border-b border-earth/15">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-forest flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-emerald-700" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
                Thank you for your order!
              </h1>
              <p className="text-sm sm:text-base font-medium text-charcoal">
                Your payment has been received successfully.
              </p>
              <p className="text-xs sm:text-sm text-ink-muted">
                Your order is confirmed and will be prepared by our VIRAT AATA team.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm bg-ivory p-4 rounded-2xl border border-earth/15">
              <div>
                <p className="text-ink-muted">Order ID</p>
                <p className="font-bold text-forest">{data.orderNumber}</p>
              </div>
              <div>
                <p className="text-ink-muted">Razorpay Payment ID</p>
                <p className="font-bold text-charcoal break-all">
                  {data.razorpayPaymentId || "Verified"}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Payment Method &amp; Amount</p>
                <p className="font-bold text-forest">
                  {data.paymentMethod} • {formatINR(data.totalPaise)}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Order Status</p>
                <p className="font-bold text-agri">{data.orderStatus}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div className="rounded-2xl border border-earth/15 p-4 space-y-2">
                <h2 className="font-display font-bold text-forest flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" />
                  Delivery Details
                </h2>
                <p className="font-semibold text-charcoal">{data.customerName}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{data.addressSummary}</p>
                <p className="text-xs">
                  <strong>Delivery Fee:</strong>{" "}
                  {data.deliveryFeePaise === 0 ? "Free" : formatINR(data.deliveryFeePaise)}
                </p>
                {data.expectedDeliveryDate && (
                  <p className="text-xs text-forest font-semibold">
                    Expected Delivery Date: {data.expectedDeliveryDate}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-earth/15 p-4 space-y-2">
                <h2 className="font-display font-bold text-forest">
                  Products Ordered ({data.items.reduce((s, i) => s + i.quantity, 0)} packs)
                </h2>
                <ul className="space-y-1.5 text-xs">
                  {data.items.map((i) => (
                    <li key={i.id} className="flex justify-between">
                      <span>
                        {i.name} ({i.packLabel}) × {i.quantity}
                      </span>
                      <span className="font-bold">{formatINR(i.lineTotalPaise)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {receiptUrl && (
                <a
                  href={receiptUrl}
                  className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-5 py-3 text-sm font-semibold hover:bg-forest-deep"
                >
                  <Download className="w-4 h-4 text-wheat" />
                  Download Receipt (PDF)
                </a>
              )}
              <Link
                href={trackUrl}
                className="inline-flex items-center gap-2 rounded-xl border border-forest text-forest px-5 py-3 text-sm font-semibold hover:bg-ivory"
              >
                Track Order
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-earth/25 px-4 py-3 text-sm font-semibold text-charcoal hover:bg-ivory cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
              {waSupport && (
                <a
                  href={waSupport}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-agri text-white px-4 py-3 text-sm font-semibold"
                >
                  <MessageCircle className="w-4 h-4" />
                  Contact on WhatsApp
                </a>
              )}
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-earth hover:underline"
              >
                Continue Shopping
              </Link>
            </div>
          </motion.div>
        )}

        {/* PENDING VIEW (Shown on /order/pending OR if /order/success wasn't PAID yet) */}
        {!loading && !errorMsg && (mode === "pending" || (mode === "success" && data && !showVerifiedSuccess)) && (
          <div className="rounded-3xl bg-white border border-amber-200 p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-charcoal">
              We are confirming your payment. Please do not pay again.
            </h1>
            <p className="text-sm text-ink-muted max-w-lg mx-auto">
              {orderNumber ? `Order ${orderNumber}: ` : ""}
              Razorpay is finalizing your bank/UPI confirmation. This page checks status
              automatically ({pollCount}/5 checks).
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fetchStatus(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Check Payment Status Now
              </button>
              <Link
                href={trackUrl}
                className="inline-flex items-center gap-2 rounded-xl border border-earth/25 px-5 py-2.5 text-sm font-semibold"
              >
                Open Order Tracker
              </Link>
            </div>
          </div>
        )}

        {/* FAILED VIEW */}
        {!loading && mode === "failed" && (
          <div className="rounded-3xl bg-white border border-red-200 p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-charcoal">
              Payment Not Completed
            </h1>
            <p className="text-sm text-ink-muted max-w-lg mx-auto">
              {failureReason ||
                "Your payment could not be verified or was cancelled before capture. No order was confirmed."}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/checkout"
                className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-6 py-3 text-sm font-semibold"
              >
                Retry Payment
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-earth/25 px-5 py-3 text-sm font-semibold"
              >
                Contact Support
              </Link>
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
