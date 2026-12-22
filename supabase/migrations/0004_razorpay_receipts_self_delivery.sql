-- ============================================================================
-- Migration 0004: VIRAT AATA Razorpay Gateway, PDF Receipts, Refunds,
-- Settlements & Self-Managed Local Delivery System
-- Strictly additive: preserves existing tables, rows, and Stage 1 data.
-- ============================================================================

create sequence if not exists public.va_order_seq start 1;
create sequence if not exists public.va_receipt_seq start 1;

-- 1. Extend business_settings
alter table public.business_settings
  add column if not exists gstin text not null default '',
  add column if not exists razorpay_mode text not null default 'test' check (razorpay_mode in ('test', 'live')),
  add column if not exists reservation_ttl_minutes integer not null default 15 check (reservation_ttl_minutes between 5 and 120),
  add column if not exists default_fuel_price_paise integer not null default 10500,
  add column if not exists default_vehicle_mileage_kmpl numeric(6,2) not null default 35.00;

-- 2. Extend delivery_areas for state, locality, duration, days & daily capacity
alter table public.delivery_areas
  add column if not exists state text not null default 'Maharashtra',
  add column if not exists locality text not null default '',
  add column if not exists estimated_duration_en text not null default '',
  add column if not exists estimated_duration_mr text not null default '',
  add column if not exists estimated_duration_hi text not null default '',
  add column if not exists available_days text[] not null default array['Mon','Tue','Wed','Thu','Fri','Sat'],
  add column if not exists daily_order_capacity integer check (daily_order_capacity is null or daily_order_capacity >= 0);

-- 3. customer_addresses (structured 11-field Indian address)
create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  house_number text not null default '',
  building_name text not null default '',
  street text not null default '',
  area text not null default '',
  village_or_town text not null,
  landmark text not null default '',
  taluka text not null,
  district text not null,
  state text not null default 'Maharashtra',
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  delivery_instructions text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

