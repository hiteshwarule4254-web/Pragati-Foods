# VIRAT AATA — Payment, Receipt & Self-Delivery Test Report

**Environment & Boundary Disclosure:**
All automated tests below were executed locally against the production build (`next build` + `next start`) and unit runner without external SaaS credentials in `.env.local`. Accordingly:
- Cryptographic HMAC-SHA256 checkout & webhook signatures, PDF binary generation (`pdf-lib` + `NotoSans`), atomic reservation locking, partial/full refund validation, CSV exports, access controls, and Chromium UI/responsive flows ran against real application code.
- Gateway API calls (`orders.create`, `payments.fetch`, `refunds.create`) ran in **Razorpay Test Simulation Mode** (`RAZORPAY_MODE=test` with unconfigured merchant keys), NOT against Razorpay's external Sandbox servers or Live Mode.
- No real monetary transactions were performed.

---

## 1. Automated Commands Executed & Observed Results

| Check | Command | Result |
|---|---|---|
| TypeScript + Unit & Integration Suites | `npm run test` (`tsx --test src/tests/*.test.ts` + `tsc --noEmit`) | **12 passed, 0 failed, 0 skipped** (`3.3s` / `1.9s`); `tsc --noEmit` exit `0` |
| Production Build | `npm run build` (`next build`) | **Compiled in 44s**, TypeScript `3.5s`, 27 static/dynamic pages & 49 routes built, exit `0` |
| Playwright Chromium E2E Suite | `playwright test --reporter=line` (`razorpay-delivery.spec.ts` + `storefront.spec.ts`) | **7 passed, 0 failed, 0 skipped** (`35.5s`) |

---

## 2. Verification Matrix (30 Required Scenarios)

