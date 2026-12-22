import crypto from "node:crypto";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import { getBusinessSettings, getProducts } from "@/lib/data/repository";
import {
  createSupabaseServiceClient,
  isSupabaseConfigured,
} from "@/lib/data/supabase";
import type {
  AdminOverviewStats,
  DeliveryArea,
  DeliveryAssignmentRecord,
  DeliveryExpenseRecord,
  DeliveryPersonnel,
  DeliveryStatus,
  Language,
  NotificationRecord,
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentReceiptRecord,
  PaymentStatus,
  ProductVariant,
  ProductWithDetails,
  RefundRecord,
  RefundStatus,
  SettlementRecord,
  ShippingAddressInput,
} from "@/lib/data/types";
import {
  dispatchOrderConfirmedEmails,
  dispatchRefundEmail,
} from "@/lib/notifications/service";
import {
  createRazorpayRefund,
  fetchRazorpayOrderPayments,
  fetchRazorpaySettlements,
} from "@/lib/payments/razorpay-server";
import { generateReceiptPdf } from "@/lib/pdf/receipt-generator";
import { availableVariantStock } from "@/lib/utils/format";

function randomToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function timingSafeTextEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function releaseExpiredReservationsDemo(): number {
  const state = getDemoState();
  const now = Date.now();
  let count = 0;

  for (const res of state.reservations) {
    if (res.status !== "active") continue;
    if (new Date(res.expires_at).getTime() > now) continue;
    const ord = state.orders.find((o) => o.id === res.order_id);
    if (!ord || ord.order_status !== "AWAITING_PAYMENT") continue;

    for (const p of state.products) {
      const v = p.variants.find((vr) => vr.id === res.variant_id);
      if (v) {
        v.reserved_qty = Math.max(0, v.reserved_qty - res.quantity);
      }
    }
    res.status = "expired";
    count += 1;
  }

  if (count > 0) persistDemoState(state);
  return count;
}

export interface CheckoutValidationResult {
  valid: boolean;
  area: DeliveryArea | null;
  items: Array<{
    productId: string;
    variantId: string;
    sku: string;
    name_en: string;
    name_mr: string;
    name_hi: string;
    pack_label_en: string;
    pack_label_mr: string;
    pack_label_hi: string;
    weight_grams: number;
    unitPricePaise: number;
    quantity: number;
    lineTotalPaise: number;
    imageUrl: string;
  }>;
  subtotalPaise: number;
  discountPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  error?: string;
  requiresManualConfirmation?: boolean;
}

export async function validateCheckoutCart(params: {
  pincode: string;
  district: string;
  taluka: string;
  village_or_town: string;
  items: Array<{ variantId: string; quantity: number }>;
}): Promise<CheckoutValidationResult> {
  if (!isSupabaseConfigured()) {
    releaseExpiredReservationsDemo();
    const state = getDemoState();
    const area =
      state.deliveryAreas.find(
        (a) =>
          a.pincode === params.pincode &&
          a.district.toLowerCase() === params.district.toLowerCase() &&
          a.taluka.toLowerCase() === params.taluka.toLowerCase() &&
          a.village_or_town.toLowerCase() === params.village_or_town.toLowerCase()
      ) ?? null;

    if (!area || area.is_suspended || area.service_status === "unavailable") {
      return {
        valid: false,
        area,
        items: [],
        subtotalPaise: 0,
        discountPaise: 0,
        deliveryFeePaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        error: "Delivery is currently unavailable or suspended for this location.",
      };
    }

    if (area.service_status === "contact_to_confirm") {
      return {
        valid: false,
        area,
        items: [],
        subtotalPaise: 0,
        discountPaise: 0,
        deliveryFeePaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        requiresManualConfirmation: true,
        error:
          "Delivery availability in this area requires manual confirmation before online payment.",
      };
    }

    if (area.daily_order_capacity !== null && area.daily_order_capacity !== undefined) {
      const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const todayCount = state.orders.filter((o) => {
        const ordDay = new Date(o.created_at).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        });
        return (
          o.pincode_snapshot === area.pincode &&
          ordDay === todayCountCheck(todayKey) &&
          !["cancelled", "CANCELLED"].includes(o.order_status)
        );
      }).length;
      if (todayCount >= area.daily_order_capacity) {
        return {
          valid: false,
          area,
          items: [],
          subtotalPaise: 0,
          discountPaise: 0,
          deliveryFeePaise: 0,
          taxPaise: 0,
          totalPaise: 0,
          error: "Daily local delivery capacity for this area is full. Please contact us.",
        };
      }
    }

    const validatedItems: CheckoutValidationResult["items"] = [];
    let subtotalPaise = 0;

    for (const reqItem of params.items) {
      let foundP: ProductWithDetails | undefined;
      let foundV: ProductVariant | undefined;
      for (const p of state.products) {
        const v = p.variants.find((vr) => vr.id === reqItem.variantId);
        if (v) {
          foundP = p;
          foundV = v;
          break;
        }
      }
      if (!foundP || !foundV || !foundP.is_published || !foundV.is_active) {
        return {
          valid: false,
          area,
          items: [],
          subtotalPaise: 0,
          discountPaise: 0,
          deliveryFeePaise: 0,
          taxPaise: 0,
          totalPaise: 0,
          error: "One or more selected products are no longer available.",
        };
      }
      const avail = availableVariantStock(foundV);
      if (avail < reqItem.quantity) {
        return {
          valid: false,
          area,
          items: [],
          subtotalPaise: 0,
          discountPaise: 0,
          deliveryFeePaise: 0,
          taxPaise: 0,
          totalPaise: 0,
          error: `Only ${avail} pack(s) of ${foundP.name_en} (${foundV.pack_label_en}) are currently in stock.`,
        };
      }
      const lineTotal = foundV.selling_price_paise * reqItem.quantity;
      subtotalPaise += lineTotal;
      validatedItems.push({
        productId: foundP.id,
        variantId: foundV.id,
        sku: foundV.sku,
        name_en: foundP.name_en,
        name_mr: foundP.name_mr,
        name_hi: foundP.name_hi,
        pack_label_en: foundV.pack_label_en,
        pack_label_mr: foundV.pack_label_mr,
        pack_label_hi: foundV.pack_label_hi,
        weight_grams: foundV.weight_grams,
        unitPricePaise: foundV.selling_price_paise,
        quantity: reqItem.quantity,
        lineTotalPaise: lineTotal,
        imageUrl: foundV.image_url || foundP.images[0]?.image_url || "/illustrations/pouch-wheat.svg",
      });
    }

    if (area.min_order_paise > 0 && subtotalPaise < area.min_order_paise) {
      return {
        valid: false,
        area,
        items: validatedItems,
        subtotalPaise,
        discountPaise: 0,
        deliveryFeePaise: area.delivery_fee_paise,
        taxPaise: 0,
        totalPaise: subtotalPaise + area.delivery_fee_paise,
        error: `Minimum order for ${area.village_or_town} is ₹${(area.min_order_paise / 100).toFixed(0)}.`,
      };
    }

    const deliveryFeePaise =
      area.free_delivery_threshold_paise !== null &&
      subtotalPaise >= area.free_delivery_threshold_paise
        ? 0
        : area.delivery_fee_paise;

    return {
      valid: true,
      area,
      items: validatedItems,
      subtotalPaise,
      discountPaise: 0,
      deliveryFeePaise,
      taxPaise: 0,
      totalPaise: subtotalPaise + deliveryFeePaise,
    };
  }

  // Live Supabase checkout validation
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing.");
  await service.rpc("release_expired_reservations");

  const { data: areaData } = await service
    .from("delivery_areas")
    .select("*")
    .eq("pincode", params.pincode)
    .ilike("district", params.district)
    .ilike("taluka", params.taluka)
    .ilike("village_or_town", params.village_or_town)
    .maybeSingle();

  const area = (areaData as DeliveryArea | null) ?? null;
  if (!area || area.is_suspended || area.service_status === "unavailable") {
    return {
      valid: false,
      area,
      items: [],
      subtotalPaise: 0,
      discountPaise: 0,
      deliveryFeePaise: 0,
      taxPaise: 0,
      totalPaise: 0,
      error: "Delivery is currently unavailable or suspended for this location.",
    };
  }
  if (area.service_status === "contact_to_confirm") {
    return {
      valid: false,
      area,
      items: [],
      subtotalPaise: 0,
      discountPaise: 0,
      deliveryFeePaise: 0,
      taxPaise: 0,
      totalPaise: 0,
      requiresManualConfirmation: true,
      error: "Delivery availability in this area requires manual confirmation before online payment.",
    };
  }

  const allProducts = await getProducts();
  const validatedItems: CheckoutValidationResult["items"] = [];
  let subtotalPaise = 0;

  for (const reqItem of params.items) {
    let foundP: ProductWithDetails | undefined;
    let foundV: ProductVariant | undefined;
    for (const p of allProducts) {
      const v = p.variants.find((vr) => vr.id === reqItem.variantId);
      if (v) {
        foundP = p;
        foundV = v;
        break;
      }
    }
    if (!foundP || !foundV) {
      return {
        valid: false,
        area,
        items: [],
        subtotalPaise: 0,
        discountPaise: 0,
        deliveryFeePaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        error: "One or more selected products are unavailable.",
      };
    }
    const avail = availableVariantStock(foundV);
    if (avail < reqItem.quantity) {
      return {
        valid: false,
        area,
        items: [],
        subtotalPaise: 0,
        discountPaise: 0,
        deliveryFeePaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        error: `Only ${avail} pack(s) of ${foundP.name_en} (${foundV.pack_label_en}) left in stock.`,
      };
    }
    const lineTotal = foundV.selling_price_paise * reqItem.quantity;
    subtotalPaise += lineTotal;
    validatedItems.push({
      productId: foundP.id,
      variantId: foundV.id,
      sku: foundV.sku,
      name_en: foundP.name_en,
      name_mr: foundP.name_mr,
      name_hi: foundP.name_hi,
      pack_label_en: foundV.pack_label_en,
      pack_label_mr: foundV.pack_label_mr,
      pack_label_hi: foundV.pack_label_hi,
      weight_grams: foundV.weight_grams,
      unitPricePaise: foundV.selling_price_paise,
      quantity: reqItem.quantity,
      lineTotalPaise: lineTotal,
      imageUrl: foundV.image_url || foundP.images[0]?.image_url || "/illustrations/pouch-wheat.svg",
    });
  }

  if (area.min_order_paise > 0 && subtotalPaise < area.min_order_paise) {
    return {
      valid: false,
      area,
      items: validatedItems,
      subtotalPaise,
      discountPaise: 0,
      deliveryFeePaise: area.delivery_fee_paise,
      taxPaise: 0,
      totalPaise: subtotalPaise + area.delivery_fee_paise,
      error: `Minimum order for ${area.village_or_town} is ₹${(area.min_order_paise / 100).toFixed(0)}.`,
    };
  }

  const deliveryFeePaise =
    area.free_delivery_threshold_paise !== null &&
    subtotalPaise >= area.free_delivery_threshold_paise
      ? 0
      : area.delivery_fee_paise;

  return {
    valid: true,
    area,
    items: validatedItems,
    subtotalPaise,
    discountPaise: 0,
    deliveryFeePaise,
    taxPaise: 0,
    totalPaise: subtotalPaise + deliveryFeePaise,
  };
}

