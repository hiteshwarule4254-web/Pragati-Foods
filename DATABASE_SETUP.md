# VIRAT AATA — Supabase PostgreSQL Setup Guide

Stage 1 uses **Supabase PostgreSQL** with integer paise monetary columns, UTC storage timestamps (formatted for **Asia/Kolkata** in the UI, emails, and PDF receipts), atomic `FOR UPDATE` row locking RPCs, and strict Row-Level Security (RLS).

---

## 1. Migration Sequence (Strictly Additive)

Run migrations in numerical order inside the Supabase SQL Editor or via Supabase CLI:

1. [`supabase/migrations/0001_stage1_schema.sql`](file:///supabase/migrations/0001_stage1_schema.sql) — Core catalog, variants, images, categories, customers, orders, payments, delivery areas, reviews, enquiries, compliance, settings
2. [`supabase/migrations/0002_rls_and_storage.sql`](file:///supabase/migrations/0002_rls_and_storage.sql) — Core RLS policies and image storage rules
3. [`supabase/migrations/0003_order_rpc_and_seed.sql`](file:///supabase/migrations/0003_order_rpc_and_seed.sql) — Base order enquiry RPC & seed structure
4. [`supabase/migrations/0004_razorpay_receipts_self_delivery.sql`](file:///supabase/migrations/0004_razorpay_receipts_self_delivery.sql) — Razorpay payments, webhooks, PDF receipts, refunds, settlements, and self-delivery tables + atomic RPCs

> **Safe Preservation Guarantee:** Migration `0004` uses `create table if not exists`, `create sequence if not exists`, and `alter table ... add column if not exists` so existing Stage 1 rows and product configurations are preserved without data loss.

---

## 2. Schema Highlights in Migration `0004`

- **Sequences:** `public.va_order_seq` (`VA-YYYY-000001`), `public.va_receipt_seq`
- **Extended Tables:** `business_settings`, `delivery_areas`, `orders`, `payments`
- **New Tables Added:**
  - `customer_addresses` (structured 11-field Indian shipping address)
  - `delivery_personnel` (internal VIRAT AATA drivers/riders)
  - `inventory_reservations` (time-bound stock locks during Razorpay checkout)
  - `payment_attempts` (per-gateway attempt audit)
  - `payment_webhook_events` (deduplicated via unique `razorpay_event_id`)
  - `payment_receipts` (immutable unique `receipt_number` per order)
  - `refunds` (`refund_requested` / `refund_processing` / `partially_refunded` / `refunded` / `refund_failed`)
  - `settlements` & `settlement_items` (UTR bank payouts separate from captures)
  - `deliveries` & `delivery_expenses` (internal self-delivery & fuel/labour cost tracking)
  - `order_status_history` (timestamped customer/admin timeline)
  - `notifications` & `audit_logs`
- **Atomic PostgreSQL RPCs:**
  - `public.release_expired_reservations()` — Releases held `reserved_qty` when unpaid checkouts expire
  - `public.create_razorpay_pending_order(...)` — Validates area, enforces daily capacity and minimum order, locks variants `FOR UPDATE` in sorted order, creates `VA-YYYY-XXXXXX` order, reserves stock atomically
  - `public.confirm_razorpay_payment(...)` — Verifies exact paise match, deducts physical stock once, issues immutable receipt number once, appends timeline events

---

## 3. Creating Your First Administrator Profile

1. Enable **Email + Password** authentication in Supabase Authentication.
2. Create your admin user in Supabase Auth (or sign up via Auth).
3. Insert that user's `uuid` into `public.admin_profiles` with `is_active = true` via SQL Editor so all RLS admin policies authorize that account cleanly.

---

## 4. Demonstration Mode vs. Production Mode

- When Supabase keys are empty in `.env.local`, the app runs in local **Demo Mode** (using [`src/lib/data/demo-store.ts`](file:///src/lib/data/demo-store.ts) persisted locally to `.demo-data/`).
- Once Supabase credentials and `0001`–`0004` migrations are ready in production, set `NEXT_PUBLIC_DEMO_MODE=false`.
