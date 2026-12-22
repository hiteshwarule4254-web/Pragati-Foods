"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Globe,
  Menu,
  Search,
  ShoppingBag,
  User,
  Wheat,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import type { Category, Language } from "@/lib/data/types";

const SHOP_MEGA_CATEGORIES = [
  {
    slug: "jowar-aata",
    label: "VIRAT Jowar Aata",
    sub: "Traditional Maharashtra bhakri",
    img: "/images/brand/14-pouch-jowar-kraft.jpg",
  },
  {
    slug: "bajra-aata",
    label: "VIRAT Bajra Aata",
    sub: "Warm pearl millet staple",
    img: "/images/brand/11-pouch-bajra.jpg",
  },
  {
    slug: "makka-aata",
    label: "VIRAT Makka Aata",
    sub: "Golden maize flour",
    img: "/images/brand/13-pouch-wheat-cream.jpg",
  },
  {
    slug: "chawal-aata",
    label: "VIRAT Chawal Aata",
    sub: "Fine rice flour",
    img: "/images/brand/08-grains-overhead-bowls.jpg",
  },
];

export function SiteHeader({
  announcementText,
}: {
  announcementText?: string;
  categories?: Category[];
  isDemoMode?: boolean;
}) {
  const { language, setLanguage, dict, cartCount, setCartOpen, settings } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solidHeader = !isHome || scrolled || megaOpen || searchOpen || mobileOpen;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  };

  const announcement15km =
    language === "mr"
      ? "आमच्या वितरण केंद्रापासून रस्त्याने १५ किमीपर्यंत घरपोच सेवा उपलब्ध. तुमचा पत्ता तपासा."
      : language === "hi"
      ? "हमारे वितरण केंद्र से सड़क मार्ग द्वारा 15 किमी तक होम डिलीवरी उपलब्ध है। अपना पता जाँचें।"
      : "Home delivery available within 15 km of our dispatch location. Check your address.";

  const offerLine =
    (language === "en" && settings.offer_banner_en) ||
    (language === "mr" && settings.offer_banner_mr) ||
    (language === "hi" && settings.offer_banner_hi) ||
    announcement15km;

  const langOptions: Array<{ code: Language; label: string }> = [
    { code: "mr", label: "मराठी" },
    { code: "en", label: "EN" },
    { code: "hi", label: "हिन्दी" },
  ];

  return (
    <div className="sticky top-0 z-50 w-full">
      {/* Clickable 15 km Local Delivery Announcement Bar */}
      <a
        href="/#delivery-checker"
        className="block bg-[#12392B] text-[#FAF8F2] text-[11px] sm:text-xs py-2 px-4 text-center tracking-wide border-b border-[#D6A746]/25 hover:bg-[#0D2B20] transition"
      >
        <span className="opacity-95 underline decoration-[#D6A746]/50 underline-offset-4">
          {offerLine}
        </span>
      </a>

      <header
        className={`w-full transition-all duration-300 ${
          solidHeader
            ? "bg-[#FAF7EF]/98 backdrop-blur-md text-[#102A20] border-b border-[#59402D]/12 shadow-sm"
            : "bg-[#102A20]/75 backdrop-blur-sm text-[#FAF7EF] border-b border-white/10"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-full hover:bg-black/10 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 group">
              {settings.logo_url ? (
                <img
                  src={settings.logo_url}
                  alt={settings.brand_name}
                  className="w-9 h-9 rounded-full object-cover border border-[#C89B4B]/40"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#173F2B] border border-[#C89B4B]/60 text-[#E2BE78] flex items-center justify-center shrink-0">
                  <Wheat className="w-4.5 h-4.5" />
                </div>
              )}
              <div className="leading-none">
                <span
                  className={`font-display text-lg sm:text-xl font-bold tracking-tight block ${
                    solidHeader ? "text-[#12392B]" : "text-white"
                  }`}
                >
                  PRAGATI FOODS
                </span>
                <span
                  className={`text-[9px] uppercase tracking-[0.2em] font-semibold block mt-0.5 ${
                    solidHeader ? "text-[#40563A]" : "text-[#D6A746]"
                  }`}
                >
                  Home of VIRAT AATA
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Editorial Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-[13px] font-semibold tracking-wide"
          >
            <div
              className="relative"
              onMouseEnter={() => setMegaOpen(true)}
              onMouseLeave={() => setMegaOpen(false)}
            >
              <Link
                href="/products"
                className="inline-flex items-center gap-1 py-2 hover:text-[#C89B4B] transition"
              >
                {dict.nav.products}
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </Link>

              {megaOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-[620px]">
                  <div className="rounded-3xl bg-[#FAF7EF] border border-[#59402D]/15 shadow-xl p-5 grid grid-cols-2 gap-3 text-[#102A20]">
                    {SHOP_MEGA_CATEGORIES.map((c) => (
                      <Link
                        key={c.slug}
                        href={`/products?category=${c.slug}`}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-[#F2EBDD] transition group"
                      >
                        <img
                          src={c.img}
                          alt={c.label}
                          className="w-14 h-16 rounded-xl object-cover shrink-0 shadow-sm group-hover:scale-105 transition"
                        />
                        <div>
                          <p className="font-display text-sm font-bold text-[#102A20]">
                            {c.label}
                          </p>
                          <p className="text-[11px] text-[#59402D]">{c.sub}</p>
                        </div>
                      </Link>
                    ))}
                    <div className="col-span-2 pt-2 border-t border-[#59402D]/10 flex items-center justify-between text-xs">
                      <span className="text-[#59402D]">
                        Everyday milled flours packed for local Maharashtra homes
                      </span>
                      <Link
                        href="/products"
                        onClick={() => setMegaOpen(false)}
                        className="font-bold text-[#173F2B] hover:text-[#C89B4B]"
                      >
                        View All Flours →
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link href="/about" className="hover:text-[#C89B4B] transition">
              {dict.nav.story}
            </Link>
            <Link href="/#journey" className="hover:text-[#C89B4B] transition">
              From Grain to Flour
            </Link>
            <Link href="/track-order" className="hover:text-[#C89B4B] transition">
              Track Order
            </Link>
            <Link href="/contact" className="hover:text-[#C89B4B] transition">
              {dict.nav.contact}
            </Link>
          </nav>

          {/* Right: Search, Language, Account, Shopping Bag */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search products"
              className={`p-2 rounded-full transition cursor-pointer ${
                solidHeader ? "hover:bg-[#F2EBDD]" : "hover:bg-white/15"
              }`}
            >
              <Search className="w-4.5 h-4.5" />
            </button>

            <div
              className={`hidden sm:inline-flex items-center rounded-full border p-0.5 text-[11px] font-bold ${
                solidHeader
                  ? "border-[#59402D]/20 bg-[#F2EBDD]/60 text-[#102A20]"
                  : "border-white/25 bg-black/20 text-white"
              }`}
              role="group"
              aria-label="Language selector"
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2 py-1 rounded-full transition cursor-pointer ${
                    language === opt.code
                      ? "bg-[#173F2B] text-[#FAF7EF]"
                      : "hover:opacity-100 opacity-75"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Link
              href="/account"
              aria-label="Customer account"
              className={`p-2 rounded-full transition ${
                solidHeader ? "hover:bg-[#F2EBDD]" : "hover:bg-white/15"
              }`}
            >
              <User className="w-4.5 h-4.5" />
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag (${cartCount})`}
              className={`relative inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                solidHeader
                  ? "bg-[#173F2B] text-[#FAF7EF] hover:bg-[#102A20]"
                  : "bg-[#C89B4B] text-[#102A20] hover:bg-[#E2BE78]"
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-white text-[#102A20] text-[10px] font-bold px-1">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Inline Expanding Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#59402D]/10 bg-[#FAF7EF] px-4 py-3 text-[#102A20]">
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto flex gap-2">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wheat atta, jowar flour, bajra, multigrain..."
                className="flex-1 rounded-full border border-[#59402D]/25 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#173F2B]"
              />
              <button
                type="submit"
                className="rounded-full bg-[#173F2B] text-white px-5 py-2 text-xs font-bold hover:bg-[#102A20] cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Sliding Drawer Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#59402D]/12 bg-[#FAF7EF] text-[#102A20] px-5 py-6 space-y-5 shadow-xl">
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flours..."
                className="flex-1 rounded-full border border-[#59402D]/25 bg-white px-4 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-full bg-[#173F2B] text-white px-4 py-2 text-xs font-bold"
              >
                Go
              </button>
            </form>

            <div className="flex flex-col space-y-3 text-base font-display font-semibold">
              <Link href="/" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                {dict.nav.home}
              </Link>
              <Link href="/products" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                {dict.nav.products}
              </Link>
              <Link href="/about" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                {dict.nav.story}
              </Link>
              <Link href="/#journey" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                From Grain to Flour
              </Link>
              <Link href="/track-order" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                Track Order
              </Link>
              <Link href="/account" onClick={() => setMobileOpen(false)} className="py-1 border-b border-[#59402D]/10">
                My Account & Orders
              </Link>
              <Link href="/contact" onClick={() => setMobileOpen(false)} className="py-1">
                {dict.nav.contact}
              </Link>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Globe className="w-4 h-4 text-[#59402D]" />
              {langOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setLanguage(opt.code);
                    setMobileOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    language === opt.code
                      ? "bg-[#173F2B] text-white"
                      : "bg-[#F2EBDD] text-[#102A20]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