function todayCountCheck(s: string): string {
  return s;
}

let demoOrderMutex: Promise<void> = Promise.resolve();

function withDemoOrderLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = demoOrderMutex.then(fn, fn);
  demoOrderMutex = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function createRazorpayPendingOrder(input: {
  customerName: string;
  customerPhone: string;
  alternatePhone: string;
  customerEmail: string;
  address: ShippingAddressInput;
  preferredLanguage: Language;
  idempotencyKey: string;
  items: Array<{ variantId: string; quantity: number }>;
}): Promise<{
  orderId: string;
  orderNumber: string;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  trackingToken: string;
  receiptToken: string;
  razorpayOrderId: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  reused: boolean;
}> {
  const trackingToken = randomToken();
  const receiptToken = randomToken();

  if (!isSupabaseConfigured()) {
    return withDemoOrderLock(async () => {
      releaseExpiredReservationsDemo();
      const state = getDemoState();

      const existing = state.orders.find(
        (o) => o.idempotency_key && o.idempotency_key === input.idempotencyKey
      );
      if (existing) {
        return {
          orderId: existing.id,
          orderNumber: existing.order_number,
          subtotalPaise: existing.subtotal_paise,
          deliveryFeePaise: existing.delivery_fee_paise,
          totalPaise: existing.total_paise,
          trackingToken: existing.tracking_token || trackingToken,
          receiptToken: existing.receipt_token || receiptToken,
          razorpayOrderId: existing.razorpay_order_id ?? null,
          orderStatus: existing.order_status,
          paymentStatus: existing.payment_status,
          reused: true,
        };
      }

      const validation = await validateCheckoutCart({
        pincode: input.address.pincode,
        district: input.address.district,
        taluka: input.address.taluka,
        village_or_town: input.address.village_or_town,
        items: input.items,
      });

      if (!validation.valid || !validation.area) {
        throw new Error(validation.error || "Checkout validation failed.");
      }

      const ttlMinutes = state.businessSettings.reservation_ttl_minutes || 15;
      const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString();
      const year = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 4);
      const seqNum = String(state.vaOrderCounter++).padStart(6, "0");
      const orderNumber = `VA-${year}-${seqNum}`;
      const orderId = `ord-va-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
      const customerId = `cust-${Date.now()}`;

      for (const item of validation.items) {
        for (const p of state.products) {
          const vr = p.variants.find((v) => v.id === item.variantId);
          if (vr) {
            vr.reserved_qty += item.quantity;
          }
        }
        state.reservations.push({
          id: `res-${Date.now()}-${item.variantId}`,
          order_id: orderId,
          variant_id: item.variantId,
          quantity: item.quantity,
          status: "active",
          expires_at: expiresAt,
        });
      }

      const nowIso = new Date().toISOString();
      const addrLine = [
        input.address.house_number,
        input.address.building_name,
        input.address.street,
        input.address.area,
      ]
        .filter(Boolean)
        .join(", ");

      state.customers.unshift({
        id: customerId,
        full_name: input.customerName,
        phone: input.customerPhone,
        district: validation.area.district,
        taluka: validation.area.taluka,
        village_or_town: validation.area.village_or_town,
        pincode: validation.area.pincode,
        customer_type: "household",
        created_at: nowIso,
      });

      const newOrder: Order = {
        id: orderId,
        order_number: orderNumber,
        customer_id: customerId,
        customer_name_snapshot: input.customerName,
        customer_phone_snapshot: input.customerPhone,
        alternate_phone: input.alternatePhone,
        customer_email: input.customerEmail,
        district_snapshot: validation.area.district,
        taluka_snapshot: validation.area.taluka,
        village_or_town_snapshot: validation.area.village_or_town,
        pincode_snapshot: validation.area.pincode,
        address_line: addrLine,
        shipping_address_json: input.address,
        customer_type: "household",
        preferred_language: input.preferredLanguage,
        order_channel: "razorpay_checkout",
        payment_method: "razorpay",
        payment_status: "PENDING",
        order_status: "AWAITING_PAYMENT",
        subtotal_paise: validation.subtotalPaise,
        discount_paise: 0,
        delivery_fee_paise: validation.deliveryFeePaise,
        tax_paise: 0,
        total_paise: validation.totalPaise,
        idempotency_key: input.idempotencyKey,
        tracking_token: trackingToken,
        receipt_token: receiptToken,
        razorpay_order_id: null,
        razorpay_payment_id: null,
        payment_gateway: "razorpay",
        whatsapp_message_snapshot: "",
        customer_notes: input.address.delivery_instructions || "",
        admin_notes: "",
        is_demo: true,
        created_at: nowIso,
        updated_at: nowIso,
        items: validation.items.map((vi, i) => ({
          id: `oi-${orderId}-${i}`,
          order_id: orderId,
          product_id: vi.productId,
          variant_id: vi.variantId,
          product_name_snapshot:
            input.preferredLanguage === "mr"
              ? vi.name_mr
              : input.preferredLanguage === "hi"
                ? vi.name_hi
                : vi.name_en,
          pack_label_snapshot:
            input.preferredLanguage === "mr"
              ? vi.pack_label_mr
              : input.preferredLanguage === "hi"
                ? vi.pack_label_hi
                : vi.pack_label_en,
          weight_grams_snapshot: vi.weight_grams,
          unit_price_paise_snapshot: vi.unitPricePaise,
          quantity: vi.quantity,
          line_total_paise: vi.lineTotalPaise,
        })),
        delivery: {
          id: `del-${orderId}`,
          order_id: orderId,
          personnel_id: null,
          scheduled_date: null,
          delivery_status: "Awaiting Preparation",
          attempt_count: 0,
          failure_reason: "",
          delivery_notes: "",
          confirmation_note: "",
          delivered_at: null,
        },
        history: [
          {
            id: `hist-${Date.now()}`,
            order_id: orderId,
            status: "AWAITING_PAYMENT",
            title: "Order Created — Awaiting Payment",
            note: "Inventory reserved for checkout.",
            actor_type: "system",
            created_at: nowIso,
          },
        ],
      };

      state.orders.unshift(newOrder);
      persistDemoState(state);

      return {
        orderId,
        orderNumber,
        subtotalPaise: validation.subtotalPaise,
        deliveryFeePaise: validation.deliveryFeePaise,
        totalPaise: validation.totalPaise,
        trackingToken,
        receiptToken,
        razorpayOrderId: null,
        orderStatus: "AWAITING_PAYMENT",
        paymentStatus: "PENDING",
        reused: false,
      };
    });
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required.");

  const { data, error } = await service.rpc("create_razorpay_pending_order", {
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_alternate_phone: input.alternatePhone,
    p_customer_email: input.customerEmail,
    p_address: input.address,
    p_preferred_language: input.preferredLanguage,
    p_idempotency_key: input.idempotencyKey,
    p_tracking_token: trackingToken,
    p_receipt_token: receiptToken,
    p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  });

  if (error || !data) {
    throw new Error(error?.message || "Failed to create pending order.");
  }

  return {
    orderId: data.order_id,
    orderNumber: data.order_number,
    subtotalPaise: data.subtotal_paise,
    deliveryFeePaise: data.delivery_fee_paise,
    totalPaise: data.total_paise,
    trackingToken: data.tracking_token,
    receiptToken: data.receipt_token,
    razorpayOrderId: data.razorpay_order_id ?? null,
    orderStatus: data.order_status,
    paymentStatus: data.payment_status,
    reused: Boolean(data.reused),
  };
}

function hydrateDemoOrder(state: ReturnType<typeof getDemoState>, ord: Order | null): Order | null {
  if (!ord) return null;
  return {
    ...ord,
    receipt: ord.receipt || state.receipts.find((r) => r.order_id === ord.id) || null,
    refunds: state.refunds.filter((rf) => rf.order_id === ord.id),
  };
}

export async function getOrderByIdInternal(orderId: string): Promise<Order | null> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === orderId) ?? null;
    return hydrateDemoOrder(state, ord);
  }
  const service = createSupabaseServiceClient();
  if (!service) return null;
  const { data } = await service
    .from("orders")
    .select("*, items:order_items(*)")
    .eq("id", orderId)
    .maybeSingle();
  if (!data) return null;

  const [{ data: receipt }, { data: refunds }, { data: delivery }, { data: history }] =
    await Promise.all([
      service.from("payment_receipts").select("*").eq("order_id", orderId).maybeSingle(),
      service.from("refunds").select("*").eq("order_id", orderId).order("created_at", { ascending: false }),
      service.from("deliveries").select("*").eq("order_id", orderId).maybeSingle(),
      service.from("order_status_history").select("*").eq("order_id", orderId).order("created_at", { ascending: true }),
    ]);

  return {
    ...(data as Order),
    receipt: (receipt as PaymentReceiptRecord | null) ?? null,
    refunds: (refunds as RefundRecord[] | null) ?? [],
    delivery: (delivery as DeliveryAssignmentRecord | null) ?? null,
    history: (history as OrderStatusHistoryEntry[] | null) ?? [],
  };
}

export async function findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<Order | null> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.razorpay_order_id === razorpayOrderId) ?? null;
    return hydrateDemoOrder(state, ord);
  }
  const service = createSupabaseServiceClient();
  if (!service) return null;
  const { data } = await service
    .from("orders")
    .select("id")
    .eq("razorpay_order_id", razorpayOrderId)
    .maybeSingle();
  if (!data) return null;
  return getOrderByIdInternal(data.id);
}

export async function attachRazorpayOrderId(params: {
  orderId: string;
  razorpayOrderId: string;
  amountPaise: number;
  mode: "test" | "live";
  simulated: boolean;
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord) throw new Error("Order not found");
    ord.razorpay_order_id = params.razorpayOrderId;
    ord.payment_gateway = params.simulated ? "razorpay_sim" : "razorpay";
    ord.updated_at = new Date().toISOString();

    state.paymentAttempts.unshift({
      id: `pa-${Date.now()}`,
      order_id: params.orderId,
      razorpay_order_id: params.razorpayOrderId,
      razorpay_payment_id: null,
      amount_paise: params.amountPaise,
      currency: "INR",
      mode: params.mode,
      status: "created",
      method_used: "",
      failure_reason: "",
      created_at: new Date().toISOString(),
    });
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  await service
    .from("orders")
    .update({
      razorpay_order_id: params.razorpayOrderId,
      payment_gateway: params.simulated ? "razorpay_sim" : "razorpay",
    })
    .eq("id", params.orderId);

  await service.from("payment_attempts").upsert(
    {
      order_id: params.orderId,
      razorpay_order_id: params.razorpayOrderId,
      amount_paise: params.amountPaise,
      currency: "INR",
      mode: params.mode,
      status: "created",
    },
    { onConflict: "razorpay_order_id" }
  );
}

export async function confirmVerifiedRazorpayPayment(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  amountPaise: number;
  methodDetail: string;
  feePaise: number;
  taxPaise: number;
  actorType: "customer" | "webhook" | "admin";
}): Promise<{
  alreadyProcessed: boolean;
  order: Order;
  receipt: PaymentReceiptRecord;
}> {
  let alreadyProcessed = false;
  let receiptNumber = "";

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord) throw new Error("Order not found");
    if (ord.total_paise !== params.amountPaise) {
      throw new Error(
        `Amount mismatch: expected ${ord.total_paise} paise, got ${params.amountPaise} paise`
      );
    }

    if (ord.payment_status === "PAID") {
      alreadyProcessed = true;
      const existingReceipt = state.receipts.find((r) => r.order_id === ord.id);
      if (existingReceipt) {
        return { alreadyProcessed: true, order: ord, receipt: existingReceipt };
      }
    } else {
      let lateFlag = false;
      for (const item of ord.items ?? []) {
        const prod = state.products.find((p) => p.id === item.product_id);
        const vr = prod?.variants.find((v) => v.id === item.variant_id);
        const res = state.reservations.find(
          (r) => r.order_id === ord.id && r.variant_id === item.variant_id && r.status === "active"
        );
        if (vr) {
          if (res) {
            vr.stock_qty = Math.max(0, vr.stock_qty - item.quantity);
            vr.reserved_qty = Math.max(0, vr.reserved_qty - item.quantity);
            res.status = "committed";
          } else {
            if (availableVariantStock(vr) < item.quantity) lateFlag = true;
            vr.stock_qty = Math.max(0, vr.stock_qty - item.quantity);
          }
        }
        if (prod) {
          prod.confirmed_units_sold += item.quantity;
        }
      }

      const nowIso = new Date().toISOString();
      ord.payment_status = "PAID";
      ord.order_status = "CONFIRMED";
      ord.razorpay_order_id = params.razorpayOrderId;
      ord.razorpay_payment_id = params.razorpayPaymentId;
      ord.payment_captured_at = nowIso;
      ord.payment_method_detail = params.methodDetail;
      ord.gateway_fee_paise = params.feePaise;
      ord.gateway_tax_paise = params.taxPaise;
      ord.late_payment_review_required = lateFlag;
      ord.updated_at = nowIso;

      ord.history = ord.history || [];
      ord.history.push(
        {
          id: `hist-paid-${Date.now()}`,
          order_id: ord.id,
          status: "PAID",
          title: "Payment Received & Verified",
          note: `Razorpay Payment ${params.razorpayPaymentId} (${params.methodDetail || "online"}).`,
          actor_type: params.actorType,
          created_at: nowIso,
        },
        {
          id: `hist-conf-${Date.now() + 1}`,
          order_id: ord.id,
          status: "CONFIRMED",
          title: "Order Confirmed",
          note: lateFlag
            ? "Late payment verified — review stock before dispatch."
            : "Confirmed for VIRAT AATA local preparation.",
          actor_type: params.actorType,
          created_at: nowIso,
        }
      );

      state.notifications.unshift({
        id: `notif-owner-${Date.now()}`,
        order_id: ord.id,
        audience: "owner",
        channel: "dashboard",
        recipient: "owner",
        subject: `New Paid Order ${ord.order_number}`,
        body_summary: `${ord.customer_name_snapshot} (${ord.village_or_town_snapshot}) — ₹${(
          ord.total_paise / 100
        ).toFixed(0)}`,
        status: "pending",
        error_message: "",
        created_at: nowIso,
        sent_at: null,
      });

      const attempt = state.paymentAttempts.find(
        (pa) => pa.razorpay_order_id === params.razorpayOrderId
      );
      if (attempt) {
        attempt.status = "captured";
        attempt.razorpay_payment_id = params.razorpayPaymentId;
        attempt.method_used = params.methodDetail;
      }

      receiptNumber = `RCPT-${ord.order_number}`;
      const existingReceipt = state.receipts.find((r) => r.order_id === ord.id);
      if (!existingReceipt) {
        const rec: PaymentReceiptRecord = {
          id: `rcpt-${Date.now()}`,
          order_id: ord.id,
          receipt_number: receiptNumber,
          razorpay_payment_id: params.razorpayPaymentId,
          razorpay_order_id: params.razorpayOrderId,
          amount_paid_paise: params.amountPaise,
          currency: "INR",
          is_gst_tax_invoice: Boolean(state.businessSettings.gstin?.trim()),
          issued_at: nowIso,
        };
        state.receipts.unshift(rec);
        ord.receipt = rec;
      } else {
        ord.receipt = existingReceipt;
      }
      persistDemoState(state);
    }

    const updatedOrd = state.orders.find((o) => o.id === params.orderId)!;
    const receipt = state.receipts.find((r) => r.order_id === params.orderId)!;

    if (!alreadyProcessed) {
      await sendPostPaymentNotificationsSafe(updatedOrd, receipt);
    }
    return { alreadyProcessed, order: updatedOrd, receipt };
  }

  // Live Supabase atomic confirmation
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  const { data: rpcRes, error } = await service.rpc("confirm_razorpay_payment", {
    p_order_id: params.orderId,
    p_razorpay_order_id: params.razorpayOrderId,
    p_razorpay_payment_id: params.razorpayPaymentId,
    p_amount_paise: params.amountPaise,
    p_method_detail: params.methodDetail,
    p_fee_paise: params.feePaise,
    p_tax_paise: params.taxPaise,
    p_actor_type: params.actorType,
  });

  if (error || !rpcRes) {
    throw new Error(error?.message || "Payment confirmation failed.");
  }

  alreadyProcessed = Boolean(rpcRes.already_processed);
  const fullOrder = (await getOrderByIdInternal(params.orderId))!;
  const receipt = fullOrder.receipt!;

  if (!alreadyProcessed && fullOrder && receipt) {
    await sendPostPaymentNotificationsSafe(fullOrder, receipt);
  }
  return { alreadyProcessed, order: fullOrder, receipt };
}

async function sendPostPaymentNotificationsSafe(
  order: Order,
  receipt: PaymentReceiptRecord
): Promise<void> {
  try {
    const settings = await getBusinessSettings();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const pdfBytes = await generateReceiptPdf({ order, receipt, settings, siteUrl });
    const emailRes = await dispatchOrderConfirmedEmails({
      order,
      settings,
      pdfBuffer: pdfBytes,
      siteUrl,
    });

    if (!isSupabaseConfigured()) {
      const state = getDemoState();
      if (order.customer_email) {
        state.notifications.unshift({
          id: `notif-cust-${Date.now()}`,
          order_id: order.id,
          audience: "customer",
          channel: "email",
          recipient: order.customer_email,
          subject: `Payment Received | ${settings.brand_name} Order #${order.order_number}`,
          body_summary: `Receipt ${receipt.receipt_number}`,
          status:
            emailRes.customerEmailStatus === "sent"
              ? "sent"
              : emailRes.customerEmailStatus === "failed"
                ? "failed"
                : "pending",
          error_message: emailRes.customerError || "",
          created_at: new Date().toISOString(),
          sent_at: emailRes.customerEmailStatus === "sent" ? new Date().toISOString() : null,
        });
        persistDemoState(state);
      }
    } else {
      const service = createSupabaseServiceClient();
      if (service && order.customer_email) {
        await service.from("notifications").insert({
          order_id: order.id,
          audience: "customer",
          channel: "email",
          recipient: order.customer_email,
          subject: `Payment Received | ${settings.brand_name} Order #${order.order_number}`,
          body_summary: `Receipt ${receipt.receipt_number}`,
          status:
            emailRes.customerEmailStatus === "sent"
              ? "sent"
              : emailRes.customerEmailStatus === "failed"
                ? "failed"
                : "pending",
          error_message: emailRes.customerError || "",
          sent_at: emailRes.customerEmailStatus === "sent" ? new Date().toISOString() : null,
        });
      }
    }
  } catch (err) {
    console.error("Post-payment notification error (non-fatal):", err);
  }
}

