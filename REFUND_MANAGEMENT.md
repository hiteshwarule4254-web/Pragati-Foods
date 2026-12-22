# VIRAT AATA — Cancellation & Refund Management Guide

Refunds are issued exclusively by authenticated administrators from `/admin/orders/<id>` and execute against the original verified Razorpay payment via `POST /api/admin/refunds/create`.

---

## 1. Safety & Duplicate-Refund Controls

1. Only orders with a verified `razorpay_payment_id` and status `PAID` or `PARTIALLY_REFUNDED` are eligible.
2. Before processing, the server computes:
   - Original order payable amount (`total_paise`)
   - Sum of existing non-failed refunds in `refunds`
   - Exact **Remaining Refundable Balance**
3. Over-refunds (`amountPaise > remainingRefundable`) and concurrent overlapping refunds (`refund_requested` / `refund_processing`) are strictly rejected on the backend.
4. Explicit administrator confirmation (summary modal + confirmation checkbox) is required in the UI before calling the API.
5. Original transaction and order records are **never deleted**; refund entries preserve complete financial lineage.

---

## 2. Full vs. Partial Refunds

- **Partial Refund:** Adjust the proposed INR amount below the remaining refundable balance (for example, returning ₹50 for one damaged pack while keeping the rest of the order fulfilled). Sets order payment status to `PARTIALLY_REFUNDED` and refund record to `partially_refunded` / `refund_processing`.
- **Full Refund:** Refunding the complete remaining balance marks the order `REFUNDED` and transitions `order_status` to `CANCELLED` once processed.

---

## 3. Inventory Restoration Policy

During refund confirmation, the administrator sees an explicit checkbox:
> *"Restore stock quantities back into inventory (check ONLY if packs are physically undamaged and verified returned)"*

- **Default:** `false` (unchecked) — opened, perishable, or transit-damaged flour pouches must **not** automatically return to sellable inventory without physical inspection.
- **When Checked:** Stock quantities are credited back to `product_variants.stock_qty` on the backend.

---

## 4. Refund Status Lifecycle & Customer Notifications

- Separate statuses tracked cleanly:
  - `refund_requested`
  - `refund_processing`
  - `partially_refunded`
  - `refunded`
  - `refund_failed`
- Razorpay webhook events (`refund.created`, `refund.processed`, `refund.failed`) synchronize asynchronous bank refund progress automatically to `refunds` and `orders`.
- When customer email (`order.customer_email`) and `EMAIL_API_KEY` are configured, Resend automatically emails refund confirmation details to the customer.
