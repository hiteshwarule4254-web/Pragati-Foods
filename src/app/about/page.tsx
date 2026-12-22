import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import { getBusinessSettings, getWebsiteContent } from "@/lib/data/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Our Story",
  description:
    "Discover VIRAT AATA — honest everyday grain staples rooted in Maharashtra with self-managed local delivery.",
};

export default async function AboutPage() {
  const [settings, contentEn] = await Promise.all([
    getBusinessSettings(),
    getWebsiteContent("en"),
  ]);
  const story = contentEn.story;

  return (
    <div className="min-h-screen bg-[#FAF7EF] text-[#242621] flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="bg-[#102A20] text-[#FAF7EF] py-20 sm:py-28">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-[#E2BE78]">
              About {settings.brand_name}
            </p>
            <h1 className="hero-fluid-title font-display font-semibold text-white">
              Rooted in Maharashtra.
            </h1>
            <p className="text-sm sm:text-lg text-[#FAF7EF]/80 max-w-2xl mx-auto leading-relaxed">
              We focus on everyday flour and regional grain staples priced honestly for households, local kirana stores, and small kitchens.
            </p>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <img
            src="/images/brand/01-wheat-fields-sunrise.jpg"
            alt="Sunrise across wheat fields in Maharashtra"
            className="w-full rounded-[32px] aspect-[4/3] object-cover shadow-lg border border-[#59402D]/15"
          />
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#102A20]">
              {story.origin_title}
            </h2>
            <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
              {story.origin_body}
            </p>
            <h3 className="font-display text-2xl font-semibold text-[#102A20] pt-3">
              {story.purpose_title}
            </h3>
            <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
              {story.purpose_body}
            </p>
          </div>
        </section>

        <section className="bg-[#F2EBDD] py-16 sm:py-24 border-y border-[#59402D]/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-4 order-2 lg:order-1">
              <h2 className="font-display text-3xl font-semibold text-[#102A20]">
                {story.philosophy_title}
              </h2>
              <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
                {story.philosophy_body}
              </p>
              <div className="rounded-2xl bg-[#FAF7EF] border border-[#C89B4B]/40 p-4 text-xs text-[#173F2B] flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#C89B4B] shrink-0 mt-0.5" />
                <span>
                  Honest Compliance: FSSAI registration is available (verify reg. number in Admin CMS). Organic certification is currently pending — we never display unverified seals or medical claims.
                </span>
              </div>
              <div className="pt-2">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-[#173F2B] text-white px-6 py-3 text-xs font-bold hover:bg-[#102A20]"
                >
                  Explore Our Flours
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <img
              src="/images/brand/06-maharashtra-kitchen.jpg"
              alt="Traditional sunlit Maharashtra kitchen countertop"
              className="w-full rounded-[32px] aspect-[4/3] object-cover shadow-lg border border-[#59402D]/15 order-1 lg:order-2"
            />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
