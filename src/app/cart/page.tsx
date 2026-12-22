import type { Metadata } from "next";
import React from "react";
import { CartCheckoutClient } from "@/components/storefront/CartCheckoutClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shopping Cart & WhatsApp Order Enquiry",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  return (
    <CartCheckoutClient
      announcementText={mrContent.announcement_bar}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
