import type { Metadata } from "next";
import {
  Fraunces,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { cookies } from "next/headers";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { getBusinessSettings } from "@/lib/data/repository";
import type { Language } from "@/lib/data/types";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["500", "600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-noto-sans-devanagari",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const notoSerifDevanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-noto-serif-devanagari",
  display: "swap",
  weight: ["500", "600", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getBusinessSettings();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `Pragati Foods | Home of VIRAT AATA`,
      template: `%s | Pragati Foods`,
    },
    description:
      "Pragati Foods — Home of VIRAT AATA. Everyday Indian flours and grain-based staples from Lonkheda, Nandurbar, Maharashtra.",
    openGraph: {
      type: "website",
      locale: "mr_IN",
      alternateLocale: ["en_IN", "hi_IN"],
      siteName: "Pragati Foods",
      title: `Pragati Foods | Home of VIRAT AATA`,
      description:
        "Discover the everyday staples of Pragati Foods, home of VIRAT AATA. Self-managed home delivery within 15 km by road.",
    },
    verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : undefined,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, cookieStore] = await Promise.all([
    getBusinessSettings(),
    cookies(),
  ]);

  const cookieLang = cookieStore.get("preferred_lang")?.value as Language | undefined;
  const initialLang: Language =
    cookieLang && ["mr", "en", "hi"].includes(cookieLang)
      ? cookieLang
      : settings.default_language || "mr";

  return (
    <html
      lang={initialLang}
      className={`${fraunces.variable} ${plusJakarta.variable} ${notoSansDevanagari.variable} ${notoSerifDevanagari.variable}`}
    >
      <body className="min-h-screen bg-ivory text-charcoal antialiased selection:bg-wheat-soft selection:text-forest">
        <StoreProvider initialSettings={settings} initialLanguage={initialLang}>
          {children}
        </StoreProvider>
      </body>
    </html>
  );
}
