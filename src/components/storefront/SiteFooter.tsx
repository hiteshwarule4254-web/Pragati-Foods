"use client";

import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, Wheat } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function SiteFooter() {
  const { settings } = useStore();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#12392B] text-[#FAF8F2] pt-16 pb-10 border-t border-[#D6A746]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-14 border-b border-white/15">
          {/* COLUMN 1 — PRAGATI FOODS */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#40563A] border border-[#D6A746]/60 text-[#D6A746] flex items-center justify-center shrink-0">
                <Wheat className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display text-xl font-bold text-white block leading-none">
                  PRAGATI FOODS
                </span>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#D6A746] block mt-1">
                  Home of VIRAT AATA
                </span>
              </div>
            </div>
            <p className="text-sm text-[#FAF8F2]/80 leading-relaxed">
              Dedicated to everyday Indian flours and regional grain staples crafted with care in Nandurbar, Maharashtra.
            </p>
            {(settings.instagram_url || settings.facebook_url || settings.youtube_url) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {settings.instagram_url && (
                  <a
                    href={settings.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-white/25 px-3 py-1 text-xs hover:bg-white/10"
                  >
                    Instagram
                  </a>
                )}
                {settings.facebook_url && (
                  <a
                    href={settings.facebook_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-white/25 px-3 py-1 text-xs hover:bg-white/10"
                  >
                    Facebook
                  </a>
                )}
                {settings.youtube_url && (
                  <a
                    href={settings.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-white/25 px-3 py-1 text-xs hover:bg-white/10"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>

          {/* COLUMN 2 — EXPLORE */}
          <div>
            <h3 className="font-display text-base font-bold text-[#D6A746] mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/85">
              <li>
                <Link href="/products" className="hover:text-[#D6A746] transition">
                  Our Products
                </Link>
              </li>
              <li>
                <Link href="/products?brand=virat-aata" className="hover:text-[#D6A746] transition">
                  VIRAT AATA
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#D6A746] transition">
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/#journey" className="hover:text-[#D6A746] transition">
                  Our Process
                </Link>
              </li>
              <li>
                <Link href="/track-order" className="hover:text-[#D6A746] transition">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#D6A746] transition">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* COLUMN 3 — CUSTOMER SUPPORT */}
          <div>
            <h3 className="font-display text-base font-bold text-[#D6A746] mb-4">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-sm text-[#FAF8F2]/85">
              <li>
                <Link href="/policies/delivery" className="hover:text-[#D6A746] transition">
                  Delivery Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-[#D6A746] transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-[#D6A746] transition">
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link href="/policies/refund" className="hover:text-[#D6A746] transition">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-[#D6A746] transition">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/contact#bulk" className="hover:text-[#D6A746] transition">
                  Bulk Orders
                </Link>
              </li>
            </ul>
          </div>

          {/* COLUMN 4 — CONTACT US */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#D6A746] mb-4">
              Contact Us
            </h3>
            <div className="space-y-3 text-sm text-[#FAF8F2]/85">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D6A746] shrink-0 mt-1" />
                <span>
                  <strong className="text-white block">Pragati Foods</strong>
                  Krushna Nagar, Lonkheda,
                  <br />
                  Nandurbar, Maharashtra – 425409,
                  <br />
                  India.
                </span>
              </p>
              <a
                href="tel:+919850770544"
                className="flex items-center gap-2.5 hover:text-[#D6A746] transition"
              >
                <Phone className="w-4 h-4 text-[#D6A746] shrink-0" />
                <span>+91 9850770544</span>
              </a>
              <a
                href="mailto:pragatifoodspvt@gmail.com"
                className="flex items-center gap-2.5 hover:text-[#D6A746] transition break-all"
              >
                <Mail className="w-4 h-4 text-[#D6A746] shrink-0" />
                <span>pragatifoodspvt@gmail.com</span>
              </a>
              {settings.fssai_number && (
                <p className="text-xs text-[#FAF8F2]/75 pt-2 border-t border-white/10">
                  FSSAI Reg. No.: <strong className="text-white">{settings.fssai_number}</strong>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#FAF8F2]/65">
          <p>© {year} Pragati Foods. All rights reserved.</p>
          <p className="text-[#FAF8F2]/75">
            Self-managed local delivery within 15 km by road • Secure checkout via Razorpay
          </p>
        </div>
      </div>
    </footer>
  );
}
