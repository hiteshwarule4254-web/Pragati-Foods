-- ============================================================================
-- Migration 0003: Atomic Transactional Order RPC & Admin Status Transition RPC
-- Prevents overselling via row-level FOR UPDATE locking and server-only totals.
-- Uses SECURITY INVOKER + explicit REVOKE from anon/authenticated so only
-- Next.js server routes using service_role can invoke these RPCs.
-- ============================================================================

create sequence if not exists public.order_number_seq start 1001;

-- 1. Create order enquiry atomically (callable ONLY by service_role)
create or replace function public.create_order_enquiry(
  p_customer_name text,
  p_customer_phone text,
  p_district text,
  p_taluka text,
  p_village_or_town text,
  p_pincode text,
  p_address_line text,
  p_customer_type text,
  p_preferred_language text,
  p_order_channel text,
  p_payment_method text,
  p_customer_notes text,
  p_whatsapp_message_snapshot text,
  p_items jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_area record;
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
  v_payment_status text;
  v_resolved_payment_method text;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty';
  end if;

  select *
  into v_area
  from public.delivery_areas
  where pincode = p_pincode
    and lower(district) = lower(p_district)
    and lower(taluka) = lower(p_taluka)
    and lower(village_or_town) = lower(p_village_or_town)
  limit 1;

  if v_area is null then
    raise exception 'Delivery location is not in the serviceable areas list';
  end if;

  if v_area.is_suspended or v_area.service_status = 'unavailable' then
    if not (p_payment_method = 'pickup' and v_area.pickup_available) then
      raise exception 'Delivery is currently unavailable or suspended for this location';
    end if;
  end if;

  for v_item in
    select value
    from jsonb_array_elements(p_items) as elem(value)
    order by (value->>'variant_id')
  loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty <= 0 or v_qty > 500 then
      raise exception 'Invalid item quantity: %', v_qty;
    end if;

    select
      pv.id,
      pv.product_id,
      pv.pack_label_en,
      pv.pack_label_mr,
      pv.pack_label_hi,
      pv.weight_grams,
      pv.selling_price_paise,
      pv.stock_qty,
      pv.reserved_qty,
      pv.is_active,
      p.name_en,
      p.name_mr,
      p.name_hi,
      p.is_published
    into v_variant
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid
    for update of pv;

    if v_variant is null or not v_variant.is_active or not v_variant.is_published then
      raise exception 'Selected product variant is unavailable';
    end if;

    v_available := v_variant.stock_qty - v_variant.reserved_qty;
    if v_available < v_qty then
      raise exception 'Insufficient stock for % (%). Available: %', v_variant.name_en, v_variant.pack_label_en, v_available;
    end if;

    v_subtotal_paise := v_subtotal_paise + (v_variant.selling_price_paise * v_qty);
  end loop;

  if v_area.min_order_paise > 0 and v_subtotal_paise < v_area.min_order_paise and p_payment_method <> 'pickup' then
    raise exception 'Minimum order amount for this area is Rs %', (v_area.min_order_paise / 100.0);
  end if;

  if p_payment_method = 'pickup' then
    v_delivery_fee_paise := 0;
  elsif v_area.free_delivery_threshold_paise is not null and v_subtotal_paise >= v_area.free_delivery_threshold_paise then
    v_delivery_fee_paise := 0;
  else
    v_delivery_fee_paise := v_area.delivery_fee_paise;
  end if;

  v_total_paise := v_subtotal_paise + v_delivery_fee_paise;

  insert into public.customers (
    full_name, phone, district, taluka, village_or_town, pincode, customer_type
  )
  values (
    p_customer_name, p_customer_phone, v_area.district, v_area.taluka, v_area.village_or_town, v_area.pincode, p_customer_type
  )
  returning id into v_customer_id;

  v_order_number := 'ORD-' || to_char(timezone('Asia/Kolkata', now()), 'YYYYMMDD') || '-' || nextval('public.order_number_seq')::text;
  v_resolved_payment_method := coalesce(nullif(p_payment_method, ''), 'cod');
  v_payment_status := case
    when v_resolved_payment_method = 'upi_verified' then 'pending_verification'
    else 'unpaid'
  end;

  insert into public.orders (
    order_number, customer_id, customer_name_snapshot, customer_phone_snapshot,
    district_snapshot, taluka_snapshot, village_or_town_snapshot, pincode_snapshot,
    address_line, customer_type, preferred_language, order_channel,
    payment_method, payment_status, order_status,
    subtotal_paise, delivery_fee_paise, total_paise,
    whatsapp_message_snapshot, customer_notes
  )
  values (
    v_order_number, v_customer_id, p_customer_name, p_customer_phone,
    v_area.district, v_area.taluka, v_area.village_or_town, v_area.pincode,
    coalesce(p_address_line, ''), p_customer_type, p_preferred_language, p_order_channel,
    v_resolved_payment_method, v_payment_status, 'pending_confirmation',
    v_subtotal_paise, v_delivery_fee_paise, v_total_paise,
    coalesce(p_whatsapp_message_snapshot, ''), coalesce(p_customer_notes, '')
  )
  returning id into v_order_id;

  for v_item in
    select value
    from jsonb_array_elements(p_items) as elem(value)
    order by (value->>'variant_id')
  loop
    v_qty := (v_item->>'quantity')::integer;

    select
      pv.id, pv.product_id, pv.pack_label_en, pv.pack_label_mr, pv.pack_label_hi,
      pv.weight_grams, pv.selling_price_paise, pv.stock_qty, pv.reserved_qty,
      p.name_en, p.name_mr, p.name_hi
    into v_variant
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = (v_item->>'variant_id')::uuid;

    insert into public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, pack_label_snapshot, weight_grams_snapshot,
      unit_price_paise_snapshot, quantity, line_total_paise
    )
    values (
      v_order_id, v_variant.product_id, v_variant.id,
      case
        when p_preferred_language = 'mr' then v_variant.name_mr
        when p_preferred_language = 'hi' then v_variant.name_hi
        else v_variant.name_en
      end,
      case
        when p_preferred_language = 'mr' then v_variant.pack_label_mr
        when p_preferred_language = 'hi' then v_variant.pack_label_hi
        else v_variant.pack_label_en
      end,
      v_variant.weight_grams,
      v_variant.selling_price_paise,
      v_qty,
      v_variant.selling_price_paise * v_qty
    );

    update public.product_variants
    set reserved_qty = reserved_qty + v_qty
    where id = v_variant.id;

    insert into public.inventory_movements (
      variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note
    )
    values (
      v_variant.id, v_order_id, 'order_reserve', -v_qty,
      v_variant.stock_qty - v_variant.reserved_qty,
      v_variant.stock_qty - (v_variant.reserved_qty + v_qty),
      'Reserved on pending order ' || v_order_number
    );
  end loop;

  insert into public.payments (order_id, method, amount_paise, status)
  values (v_order_id, v_resolved_payment_method, v_total_paise, v_payment_status);

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'order_status', 'pending_confirmation',
    'subtotal_paise', v_subtotal_paise,
    'delivery_fee_paise', v_delivery_fee_paise,
    'total_paise', v_total_paise
  );
