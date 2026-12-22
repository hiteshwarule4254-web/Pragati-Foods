# VIRAT AATA — Payment & Order Lifecycle Architecture

This document describes the end-to-end payment security architecture implemented in Stage 1 for **VIRAT AATA** without altering existing storefront, WhatsApp enquiry, or visual brand systems.

---

## 1. End-to-End Flow

1. **Cart & Local Delivery Validation (`POST /api/checkout/validate`)**
   - Reads product prices and stock strictly from server storage (`commerce-repository.ts` -> Supabase or Demo store).
   - Verifies that the selected PIN code, district, taluka, and village exist in `delivery_areas`, are `service_status = 'available'`, not `is_suspended`, and within any `daily_order_capacity`.
   - Rejects `unavailable` or `contact_to_confirm` locations before any payment order can be created.
   - Enforces `min_order_paise` and computes `subtotal_paise`, `delivery_fee_paise`, and `total_paise` strictly in integer **paise**.

2. **Idempotent Internal Pending Order (`POST /api/orders/create`)**
   - Protected by client `idempotency_key` (`orders.idempotency_key` unique index) so double-clicking **Pay Securely** never creates duplicate orders.
   - Generates a concurrency-safe sequential order ID (`VA-YYYY-000001` via Postgres `public.va_order_seq`).
   - Atomically locks variant rows (`FOR UPDATE` in Supabase RPC `create_razorpay_pending_order`, serialized lock in Demo Mode), prevents concurrent last-stock overselling, and creates time-bound `inventory_reservations` (`reservation_ttl_minutes`, default 15 minutes).
   - Initial state: `payment_status = 'PENDING'`, `order_status = 'AWAITING_PAYMENT'`.
   - Generates cryptographic `tracking_token` and `receipt_token`.

3. **Server Razorpay Order Creation (`POST /api/payments/razorpay/create-order`)**
   - Calls official `razorpay` SDK `orders.create` with verified `amount` in paise, `currency: 'INR'`, `receipt` (capped to 40 chars per Razorpay rules), and `razorpay_order_id` saved in `orders` and `payment_attempts`.
   - If the order is already `PAID`, returns HTTP `409` with `alreadyPaid: true` so the customer is never charged twice.

4. **Standard Checkout & Server Signature Verification (`POST /api/payments/razorpay/verify`)**
   - Customer completes payment inside Razorpay Standard Checkout (or Test Simulation Modal when test keys are not configured).
   - Client sends `internalOrderId`, `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`.
   - Server fetches `order.razorpay_order_id` from the database (never trusting a client-supplied order ID).
   - Verifies HMAC-SHA256 signature via `crypto.timingSafeEqual`.
   - Fetches authoritative payment details directly from `razorpay.payments.fetch(razorpay_payment_id)` and checks:
     - `payment.order_id === order.razorpay_order_id`
     - `payment.currency === 'INR'`
     - `payment.amount === order.total_paise`
     - `payment.status`:
       - `captured` -> commits `confirm_razorpay_payment`: marks `PAID`, `CONFIRMED`, deducts physical `stock_qty`, releases reservation, issues unique `RCPT-VA-...` record, sends non-blocking owner/customer alerts.
       - `authorized` -> sets `AUTHORIZED`, keeps `AWAITING_PAYMENT`, directs customer to `/order/pending`.
       - `failed` -> sets `FAILED`, directs customer to `/order/failed`.

5. **Delayed / Browser-Closed Recovery (`POST /api/webhooks/razorpay` & `/order/pending`)**
   - If the customer closes their browser after paying via UPI/NetBanking, Razorpay delivers `payment.captured` or `order.paid` webhook to `/api/webhooks/razorpay`.
   - `/order/pending` also polls `GET /api/orders/secure-status` (up to 5 automatic retries) which checks DB state and reconciles with Razorpay's API if needed.
   - If inventory reservation expired before a delayed capture, `late_payment_review_required` is set on the order so the owner is alerted for stock verification or refund.

---

## 2. Capture vs. Bank Settlement Separation

- **Captured Payment (`PAID`)** means Razorpay successfully collected funds from the customer under the VIRAT AATA merchant account.
- **Bank Settlement (`settlements`)** tracks when Razorpay actually transfers net payouts (after gateway fees and GST on gateway fees) into the business bank account with a UTR reference.
- `/admin/payments` displays both separately and shows `"Awaiting settlement information."` whenever settlement records have not yet been synced or imported.
