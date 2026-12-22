import React from "react";
import { HomePageClient } from "@/components/storefront/HomePageClient";
import {
  getApprovedReviews,
  getBusinessSettings,
  getCategories,
  getProducts,
  getServiceableAreas,
  getWebsiteContent,
} from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    settings,
    categories,
    products,
    serviceableAreas,
    reviews,
    mrContent,
    enContent,
    hiContent,
  ] = await Promise.all([
    getBusinessSettings(),
    getCategories(),
    getProducts(),
    getServiceableAreas(),
    getApprovedReviews(),
    getWebsiteContent("mr"),
    getWebsiteContent("en"),
    getWebsiteContent("hi"),
  ]);

  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.brand_name,
    description: settings.brand_tagline_en,
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.business_address,
      addressRegion: "Maharashtra",
      addressCountry: "IN",
    },
    ...(settings.contact_phone ? { telephone: settings.contact_phone } : {}),
    ...(settings.contact_email ? { email: settings.contact_email } : {}),
    areaServed: serviceableAreas.map((a) => `${a.village_or_town}, ${a.taluka}, ${a.district}`),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />
      <HomePageClient
        contentByLang={{ mr: mrContent, en: enContent, hi: hiContent }}
        categories={categories}
        products={products}
        serviceableAreas={serviceableAreas}
        reviews={reviews}
        isDemoMode={isDemoModeActive()}
      />
    </>
  );
}
