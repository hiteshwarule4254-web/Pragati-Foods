-- ============================================================================
-- PRAGATI FOODS — Home of VIRAT AATA
-- Complete Idempotent Production PostgreSQL Schema + RLS + Atomic Order RPCs
-- Run this once in Supabase SQL Editor for project: scrhxdmxczzaxvlinbqp
-- Safe to run cleanly on empty or partially initialized database.
-- ============================================================================

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create sequence if not exists public.order_number_seq start 1001;
create sequence if not exists public.va_order_seq start 1;
create sequence if not exists public.va_receipt_seq start 1;

create table if not exists public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'owner' check (role in ('owner', 'manager', 'editor')),
  portal_role text not null default 'ADMIN' check (portal_role in ('SUPER_ADMIN', 'ADMIN')),
  two_factor_enabled boolean not null default false,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

insert into public.brands (slug, name, tagline)
values ('virat-aata', 'VIRAT AATA', 'Flagship flour and grain staples brand of Pragati Foods')
on conflict (slug) do nothing;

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

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references public.brands(id) on delete set null,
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
  shelf_life_en text not null default '',
  shelf_life_mr text not null default '',
  shelf_life_hi text not null default '',
  manufacturer_info_en text not null default 'Pragati Foods, Krushna Nagar, Lonkheda, Nandurbar, Maharashtra – 425409, India.',
  manufacturer_info_mr text not null default 'प्रगती फूड्स, कृष्ण नगर, लोणखेडा, नंदुरबार, महाराष्ट्र – ४२५४०९.',
  manufacturer_info_hi text not null default 'प्रगति फूड्स, कृष्ण नगर, लोणखेडा, नंदुरबार, महाराष्ट्र – 425409.',
  customer_care_info text not null default '+91 9850770544 | pragatifoodspvt@gmail.com',
  is_featured boolean not null default false,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  packaging_concept_only boolean not null default true,
  confirmed_units_sold integer not null default 0 check (confirmed_units_sold >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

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
  manufacturing_cost_paise integer not null default 0 check (manufacturing_cost_paise >= 0),
  discount_label text,
  stock_qty integer not null default 0 check (stock_qty >= 0),
  reserved_qty integer not null default 0 check (reserved_qty >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  image_url text,
  pouch_color_hex text not null default '#12392B',
  is_active boolean not null default true,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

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

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  district text not null,
  taluka text not null,
  village_or_town text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  customer_type text not null default 'household',
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  house_number text not null default '',
  building_name text not null default '',
  street text not null default '',
  area text not null default '',
  village_or_town text not null default '',
  landmark text not null default '',
  taluka text not null default '',
  district text not null default '',
  state text not null default 'Maharashtra',
  pincode text not null default '',
  latitude double precision,
  longitude double precision,
  road_distance_metres integer,
  delivery_instructions text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.delivery_zones (
  id text primary key,
  label text not null,
  min_exclusive_metres integer not null,
  max_inclusive_metres integer not null,
  fee_paise integer,
  min_order_paise integer,
  free_delivery_threshold_paise integer,
  schedule_text text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.delivery_zones (id, label, min_exclusive_metres, max_inclusive_metres)
values
  ('ZONE_A', 'Zone A (0–5 km by road)', -1, 5000),
  ('ZONE_B', 'Zone B (Above 5–10 km by road)', 5000, 10000),
  ('ZONE_C', 'Zone C (Above 10–15 km by road)', 10000, 15000)
on conflict (id) do nothing;

create table if not exists public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  district text not null,
  taluka text not null,
  village_or_town text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  service_status text not null default 'available',
  delivery_fee_paise integer not null default 0 check (delivery_fee_paise >= 0),
  min_order_paise integer not null default 0 check (min_order_paise >= 0),
  free_delivery_threshold_paise integer,
  pickup_available boolean not null default false,
  delivery_schedule_en text not null default '',
  delivery_schedule_mr text not null default '',
  delivery_schedule_hi text not null default '',
  is_suspended boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.delivery_personnel (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  password_hash text,
  vehicle_label text not null default '',
  staff_code text not null unique,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  customer_email text,
  district_snapshot text not null,
  taluka_snapshot text not null,
  village_or_town_snapshot text not null,
  pincode_snapshot text not null,
  address_line text not null default '',
  customer_type text not null default 'household',
  preferred_language text not null default 'mr',
  order_channel text not null default 'razorpay_checkout',
  payment_method text not null default 'razorpay',
  payment_status text not null default 'PENDING',
  order_status text not null default 'AWAITING_PAYMENT',
  subtotal_paise integer not null check (subtotal_paise >= 0),
  delivery_fee_paise integer not null default 0 check (delivery_fee_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  idempotency_key text unique,
  razorpay_order_id text,
  razorpay_payment_id text,
  tracking_token text,
  receipt_token text,
  assigned_personnel_id uuid references public.delivery_personnel(id) on delete set null,
  whatsapp_message_snapshot text not null default '',
  customer_notes text not null default '',
  admin_notes text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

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

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  personnel_id uuid references public.delivery_personnel(id) on delete set null,
  scheduled_date date,
  road_distance_metres integer,
  delivery_zone_id text references public.delivery_zones(id) on delete set null,
  delivery_status text not null default 'Awaiting Preparation',
  attempt_count integer not null default 0,
  failure_reason text not null default '',
  delivery_notes text not null default '',
  confirmation_note text not null default '',
  delivered_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.delivery_expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  personnel_id uuid references public.delivery_personnel(id) on delete set null,
  route_label text not null default '',
  distance_km numeric(10, 2) not null default 0,
  vehicle_mileage_kmpl numeric(10, 2) not null default 0,
  fuel_price_paise integer not null default 0,
  fuel_cost_paise integer not null default 0,
  labour_cost_paise integer not null default 0,
  other_cost_paise integer not null default 0,
  total_cost_paise integer not null default 0,
  completed_deliveries_count integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null,
  amount_paise integer not null,
  status text not null default 'PENDING',
  reference_code text not null default '',
  upi_vpa_used text not null default '',
  verified_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  razorpay_order_id text not null unique,
  razorpay_payment_id text,
  amount_paise integer not null,
  currency text not null default 'INR',
  mode text not null default 'test',
  status text not null default 'created',
  method_used text not null default '',
  failure_reason text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  razorpay_event_id text not null unique,
  event_type text not null,
  razorpay_order_id text,
  razorpay_payment_id text,
  processing_status text not null default 'received',
  error_message text not null default '',
  received_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz
);

create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  receipt_number text not null unique,
  razorpay_payment_id text not null,
  razorpay_order_id text not null,
  amount_paid_paise integer not null,
  currency text not null default 'INR',
  is_gst_tax_invoice boolean not null default false,
  issued_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  razorpay_payment_id text not null,
  razorpay_refund_id text,
  amount_paise integer not null,
  reason text not null default '',
  status text not null default 'refund_requested',
  restore_inventory boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  razorpay_settlement_id text not null unique,
  gross_amount_paise integer not null default 0,
  fees_paise integer not null default 0,
  tax_paise integer not null default 0,
  net_amount_paise integer not null default 0,
  utr_number text not null default '',
  status text not null default 'pending',
  settled_at timestamptz,
  source text not null default 'manual',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  movement_type text not null,
  quantity_delta integer not null,
  previous_stock integer not null,
  new_stock integer not null,
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_batches (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('raw_material', 'finished_product', 'packaging')),
  name text not null,
  sku_or_code text not null,
  batch_number text not null,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  unit text not null default 'kg',
  quantity_available numeric(12, 2) not null default 0 check (quantity_available >= 0),
  reorder_level numeric(12, 2) not null default 10 check (reorder_level >= 0),
  unit_cost_paise integer not null default 0 check (unit_cost_paise >= 0),
  manufactured_date date,
  expiry_date date,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  reviewer_name text not null,
  reviewer_location text not null default '',
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  comment text not null,
  language text not null default 'mr',
  status text not null default 'pending',
  is_verified_buyer boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.customer_complaints (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  order_number text,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null default '',
  category text not null,
  subject text not null,
  message text not null,
  status text not null default 'open',
  admin_resolution_note text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  full_name text not null,
  email text not null default '',
  default_address jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  cert_type text not null,
  issuer text not null default '',
  certificate_number text not null default '',
  status text not null default 'pending',
  valid_until date,
  document_url text not null default '',
  verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_type text not null default 'general',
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
  status text not null default 'new',
  admin_notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'Pragati Foods',
  product_brand_name text not null default 'VIRAT AATA',
  brand_tagline_en text not null default 'Home of VIRAT AATA — Everyday Indian flours from Nandurbar, Maharashtra',
  brand_tagline_mr text not null default 'विराट आटा चे घर — नंदुरबार, महाराष्ट्रातील दररोजचे धान्य पीठ',
  brand_tagline_hi text not null default 'विराट आटा का घर — नंदुरबार, महाराष्ट्र से रोज़मर्रा का अनाज आटा',
  logo_url text not null default '',
  hero_banner_url text not null default '',
  hero_mobile_banner_url text not null default '',
  offer_banner_en text not null default '',
  offer_banner_mr text not null default '',
  offer_banner_hi text not null default '',
  owns_mill boolean not null default true,
  whatsapp_number text not null default '',
  contact_phone text not null default '+91 9850770544',
  contact_email text not null default 'pragatifoodspvt@gmail.com',
  business_address text not null default 'Krushna Nagar, Lonkheda, Nandurbar, Maharashtra – 425409, India.',
  dispatch_latitude double precision,
  dispatch_longitude double precision,
  max_delivery_distance_metres integer not null default 15000,
  operating_hours_en text not null default '',
  operating_hours_mr text not null default '',
  operating_hours_hi text not null default '',
  fssai_number text not null default '',
  fssai_scope text not null default '',
  fssai_status_label text not null default '',
  gstin text not null default '',
  razorpay_mode text not null default 'test',
  verified_upi_id text not null default '',
  verified_upi_payee_name text not null default '',
  cod_enabled boolean not null default true,
  pickup_enabled boolean not null default true,
  pickup_address text not null default '',
  instagram_url text not null default '',
  facebook_url text not null default '',
  youtube_url text not null default '',
  google_maps_url text not null default '',
  default_language text not null default 'mr',
  feature_organic_certified boolean not null default false,
  feature_online_payments boolean not null default true,
  feature_customer_accounts boolean not null default true,
  feature_3d_viewer boolean not null default true,
  is_demo_config boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.website_content (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  content_en jsonb not null default '{}'::jsonb,
  content_mr jsonb not null default '{}'::jsonb,
  content_hi jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  item_key text not null unique,
  category text not null,
  title text not null,
  description text not null,
  status text not null default 'missing',
  owner_value text not null default '',
  document_url text not null default '',
  verified_at timestamptz,
  notes text not null default '',
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  audience text not null,
  channel text not null,
  recipient text not null default '',
  subject text not null default '',
  body_summary text not null default '',
  status text not null default 'pending',
  error_message text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  actor_role text not null,
  action text not null,
  resource_type text not null,
  resource_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Seed verified Pragati Foods singleton row + VIRAT AATA product categories
insert into public.business_settings (id, brand_name, product_brand_name, contact_phone, contact_email, business_address, is_demo_config)
values (
  1,
  'Pragati Foods',
  'VIRAT AATA',
  '+91 9850770544',
  'pragatifoodspvt@gmail.com',
  'Krushna Nagar, Lonkheda, Nandurbar, Maharashtra – 425409, India.',
  false
)
on conflict (id) do nothing;

insert into public.categories (slug, name_en, name_mr, name_hi, description_en, description_mr, description_hi, icon_key, sort_order, is_active, is_demo)
values
  ('jowar-aata', 'VIRAT Jowar Aata', 'विराट ज्वारी आटा', 'विराट ज्वार आटा', 'Traditional Maharashtra jowar flour for soft bhakri.', 'पारंपारिक भाकरीसाठी ज्वारीचे पीठ.', 'पारंपरिक भाकरी के लिए ज्वार का आटा।', 'sprout', 1, true, false),
  ('bajra-aata', 'VIRAT Bajra Aata', 'विराट बाजरी आटा', 'विराट बाजरा आटा', 'Pearl millet flour for hearty everyday meals.', 'दररोजच्या जेवणासाठी बाजरीचे पीठ.', 'रोज़ के भोजन के लिए बाजरे का आटा।', 'sun', 2, true, false),
  ('makka-aata', 'VIRAT Makka Aata', 'विराट मका आटा', 'विराट मक्का आटा', 'Golden maize flour for traditional flatbreads.', 'पारंपारिक भाकरी व पदार्थांसाठी मक्याचे पीठ.', 'पारंपरिक रोटियों के लिए मक्के का आटा।', 'wheat', 3, true, false),
  ('dadar-aata', 'VIRAT Dadar Aata', 'विराट दादर आटा', 'विराट दादर आटा', 'Regional Dadar sorghum flour from North Maharashtra.', 'उत्तर महाराष्ट्रातील खास दादर ज्वारीचे पीठ.', 'उत्तर महाराष्ट्र का पारंपरिक दादर आटा।', 'leaf', 4, true, false),
  ('chawal-aata', 'VIRAT Chawal Aata', 'विराट तांदूळ आटा', 'विराट चावल आटा', 'Fine rice flour for bhakri, modak, and snacks.', 'तांदळाची भाकरी व फराळासाठी बारीक पीठ.', 'चावल की भाकरी और व्यंजनों के लिए बारीक चावल आटा।', 'sparkles', 5, true, false),
  ('khaman-mix', 'VIRAT Khaman Mix', 'विराट खमण मिक्स', 'विराट खमण मिक्स', 'Convenient flour blend for soft homemade khaman.', 'घरी मऊ खमण बनवण्यासाठी तयार मिश्रण.', 'घर पर नरम खमण बनाने के लिए तैयार मिश्रण।', 'package', 6, true, false)
on conflict (slug) do nothing;

-- Enable RLS across all tables
alter table public.brands enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.business_settings enable row level security;
alter table public.website_content enable row level security;
alter table public.delivery_areas enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.customer_reviews enable row level security;
alter table public.admin_profiles enable row level security;
alter table public.customers enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.inventory_batches enable row level security;
alter table public.payments enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.refunds enable row level security;
alter table public.settlements enable row level security;
alter table public.delivery_personnel enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_expenses enable row level security;
alter table public.customer_complaints enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.certifications enable row level security;
alter table public.enquiries enable row level security;
alter table public.compliance_documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Public non-PII read policies
drop policy if exists "brands_public_read" on public.brands;
create policy "brands_public_read" on public.brands for select to anon, authenticated using (is_active = true);
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories for select to anon, authenticated using (is_active = true);
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products for select to anon, authenticated using (is_published = true);
drop policy if exists "variants_public_read" on public.product_variants;
create policy "variants_public_read" on public.product_variants for select to anon, authenticated using (is_active = true);
drop policy if exists "images_public_read" on public.product_images;
create policy "images_public_read" on public.product_images for select to anon, authenticated using (true);
drop policy if exists "settings_public_read" on public.business_settings;
create policy "settings_public_read" on public.business_settings for select to anon, authenticated using (id = 1);
drop policy if exists "content_public_read" on public.website_content;
create policy "content_public_read" on public.website_content for select to anon, authenticated using (is_active = true);
drop policy if exists "zones_public_read" on public.delivery_zones;
create policy "zones_public_read" on public.delivery_zones for select to anon, authenticated using (is_active = true);
drop policy if exists "reviews_public_approved" on public.customer_reviews;
create policy "reviews_public_approved" on public.customer_reviews for select to anon, authenticated using (status = 'approved');
drop policy if exists "admin_profiles_own" on public.admin_profiles;
create policy "admin_profiles_own" on public.admin_profiles for select to authenticated using (user_id = (select auth.uid()));