-- 4. delivery_personnel (internal VIRAT AATA riders/drivers — no external couriers)
create table if not exists public.delivery_personnel (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  vehicle_label text not null default '',
  staff_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. Extend orders with full payment, address, tracking, receipt & self-delivery fields
alter table public.orders
  add column if not exists alternate_phone text not null default '',
  add column if not exists customer_email text not null default '',
  add column if not exists shipping_address_json jsonb not null default '{}'::jsonb,
  add column if not exists discount_paise integer not null default 0 check (discount_paise >= 0),
  add column if not exists tax_paise integer not null default 0 check (tax_paise >= 0),
  add column if not exists idempotency_key text unique,
  add column if not exists tracking_token text unique,
  add column if not exists receipt_token text unique,
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text,
  add column if not exists payment_gateway text not null default 'manual' check (payment_gateway in ('manual', 'razorpay', 'razorpay_sim')),
  add column if not exists payment_captured_at timestamptz,
  add column if not exists expected_delivery_date date,
  add column if not exists assigned_personnel_id uuid references public.delivery_personnel(id) on delete set null,
  add column if not exists late_payment_review_required boolean not null default false;

-- Relax & expand order_status and payment_status constraints cleanly
alter table public.orders drop constraint if exists orders_order_status_check;
alter table public.orders add constraint orders_order_status_check check (
  order_status in (
    'pending_confirmation', 'confirmed', 'processing', 'packed', 'out_for_delivery', 'delivered', 'cancelled', 'returned',
    'AWAITING_PAYMENT', 'CONFIRMED', 'PREPARING', 'PACKED', 'READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RESCHEDULED', 'CANCELLED', 'RETURNED'
  )
);

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check check (
  payment_status in (
    'unpaid', 'pending_verification', 'paid_cod', 'paid_upi_verified', 'paid_pickup', 'refunded',
    'PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED'
  )
);

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check check (
  payment_method in ('cod', 'upi_verified', 'pickup', 'pending', 'razorpay')
);

alter table public.orders drop constraint if exists orders_order_channel_check;
alter table public.orders add constraint orders_order_channel_check check (
  order_channel in ('whatsapp', 'enquiry_form', 'admin_manual', 'razorpay_checkout')
);

-- 6. inventory_reservations
create table if not exists public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'active' check (status in ('active', 'committed', 'released', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. payment_attempts (server-side Razorpay order & verification attempts)
create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  razorpay_order_id text not null unique,
  razorpay_payment_id text,
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR',
  mode text not null default 'test' check (mode in ('test', 'live')),
  status text not null default 'created' check (status in ('created', 'authorized', 'captured', 'failed', 'expired')),
  method_used text not null default '',
  failure_reason text not null default '',
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. Extend payments for gateway details
alter table public.payments
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text unique,
  add column if not exists gateway_fee_paise integer not null default 0,
  add column if not exists gateway_tax_paise integer not null default 0,
  add column if not exists payment_method_detail text not null default '',
  add column if not exists captured_at timestamptz;

alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check check (
  method in ('cod', 'upi_verified', 'pickup', 'pending', 'razorpay')
);

alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (
  status in ('unpaid', 'pending_verification', 'verified', 'failed', 'refunded', 'PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED')
);

-- 9. payment_webhook_events (idempotent Razorpay webhook log)
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  razorpay_event_id text not null unique,
  event_type text not null,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_refund_id text,
  payload jsonb not null,
  processing_status text not null default 'received' check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  error_message text not null default '',
  received_at timestamptz not null default timezone('utc', now()),
  processed_at timestamptz
);

-- 10. payment_receipts (immutable receipt numbering for same verified payment)
create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  receipt_number text not null unique,
  razorpay_payment_id text not null,
  razorpay_order_id text not null,
  amount_paid_paise integer not null,
  currency text not null default 'INR',
  is_gst_tax_invoice boolean not null default false,
  issued_at timestamptz not null default timezone('utc', now()),
  snapshot_json jsonb not null default '{}'::jsonb
);

-- 11. refunds
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  razorpay_payment_id text not null,
  razorpay_refund_id text unique,
  amount_paise integer not null check (amount_paise > 0),
  reason text not null,
  status text not null default 'refund_requested' check (
    status in ('refund_requested', 'refund_processing', 'partially_refunded', 'refunded', 'refund_failed')
  ),
  restore_inventory boolean not null default false,
  initiated_by uuid references auth.users(id) on delete set null,
  raw_response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 12. settlements & settlement_items
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  razorpay_settlement_id text not null unique,
  gross_amount_paise integer not null default 0,
  fees_paise integer not null default 0,
  tax_paise integer not null default 0,
  net_amount_paise integer not null default 0,
  utr_number text not null default '',
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  settled_at timestamptz,
  source text not null default 'razorpay_api' check (source in ('razorpay_api', 'csv_import', 'manual')),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.settlement_items (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  razorpay_payment_id text not null,
  gross_paise integer not null,
  fee_paise integer not null default 0,
  tax_paise integer not null default 0,
  net_paise integer not null
);

-- 13. deliveries & delivery_expenses (self-managed local logistics)
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  personnel_id uuid references public.delivery_personnel(id) on delete set null,
  scheduled_date date,
  delivery_status text not null default 'Awaiting Preparation' check (
    delivery_status in (
      'Awaiting Preparation', 'Preparing', 'Packed', 'Ready for Delivery',
      'Out for Delivery', 'Delivered', 'Delivery Failed', 'Rescheduled', 'Returned'
    )
  ),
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
  expense_date date not null default (timezone('Asia/Kolkata', now()))::date,
  personnel_id uuid references public.delivery_personnel(id) on delete set null,
  route_label text not null default '',
  distance_km numeric(8,2) not null default 0 check (distance_km >= 0),
  vehicle_mileage_kmpl numeric(6,2) not null default 35 check (vehicle_mileage_kmpl > 0),
  fuel_price_paise integer not null default 10500 check (fuel_price_paise >= 0),
  fuel_cost_paise integer not null default 0 check (fuel_cost_paise >= 0),
  labour_cost_paise integer not null default 0 check (labour_cost_paise >= 0),
  other_cost_paise integer not null default 0 check (other_cost_paise >= 0),
  total_cost_paise integer not null default 0 check (total_cost_paise >= 0),
  completed_deliveries_count integer not null default 0 check (completed_deliveries_count >= 0),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

-- 14. order_status_history, notifications, audit_logs
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  title text not null,
  note text not null default '',
  actor_type text not null default 'system' check (actor_type in ('system', 'customer', 'admin', 'webhook', 'delivery_staff')),
  actor_id uuid,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  audience text not null check (audience in ('owner', 'customer')),
  channel text not null check (channel in ('dashboard', 'email', 'whatsapp_link')),
  recipient text not null default '',
  subject text not null,
  body_summary text not null default '',
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'read')),
  provider_message_id text not null default '',
  error_message text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Indexes
