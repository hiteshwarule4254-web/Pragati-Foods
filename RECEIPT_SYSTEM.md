# VIRAT AATA — Automatic PDF Payment Receipt System

Every verified online payment automatically unlocks a server-generated A4 PDF receipt suitable for mobile viewing and desktop printing.

---

## 1. Implementation Details

- **PDF Library:** [`pdf-lib`](file:///package.json) + `@pdf-lib/fontkit`
- **Unicode Typography:** [`src/lib/pdf/fonts/NotoSans-Regular.ttf`](file:///src/lib/pdf/fonts/NotoSans-Regular.ttf) and [`NotoSans-Bold.ttf`](file:///src/lib/pdf/fonts/NotoSans-Bold.ttf) so the Indian Rupee symbol (`₹`) renders accurately across all PDF viewers.
- **Next.js Output Tracing:** [`next.config.ts`](file:///next.config.ts) includes `outputFileTracingIncludes` for `./src/lib/pdf/fonts/**/*` on `/api/receipts/download` and `/api/payments/razorpay/verify` so serverless deployments on Vercel always bundle both font files.
- **Generator Module:** [`src/lib/pdf/receipt-generator.ts`](file:///src/lib/pdf/receipt-generator.ts)
- **Download Endpoint:** `GET /api/receipts/download?order=<VA-YYYY-XXXXXX>&token=<receipt_token>`

---

## 2. Receipt Security & Authorization

- Customers receive a cryptographically random 48-char hex `receipt_token` saved per order.
- `/api/receipts/download` rejects requests that:
  - Lack an authenticated Admin session **and** lack a constant-time matching `token` (`403 Forbidden`)
  - Request a receipt for an order whose `payment_status` is not `PAID`, `PARTIALLY_REFUNDED`, or `REFUNDED` (`404 Not Found`)
- Authenticated administrators on `/admin/orders/<id>` can download any verified receipt without needing the customer token.
- Re-downloading or webhook/email regeneration reuses the exact immutable `payment_receipts.receipt_number` (`RCPT-VA-000001`).

---

## 3. Receipt Layout & Legal Separation

- **Branding:** `#173F2B` Deep Forest Green headings, `#D9A441` Wheat Gold accent bars, white printable A4 canvas (`595.28 x 841.89 pt`), and the **VA** brand emblem.
- **Header Fields:** Business name (**VIRAT AATA**), physical address, customer care phone, business email, FSSAI registration number (when configured), and payment status badge (`PAID — PAYMENT VERIFIED`).
- **Transaction Metadata (IST):** Receipt number, Order ID (`VA-...`), Order Date (IST), Payment Date (IST), Razorpay Payment ID, Razorpay Order ID, Payment Method, Currency (`INR`).
- **Itemised Table & Payment Summary:** Serial number, item description, pack size, qty, unit price, line total, subtotal, discount, delivery charges, applicable taxes, grand total, amount paid, and outstanding balance.
- **Payment Receipt vs. GST Tax Invoice:**
  - By default (`is_gst_tax_invoice = false`), documents are titled **OFFICIAL PAYMENT RECEIPT** and state: *"Note: This document is a payment receipt, not a GST tax invoice."*
  - GSTIN is **only** printed and titled **TAX INVOICE & PAYMENT RECEIPT** if `business_settings.gstin` is verified and `is_gst_tax_invoice` is explicitly enabled after tax configuration review.

---

## 4. Output Filename Format

`VIRAT-AATA-Receipt-<ORDER_NUMBER>.pdf`
Example: `VIRAT-AATA-Receipt-VA-2026-000001.pdf`
