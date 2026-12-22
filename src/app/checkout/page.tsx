import type { Metadata } from "next";
import React from "react";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";
import { getRazorpayMode } from "@/lib/payments/razorpay-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout — Secure Online Payment",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  return (
    <CheckoutClient
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
      razorpayMode={getRazorpayMode()}
    />
  );
}