export async function markRazorpayAttemptState(params: {
  orderId: string;
  paymentStatus: "AUTHORIZED" | "FAILED";
  razorpayPaymentId?: string;
  failureReason?: string;
  actorType: "customer" | "webhook";
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord || ord.payment_status === "PAID") return;

    ord.payment_status = params.paymentStatus;
    if (params.razorpayPaymentId) ord.razorpay_payment_id = params.razorpayPaymentId;
    ord.updated_at = new Date().toISOString();
    ord.history = ord.history || [];
    ord.history.push({
      id: `hist-${Date.now()}`,
      order_id: ord.id,
      status: params.paymentStatus,
      title:
        params.paymentStatus === "AUTHORIZED"
          ? "Payment Authorized (Awaiting Capture)"
          : "Payment Failed",
      note: params.failureReason || "Awaiting gateway confirmation.",
      actor_type: params.actorType,
      created_at: new Date().toISOString(),
    });
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) return;
  const { data: ord } = await service
    .from("orders")
    .select("payment_status")
    .eq("id", params.orderId)
    .maybeSingle();
  if (!ord || ord.payment_status === "PAID") return;

  await service
    .from("orders")
    .update({
      payment_status: params.paymentStatus,
      razorpay_payment_id: params.razorpayPaymentId ?? undefined,
    })
    .eq("id", params.orderId);

  await service
    .from("payments")
    .update({ status: params.paymentStatus })
    .eq("order_id", params.orderId);

  await service.from("order_status_history").insert({
    order_id: params.orderId,
    status: params.paymentStatus,
    title:
      params.paymentStatus === "AUTHORIZED"
        ? "Payment Authorized (Awaiting Capture)"
        : "Payment Failed",
    note: params.failureReason || "Awaiting gateway confirmation.",
    actor_type: params.actorType,
  });
}

