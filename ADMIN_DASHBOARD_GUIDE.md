# VIRAT AATA — Protected Admin Operations Guide

All administrative routes (`/admin`, `/admin/orders`, `/admin/orders/<id>`, `/admin/delivery`, `/admin/payments`) and `/api/admin/*` endpoints require a verified administrator session (Supabase Auth `admin_profiles` check in production, or signed `DEMO_ADMIN_PASSCODE` cookie in Demo Mode).

---

## 1. Navigation Structure (`AdminSubNav`)

- **Overview & Catalog (`/admin`)**: KPI summary cards (Today's Orders, Today's Captured Payments, Confirmed Orders, Fulfilment Queue, Pending Settlements, Monthly Gross Sales), **Owner Order & Payment Alerts** feed, plus tabs for **Orders**, **Products & Inventory**, **Delivery Areas**, **Customers & Reviews**, and **Settings & Compliance**.
- **Orders Console (`/admin/orders`)**: Search by Order ID, customer name, 10-digit phone, village, taluka, district, or PIN; filter by date (IST), payment status, order status, or district; export **Orders CSV**.
- **Order Detail (`/admin/orders/<id>`)**: Full shipping breakdown, itemised totals, receipt download, printable **Packing Slip** & **Delivery Slip**, **Call / WhatsApp Customer**, rider assignment, manual fulfilment step updates (`PREPARING`, `PACKED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RESCHEDULED`, `CANCELLED`), **Refresh Status from Razorpay**, **Initiate Refund**, and timestamped audit timeline (`order_status_history`).
- **Self-Delivery (`/admin/delivery`)**: Village/PIN route grouping, printable manifests, internal delivery personnel directory, and route cost calculator.
- **Payments & Settlements (`/admin/payments`)**: Separate display of **Gross Order Value**, **Captured Online Payments**, **Reported Gateway Fees + Tax**, **Refunds Processed**, **Verified Bank Settlements**, and **Pending Settlement Estimate**; manual/CSV settlement entry or Razorpay Settlement Sync; plus 6 one-click CSV downloads.

---

## 2. Metrics Honesty Rules

- **Confirmed Gross Sales / Captured Payments** are never labelled as **Net Profit**.
- **Bank Settlements** track verified payouts from Razorpay (with UTR number and settlement date) separately from instant capture confirmation.
- If no settlements have been recorded yet, `/admin/payments` displays `"Awaiting settlement information."`.

---

## 3. CSV Exports Available

All exports are protected by administrator authentication and protected against spreadsheet CSV formula injection (`sanitizeCsvCell` prefixes leading `=`, `+`, `-`, `@`):

1. `GET /api/admin/orders?format=csv` — Complete order & customer summary export
2. `GET /api/admin/settlements?export=payments` — Captured/online payment ledger
3. `GET /api/admin/settlements?export=refunds` — Refunds ledger
4. `GET /api/admin/settlements?export=delivery_expenses` — Fuel, labour & route cost log
5. `GET /api/admin/settlements?export=settlements` — Bank settlements & UTR records
6. `GET /api/admin/settlements?export=monthly_sales` — Monthly sales aggregate (IST)
