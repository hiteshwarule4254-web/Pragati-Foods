"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category, Language, LocalizedSiteContent } from "@/lib/data/types";

export function PolicyClient({
  policyKey,
  contentByLang,
  categories,
  isDemoMode,
}: {
  policyKey: "delivery" | "privacy" | "terms" | "refund";
  contentByLang: Record<Language, LocalizedSiteContent>;
  categories: Category[];
  isDemoMode: boolean;
}) {
  const { language, settings } = useStore();
  const content = contentByLang[language] ?? contentByLang.mr;
  const policy = content.policies[policyKey];

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={content.announcement_bar}
        categories={categories}
        isDemoMode={isDemoMode}
      />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <article className="rounded-3xl bg-white border border-earth/20 p-6 sm:p-8 space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
            {policy.title}
          </h1>
          <p className="text-sm sm:text-base text-charcoal leading-relaxed whitespace-pre-line">
            {policy.body}
          </p>
          <div className="pt-4 border-t border-earth/15 text-xs text-ink-muted space-y-1">
            <p>
              <strong>Business Entity:</strong> {settings.brand_name}
            </p>
            <p>
              <strong>Address:</strong> {settings.business_address}
            </p>
            <p>
              <strong>FSSAI Registration:</strong>{" "}
              {settings.fssai_number || settings.fssai_status_label}
            </p>
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