create index if not exists idx_orders_tracking_token on public.orders (tracking_token);
create index if not exists idx_orders_razorpay_order on public.orders (razorpay_order_id);
create index if not exists idx_reservations_active_exp on public.inventory_reservations (status, expires_at);
create index if not exists idx_payment_attempts_order on public.payment_attempts (order_id);
create index if not exists idx_webhook_events_type on public.payment_webhook_events (event_type, received_at desc);
create index if not exists idx_deliveries_personnel_date on public.deliveries (personnel_id, scheduled_date);
create index if not exists idx_order_history_order on public.order_status_history (order_id, created_at asc);
create index if not exists idx_notifications_audience_status on public.notifications (audience, status, created_at desc);
create index if not exists idx_refunds_order on public.refunds (order_id);

-- Triggers
create trigger trg_delivery_personnel_updated before update on public.delivery_personnel for each row execute function public.set_updated_at();
create trigger trg_inventory_reservations_updated before update on public.inventory_reservations for each row execute function public.set_updated_at();
create trigger trg_payment_attempts_updated before update on public.payment_attempts for each row execute function public.set_updated_at();
create trigger trg_refunds_updated before update on public.refunds for each row execute function public.set_updated_at();
create trigger trg_deliveries_updated before update on public.deliveries for each row execute function public.set_updated_at();

-- Enable RLS on all new tables (Admin-only via active admin_profiles; public traffic routed via Next.js server handlers)
alter table public.customer_addresses enable row level security;
alter table public.delivery_personnel enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.refunds enable row level security;
alter table public.settlements enable row level security;
alter table public.settlement_items enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_expenses enable row level security;
alter table public.order_status_history enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

create policy "customer_addresses_admin_all" on public.customer_addresses for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "delivery_personnel_admin_all" on public.delivery_personnel for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "inventory_reservations_admin_all" on public.inventory_reservations for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "payment_attempts_admin_all" on public.payment_attempts for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "webhook_events_admin_all" on public.payment_webhook_events for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "payment_receipts_admin_all" on public.payment_receipts for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "refunds_admin_all" on public.refunds for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "settlements_admin_all" on public.settlements for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "settlement_items_admin_all" on public.settlement_items for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "deliveries_admin_all" on public.deliveries for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "delivery_expenses_admin_all" on public.delivery_expenses for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "order_status_history_admin_all" on public.order_status_history for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "notifications_admin_all" on public.notifications for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

create policy "audit_logs_admin_all" on public.audit_logs for all to authenticated
  using (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true))
  with check (exists (select 1 from public.admin_profiles ap where ap.user_id = (select auth.uid()) and ap.is_active = true));

-- ============================================================================
-- Atomic RPC: Release expired awaiting-payment inventory reservations
-- ============================================================================
create or replace function public.release_expired_reservations()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_res record;
  v_released integer := 0;
