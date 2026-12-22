-- Migration 0006: Complete Admin ERP (Coupons, Expenses, 5-Role RBAC, CMS Revisions, Reviews, Settings)
-- Safe, additive, non-destructive PostgreSQL migration.

alter table if exists public.admin_profiles
  drop constraint if exists admin_profiles_portal_role_check;

alter table if exists public.admin_profiles
  add constraint admin_profiles_portal_role_check
  check (portal_role in ('SUPER_ADMIN', 'MANAGER', 'WAREHOUSE_STAFF', 'ACCOUNTANT', 'CONTENT_MANAGER', 'ADMIN'));

alter table if exists public.products
  add column if not exists tax_rate_percent numeric(5, 2) not null default 0,
  add column if not exists nutrition_json jsonb not null default '{}'::jsonb,
  add column if not exists seo_title text not null default '',
  add column if not exists seo_description text not null default '';

alter table if exists public.orders
  add column if not exists tracking_id text,
  add column if not exists courier_name text,
  add column if not exists coupon_code text,
  add column if not exists discount_paise integer not null default 0;

alter table if exists public.inventory_batches
  add column if not exists damaged_qty numeric(12, 2) not null default 0;

alter table if exists public.customer_reviews
  add column if not exists admin_reply text not null default '',
  add column if not exists is_spam boolean not null default false;

alter table if exists public.business_settings
  add column if not exists tax_enabled boolean not null default false,
  add column if not exists invoice_prefix text not null default 'PF-VA',
  add column if not exists maintenance_mode boolean not null default false,
  add column if not exists free_delivery_threshold_paise integer not null default 0;

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  discount_type text not null check (discount_type in ('percentage', 'fixed', 'free_delivery')),
  discount_value integer not null default 0 check (discount_value >= 0),
  min_order_paise integer not null default 0 check (min_order_paise >= 0),
  max_discount_paise integer,
  first_order_only boolean not null default false,
  product_id uuid references public.products(id) on delete set null,
  usage_limit integer,
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.coupon_usages (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  customer_phone text not null,
  discount_applied_paise integer not null default 0,
  used_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.business_expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null check (category in ('delivery', 'packaging', 'gateway', 'raw_material', 'utilities', 'other')),
  description text not null,
  amount_paise integer not null check (amount_paise >= 0),
  recorded_by text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.website_content_revisions (
  id uuid primary key default gen_random_uuid(),
  language text not null default 'en',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  snapshot_json jsonb not null default '{}'::jsonb,
  settings_snapshot_json jsonb not null default '{}'::jsonb,
  note text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  published_at timestamptz
);

alter table public.coupons enable row level security;
alter table public.coupon_usages enable row level security;
alter table public.business_expenses enable row level security;
alter table public.website_content_revisions enable row level security;

create policy "coupons_public_active_read"
  on public.coupons for select to anon, authenticated
  using (is_active = true);
