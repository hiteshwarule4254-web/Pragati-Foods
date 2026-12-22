import type { Metadata } from "next";
import React from "react";
import { OrderResultClient } from "@/components/checkout/OrderResultClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment Not Completed",
  robots: { index: false, follow: false },
};

export default async function OrderFailedPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; token?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  return (
    <OrderResultClient
      mode="failed"
      orderNumber={params.order || ""}
      trackingToken={params.token || ""}
      failureReason={params.reason}
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