begin
  for v_res in
    select r.id, r.order_id, r.variant_id, r.quantity
    from public.inventory_reservations r
    join public.orders o on o.id = r.order_id
    where r.status = 'active'
      and r.expires_at <= timezone('utc', now())
      and o.order_status = 'AWAITING_PAYMENT'
    for update of r
  loop
    update public.product_variants
    set reserved_qty = greatest(0, reserved_qty - v_res.quantity)
    where id = v_res.variant_id;

    update public.inventory_reservations
    set status = 'expired'
    where id = v_res.id;

    insert into public.inventory_movements (
      variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note
    )
    select
      pv.id, v_res.order_id, 'order_cancel_release', v_res.quantity,
      pv.stock_qty - pv.reserved_qty - v_res.quantity,
      pv.stock_qty - pv.reserved_qty,
      'Expired unpaid reservation released'
    from public.product_variants pv
    where pv.id = v_res.variant_id;

    v_released := v_released + 1;
  end loop;
  return v_released;
end;
$$;

-- ============================================================================
-- Atomic RPC: Create VA-YYYY-XXXXXX pending order for Razorpay Checkout
-- ============================================================================
create or replace function public.create_razorpay_pending_order(
  p_customer_name text,
  p_customer_phone text,
  p_alternate_phone text,
  p_customer_email text,
  p_address jsonb,
  p_preferred_language text,
  p_idempotency_key text,
  p_tracking_token text,
  p_receipt_token text,
  p_items jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_existing record;
  v_area record;
  v_settings record;
  v_item jsonb;
  v_variant record;
  v_customer_id uuid;
  v_order_id uuid;
  v_order_number text;
  v_subtotal_paise integer := 0;
  v_delivery_fee_paise integer := 0;
  v_total_paise integer := 0;
  v_qty integer;
  v_available integer;
  v_ttl_mins integer := 15;
  v_expires_at timestamptz;
  v_today_orders integer := 0;
  v_pincode text := p_address->>'pincode';
  v_district text := p_address->>'district';
  v_taluka text := p_address->>'taluka';
  v_village text := p_address->>'village_or_town';
begin
  perform public.release_expired_reservations();

  if p_idempotency_key is not null and p_idempotency_key <> '' then
    select id, order_number, subtotal_paise, delivery_fee_paise, total_paise, tracking_token, receipt_token, order_status, payment_status, razorpay_order_id
    into v_existing
    from public.orders
    where idempotency_key = p_idempotency_key
    limit 1;
    if v_existing is not null then
      return jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'subtotal_paise', v_existing.subtotal_paise,
        'delivery_fee_paise', v_existing.delivery_fee_paise,
        'total_paise', v_existing.total_paise,
        'tracking_token', v_existing.tracking_token,
        'receipt_token', v_existing.receipt_token,
        'order_status', v_existing.order_status,
        'payment_status', v_existing.payment_status,
        'razorpay_order_id', v_existing.razorpay_order_id,
        'reused', true
      );
    end if;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty';
  end if;

  select * into v_settings from public.business_settings where id = 1;
  v_ttl_mins := coalesce(v_settings.reservation_ttl_minutes, 15);
  v_expires_at := timezone('utc', now()) + make_interval(mins => v_ttl_mins);

  select *
  into v_area
  from public.delivery_areas
  where pincode = v_pincode
    and lower(district) = lower(v_district)
    and lower(taluka) = lower(v_taluka)
    and lower(village_or_town) = lower(v_village)
  limit 1;

  if v_area is null or v_area.is_suspended or v_area.service_status <> 'available' then
    raise exception 'Online payment is restricted to confirmed available Maharashtra delivery areas.';
  end if;

  if v_area.daily_order_capacity is not null then
    select count(*) into v_today_orders
    from public.orders
    where pincode_snapshot = v_pincode
      and order_status not in ('cancelled', 'CANCELLED')
      and (timezone('Asia/Kolkata', created_at))::date = (timezone('Asia/Kolkata', now()))::date;
    if v_today_orders >= v_area.daily_order_capacity then
      raise exception 'Daily delivery capacity reached for this locality. Please contact us.';
    end if;
  end if;

  for v_item in
    select value from jsonb_array_elements(p_items) as elem(value) order by (value->>'variant_id')
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty <= 0 or v_qty > 500 then
      raise exception 'Invalid quantity: %', v_qty;
    end if;

    select pv.*, p.name_en, p.name_mr, p.name_hi, p.is_published
    into v_variant
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid
    for update of pv;

    if v_variant is null or not v_variant.is_active or not v_variant.is_published then
      raise exception 'Selected product pack is unavailable';
    end if;

    v_available := v_variant.stock_qty - v_variant.reserved_qty;
    if v_available < v_qty then
      raise exception 'Insufficient stock for % (%). Available: %', v_variant.name_en, v_variant.pack_label_en, v_available;
    end if;

    v_subtotal_paise := v_subtotal_paise + (v_variant.selling_price_paise * v_qty);
  end loop;

  if v_area.min_order_paise > 0 and v_subtotal_paise < v_area.min_order_paise then
    raise exception 'Minimum order amount for this area is Rs %', (v_area.min_order_paise / 100.0);
  end if;

  if v_area.free_delivery_threshold_paise is not null and v_subtotal_paise >= v_area.free_delivery_threshold_paise then
    v_delivery_fee_paise := 0;
  else
    v_delivery_fee_paise := v_area.delivery_fee_paise;
  end if;

  v_total_paise := v_subtotal_paise + v_delivery_fee_paise;

  insert into public.customers (full_name, phone, district, taluka, village_or_town, pincode, customer_type)
  values (p_customer_name, p_customer_phone, v_area.district, v_area.taluka, v_area.village_or_town, v_area.pincode, 'household')
  returning id into v_customer_id;

  insert into public.customer_addresses (
    customer_id, house_number, building_name, street, area, village_or_town, landmark, taluka, district, state, pincode, delivery_instructions
  ) values (
    v_customer_id,
    coalesce(p_address->>'house_number', ''),
    coalesce(p_address->>'building_name', ''),
    coalesce(p_address->>'street', ''),
    coalesce(p_address->>'area', ''),
    v_area.village_or_town,
    coalesce(p_address->>'landmark', ''),
    v_area.taluka,
    v_area.district,
    coalesce(p_address->>'state', 'Maharashtra'),
    v_area.pincode,
    coalesce(p_address->>'delivery_instructions', '')
  );

  v_order_number := 'VA-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' || lpad(nextval('public.va_order_seq')::text, 6, '0');

  insert into public.orders (
    order_number, customer_id, customer_name_snapshot, customer_phone_snapshot, alternate_phone, customer_email,
    district_snapshot, taluka_snapshot, village_or_town_snapshot, pincode_snapshot, address_line, shipping_address_json,
    customer_type, preferred_language, order_channel, payment_method, payment_status, order_status,
    subtotal_paise, discount_paise, delivery_fee_paise, tax_paise, total_paise,
    idempotency_key, tracking_token, receipt_token, payment_gateway, customer_notes
  ) values (
    v_order_number, v_customer_id, p_customer_name, p_customer_phone, coalesce(p_alternate_phone, ''), coalesce(p_customer_email, ''),
    v_area.district, v_area.taluka, v_area.village_or_town, v_area.pincode,
    trim(concat_ws(', ', nullif(p_address->>'house_number',''), nullif(p_address->>'building_name',''), nullif(p_address->>'street',''), nullif(p_address->>'area',''))),
    p_address,
    'household', p_preferred_language, 'razorpay_checkout', 'razorpay', 'PENDING', 'AWAITING_PAYMENT',
    v_subtotal_paise, 0, v_delivery_fee_paise, 0, v_total_paise,
    nullif(p_idempotency_key, ''), p_tracking_token, p_receipt_token, 'razorpay', coalesce(p_address->>'delivery_instructions', '')
  )
  returning id into v_order_id;

  for v_item in
    select value from jsonb_array_elements(p_items) as elem(value) order by (value->>'variant_id')
  loop
    v_qty := (v_item->>'quantity')::integer;
    select pv.*, p.name_en, p.name_mr, p.name_hi
    into v_variant
    from public.product_variants pv join public.products p on p.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name_snapshot, pack_label_snapshot,
      weight_grams_snapshot, unit_price_paise_snapshot, quantity, line_total_paise
    ) values (
      v_order_id, v_variant.product_id, v_variant.id,
      case when p_preferred_language = 'mr' then v_variant.name_mr when p_preferred_language = 'hi' then v_variant.name_hi else v_variant.name_en end,
      case when p_preferred_language = 'mr' then v_variant.pack_label_mr when p_preferred_language = 'hi' then v_variant.pack_label_hi else v_variant.pack_label_en end,
      v_variant.weight_grams, v_variant.selling_price_paise, v_qty, v_variant.selling_price_paise * v_qty
    );

    update public.product_variants set reserved_qty = reserved_qty + v_qty where id = v_variant.id;

    insert into public.inventory_reservations (order_id, variant_id, quantity, status, expires_at)
    values (v_order_id, v_variant.id, v_qty, 'active', v_expires_at);
  end loop;

  insert into public.payments (order_id, method, amount_paise, status)
  values (v_order_id, 'razorpay', v_total_paise, 'PENDING');

  insert into public.deliveries (order_id, delivery_status)
  values (v_order_id, 'Awaiting Preparation');

  insert into public.order_status_history (order_id, status, title, note, actor_type)
  values (v_order_id, 'AWAITING_PAYMENT', 'Order Created — Awaiting Payment', 'Inventory reserved for checkout.', 'system');

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal_paise', v_subtotal_paise,
    'delivery_fee_paise', v_delivery_fee_paise,
    'total_paise', v_total_paise,
    'tracking_token', p_tracking_token,
    'receipt_token', p_receipt_token,
    'order_status', 'AWAITING_PAYMENT',
    'payment_status', 'PENDING',
    'reused', false
  );
