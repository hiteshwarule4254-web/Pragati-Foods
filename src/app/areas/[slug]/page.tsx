import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MapPin, Truck, ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/storefront/ProductCard";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import {
  getBusinessSettings,
  getCategories,
  getDeliveryAreaBySlug,
  getProducts,
  getWebsiteContent,
} from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";
import { formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [area, settings] = await Promise.all([
    getDeliveryAreaBySlug(slug),
    getBusinessSettings(),
  ]);
  if (!area) return { title: "Area Not Found" };

  return {
    title: `Atta & Grain Flour Delivery in ${area.village_or_town}, ${area.taluka} (${area.pincode})`,
    description: `Check local wheat atta, jowar flour, bajra flour, and besan ordering for ${area.village_or_town}, ${area.taluka} taluka, ${area.district} district (${area.pincode}) from ${settings.brand_name}.`,
  };
}

export default async function DeliveryAreaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [area, categories, products, mrContent] = await Promise.all([
    getDeliveryAreaBySlug(slug),
    getCategories(),
    getProducts(),
    getWebsiteContent("mr"),
  ]);

  if (!area) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={mrContent.announcement_bar}
        categories={categories}
        isDemoMode={isDemoModeActive()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="rounded-3xl bg-white border border-earth/20 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 text-forest px-3.5 py-1 text-xs font-bold border border-emerald-200">
            <MapPin className="w-3.5 h-3.5" />
            Maharashtra PIN {area.pincode} • {area.district} District
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest">
            Wheat Atta &amp; Grain Flour Delivery in {area.village_or_town},{" "}
            {area.taluka}
          </h1>

          <p className="text-sm sm:text-base text-ink-muted max-w-3xl">
            Local Stage 1 ordering and WhatsApp enquiry service for households,
            kirana retailers, and eateries in {area.village_or_town} (Taluka{" "}
            {area.taluka}, District {area.district}, PIN {area.pincode}).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
            <div className="rounded-2xl bg-ivory p-4 border border-earth/15">
              <p className="text-xs font-semibold text-earth">Service Status</p>
              <p className="font-bold text-forest mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {area.service_status === "available"
                  ? "Delivery Available"
                  : "Contact Us to Confirm"}
              </p>
            </div>
            <div className="rounded-2xl bg-ivory p-4 border border-earth/15">
              <p className="text-xs font-semibold text-earth">Delivery Charge</p>
              <p className="font-bold text-charcoal mt-1 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-forest" />
                {area.delivery_fee_paise === 0
                  ? "Free"
                  : formatINR(area.delivery_fee_paise)}
                {area.free_delivery_threshold_paise !== null &&
                  ` (Free above ${formatINR(area.free_delivery_threshold_paise)})`}
              </p>
            </div>
            <div className="rounded-2xl bg-ivory p-4 border border-earth/15">
              <p className="text-xs font-semibold text-earth">Schedule &amp; Pickup</p>
              <p className="font-medium text-charcoal mt-1">
                {area.delivery_schedule_en}
                {area.pickup_available ? " • Counter pickup supported" : ""}
              </p>
            </div>
          </div>
        </div>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-forest">
              Available Products for {area.village_or_town}
            </h2>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline"
            >
              All Products <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
