# Stage 2 & Stage 3 Expansion Roadmap

This Stage 1 application is built with clean feature flags (`business_settings` & environment variables) and relational foreign keys so Stage 2 and Stage 3 features attach cleanly without rebuilding the storefront or database.

---

## Stage 2 Upgrades (Regional Growth & Verified Branding)

1. **Verified Organic Certification**:
   - Upload accredited organic certificate to private `compliance-docs` bucket.
   - Enable `feature_organic_certified = true` in `business_settings` to unlock certified organic badges and relax the Stage 1 organic claim guard.
2. **Registered Brand Identity & Commercial Packaging**:
   - Upload final commercial pack photography to Supabase Storage `product-images` bucket.
   - Set `packaging_concept_only = false` per product and update `ConceptPouch3D` textures to final print artwork.
3. **Online Payment Gateway (Razorpay / Cashfree / UPI Intent)**:
   - Enable `feature_online_payments = true`.
   - Add `/api/payments/webhook` Route Handler verifying cryptographic gateway signatures before creating/updating `payments.status = 'verified'` and moving order status out of `pending_confirmation`.
4. **Regional Courier Integration (Shiprocket / Delhivery / Local Partners)**:
   - Extend `delivery_areas` with `zone_type` (`local_van` vs `courier`) and integrate parcel weight summation from `order_items.weight_grams_snapshot`.
5. **Maharashtra-Wide Expansion**:
   - Bulk import Maharashtra district/taluka PIN mappings into `delivery_areas` via CSV import script.

---

## Stage 3 Upgrades (Pan-India & Automated Operations)

1. **Customer Accounts & Order History**: Enable Supabase Auth OTP/phone login for customers (`feature_customer_accounts = true`) linking `customers.auth_user_id`.
2. **Subscriptions & Repeat Orders**: Add `subscriptions` table + Vercel Schedules (`@vercel/schedules`) for monthly 5 kg / 10 kg household atta deliveries.
3. **Multiple Warehouses / Mills**: Add `warehouses` table and split `product_variants` stock into `warehouse_inventory`.
4. **Distributor / Kirana Portal**: Add B2B tier pricing table (`price_lists`) linked to `customers.customer_type = 'retailer'`.
5. **Advanced Analytics**: Connect Vercel Custom Metrics (`metric()`) dashboards and scheduled sales summaries.
