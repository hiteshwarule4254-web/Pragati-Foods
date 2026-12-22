# Stage 1 — Local-First Indian Atta & Food Products E-Commerce Platform

A production-ready, mobile-first, trilingual (**Marathi**, **English**, **Hindi**) Stage 1 e-commerce storefront and protected administrative console built for a small Maharashtra-based Indian food manufacturing business selling wheat atta, jowar flour, bajra flour, multigrain atta, besan, ragi flour, and grain staples.

---

## 1. Architecture Overview

- **Frontend & SSR**: Next.js 16 (`App Router`, Turbopack, `src/proxy.ts`), React 19, TypeScript, Tailwind CSS v4, Lucide React icons, Motion (`motion/react` with `prefers-reduced-motion` support).
- **3D Optional Packaging Viewer**: Lazy-loaded Three.js + `@react-three/fiber` v9 (`src/components/product/ConceptPouch3D.tsx`) loaded only on explicit click, with automatic 2D WebGL-free fallback and *"Illustrative Concept Packaging"* disclaimers.
- **Backend & Security**: Next.js Route Handlers running on Node.js runtime (Fluid Compute compatible), Zod schema validation, sliding-window IP rate limiting, honeypot spam protection, server-side price/delivery recalculation, and `@vercel/functions` custom `metric()` telemetry.
- **Database, Auth & Storage**: Supabase PostgreSQL (16 tables, integer paise currency, strict RLS, atomic `create_order_enquiry` and `transition_order_status` RPCs with `FOR UPDATE` row locking), Supabase Auth verified against `admin_profiles`, and Supabase Storage buckets (`product-images`, `compliance-docs`).
- **Demonstration Mode**: When Supabase environment variables are absent (`NEXT_PUBLIC_DEMO_MODE=true`), the platform automatically runs with clearly labelled `[DEMO]` Maharashtra data (`src/lib/data/demo-seed.ts`) and an HMAC-signed demo admin session gate.

---

## 2. Customer Journey Flow

```mermaid
flowchart TD
    A["Visitor Arrives (Search / WhatsApp / Direct)"] --> B["Language Selector (Marathi Default / EN / HI)"]
    B --> C["Browse Categories, Story, Milling Process & Catalog"]
    C --> D["Inspect Product Detail Page (/products/[slug])"]
    D --> E{"Open Optional 3D Concept Pouch?"}
    E -- Yes --> F["Lazy-Load Three.js Pouch (or 2D Fallback)"]
    E -- No --> G["Select Pack Size & Check Live Stock"]
    F --> G
    G --> H["Check 6-Digit Maharashtra PIN & Village/Taluka"]
    H --> I{"Delivery Serviceability State"}
    I -- Available --> J["Displays Delivery Charge, Min Order & Pickup Option"]
    I -- "Contact to Confirm" --> K["Prompts WhatsApp / Enquiry Confirmation"]
    I -- Unavailable --> L["Blocks Order Checkout; Links to Enquiry Form"]
    J --> M["Add to Persistent Guest Cart"]
    M --> N["Review Totals & Choose COD / Pickup / Verified UPI"]
    N --> O["POST /api/orders -> Server Recalculates & Reserves Stock"]
    O --> P["Order Created as Pending Confirmation"]
    P --> Q["Review Multilingual WhatsApp Message Modal"]
    Q --> R["Open WhatsApp to Send Enquiry to Business"]
    R --> S["Admin Confirms Order, Stock & Payment in /admin"]
```

---

## 3. Quick Start (Local Development)

1. **Install dependencies** (requires Node.js 22+ / 26 LTS recommended):
   ```bash
   npm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   ```
   Leave Supabase keys blank to test immediately in **Demonstration Mode**, or populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` for live database mode.
3. **Run development server**:
   ```bash
   npm run dev
   ```
4. **Access Storefront & Admin**:
   - Storefront: `http://localhost:3000`
   - Admin Dashboard: `http://localhost:3000/admin` (redirects to `/admin/login`)

---

## 4. Complete Documentation Index

- [BUSINESS_CONFIGURATION.md](./BUSINESS_CONFIGURATION.md) — Consolidated pre-launch list of missing business details, credentials, and compliance items.
- [DATABASE.md](./DATABASE.md) — 16-table schema, RLS policies, atomic RPC transactions, and storage rules.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — GitHub setup, commercial-use hosting verification, Vercel/Cloudflare deployment, and monthly INR cost estimate.
- [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) — Step-by-step owner manual for managing products, orders, PIN areas, and CSV exports.
- [TESTING.md](./TESTING.md) — Unit, API, security, and responsive viewport test execution report.
- [STAGE_2_ROADMAP.md](./STAGE_2_ROADMAP.md) — Modular upgrade path for Stage 2 and Stage 3 expansion.