| # | Scenario | Verification Mode | Automated Proof Location | Status |
|---|---|---|---|---|
| 1 | Successful payment (`captured`) | Test Simulation + Full E2E | `razorpay-pdf.test.ts` + `razorpay-delivery.spec.ts` | Verified (Simulated Gateway) |
| 2 | Failed payment | Test Simulation + Full E2E | `razorpay-delivery.spec.ts` (`Simulate Failed Payment`) | Verified (Simulated Gateway) |
| 3 | Cancelled / dismissed checkout | Full E2E UI | `razorpay-delivery.spec.ts` (`Cancel Checkout`) | Verified |
| 4 | Payment pending / `authorized` | Unit + Full E2E | `razorpay-pdf.test.ts` + `razorpay-delivery.spec.ts` (`/order/pending`) | Verified (Simulated Gateway) |
| 5 | Customer closes browser after paying | Integration Webhook | `razorpay-pdf.test.ts` (`payment.captured` confirms `PENDING` order) | Verified (Simulated Webhook) |
| 6 | Duplicate Pay button clicks | Integration Idempotency | `razorpay-pdf.test.ts` (`idempotencyKey` reuse returns `reused: true`) | Verified |
| 7 | Delayed webhook (`payment.authorized` -> `captured`) | Integration | `razorpay-pdf.test.ts` | Verified |
| 8 | Duplicate webhook delivery (`x-razorpay-event-id`) | Integration | `razorpay-pdf.test.ts` (`deduplicated: true`, no double stock deduction) | Verified |
| 9 | Invalid checkout & webhook signatures | Unit & Integration | `razorpay-pdf.test.ts` (`verifyRazorpayCheckoutSignature`, `verifyRazorpayWebhookSignature`) | Verified |
| 10 | Incorrect order amount (`Amount mismatch`) | Integration | `razorpay-pdf.test.ts` (`confirmVerifiedRazorpayPayment` throws) | Verified |
| 11 | Invalid 5-digit & unserviceable PIN (`411038`) | Full E2E + Unit | `storefront.spec.ts` + `razorpay-delivery.spec.ts` + `razorpay-pdf.test.ts` | Verified |
| 12 | Unsupported / manual-confirm village (`413106`) | Full E2E + Unit | `razorpay-delivery.spec.ts` (`Pay Securely` disabled) + `razorpay-pdf.test.ts` | Verified |
| 13 | Out-of-stock / excessive quantity blocking | Unit & Integration | `storefront.test.ts` + `commerce-repository.ts` (`validateCheckoutCart`) | Verified |
| 14 | Multiple products in cart | Full E2E + Unit | `razorpay-delivery.spec.ts` (adds 2 items) + `storefront.test.ts` | Verified |
| 15 | Delivery fee & free threshold calculation | Unit & E2E | `razorpay-pdf.test.ts` (₹30 below ₹1,000; ₹0 >= ₹1,000) | Verified |
| 16 | Receipt generation (`RCPT-VA-...`, ₹ font, reusable no.) | Integration PDF Parse | `razorpay-pdf.test.ts` (`PDFDocument.load`, >10KB, `%PDF-`) | Verified |
| 17 | PDF download (`/api/receipts/download`) | Full E2E HTTP check | `razorpay-delivery.spec.ts` (`200`, `application/pdf`, `%PDF-`) | Verified |
| 18 | Customer email notification (non-blocking) | Integration | `notifications` table/store checked; live Resend SMTP delivery unverified without `EMAIL_API_KEY` | Non-fatal Verified / Live Unverified |
| 19 | Owner dashboard notification alert | Integration + E2E | `razorpay-pdf.test.ts` (`notifications`) + `/admin` (`Owner Order & Payment Alerts`) | Verified |
| 20 | Customer order tracking (`/track-order`) | Full E2E (token + Order ID/phone) | `razorpay-delivery.spec.ts` | Verified |
| 21 | Internal self-delivery rider assignment | Full E2E (`VA-DEL-01`) + Unit | `razorpay-delivery.spec.ts` (`/admin/orders/[id]` -> `/admin/delivery`) | Verified |
| 22 | Successful delivery (`/delivery-staff`) | Full E2E mobile (`390px`) + Unit | `razorpay-delivery.spec.ts` + `razorpay-pdf.test.ts` | Verified |
| 23 | Failed delivery recording (`attempt_count`) | Unit & Integration | `razorpay-pdf.test.ts` (`Delivery Failed` -> retry `Delivered`, `attempt_count === 2`) | Verified |
| 24 | Full refund + optional stock restore | Integration | `razorpay-pdf.test.ts` (`REFUNDED`, `CANCELLED`) | Verified (Simulated Gateway) |
| 25 | Partial refund + over-refund guard | Full E2E Modal + Unit | `razorpay-delivery.spec.ts` (₹50) + `razorpay-pdf.test.ts` (`PARTIALLY_REFUNDED`) | Verified (Simulated Gateway) |
| 26 | Unauthorized receipt download blocking | Full E2E + Integration | `razorpay-delivery.spec.ts` (`403`) + `razorpay-pdf.test.ts` (`null`) | Verified |
| 27 | Unauthorized admin & tracking blocking | Full E2E | `razorpay-delivery.spec.ts` (`/admin/* -> /admin/login`, `401`, `400`, `404`) | Verified |
| 28 | Simultaneous last-stock order race protection | Integration Concurrency (`Promise.allSettled`) | `razorpay-pdf.test.ts` (`1 fulfilled`, `1 rejected` via `withDemoOrderLock`) | Verified (Demo Lock) |
| 29 | Payment reconciliation (`Refresh Status`) | Full E2E | `razorpay-delivery.spec.ts` (`/admin/orders/[id]`) | Verified |
| 30 | Responsive viewports & 6 CSV financial exports | Full E2E (`360px`, `390px`, `768px`, `1440px`) | `razorpay-delivery.spec.ts` (`<= 1px` overflow; `200 text/csv` on all 6 endpoints) | Verified |

---

## 3. Items Remaining Unverified Until Owner Credentials Provided

1. **Live Razorpay Dashboard Test Mode Hosted Checkout UI:** Real `checkout.js` modal flow using owner `rzp_test_...` credentials and Razorpay Test Cards/UPI IDs.
2. **Incoming Razorpay Server Webhooks:** Real HTTPS webhook delivery from Razorpay servers to deployed `/api/webhooks/razorpay`.
3. **Resend Email Inbox Delivery:** Actual SMTP/API transmission to customer inbox and owner `ADMIN_NOTIFICATION_EMAIL` using verified sender domain and `EMAIL_API_KEY`.
4. **Live Supabase RPCs & RLS Policies:** Applying migrations `0001`–`0004` to a production Supabase PostgreSQL instance and verifying live multi-user transactions.
5. **Network Throttling Profiles:** Playwright ran at viewport dimensions `320px`–`1440px` without Chrome DevTools Slow-3G packet throttling simulation.
