import { DEMO_WEBSITE_CONTENT } from "@/lib/data/demo-seed";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
  isSupabaseConfigured,
} from "@/lib/data/supabase";
import type {
  AdminOverviewStats,
  BusinessSettings,
  Category,
  ComplianceDocumentItem,
  ComplianceStatus,
  CustomerReview,
  CustomerSummary,
  DeliveryArea,
  DeliveryCheckResponse,
  Enquiry,
  EnquiryStatus,
  Language,
  LocalizedSiteContent,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductVariant,
  ProductWithDetails,
  ReviewStatus,
  ServiceStatus,
} from "@/lib/data/types";
import { buildWhatsAppOrderMessage } from "@/lib/i18n/whatsapp";
import { availableVariantStock, slugify } from "@/lib/utils/format";

function mergeWebsiteContent(
  lang: Language,
  rows: Array<{ section_key: string; content_en: unknown; content_mr: unknown; content_hi: unknown }>
): LocalizedSiteContent {
  const base = structuredClone(DEMO_WEBSITE_CONTENT[lang]);
  for (const row of rows) {
    const val =
      lang === "mr" ? row.content_mr : lang === "hi" ? row.content_hi : row.content_en;
    if (!val || typeof val !== "object") continue;
    if (row.section_key === "announcement_bar" && "text" in val) {
      base.announcement_bar = String((val as { text: string }).text || base.announcement_bar);
    } else if (row.section_key === "hero") {
      Object.assign(base, val);
    } else if (row.section_key === "why_choose_us" && Array.isArray((val as { items?: unknown[] }).items)) {
      base.why_choose_us = (val as { items: LocalizedSiteContent["why_choose_us"] }).items;
    } else if (row.section_key === "story") {
      base.story = { ...base.story, ...(val as Partial<LocalizedSiteContent["story"]>) };
    } else if (row.section_key === "production_steps" && Array.isArray((val as { steps?: unknown[] }).steps)) {
      base.production_steps = (val as { steps: LocalizedSiteContent["production_steps"] }).steps;
    } else if (row.section_key === "faqs" && Array.isArray((val as { items?: unknown[] }).items)) {
      base.faqs = (val as { items: LocalizedSiteContent["faqs"] }).items;
    } else if (row.section_key === "policies") {
      base.policies = { ...base.policies, ...(val as Partial<LocalizedSiteContent["policies"]>) };
    }
  }
  return base;
}

