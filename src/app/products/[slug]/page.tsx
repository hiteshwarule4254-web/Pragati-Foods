import type { Metadata } from "next";
import React from "react";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import {
  getApprovedReviews,
  getBusinessSettings,
  getCategories,
  getProductBySlug,
  getProducts,
  getWebsiteContent,
} from "@/lib/data/repository";
import { isDemoModeActive } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    getProductBySlug(slug),
    getBusinessSettings(),
  ]);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.name_en,
    description: product.short_desc_en || product.description_en.slice(0, 155),
    openGraph: {
      title: `${product.name_en} | ${settings.brand_name}`,
      description: product.short_desc_en,
      type: "website",
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, categories, allProducts, settings, mrContent] = await Promise.all([
    getProductBySlug(slug),
    getCategories(),
    getProducts(),
    getBusinessSettings(),
    getWebsiteContent("mr"),
  ]);

  if (!product) {
    notFound();
  }

  const reviews = await getApprovedReviews(product.id);
  const related = allProducts
    .filter((p) => p.id !== product.id)
    .slice(0, 3);

  const defaultVariant =
    product.variants.find((v) => v.is_default) || product.variants[0];

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name_en,
    description: product.short_desc_en,
    brand: {
      "@type": "Brand",
      name: settings.brand_name,
    },
    ...(defaultVariant
      ? {
          sku: defaultVariant.sku,
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: (defaultVariant.selling_price_paise / 100).toFixed(2),
            availability:
              defaultVariant.stock_qty - defaultVariant.reserved_qty > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <ProductDetailClient
        announcementText={mrContent.announcement_bar}
        categories={categories}
        product={product}
        relatedProducts={related}
        reviews={reviews}
        isDemoMode={isDemoModeActive()}
      />
    </>
  );
}
