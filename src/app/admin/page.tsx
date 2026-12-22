import type { Metadata } from "next";
import React from "react";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import {
  getBusinessSettings,
  getCategories,
  getProducts,
  getServiceableAreas,
  getWebsiteContent,
  listComplianceAdmin,
  listCustomersAdmin,
  listEnquiriesAdmin,
  listReviewsAdmin,
} from "@/lib/data/repository";
import {
  getExtendedAdminOverviewStats,
  listAllOrdersDetailedAdmin,
  listNotificationsAdmin,
} from "@/lib/data/commerce-repository";
import { getPublicSupabaseKey } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [
    overview,
    products,
    categories,
    orders,
    customers,
    enquiries,
    reviews,
    deliveryAreas,
    settings,
    mrContent,
    enContent,
    hiContent,
    compliance,
    notifications,
  ] = await Promise.all([
    getExtendedAdminOverviewStats(),
    getProducts({ includeUnpublished: true }),
    getCategories(true),
    listAllOrdersDetailedAdmin(),
    listCustomersAdmin(),
    listEnquiriesAdmin(),
    listReviewsAdmin(),
    getServiceableAreas(true),
    getBusinessSettings(),
    getWebsiteContent("mr"),
    getWebsiteContent("en"),
    getWebsiteContent("hi"),
    listComplianceAdmin(),
    listNotificationsAdmin(),
  ]);

  return (
    <AdminDashboardClient
      session={session}
      initialOverview={overview}
      initialProducts={products}
      categories={categories}
      initialOrders={orders}
      initialCustomers={customers}
      initialEnquiries={enquiries}
      initialReviews={reviews}
      initialDeliveryAreas={deliveryAreas}
      initialSettings={settings}
      initialContent={{ mr: mrContent, en: enContent, hi: hiContent }}
      initialCompliance={compliance}
      initialNotifications={notifications}
      supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
      supabasePublishableKey={getPublicSupabaseKey()}
    />
  );
}