export async function processRazorpayWebhookEvent(params: {
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
}): Promise<{ deduplicated: boolean; action: string }> {
  // 1. Check idempotency
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const existing = state.webhookEvents.find(
      (e) => e.razorpay_event_id === params.eventId
    );
    if (existing && existing.processing_status === "processed") {
      return { deduplicated: true, action: "already_processed" };
    }

    const evtPayload = params.payload as {
      payload?: {
        payment?: { entity?: Record<string, unknown> };
        order?: { entity?: Record<string, unknown> };
        refund?: { entity?: Record<string, unknown> };
      };
    };

    const payEntity = evtPayload.payload?.payment?.entity;
    const ordEntity = evtPayload.payload?.order?.entity;
    const refundEntity = evtPayload.payload?.refund?.entity;

    const rzpOrderId = String(payEntity?.order_id || ordEntity?.id || "");
    const rzpPaymentId = String(payEntity?.id || refundEntity?.payment_id || "");
    const amountPaise = Number(payEntity?.amount || ordEntity?.amount_paid || 0);

    const record = {
      id: `wh-${Date.now()}`,
      razorpay_event_id: params.eventId,
      event_type: params.eventType,
      razorpay_order_id: rzpOrderId || null,
      razorpay_payment_id: rzpPaymentId || null,
      processing_status: "received" as const,
      error_message: "",
      received_at: new Date().toISOString(),
      processed_at: null as string | null,
    };
    state.webhookEvents.unshift(record);
    persistDemoState(state);

    let action = "ignored";
    if (
      (params.eventType === "payment.captured" || params.eventType === "order.paid") &&
      rzpOrderId
    ) {
      const ord = await findOrderByRazorpayOrderId(rzpOrderId);
      if (ord) {
        await confirmVerifiedRazorpayPayment({
          orderId: ord.id,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId || `pay_wh_${Date.now()}`,
          amountPaise: amountPaise || ord.total_paise,
          methodDetail: String(payEntity?.method || "online"),
          feePaise: Number(payEntity?.fee || 0),
          taxPaise: Number(payEntity?.tax || 0),
          actorType: "webhook",
        });
        action = "confirmed_payment";
      }
    } else if (params.eventType === "payment.authorized" && rzpOrderId) {
      const ord = await findOrderByRazorpayOrderId(rzpOrderId);
      if (ord) {
        await markRazorpayAttemptState({
          orderId: ord.id,
          paymentStatus: "AUTHORIZED",
          razorpayPaymentId: rzpPaymentId,
          actorType: "webhook",
        });
        action = "marked_authorized";
      }
    } else if (params.eventType === "payment.failed" && rzpOrderId) {
      const ord = await findOrderByRazorpayOrderId(rzpOrderId);
      if (ord) {
        await markRazorpayAttemptState({
          orderId: ord.id,
          paymentStatus: "FAILED",
          razorpayPaymentId: rzpPaymentId,
          failureReason: String(payEntity?.error_description || "Payment failed"),
          actorType: "webhook",
        });
        action = "marked_failed";
      }
    } else if (
      (params.eventType === "refund.created" ||
        params.eventType === "refund.processed" ||
        params.eventType === "refund.failed") &&
      refundEntity?.id
    ) {
      const rId = String(refundEntity.id);
      const ref = state.refunds.find((r) => r.razorpay_refund_id === rId);
      if (ref) {
        ref.status =
          params.eventType === "refund.processed"
            ? "refunded"
            : params.eventType === "refund.failed"
              ? "refund_failed"
              : "refund_processing";
        ref.updated_at = new Date().toISOString();
      }
      action = params.eventType;
    }

    const updatedState = getDemoState();
    const recRef = updatedState.webhookEvents.find((w) => w.razorpay_event_id === params.eventId);
    if (recRef) {
      recRef.processing_status = "processed";
      recRef.processed_at = new Date().toISOString();
      persistDemoState(updatedState);
    }

    return { deduplicated: false, action };
  }

  // Live Supabase webhook idempotent recording & dispatch
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  const { data: existing } = await service
    .from("payment_webhook_events")
    .select("processing_status")
    .eq("razorpay_event_id", params.eventId)
    .maybeSingle();

  if (existing && existing.processing_status === "processed") {
    return { deduplicated: true, action: "already_processed" };
  }

  const evtPayload = params.payload as {
    payload?: {
      payment?: { entity?: Record<string, unknown> };
      order?: { entity?: Record<string, unknown> };
      refund?: { entity?: Record<string, unknown> };
    };
  };
  const payEntity = evtPayload.payload?.payment?.entity;
  const ordEntity = evtPayload.payload?.order?.entity;
  const refundEntity = evtPayload.payload?.refund?.entity;
  const rzpOrderId = String(payEntity?.order_id || ordEntity?.id || "");
  const rzpPaymentId = String(payEntity?.id || refundEntity?.payment_id || "");
  const amountPaise = Number(payEntity?.amount || ordEntity?.amount_paid || 0);

  await service.from("payment_webhook_events").upsert(
    {
      razorpay_event_id: params.eventId,
      event_type: params.eventType,
      razorpay_order_id: rzpOrderId || null,
      razorpay_payment_id: rzpPaymentId || null,
      razorpay_refund_id: refundEntity?.id ? String(refundEntity.id) : null,
      payload: params.payload,
      processing_status: "received",
    },
    { onConflict: "razorpay_event_id" }
  );

  let action = "ignored";
  if (
    (params.eventType === "payment.captured" || params.eventType === "order.paid") &&
    rzpOrderId
  ) {
    const ord = await findOrderByRazorpayOrderId(rzpOrderId);
    if (ord) {
      await confirmVerifiedRazorpayPayment({
        orderId: ord.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId || `pay_wh_${Date.now()}`,
        amountPaise: amountPaise || ord.total_paise,
        methodDetail: String(payEntity?.method || "online"),
        feePaise: Number(payEntity?.fee || 0),
        taxPaise: Number(payEntity?.tax || 0),
        actorType: "webhook",
      });
      action = "confirmed_payment";
    }
  } else if (params.eventType === "payment.authorized" && rzpOrderId) {
    const ord = await findOrderByRazorpayOrderId(rzpOrderId);
    if (ord) {
      await markRazorpayAttemptState({
        orderId: ord.id,
        paymentStatus: "AUTHORIZED",
        razorpayPaymentId: rzpPaymentId,
        actorType: "webhook",
      });
      action = "marked_authorized";
    }
  } else if (params.eventType === "payment.failed" && rzpOrderId) {
    const ord = await findOrderByRazorpayOrderId(rzpOrderId);
    if (ord) {
      await markRazorpayAttemptState({
        orderId: ord.id,
        paymentStatus: "FAILED",
        razorpayPaymentId: rzpPaymentId,
        failureReason: String(payEntity?.error_description || "Payment failed"),
        actorType: "webhook",
      });
      action = "marked_failed";
    }
  } else if (
    (params.eventType === "refund.created" ||
      params.eventType === "refund.processed" ||
      params.eventType === "refund.failed") &&
    refundEntity?.id
  ) {
    const rId = String(refundEntity.id);
    const nextSt: RefundStatus =
      params.eventType === "refund.processed"
        ? "refunded"
        : params.eventType === "refund.failed"
          ? "refund_failed"
          : "refund_processing";
    await service.from("refunds").update({ status: nextSt }).eq("razorpay_refund_id", rId);
    action = params.eventType;
  }

  await service
    .from("payment_webhook_events")
    .update({ processing_status: "processed", processed_at: new Date().toISOString() })
    .eq("razorpay_event_id", params.eventId);

  return { deduplicated: false, action };
}