end;
$$;

-- 2. Admin status transition RPC (callable ONLY by service_role)
create or replace function public.transition_order_status(
  p_order_id uuid,
  p_new_status text,
  p_admin_user_id uuid,
  p_admin_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order record;
  v_oi record;
  v_pv record;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if v_order is null then
    raise exception 'Order not found';
  end if;

  if v_order.order_status = 'pending_confirmation' and p_new_status = 'confirmed' then
    for v_oi in select * from public.order_items where order_id = p_order_id loop
      select * into v_pv from public.product_variants where id = v_oi.variant_id for update;
      update public.product_variants
      set
        stock_qty = greatest(0, stock_qty - v_oi.quantity),
        reserved_qty = greatest(0, reserved_qty - v_oi.quantity)
      where id = v_oi.variant_id;

      update public.products
      set confirmed_units_sold = confirmed_units_sold + v_oi.quantity
      where id = v_oi.product_id;

      insert into public.inventory_movements (
        variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note, created_by
      )
      values (
        v_oi.variant_id, p_order_id, 'order_confirm', -v_oi.quantity,
        v_pv.stock_qty, greatest(0, v_pv.stock_qty - v_oi.quantity),
        'Confirmed order ' || v_order.order_number, p_admin_user_id
      );
    end loop;
  elsif v_order.order_status = 'pending_confirmation' and p_new_status = 'cancelled' then
    for v_oi in select * from public.order_items where order_id = p_order_id loop
      select * into v_pv from public.product_variants where id = v_oi.variant_id for update;
      update public.product_variants
      set reserved_qty = greatest(0, reserved_qty - v_oi.quantity)
      where id = v_oi.variant_id;

      insert into public.inventory_movements (
        variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note, created_by
      )
      values (
        v_oi.variant_id, p_order_id, 'order_cancel_release', v_oi.quantity,
        v_pv.stock_qty - v_pv.reserved_qty,
        v_pv.stock_qty - greatest(0, v_pv.reserved_qty - v_oi.quantity),
        'Released reservation on cancelled pending order ' || v_order.order_number, p_admin_user_id
      );
    end loop;
  elsif v_order.order_status in ('confirmed', 'processing', 'packed', 'out_for_delivery', 'delivered')
    and p_new_status in ('cancelled', 'returned') then
    for v_oi in select * from public.order_items where order_id = p_order_id loop
      select * into v_pv from public.product_variants where id = v_oi.variant_id for update;
      update public.product_variants
      set stock_qty = stock_qty + v_oi.quantity
      where id = v_oi.variant_id;

      insert into public.inventory_movements (
        variant_id, order_id, movement_type, quantity_delta, previous_stock, new_stock, note, created_by
      )
      values (
        v_oi.variant_id, p_order_id, 'return_restock', v_oi.quantity,
        v_pv.stock_qty, v_pv.stock_qty + v_oi.quantity,
        'Restocked from ' || p_new_status || ' order ' || v_order.order_number, p_admin_user_id
      );
    end loop;
  end if;

  update public.orders
  set
    order_status = p_new_status,
    admin_notes = coalesce(p_admin_notes, admin_notes)
  where id = p_order_id;

  return jsonb_build_object('order_id', p_order_id, 'order_status', p_new_status);
end;
$$;

revoke all on function public.create_order_enquiry(text,text,text,text,text,text,text,text,text,text,text,text,text,jsonb) from PUBLIC, anon, authenticated;
revoke all on function public.transition_order_status(uuid,text,uuid,text) from PUBLIC, anon, authenticated;
grant execute on function public.create_order_enquiry(text,text,text,text,text,text,text,text,text,text,text,text,text,jsonb) to service_role;
grant execute on function public.transition_order_status(uuid,text,uuid,text) to service_role;
