"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Box,
  Check,
  Info,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ZoomIn,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { DeliveryCheckerWidget } from "@/components/storefront/DeliveryCheckerWidget";
import { ProductCard } from "@/components/storefront/ProductCard";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category, CustomerReview, ProductWithDetails } from "@/lib/data/types";
import { buildWhatsAppOrderMessage, buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import {
  availableVariantStock,
  formatINR,
  formatPricePerKg,
  pickLocalized,
} from "@/lib/utils/format";

const LazyConceptPouch3D = dynamic(
  () => import("@/components/product/ConceptPouch3D"),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 rounded-2xl bg-ivory-muted border border-earth/15 flex items-center justify-center text-sm text-earth">
        Loading 3D concept packaging preview...
      </div>
    ),
  }
);

export function ProductDetailClient({
  announcementText,
  categories,
  product,
  relatedProducts,
  reviews,
  isDemoMode,
}: {
  announcementText: string;
  categories: Category[];
  product: ProductWithDetails;
  relatedProducts: ProductWithDetails[];
  reviews: CustomerReview[];
  isDemoMode: boolean;
}) {
  const { language, dict, addToCart, selectedArea, settings } = useStore();
  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.is_active),
    [product.variants]
  );

  const defaultVariant =
    activeVariants.find((v) => v.is_default) || activeVariants[0] || null;
  const [selectedVariantId, setSelectedVariantId] = useState(defaultVariant?.id || "");
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [show3D, setShow3D] = useState(false);
  const [copied, setCopied] = useState(false);

  const currentVariant =
    activeVariants.find((v) => v.id === selectedVariantId) || defaultVariant;

  const title = pickLocalized(language, {
    en: product.name_en,
    mr: product.name_mr,
    hi: product.name_hi,
  });
  const description = pickLocalized(language, {
    en: product.description_en,
    mr: product.description_mr,
    hi: product.description_hi,
  });
  const ingredients = pickLocalized(language, {
    en: product.ingredients_en,
    mr: product.ingredients_mr,
    hi: product.ingredients_hi,
  });
  const allergens = pickLocalized(language, {
    en: product.allergen_info_en,
    mr: product.allergen_info_mr,
    hi: product.allergen_info_hi,
  });
  const storage = pickLocalized(language, {
    en: product.storage_instructions_en,
    mr: product.storage_instructions_mr,
    hi: product.storage_instructions_hi,
  });
  const shelfLife = pickLocalized(language, {
    en: product.shelf_life_en,
    mr: product.shelf_life_mr,
    hi: product.shelf_life_hi,
  });
  const manufacturer = pickLocalized(language, {
    en: product.manufacturer_info_en,
    mr: product.manufacturer_info_mr,
    hi: product.manufacturer_info_hi,
  });

  const galleryImages = useMemo(() => {
    const imgs = [...product.images];
    if (currentVariant?.image_url && !imgs.some((i) => i.image_url === currentVariant.image_url)) {
      imgs.unshift({
        id: `var-img-${currentVariant.id}`,
        product_id: product.id,
        variant_id: currentVariant.id,
        image_url: currentVariant.image_url,
        alt_en: title,
        alt_mr: title,
        alt_hi: title,
        is_concept_render: product.packaging_concept_only,
        sort_order: 0,
      });
    }
    if (imgs.length === 0) {
      imgs.push({
        id: "fallback",
        product_id: product.id,
        variant_id: null,
        image_url: "/illustrations/pouch-wheat.svg",
        alt_en: title,
        alt_mr: title,
        alt_hi: title,
        is_concept_render: true,
        sort_order: 0,
      });
    }
    return imgs;
  }, [product, currentVariant, title]);

  const activeImage = galleryImages[activeImageIdx] || galleryImages[0];
  const availStock = currentVariant ? availableVariantStock(currentVariant) : 0;
  const isOutOfStock = !currentVariant || availStock <= 0;

  const currentPackLabel = currentVariant
    ? pickLocalized(language, {
        en: currentVariant.pack_label_en,
        mr: currentVariant.pack_label_mr,
        hi: currentVariant.pack_label_hi,
      })
    : "";

  const handleAddToCart = () => {
    if (!currentVariant || isOutOfStock) return;
    addToCart({
      productId: product.id,
      productSlug: product.slug,
      variantId: currentVariant.id,
      sku: currentVariant.sku,
      name_en: product.name_en,
      name_mr: product.name_mr,
      name_hi: product.name_hi,
      pack_label_en: currentVariant.pack_label_en,
      pack_label_mr: currentVariant.pack_label_mr,
      pack_label_hi: currentVariant.pack_label_hi,
      weight_grams: currentVariant.weight_grams,
      selling_price_paise: currentVariant.selling_price_paise,
      mrp_paise: currentVariant.mrp_paise,
      quantity,
      image_url: activeImage.image_url,
      available_stock: availStock,
    });
  };

  const whatsappDirectUrl = useMemo(() => {
    if (!currentVariant || !settings.whatsapp_number) return null;
    const subtotal = currentVariant.selling_price_paise * quantity;
    const deliveryFee = selectedArea ? selectedArea.delivery_fee_paise : 0;
    const msg = buildWhatsAppOrderMessage({
      brandName: settings.brand_name,
      language,
      items: [
        {
          productName: title,
          packSize: currentPackLabel,
          quantity,
          lineTotalPaise: subtotal,
        },
      ],
      subtotalPaise: subtotal,
      deliveryFeePaise: deliveryFee,
      totalPaise: subtotal + deliveryFee,
      villageOrTown: selectedArea?.village_or_town || "[Enter Village / Town]",
      taluka: selectedArea?.taluka,
      district: selectedArea?.district,
      pincode: selectedArea?.pincode || "[6-digit PIN]",
      paymentMethod: "cod",
    });
    return buildWhatsAppUrl(settings.whatsapp_number, msg);
  }, [currentVariant, settings, language, title, currentPackLabel, quantity, selectedArea]);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // User cancelled share
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-ink-muted mb-6 flex flex-wrap gap-1.5">
          <Link href="/" className="hover:text-forest">
            {dict.nav.home}
          </Link>
          <span>/</span>
          <Link href="/products" className="hover:text-forest">
            {dict.nav.products}
          </Link>
          <span>/</span>
          <span className="font-semibold text-forest">{title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Left: Gallery & Optional Lazy-Loaded 3D Concept Pouch */}
          <div className="lg:col-span-6 space-y-4">
            {show3D && settings.feature_3d_viewer ? (
              <LazyConceptPouch3D
                brandName={settings.brand_name}
                productName={title}
                packLabel={currentPackLabel || "Pack"}
                ingredients={ingredients}
                storage={storage}
                defaultColorHex={currentVariant?.pouch_color_hex || "#173F2B"}
                fallbackImageUrl={activeImage.image_url}
                rotateHint={dict.product.rotateHint}
                pouchColorsLabel={dict.product.pouchColors}
                fallbackNote={dict.product.fallbackImageNote}
              />
            ) : (
              <div
                onClick={() => setZoomActive((z) => !z)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setZoomActive((z) => !z);
                }}
                aria-label="Toggle product image zoom"
                className="relative rounded-3xl bg-white border border-earth/20 p-4 overflow-hidden cursor-zoom-in"
              >
                <img
                  src={activeImage.image_url}
                  alt={title}
                  className={`w-full aspect-[4/3.6] object-contain transition-transform duration-300 ${
                    zoomActive ? "scale-150 cursor-zoom-out" : "scale-100"
                  }`}
                />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-ivory/95 border border-earth/20 px-3 py-1 text-xs font-semibold text-forest">
                  <ZoomIn className="w-3.5 h-3.5" />
                  {zoomActive ? "Reset Zoom" : "Zoom"}
                </span>
              </div>
            )}

            {/* Concept Packaging Transparency Notice */}
            {(product.packaging_concept_only || activeImage.is_concept_render) && (
              <div className="rounded-xl bg-wheat-soft/60 border border-wheat/40 px-3.5 py-2.5 text-xs text-earth flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-forest" />
                <div>
                  <strong className="text-forest">{dict.product.conceptLabel}:</strong>{" "}
                  {dict.product.conceptNotice}
                </div>
              </div>
            )}

            {/* Thumbnails + On-Demand 3D Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {galleryImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setShow3D(false);
                      setActiveImageIdx(idx);
                    }}
                    className={`w-16 h-16 rounded-xl bg-white border p-1 overflow-hidden cursor-pointer ${
                      !show3D && activeImageIdx === idx
                        ? "border-forest ring-2 ring-forest/20"
                        : "border-earth/20"
                    }`}
                  >
                    <img
                      src={img.image_url}
                      alt={img.alt_en || title}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>

              {settings.feature_3d_viewer && (
                <button
                  type="button"
                  onClick={() => setShow3D((s) => !s)}
                  className="inline-flex items-center gap-2 rounded-xl border border-forest bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-forest hover:bg-ivory cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  {show3D ? dict.product.hide3d : dict.product.view3d}
                </button>
              )}
            </div>
          </div>

          {/* Right: Buy Box, Variant Selection & Mandatory Declarations */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {product.is_demo && (
                  <span className="rounded-full bg-wheat-soft text-earth px-3 py-0.5 text-xs font-bold border border-wheat/40">
                    {dict.product.demoBadge}
                  </span>
                )}
                {currentVariant && (
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      isOutOfStock
                        ? "bg-red-100 text-red-800"
                        : availStock <= currentVariant.low_stock_threshold
                          ? "bg-amber-100 text-amber-900"
                          : "bg-emerald-100 text-forest"
                    }`}
                  >
                    {isOutOfStock
                      ? dict.product.outOfStock
                      : availStock <= currentVariant.low_stock_threshold
                        ? `${dict.product.lowStock} (${availStock})`
                        : dict.product.inStock}
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
                {title}
              </h1>

              <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                {description}
              </p>
            </div>

            {/* Pricing Strip */}
            {currentVariant && (
              <div className="rounded-2xl bg-white border border-earth/20 p-4 flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <span className="text-xs text-ink-muted block">
                    {dict.product.sellingPrice} ({dict.product.netQuantity}:{" "}
                    {currentVariant.weight_grams >= 1000
                      ? `${currentVariant.weight_grams / 1000} kg`
                      : `${currentVariant.weight_grams} g`}
                    )
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-bold text-forest">
                      {formatINR(currentVariant.selling_price_paise)}
                    </span>
                    {currentVariant.mrp_paise > currentVariant.selling_price_paise && (
                      <span className="text-sm text-ink-muted line-through">
                        {dict.product.mrp} {formatINR(currentVariant.mrp_paise)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="rounded-xl bg-ivory px-3 py-1.5 text-sm font-bold text-agri border border-earth/15">
                  {formatPricePerKg(
                    currentVariant.selling_price_paise,
                    currentVariant.weight_grams,
                    language
                  )}
                </span>
              </div>
            )}

            {/* Variant Pack Size Selector Cards */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-earth mb-2">
                {dict.product.packSize}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {activeVariants.map((v) => {
                  const selected = v.id === currentVariant?.id;
                  const vStock = availableVariantStock(v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                        selected
                          ? "border-forest bg-forest text-ivory shadow-xs"
                          : "border-earth/25 bg-white text-charcoal hover:border-forest"
                      }`}
                    >
                      <span className="font-bold text-sm block">
                        {pickLocalized(language, {
                          en: v.pack_label_en,
                          mr: v.pack_label_mr,
                          hi: v.pack_label_hi,
                        })}
                      </span>
                      <span
                        className={`text-xs block mt-0.5 ${
                          selected ? "text-wheat" : "text-forest font-semibold"
                        }`}
                      >
                        {formatINR(v.selling_price_paise)} (
                        {formatPricePerKg(v.selling_price_paise, v.weight_grams, language)})
                      </span>
                      {vStock <= 0 && (
                        <span className="text-[11px] text-red-500 block mt-0.5">
                          {dict.product.outOfStock}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Primary Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-xl border border-earth/25 bg-white px-2 py-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2 text-charcoal hover:text-forest cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-9 text-center font-bold text-sm">{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, availStock), q + 1))
                  }
                  aria-label="Increase quantity"
                  className="p-2 text-charcoal hover:text-forest cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="flex-1 min-w-44 inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory px-6 py-3.5 text-sm font-semibold hover:bg-forest-deep disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-wheat" />
                {isOutOfStock ? dict.product.outOfStock : dict.product.addToCart}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-earth/25 bg-white px-4 py-3.5 text-sm font-semibold text-charcoal hover:border-forest cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-forest" /> : <Share2 className="w-4 h-4" />}
                {copied ? dict.product.copiedLink : dict.product.shareProduct}
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {whatsappDirectUrl ? (
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-agri text-white px-5 py-2.5 text-sm font-semibold hover:bg-forest transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {dict.product.enquireWhatsapp}
                </a>
              ) : (
                <Link
                  href="/cart"
                  className="inline-flex items-center gap-2 rounded-xl bg-agri text-white px-5 py-2.5 text-sm font-semibold hover:bg-forest transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {dict.product.enquireWhatsapp}
                </Link>
              )}
            </div>

            {/* Embedded PIN Delivery Checker */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-earth mb-2">
                {dict.sections.deliveryTitle}
              </p>
              <DeliveryCheckerWidget compact />
            </div>

            {/* Mandatory Product & Legal Declarations */}
            <div className="rounded-2xl bg-white border border-earth/20 p-5 space-y-3 text-sm">
              <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-agri" />
                {dict.product.declarationsTitle}
              </h2>
              <dl className="grid grid-cols-1 gap-2.5 text-xs sm:text-sm">
                <div className="border-b border-earth/10 pb-2">
                  <dt className="font-bold text-earth">{dict.product.ingredients}</dt>
                  <dd className="text-charcoal mt-0.5">{ingredients}</dd>
                </div>
                <div className="border-b border-earth/10 pb-2">
                  <dt className="font-bold text-earth">{dict.product.allergens}</dt>
                  <dd className="text-charcoal mt-0.5">{allergens}</dd>
                </div>
                <div className="border-b border-earth/10 pb-2">
                  <dt className="font-bold text-earth">{dict.product.storage}</dt>
                  <dd className="text-charcoal mt-0.5">{storage}</dd>
                </div>
                <div className="border-b border-earth/10 pb-2">
                  <dt className="font-bold text-earth">{dict.product.shelfLife}</dt>
                  <dd className="text-charcoal mt-0.5">{shelfLife}</dd>
                </div>
                <div className="border-b border-earth/10 pb-2">
                  <dt className="font-bold text-earth">{dict.product.manufacturer}</dt>
                  <dd className="text-charcoal mt-0.5">{manufacturer}</dd>
                </div>
                <div>
                  <dt className="font-bold text-earth">{dict.product.customerCare}</dt>
                  <dd className="text-charcoal mt-0.5">
                    {settings.contact_phone || settings.contact_email
                      ? `${settings.contact_phone} ${settings.contact_email}`
                      : product.customer_care_info}
                  </dd>
                </div>
              </dl>

              {!settings.feature_organic_certified && (
                <p className="text-xs text-earth bg-ivory rounded-lg p-2.5 border border-earth/15">
                  {dict.product.organicPendingNotice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Genuine Product Reviews or Empty Notice */}
        <section className="mt-12 pt-8 border-t border-earth/15">
          <h2 className="font-display text-2xl font-bold text-forest mb-4">
            {dict.sections.reviewsTitle}
          </h2>
          {reviews.length === 0 ? (
            <div className="rounded-2xl bg-white border border-earth/15 p-6 text-sm text-ink-muted">
              {dict.sections.reviewsEmptyBody}{" "}
              <Link href="/#reviews" className="text-forest font-semibold underline">
                {dict.sections.reviewsInviteCta}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {reviews.map((r) => (
                <div key={r.id} className="rounded-2xl bg-white border border-earth/15 p-4 text-sm">
                  <p className="font-bold text-forest">{r.rating} / 5</p>
                  <p className="text-charcoal mt-1">&ldquo;{r.comment}&rdquo;</p>
                  <p className="text-xs text-earth mt-2">
                    — {r.reviewer_name} ({r.reviewer_location})
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-12 pt-8 border-t border-earth/15">
            <h2 className="font-display text-2xl font-bold text-forest mb-5">
              {dict.product.relatedProducts}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {relatedProducts.map((rp) => (
                <ProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
