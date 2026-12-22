import type { Language, ProductVariant } from "@/lib/data/types";

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function computePricePerKgPaise(
  sellingPricePaise: number,
  weightGrams: number
): number {
  if (weightGrams <= 0) return 0;
  return Math.round((sellingPricePaise * 1000) / weightGrams);
}

export function formatPricePerKg(
  sellingPricePaise: number,
  weightGrams: number,
  lang: Language = "en"
): string {
  const perKg = computePricePerKgPaise(sellingPricePaise, weightGrams);
  const unit = lang === "mr" ? "/किलो" : lang === "hi" ? "/किग्रा" : "/kg";
  return `${formatINR(perKg)}${unit}`;
}

export function availableVariantStock(variant: Pick<ProductVariant, "stock_qty" | "reserved_qty">): number {
  return Math.max(0, variant.stock_qty - variant.reserved_qty);
}

export function pickLocalized<T extends string>(
  lang: Language,
  values: { en: T; mr: T; hi: T }
): T {
  if (lang === "mr") return values.mr || values.en;
  if (lang === "hi") return values.hi || values.en;
  return values.en;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = String(value ?? "");
  // Prevent CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