end;
$$;

-- ============================================================================
-- Atomic RPC: Confirm verified Razorpay payment idempotently
-- ============================================================================
create or replace function public.confirm_razorpay_payment(
  p_order_id uuid,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_amount_paise integer,
  p_method_detail text,
  p_fee_paise integer,
  p_tax_paise integer,
  p_actor_type text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order record;
  v_res record;
  v_pv record;
  v_oi record;
  v_receipt record;
  v_payment_id uuid;
  v_receipt_number text;
  v_late_flag boolean := false;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order is null then
    raise exception 'Order not found';
  end if;

  if v_order.total_paise <> p_amount_paise then
    raise exception 'Amount mismatch: expected %, received %', v_order.total_paise, p_amount_paise;
  end if;

  if v_order.payment_status = 'PAID' then
    select * into v_receipt from public.payment_receipts where order_id = p_order_id;
    return jsonb_build_object(
      'already_processed', true,
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'receipt_number', coalesce(v_receipt.receipt_number, '')
    );
  end if;

  -- Commit active reservations OR verify physical stock if reservation had expired
  for v_oi in select * from public.order_items where order_id = p_order_id loop
    select * into v_pv from public.product_variants where id = v_oi.variant_id for update;
    select * into v_res from public.inventory_reservations
    where order_id = p_order_id and variant_id = v_oi.variant_id and status = 'active'
    limit 1;

    if v_res is not null then
      update public.product_variants
      set stock_qty = greatest(0, stock_qty - v_oi.quantity),
          reserved_qty = greatest(0, reserved_qty - v_oi.quantity)
      where id = v_oi.variant_id;
      update public.inventory_reservations set status = 'committed' where id = v_res.id;
    else
      if (v_pv.stock_qty - v_pv.reserved_qty) < v_oi.quantity then
        v_late_flag := true;
      end if;
      update public.product_variants
      set stock_qty = greatest(0, stock_qty - v_oi.quantity)
      where id = v_oi.variant_id;
    end if;

    update public.products set confirmed_units_sold = confirmed_units_sold + v_oi.quantity where id = v_oi.product_id;

    insert into public.inventory_movements (
      variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note
    ) values (
      v_oi.variant_id, p_order_id, 'order_confirm', -v_oi.quantity,
      v_pv.stock_qty, greatest(0, v_pv.stock_qty - v_oi.quantity),
      'Razorpay payment verified: ' || p_razorpay_payment_id
    );
  end loop;

  update public.orders
  set payment_status = 'PAID',
      order_status = 'CONFIRMED',
      razorpay_order_id = p_razorpay_order_id,
      razorpay_payment_id = p_razorpay_payment_id,
      payment_captured_at = timezone('utc', now()),
      late_payment_review_required = v_late_flag
  where id = p_order_id;

  update public.payments
  set status = 'PAID',
      razorpay_order_id = p_razorpay_order_id,
      razorpay_payment_id = p_razorpay_payment_id,
      payment_method_detail = coalesce(p_method_detail, ''),
      gateway_fee_paise = coalesce(p_fee_paise, 0),
      gateway_tax_paise = coalesce(p_tax_paise, 0),
      captured_at = timezone('utc', now()),
      verified_at = timezone('utc', now())
  where order_id = p_order_id
  returning id into v_payment_id;

  -- Generate receipt number once and reuse if already present
  select * into v_receipt from public.payment_receipts where order_id = p_order_id;
  if v_receipt is null then
    v_receipt_number := 'RCPT-' || v_order.order_number;
    insert into public.payment_receipts (
      order_id, payment_id, receipt_number, razorpay_payment_id, razorpay_order_id, amount_paid_paise, currency
    ) values (
      p_order_id, v_payment_id, v_receipt_number, p_razorpay_payment_id, p_razorpay_order_id, p_amount_paise, 'INR'
    );
  else
    v_receipt_number := v_receipt.receipt_number;
  end if;

  insert into public.order_status_history (order_id, status, title, note, actor_type)
  values
    (p_order_id, 'PAID', 'Payment Received & Verified', 'Razorpay Payment ' || p_razorpay_payment_id || ' verified.', p_actor_type),
    (p_order_id, 'CONFIRMED', 'Order Confirmed', case when v_late_flag then 'Flagged for late-payment stock verification.' else 'Queued for VIRAT AATA local preparation.' end, p_actor_type);

  insert into public.notifications (order_id, audience, channel, subject, body_summary, status)
  values (
    p_order_id, 'owner', 'dashboard',
    'New Paid Order ' || v_order.order_number,
    v_order.customer_name_snapshot || ' (' || v_order.village_or_town_snapshot || ') — INR ' || (p_amount_paise / 100.0)::text,
    'pending'
  );

  return jsonb_build_object(
    'already_processed', false,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'receipt_number', v_receipt_number,
    'late_payment_review_required', v_late_flag
  );
end;
$$;

revoke all on function public.release_expired_reservations() from PUBLIC, anon, authenticated;
revoke all on function public.create_razorpay_pending_order(text,text,text,text,jsonb,text,text,text,text,jsonb) from PUBLIC, anon, authenticated;
revoke all on function public.confirm_razorpay_payment(uuid,text,text,integer,text,integer,integer,text) from PUBLIC, anon, authenticated;
grant execute on function public.release_expired_reservations() to service_role;
grant execute on function public.create_razorpay_pending_order(text,text,text,text,jsonb,text,text,text,text,jsonb) to service_role;
grant execute on function public.confirm_razorpay_payment(uuid,text,text,integer,text,integer,integer,text) to service_role;
