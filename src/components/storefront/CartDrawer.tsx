"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatINR, pickLocalized } from "@/lib/utils/format";

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateQuantity,
    removeFromCart,
    cartSubtotalPaise,
    selectedArea,
    language,
    dict,
  } = useStore();

  if (!cartOpen) return null;

  const estimatedDeliveryPaise = selectedArea
    ? selectedArea.free_delivery_threshold_paise !== null &&
      cartSubtotalPaise >= selectedArea.free_delivery_threshold_paise
      ? 0
      : selectedArea.delivery_fee_paise
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={dict.cart.title}
    >
      <div
        className="fixed inset-0 bg-charcoal/50 backdrop-blur-xs"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-ivory h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-earth/15">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-forest" />
            <h2 className="font-display text-lg font-bold text-forest">
              {dict.cart.title} ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg hover:bg-ivory text-charcoal cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-2xl bg-white border border-earth/15">
              <ShoppingBag className="w-10 h-10 text-earth/50 mx-auto mb-3" />
              <p className="font-semibold text-charcoal">{dict.cart.emptyTitle}</p>
              <p className="text-sm text-ink-muted mt-1">{dict.cart.emptyBody}</p>
              <Link
                href="/products"
                onClick={() => setCartOpen(false)}
                className="inline-flex items-center gap-2 mt-5 rounded-full bg-forest text-ivory px-5 py-2.5 text-sm font-semibold hover:bg-forest-deep"
              >
                {dict.cart.browseProducts}
              </Link>
            </div>
          ) : (
            cart.map((item) => {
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
                  className="flex gap-3.5 rounded-2xl bg-white p-3.5 border border-earth/15 shadow-2xs"
                >
                  <img
                    src={item.image_url || "/illustrations/pouch-wheat.svg"}
                    alt={name}
                    className="w-16 h-20 rounded-xl object-contain bg-ivory p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/products/${item.productSlug}`}
                          onClick={() => setCartOpen(false)}
                          className="font-semibold text-sm text-charcoal hover:text-forest line-clamp-2"
                        >
                          {name}
                        </Link>
                        <p className="text-xs text-earth font-medium mt-0.5">{pack}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label={`${dict.cart.removeItem} ${name}`}
                        className="text-ink-muted hover:text-red-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center rounded-full border border-earth/25 bg-ivory">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 hover:text-forest cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 hover:text-forest cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-bold text-sm text-forest">
                        {formatINR(item.selling_price_paise * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-earth/15 bg-white p-5 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-ink-muted">{dict.cart.subtotal}</span>
              <span className="font-semibold">{formatINR(cartSubtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-ink-muted">{dict.cart.deliveryCharge}</span>
              <span className="font-medium text-charcoal">
                {selectedArea
                  ? estimatedDeliveryPaise === 0
                    ? dict.deliveryChecker.freeLabel
                    : formatINR(estimatedDeliveryPaise)
                  : "PIN check on checkout"}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-forest pt-2 border-t border-earth/10">
              <span>{dict.cart.estimatedTotal}</span>
              <span>{formatINR(cartSubtotalPaise + estimatedDeliveryPaise)}</span>
            </div>
            <div className="space-y-2 pt-1">
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory py-3 px-4 text-sm font-bold hover:bg-forest-deep transition-colors"
              >
                Pay Securely (Razorpay)
                <ArrowRight className="w-4 h-4 text-wheat" />
              </Link>
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-forest/30 bg-ivory text-forest py-2.5 px-4 text-xs font-semibold hover:bg-ivory-muted transition-colors"
              >
                {dict.cart.submitOrderEnquiry}
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