export async function getBusinessSettings(): Promise<BusinessSettings> {
  if (!isSupabaseConfigured()) {
    return getDemoState().businessSettings;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return getDemoState().businessSettings;

  const { data } = await supabase
    .from("business_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return (data as BusinessSettings | null) ?? getDemoState().businessSettings;
}

export async function getWebsiteContent(lang: Language): Promise<LocalizedSiteContent> {
  if (!isSupabaseConfigured()) {
    return getDemoState().websiteContent[lang] ?? DEMO_WEBSITE_CONTENT[lang];
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return DEMO_WEBSITE_CONTENT[lang];

  const { data } = await supabase
    .from("website_content")
    .select("section_key, content_en, content_mr, content_hi")
    .eq("is_active", true);

  return mergeWebsiteContent(lang, data ?? []);
}

export async function getCategories(includeInactive = false): Promise<Category[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState()
      .categories.filter((c) => includeInactive || c.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  let query = supabase.from("categories").select("*").order("sort_order", { ascending: true });
  if (!includeInactive) {
    query = query.eq("is_active", true);
  }
  const { data } = await query;
  return (data as Category[] | null) ?? [];
}

export async function getProducts(options?: {
  categorySlug?: string;
  search?: string;
  featuredOnly?: boolean;
  includeUnpublished?: boolean;
}): Promise<ProductWithDetails[]> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const categoriesMap = new Map(state.categories.map((c) => [c.id, c]));
    let list = state.products.map((p) => ({
      ...p,
      category: categoriesMap.get(p.category_id),
      variants: [...p.variants].sort((a, b) => a.sort_order - b.sort_order),
      images: [...p.images].sort((a, b) => a.sort_order - b.sort_order),
    }));

    if (!options?.includeUnpublished) {
      list = list.filter((p) => p.is_published);
    }
    if (options?.featuredOnly) {
      list = list.filter((p) => p.is_featured);
    }
    if (options?.categorySlug) {
      list = list.filter((p) => p.category?.slug === options.categorySlug);
    }
    if (options?.search && options.search.trim()) {
      const q = options.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name_en.toLowerCase().includes(q) ||
          p.name_mr.toLowerCase().includes(q) ||
          p.name_hi.toLowerCase().includes(q) ||
          p.short_desc_en.toLowerCase().includes(q) ||
          p.short_desc_mr.toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => a.sort_order - b.sort_order);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let query = supabase
    .from("products")
    .select(
      `
      *,
      category:categories(*),
      variants:product_variants(*),
      images:product_images(*)
    `
    )
    .order("sort_order", { ascending: true });

  if (!options?.includeUnpublished) {
    query = query.eq("is_published", true);
  }
  if (options?.featuredOnly) {
    query = query.eq("is_featured", true);
  }

  const { data } = await query;
  let products = ((data as ProductWithDetails[] | null) ?? []).map((p) => ({
    ...p,
    variants: [...(p.variants ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    images: [...(p.images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));

  if (options?.categorySlug) {
    products = products.filter((p) => p.category?.slug === options.categorySlug);
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.name_en.toLowerCase().includes(q) ||
        p.name_mr.toLowerCase().includes(q) ||
        p.name_hi.toLowerCase().includes(q)
    );
  }
  return products;
}

export async function getProductBySlug(slug: string): Promise<ProductWithDetails | null> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const product = state.products.find((p) => p.slug === slug && p.is_published);
    if (!product) return null;
    const category = state.categories.find((c) => c.id === product.category_id);
    return {
      ...product,
      category,
      variants: [...product.variants].filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order),
      images: [...product.images].sort((a, b) => a.sort_order - b.sort_order),
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("products")
    .select(
      `
      *,
      category:categories(*),
      variants:product_variants(*),
      images:product_images(*)
    `
    )
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!data) return null;
  const prod = data as ProductWithDetails;
  return {
    ...prod,
    variants: (prod.variants ?? []).filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order),
    images: (prod.images ?? []).sort((a, b) => a.sort_order - b.sort_order),
  };
}

export async function checkDeliveryPincode(pincode: string): Promise<DeliveryCheckResponse> {
  let areas: DeliveryArea[] = [];

  if (!isSupabaseConfigured()) {
    areas = getDemoState().deliveryAreas.filter((a) => a.pincode === pincode);
  } else {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("delivery_areas")
        .select("*")
        .eq("pincode", pincode)
        .order("village_or_town", { ascending: true });
      areas = (data as DeliveryArea[] | null) ?? [];
    }
  }

  if (areas.length === 0) {
    return {
      pincode,
      state: "unavailable",
      matches: [],
      message: "Delivery currently unavailable for this PIN code.",
    };
  }

  const hasAvailable = areas.some(
    (a) => !a.is_suspended && a.service_status === "available"
  );
  const hasConfirm = areas.some(
    (a) => a.service_status === "contact_to_confirm" || a.is_suspended
  );

  const state: ServiceStatus = hasAvailable
    ? "available"
    : hasConfirm
      ? "contact_to_confirm"
      : "unavailable";

  return {
    pincode,
    state,
    matches: areas,
    message:
      state === "available"
        ? "Delivery available in this PIN code."
        : state === "contact_to_confirm"
          ? "Contact us to confirm delivery slot for this area."
          : "Delivery currently unavailable for this PIN code.",
  };
}

export async function getServiceableAreas(includeAll = false): Promise<DeliveryArea[]> {
  if (!isSupabaseConfigured()) {
    const all = getDemoState().deliveryAreas;
    return includeAll
      ? all
      : all.filter((a) => !a.is_suspended && a.service_status !== "unavailable");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  let query = supabase
    .from("delivery_areas")
    .select("*")
    .order("district", { ascending: true })
    .order("taluka", { ascending: true });

  if (!includeAll) {
    query = query.eq("is_suspended", false).neq("service_status", "unavailable");
  }
  const { data } = await query;
  return (data as DeliveryArea[] | null) ?? [];
}

export async function getDeliveryAreaBySlug(slug: string): Promise<DeliveryArea | null> {
  if (!isSupabaseConfigured()) {
    const area = getDemoState().deliveryAreas.find((a) => a.slug === slug);
    if (!area || area.is_suspended || area.service_status === "unavailable") return null;
    return area;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("delivery_areas")
    .select("*")
    .eq("slug", slug)
    .eq("is_suspended", false)
    .neq("service_status", "unavailable")
    .maybeSingle();

  return (data as DeliveryArea | null) ?? null;
}

export async function getApprovedReviews(productId?: string): Promise<CustomerReview[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().reviews.filter(
      (r) => r.status === "approved" && (!productId || r.product_id === productId || r.product_id === null)
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  let query = supabase
    .from("customer_reviews")
    .select("*")
    .eq("status", "approved")
    .order("created_at", { ascending: false });
  if (productId) {
    query = query.or(`product_id.eq.${productId},product_id.is.null`);
  }
  const { data } = await query;
  return (data as CustomerReview[] | null) ?? [];
}

export async function submitCustomerReview(input: {
  productId?: string | null;
  reviewerName: string;
  reviewerLocation: string;
  rating: number;
  title: string;
  comment: string;
  language: Language;
}): Promise<{ id: string; status: ReviewStatus }> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const id = `rev-${Date.now()}`;
    state.reviews.unshift({
      id,
      product_id: input.productId ?? null,
      reviewer_name: input.reviewerName,
      reviewer_location: input.reviewerLocation,
      rating: input.rating,
      title: input.title,
      comment: input.comment,
      language: input.language,
      status: "pending",
      is_verified_buyer: false,
      created_at: new Date().toISOString(),
    });
    persistDemoState(state);
    return { id, status: "pending" };
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const { data, error } = await service
    .from("customer_reviews")
    .insert({
      product_id: input.productId ?? null,
      reviewer_name: input.reviewerName,
      reviewer_location: input.reviewerLocation,
      rating: input.rating,
      title: input.title,
      comment: input.comment,
      language: input.language,
      status: "pending",
    })
    .select("id, status")
    .single();

  if (error) throw new Error(error.message);
  return { id: data.id, status: data.status };
}

export async function submitEnquiry(input: {
  enquiryType: Enquiry["enquiry_type"];
  fullName: string;
  phone: string;
  email: string;
  district: string;
  taluka: string;
  villageOrTown: string;
  pincode: string;
  businessOrHousehold: string;
  productInterest: string;
  message: string;
}): Promise<{ id: string }> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const id = `enq-${Date.now()}`;
    state.enquiries.unshift({
      id,
      enquiry_type: input.enquiryType,
      full_name: input.fullName,
      phone: input.phone,
      email: input.email,
      district: input.district,
      taluka: input.taluka,
      village_or_town: input.villageOrTown,
      pincode: input.pincode,
      business_or_household: input.businessOrHousehold,
      product_interest: input.productInterest,
      message: input.message,
      status: "new",
      admin_notes: "",
      created_at: new Date().toISOString(),
    });
    persistDemoState(state);
    return { id };
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const { data, error } = await service
    .from("enquiries")
    .insert({
      enquiry_type: input.enquiryType,
      full_name: input.fullName,
      phone: input.phone,
      email: input.email,
      district: input.district,
      taluka: input.taluka,
      village_or_town: input.villageOrTown,
      pincode: input.pincode,
      business_or_household: input.businessOrHousehold,
      product_interest: input.productInterest,
      message: input.message,
      status: "new",
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function createOrderEnquiry(input: {
  customerName: string;
  customerPhone: string;
  district: string;
  taluka: string;
  villageOrTown: string;
  pincode: string;
  addressLine: string;
  customerType: "household" | "retailer" | "hotel_restaurant" | "other";
  preferredLanguage: Language;
  orderChannel: "whatsapp" | "enquiry_form";
  paymentMethod: PaymentMethod;
  customerNotes: string;
  items: Array<{ variantId: string; quantity: number }>;
}): Promise<{
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  whatsappMessage: string;
  whatsappNumber: string;
}> {
  const settings = await getBusinessSettings();

  // Validate payment option honesty against business settings
  if (input.paymentMethod === "upi_verified" && !settings.verified_upi_id.trim()) {
    throw new Error("UPI is not configured by the business yet.");
  }
  if (input.paymentMethod === "cod" && !settings.cod_enabled) {
    throw new Error("Cash on Delivery is currently disabled.");
  }
  if (input.paymentMethod === "pickup" && !settings.pickup_enabled) {
    throw new Error("Pickup is currently disabled.");
  }

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const area = state.deliveryAreas.find(
      (a) =>
        a.pincode === input.pincode &&
        a.district.toLowerCase() === input.district.toLowerCase() &&
        a.taluka.toLowerCase() === input.taluka.toLowerCase() &&
        a.village_or_town.toLowerCase() === input.villageOrTown.toLowerCase()
    );

    if (!area) {
      throw new Error("Selected village/town and PIN code combination is not serviceable.");
    }
    if ((area.is_suspended || area.service_status === "unavailable") && !(input.paymentMethod === "pickup" && area.pickup_available)) {
      throw new Error("Delivery is currently unavailable or suspended for this area.");
    }

    const lineItems: Array<{
      productId: string;
      variantId: string;
      productName: string;
      packLabel: string;
      weightGrams: number;
      unitPricePaise: number;
      quantity: number;
      lineTotalPaise: number;
      variantRef: ProductVariant;
    }> = [];

    let subtotalPaise = 0;

    for (const reqItem of input.items) {
      let foundProduct: ProductWithDetails | undefined;
      let foundVariant: ProductVariant | undefined;

      for (const p of state.products) {
        const v = p.variants.find((vr) => vr.id === reqItem.variantId);
        if (v) {
          foundProduct = p;
          foundVariant = v;
          break;
        }
      }

      if (!foundProduct || !foundVariant || !foundProduct.is_published || !foundVariant.is_active) {
        throw new Error("One or more selected pack sizes are no longer available.");
      }

      const avail = availableVariantStock(foundVariant);
      if (avail < reqItem.quantity) {
        throw new Error(
          `Insufficient stock for ${foundProduct.name_en} (${foundVariant.pack_label_en}). Available: ${avail}`
        );
      }

      const lineTotal = foundVariant.selling_price_paise * reqItem.quantity;
      subtotalPaise += lineTotal;

      const pName =
        input.preferredLanguage === "mr"
          ? foundProduct.name_mr
          : input.preferredLanguage === "hi"
            ? foundProduct.name_hi
            : foundProduct.name_en;
      const pkLabel =
        input.preferredLanguage === "mr"
          ? foundVariant.pack_label_mr
          : input.preferredLanguage === "hi"
            ? foundVariant.pack_label_hi
            : foundVariant.pack_label_en;

      lineItems.push({
        productId: foundProduct.id,
        variantId: foundVariant.id,
        productName: pName,
        packLabel: pkLabel,
        weightGrams: foundVariant.weight_grams,
        unitPricePaise: foundVariant.selling_price_paise,
        quantity: reqItem.quantity,
        lineTotalPaise: lineTotal,
        variantRef: foundVariant,
      });
    }

    if (area.min_order_paise > 0 && subtotalPaise < area.min_order_paise && input.paymentMethod !== "pickup") {
      throw new Error(`Minimum order for ${area.village_or_town} is ₹${(area.min_order_paise / 100).toFixed(0)}.`);
    }

    let deliveryFeePaise = area.delivery_fee_paise;
    if (input.paymentMethod === "pickup") {
      deliveryFeePaise = 0;
    } else if (
      area.free_delivery_threshold_paise !== null &&
      subtotalPaise >= area.free_delivery_threshold_paise
    ) {
      deliveryFeePaise = 0;
    }

    const totalPaise = subtotalPaise + deliveryFeePaise;
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const orderNumber = `ORD-${today}-${state.orderCounter++}`;
    const orderId = `ord-${Date.now()}`;

    const whatsappMessage = buildWhatsAppOrderMessage({
      brandName: settings.brand_name,
      language: input.preferredLanguage,
      orderNumber,
      items: lineItems.map((li) => ({
        productName: li.productName,
        packSize: li.packLabel,
        quantity: li.quantity,
        lineTotalPaise: li.lineTotalPaise,
      })),
      subtotalPaise,
      deliveryFeePaise,
      totalPaise,
      villageOrTown: area.village_or_town,
      taluka: area.taluka,
      district: area.district,
      pincode: area.pincode,
      paymentMethod: input.paymentMethod,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerNotes: input.customerNotes,
    });

    // Reserve stock atomically in demo state
    for (const li of lineItems) {
      li.variantRef.reserved_qty += li.quantity;
    }

    const customerId = `cust-${Date.now()}`;
    state.customers.unshift({
      id: customerId,
      full_name: input.customerName,
      phone: input.customerPhone,
      district: area.district,
      taluka: area.taluka,
      village_or_town: area.village_or_town,
      pincode: area.pincode,
      customer_type: input.customerType,
      created_at: new Date().toISOString(),
    });

    state.orders.unshift({
      id: orderId,
      order_number: orderNumber,
      customer_id: customerId,
      customer_name_snapshot: input.customerName,
      customer_phone_snapshot: input.customerPhone,
      district_snapshot: area.district,
      taluka_snapshot: area.taluka,
      village_or_town_snapshot: area.village_or_town,
      pincode_snapshot: area.pincode,
      address_line: input.addressLine,
      customer_type: input.customerType,
      preferred_language: input.preferredLanguage,
      order_channel: input.orderChannel,
      payment_method: input.paymentMethod,
      payment_status: input.paymentMethod === "upi_verified" ? "pending_verification" : "unpaid",
      order_status: "pending_confirmation",
      subtotal_paise: subtotalPaise,
      delivery_fee_paise: deliveryFeePaise,
      total_paise: totalPaise,
      whatsapp_message_snapshot: whatsappMessage,
      customer_notes: input.customerNotes,
      admin_notes: "",
      is_demo: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: lineItems.map((li, idx) => ({
        id: `oi-${orderId}-${idx}`,
        order_id: orderId,
        product_id: li.productId,
        variant_id: li.variantId,
        product_name_snapshot: li.productName,
        pack_label_snapshot: li.packLabel,
        weight_grams_snapshot: li.weightGrams,
        unit_price_paise_snapshot: li.unitPricePaise,
        quantity: li.quantity,
        line_total_paise: li.lineTotalPaise,
      })),
    });

    persistDemoState(state);

    return {
      orderId,
      orderNumber,
      orderStatus: "pending_confirmation",
      subtotalPaise,
      deliveryFeePaise,
      totalPaise,
      whatsappMessage,
      whatsappNumber: settings.whatsapp_number,
    };
  }

  // Live Supabase: Fetch variant & delivery area data first to build verified WhatsApp message,
  // then run atomic Postgres RPC `create_order_enquiry` with FOR UPDATE row locks.
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required on server.");

  const variantIds = input.items.map((i) => i.variantId);
  const [{ data: variants }, { data: area }] = await Promise.all([
    service
      .from("product_variants")
      .select("id, pack_label_en, pack_label_mr, pack_label_hi, selling_price_paise, product:products(name_en, name_mr, name_hi)")
      .in("id", variantIds),
    service
      .from("delivery_areas")
      .select("*")
      .eq("pincode", input.pincode)
      .ilike("district", input.district)
      .ilike("taluka", input.taluka)
      .ilike("village_or_town", input.villageOrTown)
      .maybeSingle(),
  ]);

  if (!area) {
    throw new Error("Selected delivery area is not in our serviceable areas table.");
  }

  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  let estSubtotal = 0;
  const msgItems = input.items.map((reqItem) => {
    const v = variantMap.get(reqItem.variantId) as
      | {
          id: string;
          pack_label_en: string;
          pack_label_mr: string;
          pack_label_hi: string;
          selling_price_paise: number;
          product: { name_en: string; name_mr: string; name_hi: string } | Array<{ name_en: string; name_mr: string; name_hi: string }>;
        }
      | undefined;
    if (!v) throw new Error("Product variant not found.");
    const prodObj = Array.isArray(v.product) ? v.product[0] : v.product;
    const lineTotal = v.selling_price_paise * reqItem.quantity;
    estSubtotal += lineTotal;
    return {
      productName:
        input.preferredLanguage === "mr"
          ? prodObj.name_mr
          : input.preferredLanguage === "hi"
            ? prodObj.name_hi
            : prodObj.name_en,
      packSize:
        input.preferredLanguage === "mr"
          ? v.pack_label_mr
          : input.preferredLanguage === "hi"
            ? v.pack_label_hi
            : v.pack_label_en,
      quantity: reqItem.quantity,
      lineTotalPaise: lineTotal,
    };
  });

  const typedArea = area as DeliveryArea;
  const estDelivery =
    input.paymentMethod === "pickup"
      ? 0
      : typedArea.free_delivery_threshold_paise !== null && estSubtotal >= typedArea.free_delivery_threshold_paise
        ? 0
        : typedArea.delivery_fee_paise;

  const previewMsg = buildWhatsAppOrderMessage({
    brandName: settings.brand_name,
    language: input.preferredLanguage,
    items: msgItems,
    subtotalPaise: estSubtotal,
    deliveryFeePaise: estDelivery,
    totalPaise: estSubtotal + estDelivery,
    villageOrTown: typedArea.village_or_town,
    taluka: typedArea.taluka,
    district: typedArea.district,
    pincode: typedArea.pincode,
    paymentMethod: input.paymentMethod,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerNotes: input.customerNotes,
  });

  const { data: rpcRes, error: rpcErr } = await service.rpc("create_order_enquiry", {
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_district: input.district,
    p_taluka: input.taluka,
    p_village_or_town: input.villageOrTown,
    p_pincode: input.pincode,
    p_address_line: input.addressLine,
    p_customer_type: input.customerType,
    p_preferred_language: input.preferredLanguage,
    p_order_channel: input.orderChannel,
    p_payment_method: input.paymentMethod,
    p_customer_notes: input.customerNotes,
    p_whatsapp_message_snapshot: previewMsg,
    p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  });

  if (rpcErr || !rpcRes) {
    throw new Error(rpcErr?.message || "Failed to create order enquiry.");
  }

  const finalMsg = buildWhatsAppOrderMessage({
    brandName: settings.brand_name,
    language: input.preferredLanguage,
    orderNumber: rpcRes.order_number,
    items: msgItems,
    subtotalPaise: rpcRes.subtotal_paise,
    deliveryFeePaise: rpcRes.delivery_fee_paise,
    totalPaise: rpcRes.total_paise,
    villageOrTown: typedArea.village_or_town,
    taluka: typedArea.taluka,
    district: typedArea.district,
    pincode: typedArea.pincode,
    paymentMethod: input.paymentMethod,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerNotes: input.customerNotes,
  });

  await service
    .from("orders")
    .update({ whatsapp_message_snapshot: finalMsg })
    .eq("id", rpcRes.order_id);

  return {
    orderId: rpcRes.order_id,
    orderNumber: rpcRes.order_number,
    orderStatus: "pending_confirmation",
    subtotalPaise: rpcRes.subtotal_paise,
    deliveryFeePaise: rpcRes.delivery_fee_paise,
    totalPaise: rpcRes.total_paise,
    whatsappMessage: finalMsg,
    whatsappNumber: settings.whatsapp_number,
  };
}

// ============================================================================
// ADMIN REPOSITORY FUNCTIONS (Server-side only after requireAdminSession)
// ============================================================================

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const [products, orders, enquiries] = await Promise.all([
    getProducts({ includeUnpublished: true }),
    listOrdersAdmin(),
    listEnquiriesAdmin(),
  ]);

  const confirmedStatuses: OrderStatus[] = [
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
  ];

  const confirmedOrders = orders.filter((o) => confirmedStatuses.includes(o.order_status));
  const deliveredOrders = orders.filter(
    (o) => o.order_status === "delivered" || o.order_status === "DELIVERED"
  );
  const pendingConfirmationOrders = orders.filter(
    (o) =>
      o.order_status === "pending_confirmation" ||
      o.order_status === "AWAITING_PAYMENT"
  );
  const pendingEnquiries = enquiries.filter((e) => e.status === "new" || e.status === "in_progress");

  const confirmedRevenuePaise = confirmedOrders.reduce((sum, o) => sum + o.total_paise, 0);
  const pendingPaymentsPaise = orders
    .filter(
      (o) =>
        o.payment_status === "unpaid" ||
        o.payment_status === "pending_verification" ||
        o.payment_status === "PENDING" ||
        o.payment_status === "AUTHORIZED"
    )
    .reduce((sum, o) => sum + o.total_paise, 0);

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

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const paidStatuses: PaymentStatus[] = ["PAID", "paid_cod", "paid_upi_verified", "paid_pickup"];
  const todayOrders = orders.filter((o) => new Date(o.created_at) >= todayStart);
  const todayCapturedPaise = todayOrders
    .filter((o) => paidStatuses.includes(o.payment_status))
    .reduce((sum, o) => sum + o.total_paise, 0);
  const monthlySalesPaise = confirmedOrders
    .filter((o) => new Date(o.created_at) >= monthStart)
    .reduce((sum, o) => sum + o.total_paise, 0);

  return {
    totalConfirmedOrders: confirmedOrders.length,
    pendingEnquiries: pendingEnquiries.length,
    pendingConfirmationOrders: pendingConfirmationOrders.length,
    deliveredOrders: deliveredOrders.length,
    confirmedRevenuePaise,
    pendingPaymentsPaise,
    todayOrdersCount: todayOrders.length,
    todayCapturedPaise,
    awaitingPackingCount: orders.filter(
      (o) =>
        o.order_status === "confirmed" ||
        o.order_status === "processing" ||
        o.order_status === "CONFIRMED" ||
        o.order_status === "PREPARING"
    ).length,
    readyForDeliveryCount: orders.filter(
      (o) =>
        o.order_status === "packed" ||
        o.order_status === "PACKED" ||
        o.order_status === "READY_FOR_DELIVERY"
    ).length,
    outForDeliveryCount: orders.filter(
      (o) => o.order_status === "out_for_delivery" || o.order_status === "OUT_FOR_DELIVERY"
    ).length,
    cancelledCount: orders.filter(
      (o) => o.order_status === "cancelled" || o.order_status === "CANCELLED"
    ).length,
    refundsTotalPaise: 0,
    pendingSettlementsPaise: 0,
    verifiedSettlementsPaise: 0,
    monthlySalesPaise,
    lowStockVariants,
    popularProducts,
    salesByLocation: Array.from(locMap.values()),
  };
}

export async function listOrdersAdmin(): Promise<Order[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().orders;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("orders")
    .select("*, items:order_items(*)")
    .order("created_at", { ascending: false });
  return (data as Order[] | null) ?? [];
}

export async function updateOrderAdmin(input: {
  orderId: string;
  adminUserId: string;
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
  adminNotes?: string;
  paymentReferenceCode?: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const order = state.orders.find((o) => o.id === input.orderId);
    if (!order) throw new Error("Order not found");

    if (input.orderStatus && input.orderStatus !== order.order_status) {
      if (order.order_status === "pending_confirmation" && input.orderStatus === "confirmed") {
        for (const item of order.items ?? []) {
          const prod = state.products.find((p) => p.id === item.product_id);
          const vr = prod?.variants.find((v) => v.id === item.variant_id);
          if (vr) {
            vr.stock_qty = Math.max(0, vr.stock_qty - item.quantity);
            vr.reserved_qty = Math.max(0, vr.reserved_qty - item.quantity);
          }
          if (prod) {
            prod.confirmed_units_sold += item.quantity;
          }
        }
      } else if (order.order_status === "pending_confirmation" && input.orderStatus === "cancelled") {
        for (const item of order.items ?? []) {
          const prod = state.products.find((p) => p.id === item.product_id);
          const vr = prod?.variants.find((v) => v.id === item.variant_id);
          if (vr) {
            vr.reserved_qty = Math.max(0, vr.reserved_qty - item.quantity);
          }
        }
      } else if (
        ["confirmed", "processing", "packed", "out_for_delivery", "delivered"].includes(
          order.order_status
        ) &&
        (input.orderStatus === "cancelled" || input.orderStatus === "returned")
      ) {
        for (const item of order.items ?? []) {
          const prod = state.products.find((p) => p.id === item.product_id);
          const vr = prod?.variants.find((v) => v.id === item.variant_id);
          if (vr) {
            vr.stock_qty += item.quantity;
          }
        }
      }
      order.order_status = input.orderStatus;
    }

    if (input.paymentStatus) {
      order.payment_status = input.paymentStatus;
    }
    if (input.adminNotes !== undefined) {
      order.admin_notes = input.adminNotes;
    }
    order.updated_at = new Date().toISOString();
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service role missing");

  if (input.orderStatus) {
    const { error } = await service.rpc("transition_order_status", {
      p_order_id: input.orderId,
      p_new_status: input.orderStatus,
      p_admin_user_id: input.adminUserId,
      p_admin_notes: input.adminNotes ?? null,
    });
    if (error) throw new Error(error.message);
  }

  if (input.paymentStatus || input.adminNotes !== undefined) {
    const patch: Record<string, unknown> = {};
    if (input.paymentStatus) patch.payment_status = input.paymentStatus;
    if (input.adminNotes !== undefined) patch.admin_notes = input.adminNotes;
    await service.from("orders").update(patch).eq("id", input.orderId);

    if (input.paymentStatus) {
      const pStatus =
        input.paymentStatus === "paid_cod" ||
        input.paymentStatus === "paid_upi_verified" ||
        input.paymentStatus === "paid_pickup"
          ? "verified"
          : input.paymentStatus === "refunded"
            ? "refunded"
            : input.paymentStatus === "pending_verification"
              ? "pending_verification"
              : "unpaid";

      await service
        .from("payments")
        .update({
          status: pStatus,
          reference_code: input.paymentReferenceCode ?? "",
          verified_by: pStatus === "verified" ? input.adminUserId : null,
          verified_at: pStatus === "verified" ? new Date().toISOString() : null,
        })
        .eq("order_id", input.orderId);
    }
  }
}

export async function listCustomersAdmin(): Promise<CustomerSummary[]> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    return state.customers.map((c) => {
      const custOrders = state.orders.filter((o) => o.customer_id === c.id);
      return {
        ...c,
        order_count: custOrders.length,
        total_spent_paise: custOrders
          .filter((o) => o.order_status !== "cancelled")
          .reduce((sum, o) => sum + o.total_paise, 0),
      };
    });
  }

  const service = createSupabaseServiceClient();
  if (!service) return [];
  const [{ data: customers }, { data: orders }] = await Promise.all([
    service.from("customers").select("*").order("created_at", { ascending: false }),
    service.from("orders").select("customer_id, total_paise, order_status"),
  ]);

  return ((customers as CustomerSummary[] | null) ?? []).map((c) => {
    const cOrders = (orders ?? []).filter((o) => o.customer_id === c.id);
    return {
      ...c,
      order_count: cOrders.length,
      total_spent_paise: cOrders
        .filter((o) => o.order_status !== "cancelled")
        .reduce((sum, o) => sum + (o.total_paise ?? 0), 0),
    };
  });
}

export async function listEnquiriesAdmin(): Promise<Enquiry[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().enquiries;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as Enquiry[] | null) ?? [];
}

export async function updateEnquiryAdmin(id: string, status: EnquiryStatus, adminNotes: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const row = state.enquiries.find((e) => e.id === id);
    if (row) {
      row.status = status;
      row.admin_notes = adminNotes;
      persistDemoState(state);
    }
    return;
  }
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");
  await service.from("enquiries").update({ status, admin_notes: adminNotes }).eq("id", id);
}

export async function listReviewsAdmin(): Promise<CustomerReview[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().reviews;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("customer_reviews")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as CustomerReview[] | null) ?? [];
}

export async function moderateReviewAdmin(id: string, status: ReviewStatus, isVerifiedBuyer: boolean): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const rev = state.reviews.find((r) => r.id === id);
    if (rev) {
      rev.status = status;
      rev.is_verified_buyer = isVerifiedBuyer;
      persistDemoState(state);
    }
    return;
  }
  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");
  await service
    .from("customer_reviews")
    .update({ status, is_verified_buyer: isVerifiedBuyer })
    .eq("id", id);
}

