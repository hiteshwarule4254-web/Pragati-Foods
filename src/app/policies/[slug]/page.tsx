import type { Metadata } from "next";
import React from "react";
import { notFound } from "next/navigation";
import { PolicyClient } from "@/components/storefront/PolicyClient";
import { getCategories, getWebsiteContent } from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

const VALID_POLICIES = ["delivery", "privacy", "terms", "refund"] as const;
type PolicyKey = (typeof VALID_POLICIES)[number];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!VALID_POLICIES.includes(slug as PolicyKey)) return { title: "Policy Not Found" };
  const content = await getWebsiteContent("en");
  return { title: content.policies[slug as PolicyKey].title };
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!VALID_POLICIES.includes(slug as PolicyKey)) {
    notFound();
  }

  const [categories, mrContent, enContent, hiContent] = await Promise.all([
    getCategories(),
    getWebsiteContent("mr"),
    getWebsiteContent("en"),
    getWebsiteContent("hi"),
  ]);

  return (
    <PolicyClient
      policyKey={slug as PolicyKey}
      contentByLang={{ mr: mrContent, en: enContent, hi: hiContent }}
      categories={categories}
      isDemoMode={isDemoModeActive()}
    />
  );
}
