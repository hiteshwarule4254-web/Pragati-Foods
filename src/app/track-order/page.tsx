import type { Metadata } from "next";
import React from "react";
import { TrackOrderClient } from "@/components/checkout/TrackOrderClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Your Order",
  robots: { index: false, follow: true },
};

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; token?: string }>;
}) {
  const params = await searchParams;
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  return (
    <TrackOrderClient
      initialOrder={params.order || ""}
      initialToken={params.token || ""}
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
