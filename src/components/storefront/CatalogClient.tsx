"use client";

import React, { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "@/components/storefront/ProductCard";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category, ProductWithDetails } from "@/lib/data/types";
import { pickLocalized } from "@/lib/utils/format";

export function CatalogClient({
  announcementText,
  categories,
  products,
  initialCategorySlug,
  initialSearch,
  isDemoMode,
}: {
  announcementText: string;
  categories: Category[];
  products: ProductWithDetails[];
  initialCategorySlug: string;
  initialSearch: string;
  isDemoMode: boolean;
}) {
  const { language, dict } = useStore();
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug || "all");
  const [search, setSearch] = useState(initialSearch || "");
  const [sortBy, setSortBy] = useState<"default" | "price_asc" | "price_desc">("default");
  const [inStockOnly, setInStockOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory !== "all" && p.category?.slug !== selectedCategory) {
        return false;
      }
      if (inStockOnly) {
        const hasStock = p.variants.some((v) => v.is_active && v.stock_qty - v.reserved_qty > 0);
        if (!hasStock) return false;
      }
      if (q) {
        const haystack = [
          p.name_en,
          p.name_mr,
          p.name_hi,
          p.short_desc_en,
          p.short_desc_mr,
          p.ingredients_en,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy !== "default") {
      list = [...list].sort((a, b) => {
        const aMin = Math.min(...a.variants.map((v) => v.selling_price_paise));
        const bMin = Math.min(...b.variants.map((v) => v.selling_price_paise));
        return sortBy === "price_asc" ? aMin - bMin : bMin - aMin;
      });
    }
    return list;
  }, [products, selectedCategory, search, sortBy, inStockOnly]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="mb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest">
            {dict.nav.products}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {dict.sections.featuredSubtitle}
          </p>
        </div>

        {/* Search & Filter Controls */}
        <div className="rounded-2xl bg-white border border-earth/15 p-4 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5 flex items-center rounded-xl border border-earth/25 bg-ivory px-3 py-2">
              <Search className="w-4 h-4 text-ink-muted shrink-0" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.nav.searchPlaceholder}
                aria-label={dict.nav.searchPlaceholder}
                className="w-full bg-transparent px-2 text-sm focus:outline-none"
              />
            </div>

            <div className="md:col-span-4 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-earth shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort products"
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm font-medium"
              >
                <option value="default">
                  {language === "mr"
                    ? "शिफारस केलेला क्रम"
                    : language === "hi"
                      ? "अनुशंसित क्रम"
                      : "Featured Order"}
                </option>
                <option value="price_asc">
                  {language === "mr"
                    ? "किंमत: कमी ते जास्त"
                    : language === "hi"
                      ? "कीमत: कम से अधिक"
                      : "Price: Low to High"}
                </option>
                <option value="price_desc">
                  {language === "mr"
                    ? "किंमत: जास्त ते कमी"
                    : language === "hi"
                      ? "कीमत: अधिक से कम"
                      : "Price: High to Low"}
                </option>
              </select>
            </div>

            <label className="md:col-span-3 inline-flex items-center gap-2 text-sm font-medium text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-earth/40 text-forest focus:ring-forest"
              />
              {language === "mr"
                ? "फक्त उपलब्ध उत्पादने"
                : language === "hi"
                  ? "केवल उपलब्ध उत्पाद"
                  : "In Stock Only"}
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-forest text-ivory border-forest"
                  : "bg-ivory text-charcoal border-earth/20"
              }`}
            >
              {dict.nav.allProducts}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                  selectedCategory === cat.slug
                    ? "bg-forest text-ivory border-forest"
                    : "bg-ivory text-charcoal border-earth/20"
                }`}
              >
                {pickLocalized(language, {
                  en: cat.name_en,
                  mr: cat.name_mr,
                  hi: cat.name_hi,
                })}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white border border-earth/15 p-10 text-center space-y-3">
            <p className="font-semibold text-charcoal">
              {language === "mr"
                ? "जुळणारी उत्पादने सापडली नाहीत."
                : language === "hi"
                  ? "मिलान करने वाले उत्पाद नहीं मिले।"
                  : "No matching products found."}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setSearch("");
                setInStockOnly(false);
              }}
              className="rounded-full bg-forest text-ivory px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {language === "mr"
                ? "फिल्टर रीसेट करा"
                : language === "hi"
                  ? "फ़िल्टर रीसेट करें"
                  : "Reset Filters"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