export async function getSecureOrderForCustomer(params: {
  orderNumber: string;
  trackingToken?: string | null;
  phone?: string | null;
}): Promise<Order | null> {
  let ord: Order | null = null;
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const found =
      state.orders.find(
        (o) => o.order_number.toLowerCase() === params.orderNumber.trim().toLowerCase()
      ) ?? null;
    ord = hydrateDemoOrder(state, found);
  } else {
    const service = createSupabaseServiceClient();
    if (!service) return null;
    const { data } = await service
      .from("orders")
      .select("id")
      .ilike("order_number", params.orderNumber.trim())
      .maybeSingle();
    if (data) ord = await getOrderByIdInternal(data.id);
  }

  if (!ord) return null;

  const tokenOk = Boolean(
    params.trackingToken && timingSafeTextEqual(ord.tracking_token, params.trackingToken)
  );
  const phoneOk = Boolean(
    params.phone &&
      ord.customer_phone_snapshot.replace(/\D/g, "") ===
        params.phone.replace(/\D/g, "")
  );

  if (!tokenOk && !phoneOk) return null;
  return ord;
}

export async function getOrderAndReceiptForDownload(params: {
  orderNumber: string;
  receiptToken?: string | null;
  isAdmin: boolean;
}): Promise<{ order: Order; receipt: PaymentReceiptRecord } | null> {
  let ord: Order | null = null;
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    ord =
      state.orders.find(
        (o) => o.order_number.toLowerCase() === params.orderNumber.trim().toLowerCase()
      ) ?? null;
    if (ord && !ord.receipt) {
      ord.receipt = state.receipts.find((r) => r.order_id === ord!.id) ?? null;
    }
  } else {
    const service = createSupabaseServiceClient();
    if (!service) return null;
    const { data } = await service
      .from("orders")
      .select("id")
      .ilike("order_number", params.orderNumber.trim())
      .maybeSingle();
    if (data) ord = await getOrderByIdInternal(data.id);
  }

  if (!ord || !ord.receipt) return null;
  const paidAllowed = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(
    ord.payment_status
  );
  if (!paidAllowed) return null;

  if (!params.isAdmin) {
    if (!timingSafeTextEqual(ord.receipt_token, params.receiptToken)) {
      return null;
    }
  }
  return { order: ord, receipt: ord.receipt };
}

// ============================================================================
// ADMIN ORDER, SELF-DELIVERY, REFUND, SETTLEMENT & RECONCILIATION FUNCTIONS
// ============================================================================

