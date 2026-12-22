"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import type { ProductWithDetails } from "@/lib/data/types";
import {
  formatINR,
  formatPricePerKg,
  pickLocalized,
} from "@/lib/utils/format";

export function ProductCard({ product }: { product: ProductWithDetails }) {
  const { language, addToCart } = useStore();
  const activeVariants = product.variants.filter((v) => v.is_active);
  const defaultIdx = Math.max(
    0,
    activeVariants.findIndex((v) => v.is_default)
  );
  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);

  const variant = activeVariants[selectedIdx] ?? activeVariants[0];
  if (!variant) return null;

  const availableStock = Math.max(0, variant.stock_qty - variant.reserved_qty);
  const isOutOfStock = availableStock <= 0;

  const name = pickLocalized(language, {
    en: product.name_en,
    mr: product.name_mr,
    hi: product.name_hi,
  });
  const shortDesc = pickLocalized(language, {
    en: product.short_desc_en,
    mr: product.short_desc_mr,
    hi: product.short_desc_hi,
  });
  const packLabel = pickLocalized(language, {
    en: variant.pack_label_en,
    mr: variant.pack_label_mr,
    hi: variant.pack_label_hi,
  });

  const primaryImage =
    variant.image_url ||
    product.images[0]?.image_url ||
    "/images/brand/13-pouch-wheat-cream.jpg";
  const secondaryImage =
    product.images.find((i) => i.image_url !== primaryImage)?.image_url ||
    "/images/brand/04-flour-wooden-bowl.jpg";

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    addToCart({
      productId: product.id,
      productSlug: product.slug,
      variantId: variant.id,
      sku: variant.sku,
      name_en: product.name_en,
      name_mr: product.name_mr,
      name_hi: product.name_hi,
      pack_label_en: variant.pack_label_en,
      pack_label_mr: variant.pack_label_mr,
      pack_label_hi: variant.pack_label_hi,
      weight_grams: variant.weight_grams,
      selling_price_paise: variant.selling_price_paise,
      mrp_paise: variant.mrp_paise,
      quantity: 1,
      image_url: primaryImage,
      available_stock: availableStock,
    });
  };

  return (
    <article className="group flex flex-col bg-[#F2EBDD]/45 hover:bg-white rounded-[28px] overflow-hidden border border-[#59402D]/10 hover:border-[#C89B4B]/40 transition-all duration-300 shadow-[0_6px_28px_-14px_rgba(16,42,32,0.12)]">
      {/* Studio Photography with Secondary Texture Reveal */}
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/5] w-full overflow-hidden bg-[#EDE5D6] block"
      >
        <img
          src={primaryImage}
          alt={name}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover transition-all duration-700 group-hover:scale-105 group-hover:opacity-0"
        />
        <img
          src={secondaryImage}
          alt={`${name} grain texture`}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover opacity-0 scale-105 transition-all duration-700 group-hover:opacity-100 group-hover:scale-100"
        />
        {isOutOfStock && (
          <span className="absolute top-3 left-3 rounded-full bg-[#242621]/90 text-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
            Out of Stock
          </span>
        )}
        {variant.discount_label && !isOutOfStock && (
          <span className="absolute top-3 left-3 rounded-full bg-[#A74D32] text-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
            {variant.discount_label}
          </span>
        )}
      </Link>

      {/* Editorial Product Copy & Controls */}
      <div className="p-5 flex-1 flex flex-col gap-3">
        <div className="space-y-1">
          <Link href={`/products/${product.slug}`}>
            <h3 className="font-display text-xl font-bold text-[#102A20] leading-snug group-hover:text-[#173F2B] line-clamp-2">
              {name}
            </h3>
          </Link>
          <p className="text-xs text-[#59402D] line-clamp-2">{shortDesc}</p>
        </div>

        {/* Tappable Pack Size Selector */}
        {activeVariants.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {activeVariants.map((v, idx) => {
              const label = pickLocalized(language, {
                en: v.pack_label_en,
                mr: v.pack_label_mr,
                hi: v.pack_label_hi,
              });
              const active = idx === selectedIdx;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#173F2B] text-[#FAF7EF]"
                      : "bg-white border border-[#59402D]/20 text-[#242621] hover:border-[#173F2B]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-[#59402D]/10 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl font-bold text-[#102A20]">
                {formatINR(variant.selling_price_paise)}
              </span>
              {variant.mrp_paise > variant.selling_price_paise && (
                <span className="text-xs text-[#59402D]/70 line-through">
                  {formatINR(variant.mrp_paise)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#697451] font-semibold">
              {formatPricePerKg(variant.selling_price_paise, variant.weight_grams)} • {packLabel}
            </p>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#173F2B] text-[#FAF7EF] px-4 py-2.5 text-xs font-bold hover:bg-[#102A20] disabled:opacity-40 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}
