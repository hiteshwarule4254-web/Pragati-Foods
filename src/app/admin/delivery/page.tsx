import type { Metadata } from "next";
import React from "react";
import { redirect } from "next/navigation";
import { AdminDeliveryClient } from "@/components/admin/AdminDeliveryClient";
import {
  listAllOrdersDetailedAdmin,
  listDeliveryExpensesAdmin,
  listDeliveryPersonnelAdmin,
} from "@/lib/data/commerce-repository";
import { getPublicSupabaseKey, getSupabaseUrl } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Self-Delivery Management",
  robots: { index: false, follow: false },
};

export default async function AdminDeliveryPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [orders, personnel, expenses] = await Promise.all([
    listAllOrdersDetailedAdmin(),
    listDeliveryPersonnelAdmin(),
    listDeliveryExpensesAdmin(),
  ]);

  return (
    <AdminDeliveryClient
      session={session}
      initialOrders={orders}
      initialPersonnel={personnel}
      initialExpenses={expenses}
      supabaseUrl={getSupabaseUrl()}
      supabasePublishableKey={getPublicSupabaseKey()}
    />
  );
}
