"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import {
  ArrowRight,
  ChevronDown,
  Lock,
  MapPin,
  MessageCircle,
  Scale,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { DeliveryChecker } from "@/components/storefront/DeliveryChecker";
import { GrainJourneySection } from "@/components/storefront/GrainJourneySection";
import { HomepageThreeDAtelier } from "@/components/storefront/HomepageThreeDAtelier";
import { ProductCard } from "@/components/storefront/ProductCard";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type {
  Category,
  CustomerReview,
  DeliveryArea,
  Language,
  LocalizedSiteContent,
  ProductWithDetails,
} from "@/lib/data/types";
import { pickLocalized } from "@/lib/utils/format";

const CATEGORY_PHOTOS: Record<string, string> = {
  "wheat-atta": "/images/brand/13-pouch-wheat-cream.jpg",
  "multigrain-atta": "/images/brand/12-pouch-multigrain.jpg",
  "jowar-flour": "/images/brand/14-pouch-jowar-kraft.jpg",
  "bajra-flour": "/images/brand/11-pouch-bajra.jpg",
  besan: "/images/brand/16-bowl-chana-besan.jpg",
  "ragi-flour": "/images/brand/15-bowl-ragi.jpg",
  "rice-flour": "/images/brand/08-grains-overhead-bowls.jpg",
};

