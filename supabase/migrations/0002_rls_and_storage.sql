-- ============================================================================
-- Migration 0002: Strict Row-Level Security (RLS) & Storage Buckets
-- Follows Supabase Postgres Best Practices:
--   - RLS enabled on every public table
--   - (select auth.uid()) wrapped for query plan caching
--   - TO authenticated / TO anon specified explicitly (never auth.role())
--   - UPDATE policies include both USING and WITH CHECK
--   - Private PII / orders / compliance tables locked to active admins only
-- ============================================================================

alter table public.admin_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.delivery_areas enable row level security;
alter table public.customer_reviews enable row level security;
alter table public.enquiries enable row level security;
alter table public.business_settings enable row level security;
alter table public.website_content enable row level security;
alter table public.compliance_documents enable row level security;

-- 1. admin_profiles: an authenticated user can only read their own profile row
create policy "admin_profiles_select_own"
  on public.admin_profiles for select
  to authenticated
  using (user_id = (select auth.uid()));

-- 2. Public storefront read policies (non-PII catalog & config)
create policy "categories_public_read"
  on public.categories for select
  to anon, authenticated
  using (is_active = true);

create policy "categories_admin_all"
  on public.categories for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "products_public_read"
  on public.products for select
  to anon, authenticated
  using (is_published = true);

create policy "products_admin_all"
  on public.products for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "variants_public_read"
  on public.product_variants for select
  to anon, authenticated
  using (
    is_active = true
    and exists (
      select 1 from public.products p
      where p.id = product_variants.product_id and p.is_published = true
    )
  );

create policy "variants_admin_all"
  on public.product_variants for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "product_images_public_read"
  on public.product_images for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.is_published = true
    )
  );

create policy "product_images_admin_all"
  on public.product_images for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "delivery_areas_public_read"
  on public.delivery_areas for select
  to anon, authenticated
  using (true);

create policy "delivery_areas_admin_all"
  on public.delivery_areas for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

-- Reviews: public sees only approved reviews; public inserts forced to pending via API
create policy "reviews_public_read_approved"
  on public.customer_reviews for select
  to anon, authenticated
  using (status = 'approved');

create policy "reviews_admin_all"
  on public.customer_reviews for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "business_settings_public_read"
  on public.business_settings for select
  to anon, authenticated
  using (id = 1);

create policy "business_settings_admin_all"
  on public.business_settings for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "website_content_public_read"
  on public.website_content for select
  to anon, authenticated
  using (is_active = true);

create policy "website_content_admin_all"
  on public.website_content for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

-- 3. Private operational tables (admin-only; public mutations go through validated Next.js API routes)
create policy "inventory_movements_admin_all"
  on public.inventory_movements for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "customers_admin_all"
  on public.customers for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "orders_admin_all"
  on public.orders for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "order_items_admin_all"
  on public.order_items for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "payments_admin_all"
  on public.payments for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "enquiries_admin_all"
  on public.enquiries for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "compliance_documents_admin_all"
  on public.compliance_documents for all
  to authenticated
  using (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

-- 4. Storage Buckets & Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/avif', 'image/jpeg', 'image/png']),
  ('compliance-docs', 'compliance-docs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "product_images_bucket_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

create policy "product_images_bucket_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "product_images_bucket_admin_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "product_images_bucket_admin_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );

create policy "compliance_docs_bucket_admin_all"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'compliance-docs'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  )
  with check (
    bucket_id = 'compliance-docs'
    and exists (
      select 1 from public.admin_profiles ap
      where ap.user_id = (select auth.uid()) and ap.is_active = true
    )
  );
