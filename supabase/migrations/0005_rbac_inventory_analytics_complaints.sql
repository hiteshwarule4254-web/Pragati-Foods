-- Migration 0005: Multi-Portal RBAC, Batch Inventory, Analytics Costing, Complaints & Live CMS
-- Additive migration preserving all existing Stage 1 & Razorpay tables and rows.

alter table if exists public.admin_profiles
  add column if not exists portal_role text not null default 'ADMIN'
    check (portal_role in ('SUPER_ADMIN', 'ADMIN')),
  add column if not exists two_factor_enabled boolean not null default false,
  add column if not exists two_factor_code_hash text,
  add column if not exists last_login_at timestamptz;

alter table if exists public.product_variants
  add column if not exists manufacturing_cost_paise integer not null default 0 check (manufacturing_cost_paise >= 0),
  add column if not exists discount_label text;

alter table if exists public.delivery_personnel
  add column if not exists email text,
  add column if not exists password_hash text,
  add column if not exists last_login_at timestamptz;

create unique index if not exists idx_delivery_personnel_email_unique
  on public.delivery_personnel (lower(email))
  where email is not null;

alter table if exists public.business_settings
  add column if not exists hero_banner_url text,
  add column if not exists hero_mobile_banner_url text,
  add column if not exists offer_banner_en text,
  add column if not exists offer_banner_mr text,
  add column if not exists offer_banner_hi text,
  add column if not exists logo_url text;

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
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_batches_type on public.inventory_batches (item_type);
create index if not exists idx_inventory_batches_expiry on public.inventory_batches (expiry_date);

create table if not exists public.customer_complaints (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  order_number text,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  category text not null check (category in ('delivery', 'quality', 'packaging', 'payment', 'other')),
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_complaints_status on public.customer_complaints (status);

create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  full_name text not null,
  email text,
  default_address jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  actor_role text not null,
  action text not null,
  resource_type text not null,
  resource_id text,
  details jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_logs_created on public.admin_activity_logs (created_at desc);

create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  portal text not null check (portal in ('admin', 'delivery')),
  token_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable RLS for newly created sensitive tables
alter table public.inventory_batches enable row level security;
alter table public.customer_complaints enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.password_reset_requests enable row level security;

create policy "Admins manage inventory_batches"
  on public.inventory_batches for all
  using (exists (select 1 from public.admin_profiles ap where ap.id = auth.uid()));

create policy "Admins manage customer_complaints"
  on public.customer_complaints for all
  using (exists (select 1 from public.admin_profiles ap where ap.id = auth.uid()));

create policy "Public insert customer_complaints"
  on public.customer_complaints for insert
  with check (true);

create policy "Admins read admin_activity_logs"
  on public.admin_activity_logs for select
  using (exists (select 1 from public.admin_profiles ap where ap.id = auth.uid()));

create policy "Admins insert admin_activity_logs"
  on public.admin_activity_logs for insert
  with check (exists (select 1 from public.admin_profiles ap where ap.id = auth.uid()));