export async function upsertProductAdmin(payload: {
  id?: string;
  category_id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  short_desc_en: string;
  short_desc_mr: string;
  short_desc_hi: string;
  description_en: string;
  description_mr: string;
  description_hi: string;
  ingredients_en: string;
  ingredients_mr: string;
  ingredients_hi: string;
  allergen_info_en: string;
  allergen_info_mr: string;
  allergen_info_hi: string;
  storage_instructions_en: string;
  storage_instructions_mr: string;
  storage_instructions_hi: string;
  shelf_life_en: string;
  shelf_life_mr: string;
  shelf_life_hi: string;
  manufacturer_info_en: string;
  manufacturer_info_mr: string;
  manufacturer_info_hi: string;
  customer_care_info: string;
  is_featured: boolean;
  is_published: boolean;
  packaging_concept_only: boolean;
  sort_order: number;
}): Promise<{ id: string }> {
  const cleanSlug = slugify(payload.slug || payload.name_en);

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    if (payload.id) {
      const existing = state.products.find((p) => p.id === payload.id);
      if (!existing) throw new Error("Product not found");
      Object.assign(existing, {
        ...payload,
        slug: cleanSlug,
        is_demo: false,
        updated_at: new Date().toISOString(),
      });
      persistDemoState(state);
      return { id: existing.id };
    }

    const id = `prod-${Date.now()}`;
    const now = new Date().toISOString();
    state.products.push({
      ...payload,
      id,
      slug: cleanSlug,
      is_demo: false,
      confirmed_units_sold: 0,
      created_at: now,
      updated_at: now,
      variants: [],
      images: [
        {
          id: `img-${Date.now()}`,
          product_id: id,
          variant_id: null,
          image_url: "/illustrations/pouch-wheat.svg",
          alt_en: payload.name_en,
          alt_mr: payload.name_mr,
          alt_hi: payload.name_hi,
          is_concept_render: payload.packaging_concept_only,
          sort_order: 1,
        },
      ],
    });
    persistDemoState(state);
    return { id };
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const { id: existingId, ...fields } = payload;
  if (existingId) {
    const { data, error } = await service
      .from("products")
      .update({ ...fields, slug: cleanSlug, is_demo: false })
      .eq("id", existingId)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id };
  }

  const { data, error } = await service
    .from("products")
    .insert({ ...fields, slug: cleanSlug, is_demo: false })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function upsertVariantAdmin(payload: {
  id?: string;
  product_id: string;
  sku: string;
  pack_label_en: string;
  pack_label_mr: string;
  pack_label_hi: string;
  weight_grams: number;
  mrp_paise: number;
  selling_price_paise: number;
  stock_qty: number;
  low_stock_threshold: number;
  image_url?: string | null;
  pouch_color_hex: string;
  is_active: boolean;
  is_default: boolean;
  sort_order: number;
}): Promise<{ id: string }> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const product = state.products.find((p) => p.id === payload.product_id);
    if (!product) throw new Error("Product not found");

    if (payload.id) {
      const existing = product.variants.find((v) => v.id === payload.id);
      if (!existing) throw new Error("Variant not found");
      Object.assign(existing, {
        ...payload,
        image_url: payload.image_url ?? existing.image_url,
      });
      persistDemoState(state);
      return { id: existing.id };
    }

    const id = `var-${Date.now()}`;
    product.variants.push({
      id,
      product_id: payload.product_id,
      sku: payload.sku,
      pack_label_en: payload.pack_label_en,
      pack_label_mr: payload.pack_label_mr,
      pack_label_hi: payload.pack_label_hi,
      weight_grams: payload.weight_grams,
      mrp_paise: payload.mrp_paise,
      selling_price_paise: payload.selling_price_paise,
      stock_qty: payload.stock_qty,
      reserved_qty: 0,
      low_stock_threshold: payload.low_stock_threshold,
      image_url: payload.image_url || "/illustrations/pouch-wheat.svg",
      pouch_color_hex: payload.pouch_color_hex,
      is_active: payload.is_active,
      is_default: payload.is_default,
      sort_order: payload.sort_order,
    });
    persistDemoState(state);
    return { id };
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const { id: existingId, ...fields } = payload;
  if (existingId) {
    const { data, error } = await service
      .from("product_variants")
      .update(fields)
      .eq("id", existingId)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id };
  }

  const { data, error } = await service
    .from("product_variants")
    .insert(fields)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function upsertDeliveryAreaAdmin(payload: Omit<DeliveryArea, "id" | "slug" | "is_demo"> & { id?: string }): Promise<{ id: string }> {
  const slug = slugify(`${payload.village_or_town}-${payload.taluka}-${payload.pincode}`);

  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    if (payload.id) {
      const area = state.deliveryAreas.find((a) => a.id === payload.id);
      if (!area) throw new Error("Area not found");
      Object.assign(area, { ...payload, slug, is_demo: false });
      persistDemoState(state);
      return { id: area.id };
    }
    const id = `area-${Date.now()}`;
    state.deliveryAreas.push({ ...payload, id, slug, is_demo: false });
    persistDemoState(state);
    return { id };
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const { id: existingId, ...fields } = payload;
  if (existingId) {
    const { data, error } = await service
      .from("delivery_areas")
      .update({ ...fields, slug, is_demo: false })
      .eq("id", existingId)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id };
  }

  const { data, error } = await service
    .from("delivery_areas")
    .insert({ ...fields, slug, is_demo: false })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function updateBusinessSettingsAdmin(patch: Partial<BusinessSettings>): Promise<BusinessSettings> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    state.businessSettings = { ...state.businessSettings, ...patch, is_demo_config: false };
    persistDemoState(state);
    return state.businessSettings;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");
  const { data, error } = await service
    .from("business_settings")
    .update({ ...patch, is_demo_config: false })
    .eq("id", 1)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as BusinessSettings;
}

