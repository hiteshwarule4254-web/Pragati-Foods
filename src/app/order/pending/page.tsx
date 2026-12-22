import type { Metadata } from "next";
import React from "react";
import { OrderResultClient } from "@/components/checkout/OrderResultClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment Verification Pending",
  robots: { index: false, follow: false },
};

export default async function OrderPendingPage({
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
    <OrderResultClient
      mode="pending"
      orderNumber={params.order || ""}
      trackingToken={params.token || ""}
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
