import type { MetadataRoute } from "next";
import { getProducts, getServiceableAreas } from "@/lib/data/repository";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const [products, areas] = await Promise.all([
    getProducts(),
    getServiceableAreas(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/policies/delivery`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/policies/privacy`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/policies/terms`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/policies/refund`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${siteUrl}/products/${p.slug}`,
    lastModified: p.updated_at,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Only index genuinely served areas (never spam duplicate pages)
  const areaRoutes: MetadataRoute.Sitemap = areas.map((a) => ({
    url: `${siteUrl}/areas/${a.slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes, ...areaRoutes];
}