export function HomePageClient({
  contentByLang,
  categories,
  products,
  serviceableAreas,
  reviews,
}: {
  contentByLang: Record<Language, LocalizedSiteContent>;
  categories: Category[];
  products: ProductWithDetails[];
  serviceableAreas: DeliveryArea[];
  reviews: CustomerReview[];
  isDemoMode: boolean;
}) {
  const router = useRouter();
  const { language, settings } = useStore();
  const content = contentByLang[language] ?? contentByLang.mr;

  const [activeCategorySlug, setActiveCategorySlug] = useState<string>("all");
  const [openFaqId, setOpenFaqId] = useState<string>(content.faqs[0]?.id || "");
  const heroRef = useRef<HTMLDivElement>(null);

  // Subtle SSE sync so Admin CMS changes publish live to the storefront
  useEffect(() => {
    const es = new EventSource("/api/events/stream");
    es.addEventListener("sync", (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as { topic?: string };
        if (payload.topic === "settings" || payload.topic === "products") {
          router.refresh();
        }
      } catch {
        // Ignore malformed event
      }
    });
    return () => es.close();
  }, [router]);

  // Subtle GSAP hero entrance animation
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !heroRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        y: 26,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: "power3.out",
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  const filteredProducts = useMemo(() => {
    if (activeCategorySlug === "all") return products;
    const cat = categories.find((c) => c.slug === activeCategorySlug);
    if (!cat) return products;
    return products.filter((p) => p.category_id === cat.id);
  }, [activeCategorySlug, categories, products]);

  const desktopHero = settings.hero_banner_url || "/images/brand/09-hero-desktop-banner.jpg";
  const mobileHero = settings.hero_mobile_banner_url || "/images/brand/10-hero-mobile-vertical.jpg";

  return (
    <div className="min-h-screen bg-[#FAF7EF] text-[#242621] flex flex-col">
      <SiteHeader announcementText={content.announcement_bar} />

      <main className="flex-1">
        {/* 1. CINEMATIC EDGE-TO-EDGE HERO */}
        <section
          ref={heroRef}
          className="relative w-full min-h-[82vh] sm:min-h-[86vh] flex items-end lg:items-center overflow-hidden bg-[#102A20]"
        >
          {/* Desktop Full-Bleed Hero Art */}
          <img
            src={desktopHero}
            alt="VIRAT AATA flour pouches surrounded by golden wheat grains in morning sunlight"
            className="hidden sm:block absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Mobile Vertical Hero Art */}
          <img
            src={mobileHero}
            alt="VIRAT AATA flour pouch resting in golden sunrise wheat field"
            className="block sm:hidden absolute inset-0 w-full h-full object-cover object-center"
          />

          {/* Restrained Legibility Gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#102A20]/90 via-[#102A20]/40 to-transparent sm:bg-gradient-to-r sm:from-[#102A20]/88 sm:via-[#102A20]/45 sm:to-transparent" />

          <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-28 pb-14 sm:py-24">
            <div className="max-w-2xl space-y-6 text-[#FAF7EF]">
              <p className="hero-stagger inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] text-[#E2BE78]">
                <span className="w-7 h-px bg-[#C89B4B]" />
                {content.hero_badge || "Maharashtra Local Grain Staples"}
              </p>

              <h1 className="hero-stagger hero-fluid-title font-display font-semibold text-white">
                {language === "en" ? (
                  <>
                    Every Grain
                    <br />
                    Has a Story.
                  </>
                ) : (
                  settings.owns_mill
                    ? content.hero_headline
                    : content.hero_headline_no_mill
                )}
              </h1>

              <p className="hero-stagger text-sm sm:text-lg text-[#FAF8F2]/85 max-w-xl leading-relaxed">
                {language === "en"
                  ? "Discover the everyday staples of Pragati Foods, home of VIRAT AATA."
                  : content.hero_subheadline}
              </p>

              <div className="hero-stagger flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-[#D6A746] text-[#12392B] px-7 py-3.5 text-sm font-bold hover:bg-[#E2BE78] transition shadow-lg"
                >
                  {language === "en" ? "Shop Our Products" : content.hero_primary_cta}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 backdrop-blur-sm text-white px-7 py-3.5 text-sm font-semibold hover:bg-white/20 transition"
                >
                  {language === "en" ? "Explore Our Story" : "आमची गोष्ट"}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. EDITORIAL CATEGORY PHOTOGRAPHY STRIP */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-24 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#697451]">
                Grain Pantry
              </p>
              <h2 className="editorial-section-title font-display font-semibold text-[#102A20]">
                Everyday Flours & Regional Grains
              </h2>
            </div>
            <Link
              href="/products"
              className="text-sm font-bold text-[#173F2B] hover:text-[#C89B4B] inline-flex items-center gap-1.5"
            >
              Browse Full Catalogue
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.slice(0, 6).map((cat) => {
              const title = pickLocalized(language, {
                en: cat.name_en,
                mr: cat.name_mr,
                hi: cat.name_hi,
              }).replace(/\s*\(Demo\)|\s*\(डेमो\)/gi, "");
              const img = CATEGORY_PHOTOS[cat.slug] || "/images/brand/18-bowl-wheat-grain.jpg";
              return (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  className="group space-y-3"
                >
                  <div className="aspect-[4/5] rounded-[24px] overflow-hidden bg-[#EDE5D6] border border-[#59402D]/10">
                    <img
                      src={img}
                      alt={title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-1">
                    <h3 className="font-display text-base font-bold text-[#102A20] group-hover:text-[#173F2B]">
                      {title}
                    </h3>
                    <p className="text-[11px] text-[#59402D] line-clamp-1">Explore →</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. FEATURED PRODUCTS GRID */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#59402D]/12 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#697451]">
                Freshly Packed Lots
              </p>
              <h2 className="editorial-section-title font-display font-semibold text-[#102A20]">
                Choose Your Pack Size
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategorySlug("all")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer transition ${
                  activeCategorySlug === "all"
                    ? "bg-[#173F2B] text-white"
                    : "bg-[#F2EBDD] text-[#242621] hover:bg-[#E2BE78]/30"
                }`}
              >
                All
              </button>
              {categories.slice(0, 5).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategorySlug(cat.slug)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer transition ${
                    activeCategorySlug === cat.slug
                      ? "bg-[#173F2B] text-white"
                      : "bg-[#F2EBDD] text-[#242621] hover:bg-[#E2BE78]/30"
                  }`}
                >
                  {pickLocalized(language, {
                    en: cat.name_en,
                    mr: cat.name_mr,
                    hi: cat.name_hi,
                  }).replace(/\s*\(Demo\)|\s*\(डेमो\)/gi, "")}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>

        {/* 4. INTERACTIVE 3D PACKAGING ATELIER */}
        {settings.feature_3d_viewer && (
          <HomepageThreeDAtelier brandName={settings.brand_name} />
        )}

        {/* 5. GSAP 5-SCENE "FROM GRAIN TO FLOUR" JOURNEY */}
        <GrainJourneySection />

        {/* 6. ASYMMETRIC BRAND STORY */}
        <section id="story" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 overflow-hidden rounded-[36px] border border-[#59402D]/12 shadow-lg">
              <img
                src="/images/brand/06-maharashtra-kitchen.jpg"
                alt="Sunlit traditional Maharashtra kitchen countertop with brass chakla-belan"
                loading="lazy"
                className="w-full aspect-[4/3] object-cover"
              />
            </div>

            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#A74D32]">
                Rooted in Maharashtra
              </p>
              <h2 className="editorial-section-title font-display font-semibold text-[#102A20]">
                {content.story.heading}
              </h2>
              <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
                {content.story.origin_body}
              </p>
              <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
                {content.story.philosophy_body}
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-full bg-[#173F2B] text-white px-6 py-3 text-xs font-bold hover:bg-[#102A20] transition"
                >
                  Read Our Full Story
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-full border border-[#173F2B]/25 text-[#173F2B] px-6 py-3 text-xs font-bold hover:bg-[#F2EBDD] transition"
                >
                  Bulk / Kirana Enquiries
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 7. VERIFIED CUSTOMER TRUST STRIP (ZERO UNVERIFIED CLAIMS) */}
        <section className="bg-[#F2EBDD] border-y border-[#59402D]/10 py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <TrustItem
              icon={ShieldCheck}
              title="FSSAI Registered"
              body={
                settings.fssai_number
                  ? `Reg. No. ${settings.fssai_number}. Not government endorsement of quality.`
                  : "Registration available. Organic certification is pending."
              }
            />
            <TrustItem
              icon={Scale}
              title="Transparent Ingredients"
              body="Clear grain ingredients, net pack weights, and unit prices per kg."
            />
            <TrustItem
              icon={Truck}
              title="Self-Managed Delivery"
              body="Delivered by our own local team across serviceable Maharashtra PIN codes."
            />
            <TrustItem
              icon={Lock}
              title="Verified Razorpay Checkout"
              body="Server-verified payments and automatic downloadable PDF receipts."
            />
          </div>
        </section>

        {/* 8. LOCAL DELIVERY SERVICEABILITY CHECKER */}
        <section id="delivery-checker" className="max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#40563A] flex items-center justify-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Strict 15 km Road Delivery
            </p>
            <h2 className="editorial-section-title font-display font-semibold text-[#12392B]">
              Check Delivery to Your Address
            </h2>
            <p className="text-sm text-[#59402D]">
              Self-managed delivery strictly within 15 km by road from Lonkheda, Nandurbar (Nandurbar &amp; Dhule districts, Maharashtra).
            </p>
          </div>
          <DeliveryChecker />
        </section>

        {/* 9. GENUINE REVIEWS OR HONEST INVITATION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 space-y-8">
          <div className="rounded-[32px] bg-white border border-[#59402D]/12 p-8 sm:p-12 text-center space-y-4">
            <Star className="w-6 h-6 text-[#C89B4B] mx-auto" />
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#102A20]">
              Customer Feedback
            </h2>
            {reviews.length === 0 ? (
              <div className="max-w-lg mx-auto space-y-4">
                <p className="text-sm text-[#59402D]">
                  We publish only verified customer reviews after real deliveries — never fabricated ratings. Ordered from {settings.brand_name}? Share your honest experience with us.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-full bg-[#173F2B] text-white px-6 py-2.5 text-xs font-bold hover:bg-[#102A20]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Share Your Feedback
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left pt-4">
                {reviews.map((r) => (
                  <article
                    key={r.id}
                    className="rounded-2xl bg-[#FAF7EF] border border-[#59402D]/10 p-5 space-y-2"
                  >
                    <p className="text-xs font-bold text-[#C89B4B]">{"★".repeat(r.rating)}</p>
                    <p className="text-sm text-[#242621]">{r.comment}</p>
                    <p className="text-xs font-semibold text-[#59402D]">
                      — {r.reviewer_name} {r.reviewer_location ? `(${r.reviewer_location})` : ""}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 10. EDITORIAL FAQ */}
        <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 pb-24 space-y-6">
          <h2 className="font-display text-3xl font-semibold text-[#102A20] text-center">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-[#59402D]/15 border-y border-[#59402D]/15">
            {content.faqs.map((faq) => {
              const open = openFaqId === faq.id;
              return (
                <div key={faq.id} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(open ? "" : faq.id)}
                    className="w-full flex items-center justify-between gap-4 text-left font-display text-lg font-semibold text-[#102A20] cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        open ? "rotate-180 text-[#C89B4B]" : ""
                      }`}
                    />
                  </button>
                  {open && (
                    <p className="pt-2.5 text-sm text-[#59402D] leading-relaxed">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function TrustItem({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="space-y-2">
      <div className="w-10 h-10 rounded-full bg-[#173F2B] text-[#E2BE78] flex items-center justify-center">
        <Icon className="w-4.5 h-4.5" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#102A20]">{title}</h3>
      <p className="text-xs text-[#59402D] leading-relaxed">{body}</p>
    </div>
  );
}
