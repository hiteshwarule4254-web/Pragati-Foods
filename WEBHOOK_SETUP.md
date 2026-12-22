# VIRAT AATA — Razorpay Webhook Setup & Operations Guide

The protected webhook endpoint ensures **VIRAT AATA** never misses a captured payment even when a customer's mobile network drops or browser tab closes mid-checkout.

---

## 1. Webhook Endpoint

- **Method & Path:** `POST /api/webhooks/razorpay`
- **Source File:** [`src/app/api/webhooks/razorpay/route.ts`](file:///src/app/api/webhooks/razorpay/route.ts)

### Security Guarantees

1. Reads the exact **unparsed raw text body** (`await request.text()`) before `JSON.parse` so formatting differences never break signature validation.
2. Validates `x-razorpay-signature` using HMAC-SHA256 against server-only `RAZORPAY_WEBHOOK_SECRET` with constant-time comparison (`crypto.timingSafeEqual`).
3. Rejects forged or mismatched signatures with HTTP `400`.
4. Uses Razorpay's `x-razorpay-event-id` header stored with a unique constraint in `payment_webhook_events.razorpay_event_id` so duplicate deliveries return `{ ok: true, deduplicated: true }` without double-deducting inventory, double-creating receipts, or repeating customer/owner emails.

---

## 2. Supported Webhook Events

Subscribe to the following events in **Razorpay Dashboard -> Account & Settings -> Webhooks**:

| Razorpay Event | Server Behavior |
|---|---|
| `payment.authorized` | Updates payment status to `AUTHORIZED` while awaiting capture; keeps `AWAITING_PAYMENT`. |
| `payment.captured` | Confirms payment (`PAID` + `CONFIRMED`), commits reservation/stock deduction, creates receipt `RCPT-VA-...`, triggers owner/customer notifications. |
| `order.paid` | Idempotent capture confirmation (handles out-of-order delivery alongside `payment.captured`). |
| `payment.failed` | Marks payment attempt & order status as `FAILED` and records error description without deducting stock. |
| `refund.created` | Synchronizes `refunds` status to `refund_processing` when refund was initiated via Razorpay dashboard. |
| `refund.processed` | Updates `refunds.status = 'refunded'` / `'partially_refunded'` and updates order `payment_status` (`REFUNDED` or `PARTIALLY_REFUNDED`). |
| `refund.failed` | Updates `refunds.status = 'refund_failed'` and preserves original paid balance cleanly. |

---

## 3. Setting Up the Webhook in Razorpay Dashboard

1. Sign in to **Razorpay Dashboard** (choose **Test Mode** first; repeat later for **Live Mode**).
2. Go to **Account & Settings -> Webhooks -> + Add New Webhook**.
3. Enter **Webhook URL**:
   - Production: `https://<your-domain>/api/webhooks/razorpay`
   - Staging/Preview: your Vercel preview URL (or local tunnel during manual testing)
4. Generate a strong random **Secret** (or copy Razorpay's secret) and store it as `RAZORPAY_WEBHOOK_SECRET` in Vercel environment variables.
5. Check the active events listed in Section 2 and click **Create Webhook**.
6. If any payment remains `PENDING` due to a missed webhook during downtime, click **Refresh Status from Razorpay** inside `/admin/orders/<id>` to query `razorpay.orders.fetchPayments` manually.
