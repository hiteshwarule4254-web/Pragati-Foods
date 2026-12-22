import type { Metadata } from "next";
import React from "react";
import { redirect } from "next/navigation";
import { AdminPaymentsClient } from "@/components/admin/AdminPaymentsClient";
import {
  listAllOrdersDetailedAdmin,
  listRefundsAdmin,
  listSettlementsAdmin,
} from "@/lib/data/commerce-repository";
import { getPublicSupabaseKey, getSupabaseUrl } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payments & Settlements",
  robots: { index: false, follow: false },
};

export default async function AdminPaymentsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [orders, refunds, settlements] = await Promise.all([
    listAllOrdersDetailedAdmin(),
    listRefundsAdmin(),
    listSettlementsAdmin(),
  ]);

  return (
    <AdminPaymentsClient
      session={session}
      orders={orders}
      refunds={refunds}
      initialSettlements={settlements}
      supabaseUrl={getSupabaseUrl()}
      supabasePublishableKey={getPublicSupabaseKey()}
    />
  );
}