export async function getExtendedAdminOverviewStats(): Promise<AdminOverviewStats> {
  const products = await getProducts({ includeUnpublished: true });
  const orders = await listAllOrdersDetailedAdmin();
  const settlements = await listSettlementsAdmin();
  const refunds = await listRefundsAdmin();

  let enquiriesCount = 0;
  if (!isSupabaseConfigured()) {
    enquiriesCount = getDemoState().enquiries.filter(
      (e) => e.status === "new" || e.status === "in_progress"
    ).length;
  } else {
    const service = createSupabaseServiceClient();
    if (service) {
      const { count } = await service
        .from("enquiries")
        .select("id", { count: "exact", head: true })
        .in("status", ["new", "in_progress"]);
      enquiriesCount = count ?? 0;
    }
  }

  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const monthPrefix = todayIst.slice(0, 7);

  const confirmedStatuses = new Set([
    "confirmed",
    "processing",
    "packed",
    "out_for_delivery",
    "delivered",
    "CONFIRMED",
    "PREPARING",
    "PACKED",
    "READY_FOR_DELIVERY",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELIVERY_FAILED",
    "RESCHEDULED",
  ]);

  const confirmedOrders = orders.filter((o) => confirmedStatuses.has(o.order_status));
  const deliveredOrders = orders.filter((o) =>
    ["delivered", "DELIVERED"].includes(o.order_status)
  );
  const pendingConfirmationOrders = orders.filter((o) =>
    ["pending_confirmation", "AWAITING_PAYMENT"].includes(o.order_status)
  );
  const todayOrders = orders.filter(
    (o) =>
      new Date(o.created_at).toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      }) === todayIst
  );
  const todayCapturedPaise = todayOrders
    .filter((o) => o.payment_status === "PAID")
    .reduce((s, o) => s + o.total_paise, 0);

  const awaitingPackingCount = orders.filter((o) =>
    ["confirmed", "CONFIRMED", "PREPARING", "processing"].includes(o.order_status)
  ).length;
  const readyForDeliveryCount = orders.filter((o) =>
    ["packed", "PACKED", "READY_FOR_DELIVERY"].includes(o.order_status)
  ).length;
  const outForDeliveryCount = orders.filter((o) =>
    ["out_for_delivery", "OUT_FOR_DELIVERY"].includes(o.order_status)
  ).length;
  const cancelledCount = orders.filter((o) =>
    ["cancelled", "CANCELLED"].includes(o.order_status)
  ).length;

  const confirmedRevenuePaise = confirmedOrders.reduce((sum, o) => sum + o.total_paise, 0);
  const pendingPaymentsPaise = orders
    .filter((o) => ["unpaid", "pending_verification", "PENDING", "AUTHORIZED"].includes(o.payment_status))
    .reduce((sum, o) => sum + o.total_paise, 0);

  const monthlySalesPaise = confirmedOrders
    .filter(
      (o) =>
        new Date(o.created_at).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        }).slice(0, 7) === monthPrefix
    )
    .reduce((s, o) => s + o.total_paise, 0);

  const refundsTotalPaise = refunds
    .filter((r) => r.status !== "refund_failed")
    .reduce((s, r) => s + r.amount_paise, 0);

  const verifiedSettlementsPaise = settlements
    .filter((st) => st.status === "processed")
    .reduce((s, st) => s + st.net_amount_paise, 0);

  const totalCapturedGatewayPaise = orders
    .filter((o) => o.payment_gateway !== "manual" && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.payment_status))
    .reduce((s, o) => s + o.total_paise, 0);
  const pendingSettlementsPaise = Math.max(
    0,
    totalCapturedGatewayPaise - refundsTotalPaise - verifiedSettlementsPaise
  );

  const lowStockVariants: AdminOverviewStats["lowStockVariants"] = [];
  for (const p of products) {
    for (const v of p.variants) {
      const avail = availableVariantStock(v);
      if (v.is_active && avail <= v.low_stock_threshold) {
        lowStockVariants.push({
          variantId: v.id,
          productName: p.name_en,
          packLabel: v.pack_label_en,
          sku: v.sku,
          availableQty: avail,
          threshold: v.low_stock_threshold,
        });
      }
    }
  }

  const popularProducts = products
    .filter((p) => p.confirmed_units_sold > 0)
    .sort((a, b) => b.confirmed_units_sold - a.confirmed_units_sold)
    .slice(0, 5)
    .map((p) => ({
      productId: p.id,
      name: p.name_en,
      confirmedUnitsSold: p.confirmed_units_sold,
    }));

  const locMap = new Map<string, { district: string; taluka: string; orderCount: number; revenuePaise: number }>();
  for (const o of confirmedOrders) {
    const key = `${o.district_snapshot}::${o.taluka_snapshot}`;
    const existing = locMap.get(key) ?? {
      district: o.district_snapshot,
      taluka: o.taluka_snapshot,
      orderCount: 0,
      revenuePaise: 0,
    };
    existing.orderCount += 1;
    existing.revenuePaise += o.total_paise;
    locMap.set(key, existing);
  }

  return {
    totalConfirmedOrders: confirmedOrders.length,
    pendingEnquiries: enquiriesCount,
    pendingConfirmationOrders: pendingConfirmationOrders.length,
    deliveredOrders: deliveredOrders.length,
    confirmedRevenuePaise,
    pendingPaymentsPaise,
    todayOrdersCount: todayOrders.length,
    todayCapturedPaise,
    awaitingPackingCount,
    readyForDeliveryCount,
    outForDeliveryCount,
    cancelledCount,
    refundsTotalPaise,
    pendingSettlementsPaise,
    verifiedSettlementsPaise,
    monthlySalesPaise,
    lowStockVariants,
    popularProducts,
    salesByLocation: Array.from(locMap.values()),
  };
}

export async function listAllOrdersDetailedAdmin(): Promise<Order[]> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    return state.orders.map((o) => ({
      ...o,
      receipt: o.receipt || state.receipts.find((r) => r.order_id === o.id) || null,
      refunds: state.refunds.filter((rf) => rf.order_id === o.id),
    }));
  }

  const service = createSupabaseServiceClient();
  if (!service) return [];
  const [{ data: orders }, { data: deliveries }, { data: receipts }, { data: refunds }] =
    await Promise.all([
      service
        .from("orders")
        .select("*, items:order_items(*)")
        .order("created_at", { ascending: false }),
      service.from("deliveries").select("*"),
      service.from("payment_receipts").select("*"),
      service.from("refunds").select("*"),
    ]);

  const delMap = new Map((deliveries ?? []).map((d) => [d.order_id, d as DeliveryAssignmentRecord]));
  const recMap = new Map((receipts ?? []).map((r) => [r.order_id, r as PaymentReceiptRecord]));
  const refMap = new Map<string, RefundRecord[]>();
  for (const r of (refunds as RefundRecord[] | null) ?? []) {
    const arr = refMap.get(r.order_id) ?? [];
    arr.push(r);
    refMap.set(r.order_id, arr);
  }

  return ((orders as Order[] | null) ?? []).map((o) => ({
    ...o,
    delivery: delMap.get(o.id) ?? null,
    receipt: recMap.get(o.id) ?? null,
    refunds: refMap.get(o.id) ?? [],
  }));
}

export async function updateAdminOrderStatusWorkflow(params: {
  orderId: string;
  newStatus: OrderStatus;
  adminUserId: string;
  note?: string;
  expectedDeliveryDate?: string | null;
}): Promise<void> {
  const mapDeliveryStatus = (st: OrderStatus): DeliveryStatus | null => {
    if (st === "PREPARING" || st === "processing") return "Preparing";
    if (st === "PACKED" || st === "packed") return "Packed";
    if (st === "READY_FOR_DELIVERY") return "Ready for Delivery";
    if (st === "OUT_FOR_DELIVERY" || st === "out_for_delivery") return "Out for Delivery";
    if (st === "DELIVERED" || st === "delivered") return "Delivered";
    if (st === "DELIVERY_FAILED") return "Delivery Failed";
    if (st === "RESCHEDULED") return "Rescheduled";
    if (st === "RETURNED" || st === "returned") return "Returned";
    return null;
  };

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord) throw new Error("Order not found");

    const nowIso = new Date().toISOString();
    ord.order_status = params.newStatus;
    if (params.expectedDeliveryDate !== undefined) {
      ord.expected_delivery_date = params.expectedDeliveryDate;
    }
    if (params.note) {
      ord.admin_notes = params.note;
    }
    ord.updated_at = nowIso;

    const mappedDel = mapDeliveryStatus(params.newStatus);
    if (mappedDel) {
      ord.delivery = ord.delivery || {
        id: `del-${ord.id}`,
        order_id: ord.id,
        personnel_id: ord.assigned_personnel_id ?? null,
        scheduled_date: params.expectedDeliveryDate ?? null,
        delivery_status: mappedDel,
        attempt_count: 0,
        failure_reason: "",
        delivery_notes: "",
        confirmation_note: "",
        delivered_at: null,
      };
      ord.delivery.delivery_status = mappedDel;
      if (mappedDel === "Delivered") ord.delivery.delivered_at = nowIso;
    }

    ord.history = ord.history || [];
    ord.history.push({
      id: `hist-${Date.now()}`,
      order_id: ord.id,
      status: params.newStatus,
      title: `Status updated to ${params.newStatus.replace(/_/g, " ")}`,
      note: params.note || "",
      actor_type: "admin",
      created_at: nowIso,
    });
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  await service
    .from("orders")
    .update({
      order_status: params.newStatus,
      expected_delivery_date: params.expectedDeliveryDate,
      admin_notes: params.note,
    })
    .eq("id", params.orderId);

  const mappedDel = mapDeliveryStatus(params.newStatus);
  if (mappedDel) {
    await service
      .from("deliveries")
      .update({
        delivery_status: mappedDel,
        delivered_at: mappedDel === "Delivered" ? new Date().toISOString() : undefined,
      })
      .eq("order_id", params.orderId);
  }

  await service.from("order_status_history").insert({
    order_id: params.orderId,
    status: params.newStatus,
    title: `Status updated to ${params.newStatus.replace(/_/g, " ")}`,
    note: params.note || "",
    actor_type: "admin",
    actor_id: params.adminUserId,
  });
}

export async function listDeliveryPersonnelAdmin(): Promise<DeliveryPersonnel[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().deliveryPersonnel;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("delivery_personnel")
    .select("*")
    .order("created_at", { ascending: true });
  return (data as DeliveryPersonnel[] | null) ?? [];
}

