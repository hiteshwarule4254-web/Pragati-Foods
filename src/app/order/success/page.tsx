import type { Metadata } from "next";
import React from "react";
import { OrderResultClient } from "@/components/checkout/OrderResultClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; token?: string; rtoken?: string }>;
}) {
  const params = await searchParams;
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  return (
    <OrderResultClient
      mode="success"
      orderNumber={params.order || ""}
      trackingToken={params.token || ""}
      receiptToken={params.rtoken || ""}
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
