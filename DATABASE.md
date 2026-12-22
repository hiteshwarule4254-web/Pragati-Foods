# Database Architecture & Schema Documentation

## 1. Design Principles

- **Monetary Precision**: All prices, MRPs, delivery fees, thresholds, and order totals are stored as **integer paise** (`integer` in PostgreSQL, e.g., `₹225` = `22500` paise) to prevent floating-point rounding bugs.
- **Server-Side Authority**: Client requests only send `variantId`, `quantity`, and location identifiers. Totals, delivery charges, and free-shipping eligibility are recalculated strictly on the server from database rows.
- **Overselling Prevention**: `public.create_order_enquiry(...)` acquires `FOR UPDATE` row locks on `product_variants` inside a single PostgreSQL transaction, verifies `stock_qty - reserved_qty >= quantity`, increments `reserved_qty`, and records an `inventory_movements` ledger entry.
- **Immutable Order Snapshots**: `orders` and `order_items` store name, pack label, weight, price, location, and WhatsApp message snapshots so later catalog edits never alter historical orders.

---

## 2. Relational Tables (16 Tables)

1. `admin_profiles` — Maps `auth.users(id)` to admin role (`owner`, `manager`, `editor`) and `is_active`.
2. `categories` — Multilingual category directory (`name_en`, `name_mr`, `name_hi`, `slug`, `sort_order`).
3. `products` — Published/archived catalog items with trilingual descriptions, ingredients, allergens, storage, shelf life, manufacturer declarations, and `confirmed_units_sold`.
4. `product_variants` — Independent SKU pack sizes (`weight_grams`, `mrp_paise`, `selling_price_paise`, `stock_qty`, `reserved_qty`, `low_stock_threshold`, `pouch_color_hex`).
5. `product_images` — Ordered product gallery URLs with `is_concept_render` flag.
6. `inventory_movements` — Full audit log of `restock`, `order_reserve`, `order_confirm`, `order_cancel_release`, `manual_adjustment`, and `return_restock`.
7. `customers` — Minimal Stage 1 customer contact and Maharashtra location record.
8. `orders` — Order enquiries (`pending_confirmation` through `delivered`/`cancelled`/`returned`), payment status, and location snapshots.
9. `order_items` — Line-item price & weight snapshots per order.
10. `payments` — Stage 1 manual payment log (`cod`, `upi_verified`, `pickup`) with verification timestamps.
11. `delivery_areas` — Maharashtra `district`, `taluka`, `village_or_town`, 6-digit `pincode`, `service_status`, fees, minimum order, free delivery threshold, pickup flag, and `is_suspended`.
12. `customer_reviews` — Stores submitted feedback (`pending` by default); only `approved` rows are visible publicly.
13. `enquiries` — General, unserviceable-area, and bulk (kirana/hotel) enquiries.
14. `business_settings` — Singleton config row (`id = 1`) holding brand details, FSSAI number, verified UPI ID, mill ownership flag, and Stage 2 feature flags.
15. `website_content` — Multilingual JSONB store for announcements, story, production steps, FAQs, and legal policies.
16. `compliance_documents` — Internal admin-only launch readiness checklist and document tracking.

---

## 3. Row-Level Security (RLS) Summary

- **Public Storefront (`anon`, `authenticated`)**: Read-only access to active categories, published products, active variants, product images, delivery areas, `approved` reviews, `business_settings`, and active `website_content`.
- **Restricted Operational Tables**: `orders`, `order_items`, `customers`, `payments`, `inventory_movements`, `enquiries`, and `compliance_documents` deny all public access; only authenticated active admins listed in `admin_profiles` (or server-side `service_role` handlers) can access them.
- **Locked Transactional RPCs**: `public.create_order_enquiry` and `public.transition_order_status` revoke `EXECUTE` from `PUBLIC`, `anon`, and `authenticated`, granting `EXECUTE` strictly to `service_role`.
- **Storage Buckets**: `product-images` allows public read + admin write (<= 5 MB WebP/AVIF/JPEG/PNG). `compliance-docs` is private to active admins only.
