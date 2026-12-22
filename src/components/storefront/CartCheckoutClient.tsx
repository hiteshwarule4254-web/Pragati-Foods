"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { DeliveryCheckerWidget } from "@/components/storefront/DeliveryCheckerWidget";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category, CustomerType, PaymentMethod } from "@/lib/data/types";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import { formatINR, pickLocalized } from "@/lib/utils/format";

export function CartCheckoutClient({
  announcementText,
  categories,
  isDemoMode,
}: {
  announcementText: string;
  categories: Category[];
  isDemoMode: boolean;
}) {
  const {
    language,
    dict,
    cart,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartSubtotalPaise,
    selectedArea,
    settings,
  } = useStore();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("household");
  const [addressLine, setAddressLine] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    settings.cod_enabled ? "cod" : settings.pickup_enabled ? "pickup" : "pending"
  );
  const [customerNotes, setCustomerNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string;
    whatsappMessage: string;
    whatsappNumber: string;
    totalPaise: number;
  } | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const canDeliver =
    selectedArea &&
    !selectedArea.is_suspended &&
    selectedArea.service_status !== "unavailable";
  const canPickup =
    Boolean(selectedArea?.pickup_available) && settings.pickup_enabled;
  const isAreaEligible = Boolean(
    selectedArea && (canDeliver || (paymentMethod === "pickup" && canPickup))
  );

  const deliveryFeePaise = useMemo(() => {
    if (!selectedArea) return 0;
    if (paymentMethod === "pickup") return 0;
    if (
      selectedArea.free_delivery_threshold_paise !== null &&
      cartSubtotalPaise >= selectedArea.free_delivery_threshold_paise
    ) {
      return 0;
    }
    return selectedArea.delivery_fee_paise;
  }, [selectedArea, paymentMethod, cartSubtotalPaise]);

  const minOrderMissing = Boolean(
    selectedArea &&
      paymentMethod !== "pickup" &&
      selectedArea.min_order_paise > 0 &&
      cartSubtotalPaise < selectedArea.min_order_paise
  );

  const grandTotalPaise = cartSubtotalPaise + deliveryFeePaise;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArea || !isAreaEligible) {
      setSubmitError("Please verify a serviceable local PIN code and area first.");
      return;
    }
    if (minOrderMissing) {
      setSubmitError(dict.cart.minOrderWarning);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          district: selectedArea.district,
          taluka: selectedArea.taluka,
          villageOrTown: selectedArea.village_or_town,
          pincode: selectedArea.pincode,
          addressLine,
          customerType,
          preferredLanguage: language,
          orderChannel: "whatsapp",
          paymentMethod,
          customerNotes,
          websiteHoneypot: honeypot,
          items: cart.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Unable to submit order enquiry.");
      } else {
        setCreatedOrder({
          orderNumber: data.orderNumber,
          whatsappMessage: data.whatsappMessage,
          whatsappNumber: data.whatsappNumber || settings.whatsapp_number,
          totalPaise: data.totalPaise,
        });
        clearCart();
      }
    } catch {
      setSubmitError("Network error submitting order enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = createdOrder
    ? buildWhatsAppUrl(createdOrder.whatsappNumber, createdOrder.whatsappMessage)
    : null;

  const copyMessage = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.whatsappMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest mb-6">
          {dict.cart.title}
        </h1>

        {cart.length === 0 && !createdOrder ? (
          <div className="rounded-3xl bg-white border border-earth/20 p-10 text-center max-w-xl mx-auto space-y-4">
            <ShoppingBag className="w-12 h-12 text-earth/50 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-forest">
              {dict.cart.emptyTitle}
            </h2>
            <p className="text-sm text-ink-muted">{dict.cart.emptyBody}</p>
            <Link
              href="/products"
              className="inline-flex items-center justify-center rounded-full bg-forest text-ivory px-6 py-3 text-sm font-semibold hover:bg-forest-deep"
            >
              {dict.cart.browseProducts}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Cart Items + Delivery PIN Checker */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                {cart.map((item) => {
                  const name = pickLocalized(language, {
                    en: item.name_en,
                    mr: item.name_mr,
                    hi: item.name_hi,
                  });
                  const pack = pickLocalized(language, {
                    en: item.pack_label_en,
                    mr: item.pack_label_mr,
                    hi: item.pack_label_hi,
                  });
                  return (
                    <div
                      key={item.variantId}
                      className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-white border border-earth/15 p-4"
                    >
                      <img
                        src={item.image_url || "/illustrations/pouch-wheat.svg"}
                        alt={name}
                        className="w-20 h-20 rounded-xl object-contain bg-ivory p-1 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="font-display font-bold text-base text-forest hover:underline"
                        >
                          {name}
                        </Link>
                        <p className="text-xs text-earth font-medium mt-0.5">
                          {pack} • {formatINR(item.selling_price_paise)} each
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="inline-flex items-center rounded-xl border border-earth/25 bg-ivory">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-2 hover:text-forest cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-sm font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="p-2 hover:text-forest cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="font-bold text-forest min-w-20 text-right">
                          {formatINR(item.selling_price_paise * item.quantity)}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          aria-label={dict.cart.removeItem}
                          className="text-ink-muted hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-forest">
                  <p className="font-bold">Prefer UPI / Card / NetBanking Online Checkout?</p>
                  <p className="text-ink-muted">
                    Pay online via Razorpay and receive an instant downloadable PDF receipt.
                  </p>
                </div>
                <Link
                  href="/checkout"
                  className="shrink-0 inline-flex items-center justify-center rounded-xl bg-forest text-ivory px-4 py-2.5 text-xs sm:text-sm font-bold hover:bg-forest-deep"
                >
                  Proceed to Razorpay Checkout
                </Link>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-xl font-bold text-forest">
                  1. {dict.sections.deliveryTitle}
                </h2>
                <DeliveryCheckerWidget />
              </div>
            </div>

            {/* Right: Customer Details + Order Totals + WhatsApp Enquiry Submit */}
            <form
              onSubmit={handleSubmitOrder}
              className="lg:col-span-5 rounded-3xl bg-white border border-earth/20 p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <h2 className="font-display text-xl font-bold text-forest">
                2. {dict.cart.submitOrderEnquiry}
              </h2>

              <div className="rounded-2xl bg-ivory p-4 space-y-2 text-sm border border-earth/15">
                <div className="flex justify-between">
                  <span className="text-ink-muted">{dict.cart.subtotal}</span>
                  <span className="font-semibold">{formatINR(cartSubtotalPaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">{dict.cart.deliveryCharge}</span>
                  <span className="font-semibold">
                    {selectedArea
                      ? deliveryFeePaise === 0
                        ? dict.deliveryChecker.freeLabel
                        : formatINR(deliveryFeePaise)
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-forest pt-2 border-t border-earth/15">
                  <span>{dict.cart.estimatedTotal}</span>
                  <span>{formatINR(grandTotalPaise)}</span>
                </div>
                {selectedArea && (
                  <p className="text-xs text-agri pt-1">
                    {selectedArea.village_or_town}, {selectedArea.taluka} ({selectedArea.pincode})
                  </p>
                )}
              </div>

              {minOrderMissing && selectedArea && (
                <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  {dict.cart.minOrderWarning} ({formatINR(selectedArea.min_order_paise)})
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.customerName} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    {dict.cart.customerPhone} *
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    maxLength={10}
                    placeholder="98XXXXXXXX"
                    value={customerPhone}
                    onChange={(e) =>
                      setCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    {dict.cart.customerType}
                  </label>
                  <select
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                  >
                    <option value="household">{dict.cart.customerTypes.household}</option>
                    <option value="retailer">{dict.cart.customerTypes.retailer}</option>
                    <option value="hotel_restaurant">
                      {dict.cart.customerTypes.hotel_restaurant}
                    </option>
                    <option value="other">{dict.cart.customerTypes.other}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.addressLine}
                </label>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-earth mb-1.5">
                  {dict.cart.paymentMethod}
                </label>
                <div className="space-y-2 text-sm">
                  {settings.cod_enabled && (
                    <label className="flex items-center gap-2 rounded-xl border border-earth/20 bg-ivory px-3 py-2 cursor-pointer">
                      <input
                        type="radio"
                        name="payMethod"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                      />
                      <span>{dict.cart.paymentOptions.cod}</span>
                    </label>
                  )}
                  {settings.verified_upi_id.trim() !== "" && (
                    <label className="flex items-center gap-2 rounded-xl border border-earth/20 bg-ivory px-3 py-2 cursor-pointer">
                      <input
                        type="radio"
                        name="payMethod"
                        checked={paymentMethod === "upi_verified"}
                        onChange={() => setPaymentMethod("upi_verified")}
                      />
                      <span>
                        {dict.cart.paymentOptions.upi_verified} ({settings.verified_upi_id})
                      </span>
                    </label>
                  )}
                  {canPickup && (
                    <label className="flex items-center gap-2 rounded-xl border border-earth/20 bg-ivory px-3 py-2 cursor-pointer">
                      <input
                        type="radio"
                        name="payMethod"
                        checked={paymentMethod === "pickup"}
                        onChange={() => setPaymentMethod("pickup")}
                      />
                      <span>{dict.cart.paymentOptions.pickup}</span>
                    </label>
                  )}
                </div>
                {paymentMethod === "upi_verified" && (
                  <p className="text-[11px] text-earth mt-1.5">{dict.cart.upiDisclaimer}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.notesLabel}
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>

              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {submitError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !isAreaEligible || minOrderMissing || cart.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory py-3.5 px-5 text-sm font-semibold hover:bg-forest-deep disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-wheat" />
                {submitting ? "Recording Enquiry..." : dict.cart.submitOrderEnquiry}
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Review WhatsApp Message Modal */}
      {createdOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={dict.cart.reviewModalTitle}
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-earth/20 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-forest">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                <h2 className="font-display text-xl font-bold">
                  {dict.cart.reviewModalTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCreatedOrder(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-ivory cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-1">
              <p className="font-bold">
                {dict.cart.orderRefLabel}: {createdOrder.orderNumber}
              </p>
              <p>{dict.cart.reviewModalNotice}</p>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm bg-ivory border border-earth/20 rounded-2xl p-4 max-h-64 overflow-y-auto text-charcoal">
              {createdOrder.whatsappMessage}
            </pre>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={copyMessage}
                className="inline-flex items-center gap-1.5 rounded-xl border border-earth/25 px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-ivory cursor-pointer"
              >
                {copiedMsg ? <Check className="w-4 h-4 text-forest" /> : <Copy className="w-4 h-4" />}
                {copiedMsg ? "Copied" : "Copy Message"}
              </button>

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold hover:bg-forest-deep"
                >
                  <MessageCircle className="w-4 h-4 text-wheat" />
                  {dict.cart.openWhatsappBtn}
                </a>
              ) : (
                <p className="text-xs text-earth flex-1 self-center">
                  {dict.cart.whatsappUnconfiguredNote}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
