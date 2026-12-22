export type Language = "mr" | "en" | "hi";

export type ServiceStatus = "available" | "contact_to_confirm" | "unavailable";

export type OrderStatus =
  | "pending_confirmation"
  | "confirmed"
  | "processing"
  | "packed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "returned"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "PREPARING"
  | "PACKED"
  | "READY_FOR_DELIVERY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "DELIVERY_FAILED"
  | "RESCHEDULED"
  | "CANCELLED"
  | "RETURNED";

export type PaymentMethod = "cod" | "upi_verified" | "pickup" | "pending" | "razorpay";

export type PaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "paid_cod"
  | "paid_upi_verified"
  | "paid_pickup"
  | "refunded"
  | "PENDING"
  | "AUTHORIZED"
  | "PAID"
  | "FAILED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

export type DeliveryStatus =
  | "Awaiting Preparation"
  | "Preparing"
  | "Packed"
  | "Ready for Delivery"
  | "Out for Delivery"
  | "Delivered"
  | "Delivery Failed"
  | "Rescheduled"
  | "Returned";

export type RefundStatus =
  | "refund_requested"
  | "refund_processing"
  | "partially_refunded"
  | "refunded"
  | "refund_failed";

export type CustomerType = "household" | "retailer" | "hotel_restaurant" | "other";

export type ReviewStatus = "pending" | "approved" | "rejected";

export type EnquiryType =
  | "general"
  | "unserviceable_area"
  | "bulk_order"
  | "product_question";

export type EnquiryStatus = "new" | "in_progress" | "resolved" | "closed";

export type ComplianceStatus =
  | "missing"
  | "in_review"
  | "verified"
  | "not_applicable";

export type PortalRole = "SUPER_ADMIN" | "ADMIN" | "DELIVERY_STAFF" | "CUSTOMER";

export type InventoryItemType = "raw_material" | "finished_product" | "packaging";

export interface InventoryBatchItem {
  id: string;
  item_type: InventoryItemType;
  name: string;
  sku_or_code: string;
  batch_number: string;
  product_id: string | null;
  variant_id: string | null;
  unit: string;
  quantity_available: number;
  reorder_level: number;
  unit_cost_paise: number;
  manufactured_date: string | null;
  expiry_date: string | null;
  notes: string;
  damaged_qty?: number;
  created_at: string;
  updated_at: string;
}

export interface InventoryMovementRecord {
  id: string;
  batch_id: string | null;
  item_name: string;
  sku_or_code: string;
  delta: number;
  reason: string;
  actor: string;
  created_at: string;
}

export type ComplaintCategory = "delivery" | "quality" | "packaging" | "payment" | "other";
export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";

