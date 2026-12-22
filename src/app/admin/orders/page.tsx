import type { Metadata } from "next";
import React from "react";
import { redirect } from "next/navigation";
import { AdminOrdersClient } from "@/components/admin/AdminOrdersClient";
import {
  getExtendedAdminOverviewStats,
  listAllOrdersDetailedAdmin,
} from "@/lib/data/commerce-repository";
import { getPublicSupabaseKey, getSupabaseUrl } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Orders Console",
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [overview, orders] = await Promise.all([
    getExtendedAdminOverviewStats(),
    listAllOrdersDetailedAdmin(),
  ]);

  return (
    <AdminOrdersClient
      session={session}
      overview={overview}
      orders={orders}
      supabaseUrl={getSupabaseUrl()}
      supabasePublishableKey={getPublicSupabaseKey()}
    />
  );
}
