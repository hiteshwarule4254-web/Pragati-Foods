# Business Configuration & Pre-Launch Missing Information Checklist

> **Important**: This Stage 1 codebase intentionally uses placeholders and clearly labelled `[DEMO]` data instead of inventing brand names, addresses, FSSAI numbers, UPI IDs, nutritional lab claims, or fake customer reviews.

Before switching from **Demonstration Mode** to **Commercial Public Launch**, complete every item below in `/admin` -> **Settings & Compliance** (and `.env.local` / hosting environment variables).

---

## 1. Consolidated List of Missing Business Details (Owner to Supply)

| Category | Setting / Field | Current Placeholder State | Where to Configure |
| :--- | :--- | :--- | :--- |
| **Brand Identity** | Brand / Business Name | `[Demo Brand — Set Business Name]` | `/admin` -> Settings & Compliance |
| **Brand Logo** | Business Logo Image URL | Uses Wheat icon mark | `/admin` -> Settings & Compliance |
| **Mill Ownership** | `owns_mill` boolean | `true` (switches hero headline automatically if `false`) | `/admin` -> Settings & Compliance |
| **WhatsApp Number** | Primary WhatsApp order number | Empty (message copy fallback shown) | `/admin` -> Settings & Compliance |
| **Customer Care Phone** | Click-to-call phone number | Empty | `/admin` -> Settings & Compliance |
| **Business Email** | Official support / grievance email | Empty | `/admin` -> Settings & Compliance |
| **Physical Address** | Complete village/town, taluka, district, PIN | Placeholder | `/admin` -> Settings & Compliance |
| **FSSAI Registration** | 14-digit FSSAI Registration / License No. & Activity Scope | Empty / Pending Entry | `/admin` -> Settings & Compliance |
| **Verified UPI ID** | Business VPA (`name@bank`) — only if UPI enabled | Empty (hidden at checkout until set) | `/admin` -> Settings & Compliance |
| **Pickup Counter** | Pickup counter address & hours | Placeholder | `/admin` -> Settings & Compliance |
| **Brand Story** | Founder background, start year, local mission | `[Owner to add genuine story]` | `/admin` -> Settings & Compliance |
| **Product Catalog** | Replace demo SKUs with real products, weights, MRP, prices, stock, ingredients, allergens | 6 Demo SKUs (`is_demo = true`) | `/admin` -> Products |
| **Verified Shelf Life** | Best-before duration per flour SKU | `[Owner to confirm]` | `/admin` -> Products |
| **Manufacturer / Packer** | Legal Metrology manufacturer & packer declaration | `[Owner to configure]` | `/admin` -> Products |
| **Delivery PIN Areas** | Actual served Maharashtra Districts, Talukas, Villages, PINs, fees & schedules | 6 Demo Areas (`413102`, `413115`, `413106`, `415523`, `411038`) | `/admin` -> Delivery |
| **Social Links** | Instagram, Facebook, YouTube, Google Maps | Empty (buttons hidden until set) | `/admin` -> Settings & Compliance |

---

## 2. External Credentials Required for Live Production

1. `NEXT_PUBLIC_SITE_URL` — Final custom domain (e.g., `https://yourbrand.in`).
2. `NEXT_PUBLIC_DEMO_MODE=false` — Disables demonstration banner and demo login.
3. `NEXT_PUBLIC_SUPABASE_URL` — From Supabase Project Settings -> API.
4. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Publishable client key (`sb_publishable_...`).
5. `SUPABASE_SERVICE_ROLE_KEY` — Server-only secret key (never prefixed with `NEXT_PUBLIC_`).
6. First Admin Auth User UUID added to `public.admin_profiles` (`role = 'owner'`, `is_active = true`).
7. Commercial hosting account (Vercel Pro or Cloudflare Workers Paid — see [DEPLOYMENT.md](./DEPLOYMENT.md)).

---

## 3. Compliance & Honesty Rules Enforced by Code

- **Organic Claims Disabled by Default**: `feature_organic_certified` defaults to `false`. An automated compliance guard (`src/lib/utils/compliance-guard.ts`) blocks saving prohibited claims (`Certified Organic`, `100% Organic`, `Chemical Free`, `Pesticide Free`, `Lab Tested`, `Government Approved`, `Preservative Free`, `Disease Prevention`, `Medical Benefits`, `Guaranteed Weight Loss`) in products or website copy while organic certification is pending.
- **FSSAI Non-Endorsement**: Footer and product pages clearly state that FSSAI registration represents statutory registration and is not a government endorsement of product quality.
- **Zero Fabricated Reviews or Popularity**: `customer_reviews` starts empty and renders an honest customer feedback invitation. Popular badges appear only when `confirmed_units_sold >= 5` from real confirmed orders.
- **Packaging Concept Disclosure**: Illustrative 2D/3D pouch renders are explicitly marked as *Illustrative Packaging Concept* until actual commercial pouches are printed.
- **Legal Disclaimer**: This software provides structured checklists and technical guards; it does not automatically guarantee legal compliance. Have your local CA/food compliance advisor review FSSAI, Legal Metrology, and GST filings prior to launch.