export interface CustomerComplaint {
  id: string;
  ticket_number: string;
  order_number: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  category: ComplaintCategory;
  subject: string;
  message: string;
  status: ComplaintStatus;
  admin_resolution_note: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerProfile {
  id: string;
  phone: string;
  full_name: string;
  email: string;
  default_address?: {
    house_no?: string;
    building_name?: string;
    street?: string;
    area?: string;
    village_town?: string;
    landmark?: string;
    taluka?: string;
    district?: string;
    state?: string;
    pin_code?: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface AdminActivityLog {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  details: string;
  created_at: string;
}

export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  description_en: string;
  description_mr: string;
  description_hi: string;
  icon_key: string;
  seo_title?: string;
  seo_description?: string;
  nutrition_summary?: string;
  tax_rate_percent?: number;
  sort_order: number;
  is_active: boolean;
  is_demo: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  pack_label_en: string;
  pack_label_mr: string;
  pack_label_hi: string;
  weight_grams: number;
  mrp_paise: number;
  selling_price_paise: number;
  manufacturing_cost_paise?: number;
  discount_label?: string | null;
  stock_qty: number;
  reserved_qty: number;
  low_stock_threshold: number;
  image_url: string | null;
  pouch_color_hex: string;
  is_active: boolean;
  is_default: boolean;
  seo_title?: string;
  seo_description?: string;
  nutrition_summary?: string;
  tax_rate_percent?: number;
  sort_order: number;
}

export interface ProductImage {
  id: string;
  product_id: string;
  variant_id: string | null;
  image_url: string;
  alt_en: string;
  alt_mr: string;
  alt_hi: string;
  is_concept_render: boolean;
  seo_title?: string;
  seo_description?: string;
  nutrition_summary?: string;
  tax_rate_percent?: number;
  sort_order: number;
}

export interface Product {
  id: string;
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
  is_demo: boolean;
  packaging_concept_only: boolean;
  confirmed_units_sold: number;
  seo_title?: string;
  seo_description?: string;
  nutrition_summary?: string;
  tax_rate_percent?: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductWithDetails extends Product {
  category?: Category;
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface DeliveryArea {
  id: string;
  slug: string;
  state?: string;
  district: string;
  taluka: string;
  village_or_town: string;
  locality?: string;
  pincode: string;
  service_status: ServiceStatus;
  delivery_fee_paise: number;
  min_order_paise: number;
  free_delivery_threshold_paise: number | null;
  pickup_available: boolean;
  delivery_schedule_en: string;
  delivery_schedule_mr: string;
  delivery_schedule_hi: string;
  estimated_duration_en?: string;
  estimated_duration_mr?: string;
  estimated_duration_hi?: string;
  available_days?: string[];
  daily_order_capacity?: number | null;
  is_suspended: boolean;
  is_demo: boolean;
}

export interface DeliveryCheckResponse {
  pincode: string;
  state: ServiceStatus;
  matches: DeliveryArea[];
  message: string;
}

export interface ShippingAddressInput {
  house_number: string;
  building_name: string;
  street: string;
  area: string;
  village_or_town: string;
  landmark: string;
  taluka: string;
  district: string;
  state: string;
  pincode: string;
  delivery_instructions: string;
}

export interface CustomerReview {
  id: string;
  product_id: string | null;
  reviewer_name: string;
  reviewer_location: string;
  rating: number;
  title: string;
  admin_reply?: string;
  is_spam?: boolean;
  comment: string;
  language: Language;
  status: ReviewStatus;
  is_verified_buyer: boolean;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string;
  product_name_snapshot: string;
  pack_label_snapshot: string;
  weight_grams_snapshot: number;
  unit_price_paise_snapshot: number;
  quantity: number;
  line_total_paise: number;
}

export interface OrderStatusHistoryEntry {
  id: string;
  order_id: string;
  status: string;
  title: string;
  note: string;
  actor_type: "system" | "customer" | "admin" | "webhook" | "delivery_staff";
  created_at: string;
}

export interface PaymentReceiptRecord {
  id: string;
  order_id: string;
  receipt_number: string;
  razorpay_payment_id: string;
  razorpay_order_id: string;
  amount_paid_paise: number;
  currency: string;
  is_gst_tax_invoice: boolean;
  issued_at: string;
}

export interface RefundRecord {
  id: string;
  order_id: string;
  razorpay_payment_id: string;
  razorpay_refund_id: string | null;
  amount_paise: number;
  reason: string;
  status: RefundStatus;
  restore_inventory: boolean;
  created_at: string;
  updated_at: string;
}

export interface DeliveryPersonnel {
  id: string;
  full_name: string;
  phone: string;
  email?: string;
  password_hash?: string;
  vehicle_label: string;
  staff_code: string;
  is_active: boolean;
  last_login_at?: string | null;
  created_at: string;
}

export interface DeliveryAssignmentRecord {
  id: string;
  order_id: string;
  personnel_id: string | null;
  scheduled_date: string | null;
  delivery_status: DeliveryStatus;
  attempt_count: number;
  failure_reason: string;
  delivery_notes: string;
  confirmation_note: string;
  delivered_at: string | null;
}

export interface DeliveryExpenseRecord {
  id: string;
  expense_date: string;
  personnel_id: string | null;
  route_label: string;
  distance_km: number;
  vehicle_mileage_kmpl: number;
  fuel_price_paise: number;
  fuel_cost_paise: number;
  labour_cost_paise: number;
  other_cost_paise: number;
  total_cost_paise: number;
  completed_deliveries_count: number;
  notes: string;
  damaged_qty?: number;
  created_at: string;
}

export interface SettlementRecord {
  id: string;
  razorpay_settlement_id: string;
  gross_amount_paise: number;
  fees_paise: number;
  tax_paise: number;
  net_amount_paise: number;
  utr_number: string;
  status: "pending" | "processed" | "failed";
  settled_at: string | null;
  source: "razorpay_api" | "csv_import" | "manual";
  created_at: string;
}

export interface WebhookEventRecord {
  id: string;
  razorpay_event_id: string;
  event_type: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  processing_status: "received" | "processed" | "ignored" | "failed";
  error_message: string;
  received_at: string;
  processed_at: string | null;
}

export interface NotificationRecord {
  id: string;
  order_id: string | null;
  audience: "owner" | "customer";
  channel: "dashboard" | "email" | "whatsapp_link";
  recipient: string;
  subject: string;
  body_summary: string;
  status: "pending" | "sent" | "failed" | "read";
  error_message: string;
  created_at: string;
  sent_at: string | null;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  alternate_phone?: string;
  customer_email?: string;
  district_snapshot: string;
  taluka_snapshot: string;
  village_or_town_snapshot: string;
  pincode_snapshot: string;
  address_line: string;
  shipping_address_json?: Partial<ShippingAddressInput>;
  customer_type: CustomerType;
  preferred_language: Language;
  order_channel: "whatsapp" | "enquiry_form" | "admin_manual" | "razorpay_checkout";
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  subtotal_paise: number;
  discount_paise?: number;
  coupon_code?: string | null;
  tracking_id?: string | null;
  courier_name?: string | null;
  delivery_fee_paise: number;
  tax_paise?: number;
  total_paise: number;
  idempotency_key?: string | null;
  tracking_token?: string | null;
  receipt_token?: string | null;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  payment_gateway?: "manual" | "razorpay" | "razorpay_sim";
  payment_captured_at?: string | null;
  payment_method_detail?: string;
  gateway_fee_paise?: number;
  gateway_tax_paise?: number;
  expected_delivery_date?: string | null;
  assigned_personnel_id?: string | null;
  late_payment_review_required?: boolean;
  whatsapp_message_snapshot: string;
  customer_notes: string;
  admin_notes: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  receipt?: PaymentReceiptRecord | null;
  refunds?: RefundRecord[];
  delivery?: DeliveryAssignmentRecord | null;
  history?: OrderStatusHistoryEntry[];
}

export interface CustomerSummary {
  id: string;
  full_name: string;
  phone: string;
  district: string;
  taluka: string;
  village_or_town: string;
  pincode: string;
  customer_type: CustomerType;
  created_at: string;
  order_count?: number;
  total_spent_paise?: number;
}

export interface Enquiry {
  id: string;
  enquiry_type: EnquiryType;
  full_name: string;
  phone: string;
  email: string;
  district: string;
  taluka: string;
  village_or_town: string;
  pincode: string;
  business_or_household: string;
  message: string;
  product_interest: string;
  status: EnquiryStatus;
  admin_notes: string;
  created_at: string;
}

export interface BusinessSettings {
  id: number;
  brand_name: string;
  brand_tagline_en: string;
  brand_tagline_mr: string;
  brand_tagline_hi: string;
  logo_url: string;
  hero_banner_url?: string;
  hero_mobile_banner_url?: string;
  offer_banner_en?: string;
  offer_banner_mr?: string;
  offer_banner_hi?: string;
  owns_mill: boolean;
  whatsapp_number: string;
  contact_phone: string;
  contact_email: string;
  business_address: string;
  operating_hours_en: string;
  operating_hours_mr: string;
  operating_hours_hi: string;
  fssai_number: string;
  fssai_scope: string;
  fssai_status_label: string;
  gstin?: string;
  razorpay_mode?: "test" | "live";
  reservation_ttl_minutes?: number;
  verified_upi_id: string;
  verified_upi_payee_name: string;
  cod_enabled: boolean;
  pickup_enabled: boolean;
  pickup_address: string;
  instagram_url: string;
  facebook_url: string;
  youtube_url: string;
  google_maps_url: string;
  default_language: Language;
  feature_organic_certified: boolean;
  feature_online_payments: boolean;
  feature_customer_accounts: boolean;
  feature_3d_viewer: boolean;
  tax_enabled?: boolean;
  invoice_prefix?: string;
  maintenance_mode?: boolean;
  free_delivery_threshold_paise?: number;
  is_demo_config: boolean;
}

export interface WhyChooseItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  verified: boolean;
}

export interface ProcessStepItem {
  step: number;
  key: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface LocalizedSiteContent {
  announcement_bar: string;
  hero_badge: string;
  hero_headline: string;
  hero_headline_no_mill: string;
  hero_subheadline: string;
  hero_primary_cta: string;
  hero_secondary_cta: string;
  why_choose_us: WhyChooseItem[];
  story: {
    heading: string;
    origin_title: string;
    origin_body: string;
    purpose_title: string;
    purpose_body: string;
    philosophy_title: string;
    philosophy_body: string;
    vision_title: string;
    vision_body: string;
    location_label: string;
  };
  production_steps: ProcessStepItem[];
  faqs: FaqItem[];
  policies: Record<"delivery" | "privacy" | "terms" | "refund", { title: string; body: string }>;
}

export interface ComplianceDocumentItem {
  id: string;
  item_key: string;
  category: string;
  title: string;
  description: string;
  status: ComplianceStatus;
  owner_value: string;
  document_url: string;
  notes: string;
}

export interface AdminOverviewStats {
  totalConfirmedOrders: number;
  pendingEnquiries: number;
  pendingConfirmationOrders: number;
  deliveredOrders: number;
  confirmedRevenuePaise: number;
  pendingPaymentsPaise: number;
  todayOrdersCount: number;
  todayCapturedPaise: number;
  awaitingPackingCount: number;
  readyForDeliveryCount: number;
  outForDeliveryCount: number;
  cancelledCount: number;
  refundsTotalPaise: number;
  pendingSettlementsPaise: number;
  verifiedSettlementsPaise: number;
  monthlySalesPaise: number;
  lowStockVariants: Array<{
    variantId: string;
    productName: string;
    packLabel: string;
    sku: string;
    availableQty: number;
    threshold: number;
  }>;
  popularProducts: Array<{
    productId: string;
    name: string;
    confirmedUnitsSold: number;
  }>;
  salesByLocation: Array<{
    district: string;
    taluka: string;
    orderCount: number;
    revenuePaise: number;
  }>;
}

export interface CartItem {
  productId: string;
  productSlug: string;
  variantId: string;
  sku: string;
  name_en: string;
  name_mr: string;
  name_hi: string;
  pack_label_en: string;
  pack_label_mr: string;
  pack_label_hi: string;
  weight_grams: number;
  selling_price_paise: number;
  mrp_paise: number;
  quantity: number;
  image_url: string;
  available_stock: number;
}

export interface CouponRecord {
  id: string;
  code: string;
  title: string;
  discount_type: "percentage" | "fixed" | "free_delivery";
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  first_order_only: boolean;
  product_id: string | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface BusinessExpenseRecord {
  id: string;
  expense_date: string;
  category: "delivery" | "packaging" | "gateway" | "raw_material" | "utilities" | "other";
  description: string;
  amount_paise: number;
  recorded_by: string;
  created_at: string;
}

export interface WebsiteContentRevision {
  id: string;
  language: Language;
  status: "draft" | "published" | "archived";
  content: LocalizedSiteContent;
  settings: Partial<BusinessSettings>;
  note: string;
  created_by: string;
  created_at: string;
  published_at: string | null;
}

export interface AdminStaffAccount {
  id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  staff_role: "SUPER_ADMIN" | "MANAGER" | "WAREHOUSE_STAFF" | "ACCOUNTANT" | "CONTENT_MANAGER";
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}
