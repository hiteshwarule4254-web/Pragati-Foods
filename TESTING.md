# Testing Strategy & Verification Report

All checks below were executed locally against the Stage 1 codebase in Demonstration Mode (with `NEXT_PUBLIC_DEMO_MODE=true`) using Node.js `v26.15.1`, TypeScript `5.9.3`, Next.js `16.5.3` (`next build` + `next start`), `tsx`, and Playwright Chromium (`161.0.8219.4`).

> **Scope Note**: Tests executed against the Demonstration Mode adapter (`src/lib/data/demo-store.ts`), which mirrors the server repository contracts (`src/lib/data/repository.ts`). Live Supabase PostgreSQL RPCs (`supabase/migrations/0001`–`0003`) should be smoke-tested once your Supabase credentials and `admin_profiles` row are configured in `.env.local`.

---

## 1. Executed Test Summary

| Check | Command | Result | Duration |
| :--- | :--- | :--- | :--- |
| **TypeScript Typecheck** | `npm run typecheck` (`tsc --noEmit`) | **Passed (0 errors)** | Included in `test` |
| **Production Build** | `npm run build` (`next build`) | **Passed (24 App Router routes + Proxy compiled)** | ~34s |
| **Domain & Security Unit Tests** | `npm run test:unit` (`tsx --test src/tests/*.test.ts`) | **7 / 7 Passed (0 failed, 0 skipped)** | 896ms |
| **Playwright End-to-End & Responsive Suite** | `npx playwright test --reporter=line` | **4 / 4 Passed (0 failed, 0 skipped)** | 20.3s |

---

## 2. Detailed Coverage Verified

### A. Unit & Integration Assertions (`src/tests/storefront.test.ts`)
1. Per-kilogram unit pricing (`computePricePerKgPaise`) and CSV formula-injection neutralization (`sanitizeCsvCell`).
2. Stage 1 Compliance Guard (`detectForbiddenClaims`) blocking unverified `"100% Organic"`, `"Chemical Free"`, and `"Lab Tested"` text while `feature_organic_certified = false`.
3. Delivery PIN Code lookup across all three required serviceability states (`413102` -> `available` with 2 village matches, `413106` -> `contact_to_confirm`, `411038` -> `unavailable`).
4. Review honesty verification: `getApprovedReviews()` starts empty (`0` rows) and newly submitted reviews remain `pending` until moderated.
5. Server-side order recalculation & atomic stock locking: calculates subtotal + delivery fee on server, places order in `pending_confirmation`, increments `reserved_qty`, and deducts physical `stock_qty` / increments `confirmed_units_sold` upon admin confirmation.
6. Overselling & unsupported-area protection: rejects orders for `411038` (unavailable) and rejects quantities exceeding available stock.
7. Multilingual WhatsApp order message formatting in English, Marathi, and Hindi (single and multi-item carts).

### B. Playwright E2E & Responsive Assertions (`src/tests/e2e/storefront.spec.ts`)
1. **Homepage Sections A–L & Multilingual Persistence**: Verified zero fabricated reviews -> Customer Feedback Invitation shown; verified switching Marathi (`mr`) -> English (`en`) -> Hindi (`hi`) and persistence across `page.reload()`; verified 5-digit PIN form validation error and all 3 delivery checker states (`413102`, `413106`, `411038`).
2. **Catalog, PDP, 3D Concept Pouch, Cart & WhatsApp Flow**: Verified empty cart state, empty search state + filter reset, category filtering, PDP mandatory declarations and *"Illustrative Packaging Concept"* notice, live variant price update (`₹62`), on-demand 3D pouch toggle, cart persistence across reload, unavailable-PIN checkout blocking (`411038`), quantity stepper subtotal (`₹248`) & grand total (`₹278` including `₹30` delivery), and pre-send WhatsApp review modal (`Pending Confirmation` + `ORD-YYYYMMDD-XXXX`).
3. **Admin Protection & Governance**: Verified `/api/admin/orders` returns `401` when unauthenticated, `/admin` redirects to `/admin/login`, login succeeds with HTTP-only signed cookie, Orders & Inventory CSV endpoints return `200` with `text/csv`, and product creation API rejects `"Certified Organic Wheat Flour"` with HTTP `400`.
4. **Responsive Layout & SEO**: Verified zero horizontal overflow (`scrollWidth - innerWidth <= 1`) across **all 7 target widths**: `320px`, `360px`, `390px`, `430px`, `768px`, `1024px`, and `1440px` (catching and fixing a 36px narrow-screen header overflow discovered at `320px` during initial testing), verified mobile drawer at `360px`, and verified `/robots.txt` + `/sitemap.xml` exclude `/admin` and unavailable demo areas.
