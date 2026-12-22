import type { Metadata } from "next";
import React from "react";
import { redirect } from "next/navigation";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";
import { getBusinessSettings } from "@/lib/data/repository";
import {
  getPublicSupabaseKey,
  isDemoModeActive,
  isSupabaseConfigured,
} from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const existingSession = await getAdminSession();
  if (existingSession) {
    redirect("/admin");
  }

  const settings = await getBusinessSettings();

  return (
    <AdminLoginClient
      isDemoMode={!isSupabaseConfigured() && isDemoModeActive()}
      supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
      supabasePublishableKey={getPublicSupabaseKey()}
      brandName={settings.brand_name}
    />
  );
}
