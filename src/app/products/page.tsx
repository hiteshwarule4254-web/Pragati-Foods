import type { Metadata } from "next";
import React from "react";
import { CatalogClient } from "@/components/storefront/CatalogClient";
import {
  getBusinessSettings,
  getCategories,
  getProducts,
  getWebsiteContent,
} from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getBusinessSettings();
  return {
    title: "Our Products — Wheat Atta, Jowar, Bajra & Besan",
    description: `Browse everyday atta and regional grain flours from ${settings.brand_name} for local Maharashtra delivery.`,
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const params = await searchParams;
  const [categories, products, mrContent] = await Promise.all([
    getCategories(),
    getProducts(),
    getWebsiteContent("mr"),
  ]);

  return (
    <CatalogClient
      announcementText={mrContent.announcement_bar}
      categories={categories}
      products={products}
      initialCategorySlug={params.category || "all"}
      initialSearch={params.q || ""}
      isDemoMode={isDemoModeActive()}
    />
  );
}
