import type { Metadata } from "next";
import React from "react";
import { notFound, redirect } from "next/navigation";
import { AdminOrderDetailClient } from "@/components/admin/AdminOrderDetailClient";
import {
  getOrderByIdInternal,
  listDeliveryPersonnelAdmin,
} from "@/lib/data/commerce-repository";
import { getPublicSupabaseKey, getSupabaseUrl } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Details — VIRAT AATA Admin",
  robots: { index: false, follow: false },
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const { id } = await params;
  const [order, personnel] = await Promise.all([
    getOrderByIdInternal(id),
    listDeliveryPersonnelAdmin(),
  ]);

  if (!order) notFound();

  return (
    <AdminOrderDetailClient
      session={session}
      initialOrder={order}
      personnel={personnel}
      supabaseUrl={getSupabaseUrl()}
      supabasePublishableKey={getPublicSupabaseKey()}
    />
  );
}