export async function updateWebsiteFaqOrStoryAdmin(
  lang: Language,
  section: "announcement_bar" | "story" | "faqs",
  value: unknown
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    if (section === "announcement_bar" && typeof value === "string") {
      state.websiteContent[lang].announcement_bar = value;
    } else if (section === "story" && typeof value === "object" && value) {
      state.websiteContent[lang].story = {
        ...state.websiteContent[lang].story,
        ...(value as Partial<LocalizedSiteContent["story"]>),
      };
    } else if (section === "faqs" && Array.isArray(value)) {
      state.websiteContent[lang].faqs = value as LocalizedSiteContent["faqs"];
    }
    persistDemoState(state);
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");

  const col = lang === "mr" ? "content_mr" : lang === "hi" ? "content_hi" : "content_en";
  const payload =
    section === "announcement_bar"
      ? { text: value }
      : section === "faqs"
        ? { items: value }
        : value;

  const { data: existing } = await service
    .from("website_content")
    .select("section_key")
    .eq("section_key", section)
    .maybeSingle();

  if (existing) {
    await service
      .from("website_content")
      .update({ [col]: payload })
      .eq("section_key", section);
  } else {
    await service.from("website_content").insert({
      section_key: section,
      [col]: payload,
      is_active: true,
    });
  }
}

export async function listComplianceAdmin(): Promise<ComplianceDocumentItem[]> {
  if (!isSupabaseConfigured()) {
    return getDemoState().complianceItems;
  }
  const service = createSupabaseServiceClient();
  if (!service) return [];
  const { data } = await service
    .from("compliance_documents")
    .select("*")
    .order("category", { ascending: true });
  return (data as ComplianceDocumentItem[] | null) ?? [];
}

export async function updateComplianceAdmin(
  id: string,
  patch: { status: ComplianceStatus; owner_value: string; notes: string }
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const state = getDemoState();
    const row = state.complianceItems.find((c) => c.id === id);
    if (row) {
      row.status = patch.status;
      row.owner_value = patch.owner_value;
      row.notes = patch.notes;
      persistDemoState(state);
    }
    return;
  }

  const service = createSupabaseServiceClient();
  if (!service) throw new Error("Supabase service key missing");
  await service
    .from("compliance_documents")
    .update({
      status: patch.status,
      owner_value: patch.owner_value,
      notes: patch.notes,
      verified_at: patch.status === "verified" ? new Date().toISOString() : null,
    })
    .eq("id", id);
}
