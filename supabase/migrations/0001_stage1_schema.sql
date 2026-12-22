-- ============================================================================
-- Migration 0001: Stage 1 Local-First Indian Atta & Food E-Commerce Schema
-- Postgres 17 / Supabase compatible. All monetary values stored in integer paise.
-- ============================================================================

create extension if not exists pgcrypto;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. admin_profiles
create table if not exists public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'owner' check (role in ('owner', 'manager', 'editor')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_mr text not null,
  name_hi text not null,
  description_en text not null default '',
  description_mr text not null default '',
  description_hi text not null default '',
  icon_key text not null default 'wheat',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  slug text not null unique,
  name_en text not null,
  name_mr text not null,
  name_hi text not null,
  short_desc_en text not null default '',
  short_desc_mr text not null default '',
  short_desc_hi text not null default '',
  description_en text not null default '',
  description_mr text not null default '',
  description_hi text not null default '',
  ingredients_en text not null default '',
  ingredients_mr text not null default '',
  ingredients_hi text not null default '',
  allergen_info_en text not null default '',
  allergen_info_mr text not null default '',
  allergen_info_hi text not null default '',
  storage_instructions_en text not null default '',
  storage_instructions_mr text not null default '',
  storage_instructions_hi text not null default '',
  shelf_life_en text not null default '[OWNER TO CONFIRM VERIFIED SHELF LIFE]',
  shelf_life_mr text not null default '[मालकांनी प्रमाणित शेल्फ-लाइफ भरावे]',
  shelf_life_hi text not null default '[मालिक द्वारा प्रमाणित शेल्फ-लाइफ जोड़ें]',
  manufacturer_info_en text not null default '[OWNER TO CONFIGURE MANUFACTURER & PACKER DETAILS]',
  manufacturer_info_mr text not null default '[उत्पादक व पॅकर तपशील भरणे बाकी]',
  manufacturer_info_hi text not null default '[निर्माता और पैकर विवरण भरना बाकी]',
  customer_care_info text not null default '[CUSTOMER CARE PLACEHOLDER]',
  is_featured boolean not null default false,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  packaging_concept_only boolean not null default true,
  confirmed_units_sold integer not null default 0 check (confirmed_units_sold >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. product_variants
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  pack_label_en text not null,
  pack_label_mr text not null,
  pack_label_hi text not null,
  weight_grams integer not null check (weight_grams > 0),
  mrp_paise integer not null check (mrp_paise >= 0),
  selling_price_paise integer not null check (selling_price_paise > 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  reserved_qty integer not null default 0 check (reserved_qty >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  image_url text,
  pouch_color_hex text not null default '#173F2B',
  is_active boolean not null default true,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint selling_lte_mrp_chk check (mrp_paise = 0 or selling_price_paise <= mrp_paise),
  constraint reserved_lte_stock_chk check (reserved_qty <= stock_qty)
);

-- 5. product_images
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  image_url text not null,
  alt_en text not null default '',
  alt_mr text not null default '',
  alt_hi text not null default '',
  is_concept_render boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

-- 6. customers (minimal Stage 1 local buyer record)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  district text not null,
  taluka text not null,
  village_or_town text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  customer_type text not null default 'household' check (customer_type in ('household', 'retailer', 'hotel_restaurant', 'other')),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  district_snapshot text not null,
  taluka_snapshot text not null,
  village_or_town_snapshot text not null,
  pincode_snapshot text not null check (pincode_snapshot ~ '^[1-9][0-9]{5}$'),
  address_line text not null default '',
  customer_type text not null default 'household' check (customer_type in ('household', 'retailer', 'hotel_restaurant', 'other')),
  preferred_language text not null default 'mr' check (preferred_language in ('mr', 'en', 'hi')),
  order_channel text not null default 'whatsapp' check (order_channel in ('whatsapp', 'enquiry_form', 'admin_manual')),
  payment_method text not null default 'cod' check (payment_method in ('cod', 'upi_verified', 'pickup', 'pending')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending_verification', 'paid_cod', 'paid_upi_verified', 'paid_pickup', 'refunded')),
  order_status text not null default 'pending_confirmation' check (order_status in ('pending_confirmation', 'confirmed', 'processing', 'packed', 'out_for_delivery', 'delivered', 'cancelled', 'returned')),
  subtotal_paise integer not null check (subtotal_paise >= 0),
  delivery_fee_paise integer not null default 0 check (delivery_fee_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  whatsapp_message_snapshot text not null default '',
  customer_notes text not null default '',
  admin_notes text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. order_items (price & weight snapshots protect historical order accuracy)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  product_name_snapshot text not null,
  pack_label_snapshot text not null,
  weight_grams_snapshot integer not null check (weight_grams_snapshot > 0),
  unit_price_paise_snapshot integer not null check (unit_price_paise_snapshot > 0),
  quantity integer not null check (quantity > 0),
  line_total_paise integer not null check (line_total_paise >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. inventory_movements
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  movement_type text not null check (movement_type in ('restock', 'order_reserve', 'order_confirm', 'order_cancel_release', 'manual_adjustment', 'return_restock')),
  quantity_delta integer not null,
  previous_stock integer not null,
  new_stock integer not null,
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

-- 10. payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('cod', 'upi_verified', 'pickup', 'pending')),
  amount_paise integer not null check (amount_paise >= 0),
  status text not null default 'unpaid' check (status in ('unpaid', 'pending_verification', 'verified', 'failed', 'refunded')),
  reference_code text not null default '',
  upi_vpa_used text not null default '',
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. delivery_areas (Maharashtra District -> Taluka -> Village/Town -> PIN)
create table if not exists public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  district text not null,
  taluka text not null,
  village_or_town text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  service_status text not null default 'available' check (service_status in ('available', 'contact_to_confirm', 'unavailable')),
  delivery_fee_paise integer not null default 0 check (delivery_fee_paise >= 0),
  min_order_paise integer not null default 0 check (min_order_paise >= 0),
  free_delivery_threshold_paise integer check (free_delivery_threshold_paise is null or free_delivery_threshold_paise >= 0),
  pickup_available boolean not null default false,
  delivery_schedule_en text not null default '',
  delivery_schedule_mr text not null default '',
  delivery_schedule_hi text not null default '',
  is_suspended boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint delivery_area_unique_loc unique (pincode, district, taluka, village_or_town)
);

-- 12. customer_reviews (approved only visible publicly)
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  reviewer_name text not null,
  reviewer_location text not null default '',
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  comment text not null,
  language text not null default 'mr' check (language in ('mr', 'en', 'hi')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_verified_buyer boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 13. enquiries
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_type text not null default 'general' check (enquiry_type in ('general', 'unserviceable_area', 'bulk_order', 'product_question')),
  full_name text not null,
  phone text not null,
  email text not null default '',
  district text not null default '',
  taluka text not null default '',
  village_or_town text not null default '',
  pincode text not null default '',
  business_or_household text not null default 'household',
  message text not null,
  product_interest text not null default '',
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'closed')),
  admin_notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 14. business_settings (singleton row id = 1)
create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default '[BRAND NAME — CONFIGURE IN ADMIN]',
  brand_tagline_en text not null default 'Everyday stone-ground & milled grain staples for local families',
  brand_tagline_mr text not null default 'स्थानिक कुटुंबांसाठी दररोजचे ताजे व स्वच्छ धान्य पीठ',
  brand_tagline_hi text not null default 'स्थानीय परिवारों के लिए रोज़मर्रा का साफ़ और ताज़ा अनाज आटा',
  logo_url text not null default '',
  owns_mill boolean not null default true,
  whatsapp_number text not null default '',
  contact_phone text not null default '',
  contact_email text not null default '',
  business_address text not null default '[ADDRESS PLACEHOLDER — DISTRICT, MAHARASHTRA]',
  operating_hours_en text not null default '[CONFIGURE HOURS IN ADMIN]',
  operating_hours_mr text not null default '[वेळ अ‍ॅडमिनमध्ये भरा]',
  operating_hours_hi text not null default '[समय एडमिन में दर्ज करें]',
  fssai_number text not null default '',
  fssai_scope text not null default '[CONFIGURE FSSAI REGISTRATION SCOPE]',
  fssai_status_label text not null default 'FSSAI Registered (Number Pending Entry)',
  verified_upi_id text not null default '',
  verified_upi_payee_name text not null default '',
  cod_enabled boolean not null default true,
  pickup_enabled boolean not null default true,
  pickup_address text not null default '[CONFIGURE PICKUP POINT ADDRESS]',
  instagram_url text not null default '',
  facebook_url text not null default '',
  youtube_url text not null default '',
  google_maps_url text not null default '',
  default_language text not null default 'mr' check (default_language in ('mr', 'en', 'hi')),
  feature_organic_certified boolean not null default false,
  feature_online_payments boolean not null default false,
  feature_customer_accounts boolean not null default false,
  feature_3d_viewer boolean not null default true,
  is_demo_config boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 15. website_content
create table if not exists public.website_content (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  content_en jsonb not null default '{}'::jsonb,
  content_mr jsonb not null default '{}'::jsonb,
  content_hi jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 16. compliance_documents (internal launch readiness checklist & documents)
create table if not exists public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique,
  category text not null,
  title text not null,
  description text not null,
  status text not null default 'missing' check (status in ('missing', 'in_review', 'verified', 'not_applicable')),
  owner_value text not null default '',
  document_url text not null default '',
  verified_at timestamptz,
  notes text not null default '',
  updated_at timestamptz not null default timezone('utc', now())
);

-- Indexes for fast queries & RLS lookups
create index if not exists idx_admin_profiles_user_active on public.admin_profiles (user_id) where is_active = true;
create index if not exists idx_products_category on public.products (category_id);
create index if not exists idx_products_published_sort on public.products (is_published, sort_order);
create index if not exists idx_product_variants_product on public.product_variants (product_id);
create index if not exists idx_product_images_product on public.product_images (product_id, sort_order);
create index if not exists idx_orders_customer on public.orders (customer_id);
create index if not exists idx_orders_status_created on public.orders (order_status, created_at desc);
create index if not exists idx_orders_pincode on public.orders (pincode_snapshot);
create index if not exists idx_order_items_order on public.order_items (order_id);
create index if not exists idx_order_items_product on public.order_items (product_id);
create index if not exists idx_inventory_movements_variant on public.inventory_movements (variant_id, created_at desc);
create index if not exists idx_payments_order on public.payments (order_id);
create index if not exists idx_delivery_areas_pincode on public.delivery_areas (pincode);
create index if not exists idx_delivery_areas_district_taluka on public.delivery_areas (district, taluka);
create index if not exists idx_customer_reviews_status on public.customer_reviews (status, product_id);
create index if not exists idx_enquiries_status on public.enquiries (status, created_at desc);

-- Triggers for updated_at
create trigger trg_admin_profiles_updated before update on public.admin_profiles for each row execute function public.set_updated_at();
create trigger trg_categories_updated before update on public.categories for each row execute function public.set_updated_at();
create trigger trg_products_updated before update on public.products for each row execute function public.set_updated_at();
create trigger trg_product_variants_updated before update on public.product_variants for each row execute function public.set_updated_at();
create trigger trg_customers_updated before update on public.customers for each row execute function public.set_updated_at();
create trigger trg_orders_updated before update on public.orders for each row execute function public.set_updated_at();
create trigger trg_payments_updated before update on public.payments for each row execute function public.set_updated_at();
create trigger trg_delivery_areas_updated before update on public.delivery_areas for each row execute function public.set_updated_at();
create trigger trg_customer_reviews_updated before update on public.customer_reviews for each row execute function public.set_updated_at();
create trigger trg_enquiries_updated before update on public.enquiries for each row execute function public.set_updated_at();
create trigger trg_business_settings_updated before update on public.business_settings for each row execute function public.set_updated_at();
create trigger trg_website_content_updated before update on public.website_content for each row execute function public.set_updated_at();
create trigger trg_compliance_documents_updated before update on public.compliance_documents for each row execute function public.set_updated_at();