export async function createDeliveryPersonnelAdmin(input: {
  fullName: string;
  phone: string;
  vehicleLabel: string;
  staffCode: string;
}): Promise<DeliveryPersonnel> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const row: DeliveryPersonnel = {
      id: `staff-${Date.now()}`,
      full_name: input.fullName,
      phone: input.phone,
      vehicle_label: input.vehicleLabel,
      staff_code: input.staffCode.toUpperCase(),
      is_active: true,
      created_at: new Date().toISOString(),
    };
    state.deliveryPersonnel.push(row);
    persistDemoState(state);
    return row;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");
  const { data, error } = await service
    .from("delivery_personnel")
    .insert({
      full_name: input.fullName,
      phone: input.phone,
      vehicle_label: input.vehicleLabel,
      staff_code: input.staffCode.toUpperCase(),
      is_active: true,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as DeliveryPersonnel;
}

export async function assignOrderToDeliveryStaffAdmin(params: {
  orderId: string;
  personnelId: string | null;
  scheduledDate: string | null;
  deliveryNotes: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord) throw new Error("Order not found");
    ord.assigned_personnel_id = params.personnelId;
    if (params.scheduledDate) ord.expected_delivery_date = params.scheduledDate;
    ord.delivery = ord.delivery || {
      id: `del-${ord.id}`,
      order_id: ord.id,
      personnel_id: params.personnelId,
      scheduled_date: params.scheduledDate,
      delivery_status: "Ready for Delivery",
      attempt_count: 0,
      failure_reason: "",
      delivery_notes: params.deliveryNotes,
      confirmation_note: "",
      delivered_at: null,
    };
    ord.delivery.personnel_id = params.personnelId;
    ord.delivery.scheduled_date = params.scheduledDate;
    ord.delivery.delivery_notes = params.deliveryNotes;
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  await service
    .from("orders")
    .update({
      assigned_personnel_id: params.personnelId,
      expected_delivery_date: params.scheduledDate,
    })
    .eq("id", params.orderId);

  await service.from("deliveries").upsert(
    {
      order_id: params.orderId,
      personnel_id: params.personnelId,
      scheduled_date: params.scheduledDate,
      delivery_notes: params.deliveryNotes,
    },
    { onConflict: "order_id" }
  );
}

export async function updateDeliveryStatusById(params: {
  orderId: string;
  deliveryStatus: DeliveryStatus;
  failureReason: string;
  confirmationNote: string;
  deliveryNotes: string;
  scheduledDate?: string | null;
  actorType: "admin" | "delivery_staff";
}): Promise<void> {
  const statusMap: Record<DeliveryStatus, OrderStatus> = {
    "Awaiting Preparation": "CONFIRMED",
    Preparing: "PREPARING",
    Packed: "PACKED",
    "Ready for Delivery": "READY_FOR_DELIVERY",
    "Out for Delivery": "OUT_FOR_DELIVERY",
    Delivered: "DELIVERED",
    "Delivery Failed": "DELIVERY_FAILED",
    Rescheduled: "RESCHEDULED",
    Returned: "RETURNED",
  };
  const nextOrderStatus = statusMap[params.deliveryStatus];
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const ord = state.orders.find((o) => o.id === params.orderId);
    if (!ord) throw new Error("Order not found");
    ord.order_status = nextOrderStatus;
    if (params.scheduledDate !== undefined) ord.expected_delivery_date = params.scheduledDate;
    ord.delivery = ord.delivery || {
      id: `del-${ord.id}`,
      order_id: ord.id,
      personnel_id: ord.assigned_personnel_id ?? null,
      scheduled_date: params.scheduledDate ?? null,
      delivery_status: params.deliveryStatus,
      attempt_count: 0,
      failure_reason: "",
      delivery_notes: "",
      confirmation_note: "",
      delivered_at: null,
    };
    ord.delivery.delivery_status = params.deliveryStatus;
    if (params.deliveryStatus === "Delivery Failed") {
      ord.delivery.attempt_count += 1;
      ord.delivery.failure_reason = params.failureReason;
    }
    if (params.deliveryStatus === "Delivered") {
      ord.delivery.attempt_count += 1;
      ord.delivery.delivered_at = nowIso;
      ord.delivery.confirmation_note = params.confirmationNote;
    }
    if (params.deliveryNotes) ord.delivery.delivery_notes = params.deliveryNotes;
    if (params.scheduledDate !== undefined) ord.delivery.scheduled_date = params.scheduledDate;

    ord.history = ord.history || [];
    ord.history.push({
      id: `hist-${Date.now()}`,
      order_id: ord.id,
      status: nextOrderStatus,
      title: `Delivery: ${params.deliveryStatus}`,
      note: params.failureReason || params.confirmationNote || params.deliveryNotes || "",
      actor_type: params.actorType,
      created_at: nowIso,
    });
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  await service
    .from("orders")
    .update({
      order_status: nextOrderStatus,
      expected_delivery_date: params.scheduledDate,
    })
    .eq("id", params.orderId);

  const { data: existingDel } = await service
    .from("deliveries")
    .select("attempt_count")
    .eq("order_id", params.orderId)
    .maybeSingle();

  await service.from("deliveries").upsert(
    {
      order_id: params.orderId,
      delivery_status: params.deliveryStatus,
      attempt_count:
        params.deliveryStatus === "Delivery Failed"
          ? (existingDel?.attempt_count ?? 0) + 1
          : (existingDel?.attempt_count ?? 0),
      failure_reason: params.failureReason,
      confirmation_note: params.confirmationNote,
      delivery_notes: params.deliveryNotes,
      scheduled_date: params.scheduledDate,
      delivered_at: params.deliveryStatus === "Delivered" ? nowIso : undefined,
    },
    { onConflict: "order_id" }
  );

  await service.from("order_status_history").insert({
    order_id: params.orderId,
    status: nextOrderStatus,
    title: `Delivery: ${params.deliveryStatus}`,
    note: params.failureReason || params.confirmationNote || params.deliveryNotes || "",
    actor_type: params.actorType,
  });
}

export async function listDeliveryExpensesAdmin(): Promise<DeliveryExpenseRecord[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().deliveryExpenses;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("delivery_expenses")
    .select("*")
    .order("expense_date", { ascending: false });
  return (data as DeliveryExpenseRecord[] | null) ?? [];
}

export async function createDeliveryExpenseAdmin(input: {
  expenseDate: string;
  personnelId: string | null;
  routeLabel: string;
  distanceKm: number;
  vehicleMileageKmpl: number;
  fuelPricePaise: number;
  labourCostPaise: number;
  otherCostPaise: number;
  completedDeliveriesCount: number;
  notes: string;
}): Promise<DeliveryExpenseRecord> {
  // Exact formula from specification:
  // Fuel cost = Distance travelled / Vehicle mileage * Fuel price
  const fuelCostPaise = Math.round(
    (input.distanceKm / input.vehicleMileageKmpl) * input.fuelPricePaise
  );
  const totalCostPaise = fuelCostPaise + input.labourCostPaise + input.otherCostPaise;

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const rec: DeliveryExpenseRecord = {
      id: `exp-${Date.now()}`,
      expense_date: input.expenseDate,
      personnel_id: input.personnelId,
      route_label: input.routeLabel,
      distance_km: input.distanceKm,
      vehicle_mileage_kmpl: input.vehicleMileageKmpl,
      fuel_price_paise: input.fuelPricePaise,
      fuel_cost_paise: fuelCostPaise,
      labour_cost_paise: input.labourCostPaise,
      other_cost_paise: input.otherCostPaise,
      total_cost_paise: totalCostPaise,
      completed_deliveries_count: input.completedDeliveriesCount,
      notes: input.notes,
      created_at: new Date().toISOString(),
    };
    state.deliveryExpenses.unshift(rec);
    persistDemoState(state);
    return rec;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");
  const { data, error } = await service
    .from("delivery_expenses")
    .insert({
      expense_date: input.expenseDate,
      personnel_id: input.personnelId,
      route_label: input.routeLabel,
      distance_km: input.distanceKm,
      vehicle_mileage_kmpl: input.vehicleMileageKmpl,
      fuel_price_paise: input.fuelPricePaise,
      fuel_cost_paise: fuelCostPaise,
      labour_cost_paise: input.labourCostPaise,
      other_cost_paise: input.otherCostPaise,
      total_cost_paise: totalCostPaise,
      completed_deliveries_count: input.completedDeliveriesCount,
      notes: input.notes,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as DeliveryExpenseRecord;
}

export async function processAdminRefund(params: {
  orderId: string;
  amountPaise: number;
  reason: string;
  restoreInventory: boolean;
  adminUserId: string;
}): Promise<RefundRecord> {
  const order = await getOrderByIdInternal(params.orderId);
  if (!order) throw new Error("Order not found.");
  if (!order.razorpay_payment_id) {
    throw new Error("Order has no verified Razorpay payment ID for online refund.");
  }
  if (!["PAID", "PARTIALLY_REFUNDED"].includes(order.payment_status)) {
    throw new Error("Only captured paid orders can be refunded.");
  }

  const existingRefunds = order.refunds ?? [];
  const alreadyRefundedPaise = existingRefunds
    .filter((r) => r.status !== "refund_failed")
    .reduce((s, r) => s + r.amount_paise, 0);

  const remainingRefundable = order.total_paise - alreadyRefundedPaise;
  if (params.amountPaise > remainingRefundable) {
    throw new Error(
      `Refund exceeds remaining refundable balance of ₹${(remainingRefundable / 100).toFixed(2)}.`
    );
  }

  // Prevent concurrent duplicate refund requests while one is processing
  if (existingRefunds.some((r) => r.status === "refund_requested" || r.status === "refund_processing")) {
    throw new Error("Another refund is already processing for this order.");
  }

  const gwRefund = await createRazorpayRefund({
    paymentId: order.razorpay_payment_id,
    amountPaise: params.amountPaise,
    reason: params.reason,
    receipt: `RF-${order.order_number}`,
  });

  const isFullNow = alreadyRefundedPaise + params.amountPaise >= order.total_paise;
  const refundStatus: RefundStatus =
    gwRefund.status === "processed"
      ? isFullNow
        ? "refunded"
        : "partially_refunded"
      : gwRefund.status === "failed"
        ? "refund_failed"
        : "refund_processing";

  const nextPaymentStatus: PaymentStatus =
    refundStatus === "refund_failed"
      ? order.payment_status
      : isFullNow
        ? "REFUNDED"
        : "PARTIALLY_REFUNDED";

  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const rec: RefundRecord = {
      id: `rfnd-${Date.now()}`,
      order_id: order.id,
      razorpay_payment_id: order.razorpay_payment_id,
      razorpay_refund_id: gwRefund.id,
      amount_paise: params.amountPaise,
      reason: params.reason,
      status: refundStatus,
      restore_inventory: params.restoreInventory,
      created_at: nowIso,
      updated_at: nowIso,
    };
    state.refunds.unshift(rec);

    const ordRef = state.orders.find((o) => o.id === order.id);
    if (ordRef) {
      ordRef.payment_status = nextPaymentStatus;
      if (isFullNow && refundStatus !== "refund_failed") {
        ordRef.order_status = "CANCELLED";
      }
      if (params.restoreInventory && refundStatus !== "refund_failed") {
        for (const item of ordRef.items ?? []) {
          const p = state.products.find((pr) => pr.id === item.product_id);
          const v = p?.variants.find((vr) => vr.id === item.variant_id);
          if (v) v.stock_qty += item.quantity;
        }
      }
      ordRef.history = ordRef.history || [];
      ordRef.history.push({
        id: `hist-rf-${Date.now()}`,
        order_id: ordRef.id,
        status: nextPaymentStatus,
        title: `Refund ${refundStatus.replace(/_/g, " ")}`,
        note: `₹${(params.amountPaise / 100).toFixed(2)} — ${params.reason}`,
        actor_type: "admin",
        created_at: nowIso,
      });
    }
    persistDemoState(state);

    const settings = await getBusinessSettings();
    await dispatchRefundEmail({
      order,
      refundAmountPaise: params.amountPaise,
      reason: params.reason,
      settings,
    });
    return rec;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing.");

  const { data: rfRow, error } = await service
    .from("refunds")
    .insert({
      order_id: order.id,
      razorpay_payment_id: order.razorpay_payment_id,
      razorpay_refund_id: gwRefund.id,
      amount_paise: params.amountPaise,
      reason: params.reason,
      status: refundStatus,
      restore_inventory: params.restoreInventory,
      initiated_by: params.adminUserId,
      raw_response: gwRefund.raw,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  await service
    .from("orders")
    .update({
      payment_status: nextPaymentStatus,
      order_status: isFullNow && refundStatus !== "refund_failed" ? "CANCELLED" : order.order_status,
    })
    .eq("id", order.id);

  if (params.restoreInventory && refundStatus !== "refund_failed") {
    for (const item of order.items ?? []) {
      const { data: pv } = await service
        .from("product_variants")
        .select("stock_qty")
        .eq("id", item.variant_id)
        .single();
      if (pv) {
        await service
          .from("product_variants")
          .update({ stock_qty: pv.stock_qty + item.quantity })
          .eq("id", item.variant_id);
        await service.from("inventory_movements").insert({
          variant_id: item.variant_id,
          order_id: order.id,
          movement_type: "return_restock",
          quantity_delta: item.quantity,
          previous_stock: pv.stock_qty,
          new_stock: pv.stock_qty + item.quantity,
          note: `Inventory restored after admin refund review: ${params.reason}`,
          created_by: params.adminUserId,
        });
      }
    }
  }

  await service.from("order_status_history").insert({
    order_id: order.id,
    status: nextPaymentStatus,
    title: `Refund ${refundStatus.replace(/_/g, " ")}`,
    note: `₹${(params.amountPaise / 100).toFixed(2)} — ${params.reason}`,
    actor_type: "admin",
    actor_id: params.adminUserId,
  });

  const settings = await getBusinessSettings();
  await dispatchRefundEmail({
    order,
    refundAmountPaise: params.amountPaise,
    reason: params.reason,
    settings,
  });

  return rfRow as RefundRecord;
}

export async function reconcileOrderFromRazorpay(orderId: string): Promise<{
  reconciled: boolean;
  status: string;
}> {
  const order = await getOrderByIdInternal(orderId);
  if (!order || !order.razorpay_order_id) {
    return { reconciled: false, status: "No Razorpay order attached." };
  }

  const payments = await fetchRazorpayOrderPayments(order.razorpay_order_id);
  const captured = payments.find((p) => p.status === "captured");
  if (captured) {
    await confirmVerifiedRazorpayPayment({
      orderId: order.id,
      razorpayOrderId: order.razorpay_order_id,
      razorpayPaymentId: captured.id,
      amountPaise: captured.amount,
      methodDetail: captured.method,
      feePaise: captured.fee,
      taxPaise: captured.tax,
      actorType: "admin",
    });
    return { reconciled: true, status: `Captured payment ${captured.id} verified.` };
  }

  const authorized = payments.find((p) => p.status === "authorized");
  if (authorized) {
    await markRazorpayAttemptState({
      orderId: order.id,
      paymentStatus: "AUTHORIZED",
      razorpayPaymentId: authorized.id,
      actorType: "admin" as unknown as "customer",
    });
    return { reconciled: true, status: "Payment authorized; awaiting Razorpay capture." };
  }

  const failed = payments.find((p) => p.status === "failed");
  if (failed) {
    await markRazorpayAttemptState({
      orderId: order.id,
      paymentStatus: "FAILED",
      razorpayPaymentId: failed.id,
      failureReason: failed.error_description || "Payment failed at gateway.",
      actorType: "admin" as unknown as "customer",
    });
    return { reconciled: true, status: "Latest gateway attempt failed." };
  }

  return { reconciled: false, status: `Gateway status unchanged (${order.payment_status}).` };
}

export async function listRefundsAdmin(): Promise<RefundRecord[]> {
  if (!isSupabaseConfigured()) return getDemoState().refunds;
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service.from("refunds").select("*").order("created_at", { ascending: false });
  return (data as RefundRecord[] | null) ?? [];
}

export async function listSettlementsAdmin(): Promise<SettlementRecord[]> {
  if (!isSupabaseConfigured()) return getDemoState().settlements;
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service.from("settlements").select("*").order("created_at", { ascending: false });
  return (data as SettlementRecord[] | null) ?? [];
}

export async function syncSettlementsFromRazorpayAdmin(): Promise<number> {
  const items = await fetchRazorpaySettlements();
  if (items.length === 0) return 0;

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    for (const s of items) {
      if (!state.settlements.some((ex) => ex.razorpay_settlement_id === s.id)) {
        state.settlements.unshift({
          id: `stl-${Date.now()}-${s.id}`,
          razorpay_settlement_id: s.id,
          gross_amount_paise: s.gross_amount_paise,
          fees_paise: s.fees_paise,
          tax_paise: s.tax_paise,
          net_amount_paise: s.net_amount_paise,
          utr_number: s.utr_number,
          status: s.status,
          settled_at: s.settled_at,
          source: "razorpay_api",
          created_at: new Date().toISOString(),
        });
      }
    }
    persistDemoState(state);
    return items.length;
  }

  const service = createSupabaseServiceClient();
  if (!service) return 0;
  for (const s of items) {
    await service.from("settlements").upsert(
      {
        razorpay_settlement_id: s.id,
        gross_amount_paise: s.gross_amount_paise,
        fees_paise: s.fees_paise,
        tax_paise: s.tax_paise,
        net_amount_paise: s.net_amount_paise,
        utr_number: s.utr_number,
        status: s.status,
        settled_at: s.settled_at,
        source: "razorpay_api",
      },
      { onConflict: "razorpay_settlement_id" }
    );
  }
  return items.length;
}

export async function importSettlementManualOrCsvAdmin(rows: Array<{
  razorpay_settlement_id: string;
  gross_amount_paise: number;
  fees_paise: number;
  tax_paise: number;
  net_amount_paise: number;
  utr_number: string;
  settled_at: string | null;
}>): Promise<number> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    for (const r of rows) {
      const existing = state.settlements.find(
        (s) => s.razorpay_settlement_id === r.razorpay_settlement_id
      );
      if (!existing) {
        state.settlements.unshift({
          id: `stl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          ...r,
          status: "processed",
          source: "csv_import",
          created_at: new Date().toISOString(),
        });
      }
    }
    persistDemoState(state);
    return rows.length;
  }

  const service = createSupabaseServiceClient();
  if (!service) return 0;
  for (const r of rows) {
    await service.from("settlements").upsert(
      {
        ...r,
        status: "processed",
        source: "csv_import",
      },
      { onConflict: "razorpay_settlement_id" }
    );
  }
  return rows.length;
}

export async function listNotificationsAdmin(): Promise<NotificationRecord[]> {
  if (!isSupabaseConfigured()) return getDemoState().notifications;
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as NotificationRecord[] | null) ?? [];
}
