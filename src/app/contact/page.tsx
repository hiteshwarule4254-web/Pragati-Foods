import type { Metadata } from "next";
import React from "react";
import { ContactClient } from "@/components/storefront/ContactClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";
import type { EnquiryType } from "@/lib/data/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us & Bulk Order Enquiry",
  description: "Contact us for local Maharashtra atta delivery, kirana store enquiries, or hotel bulk orders.",
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; pincode?: string }>;
}) {
  const params = await searchParams;
  const [categories, mrContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
  ]);

  const validTypes: EnquiryType[] = [
    "general",
    "unserviceable_area",
    "bulk_order",
    "product_question",
  ];
  const initialType = validTypes.includes(params.type as EnquiryType)
    ? (params.type as EnquiryType)
    : "general";

  return (
    <ContactClient
      announcementText={mrContent.announcement_bar}
      categories={categories}
      initialType={initialType}
      initialPincode={params.pincode || ""}
      isDemoMode={isDemoModeActive()}
    />
  );
}
