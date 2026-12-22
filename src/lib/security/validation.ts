import { z } from "zod";

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, "Please enter a valid 6-digit Indian PIN code");

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9][0-9]{9}$/, "Please enter a valid 10-digit Indian mobile number");

export const optionalIndianPhoneSchema = indianPhoneSchema.or(z.literal("")).default("");

export const shippingAddressSchema = z.object({
  house_number: z.string().trim().min(1, "House / flat number is required").max(80),
  building_name: z.string().trim().max(120).default(""),
  street: z.string().trim().min(2, "Street or road name is required").max(160),
  area: z.string().trim().min(2, "Area or locality is required").max(120),
  village_or_town: z.string().trim().min(2, "Village or town is required").max(120),
  landmark: z.string().trim().max(140).default(""),
  taluka: z.string().trim().min(2, "Taluka is required").max(80),
  district: z.string().trim().min(2, "District is required").max(80),
  state: z.string().trim().min(2).max(60).default("Maharashtra"),
  pincode: pincodeSchema,
  delivery_instructions: z.string().trim().max(300).default(""),
});

export const cartItemInputSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(200),
});

export const checkoutValidateSchema = z.object({
  pincode: pincodeSchema,
  district: z.string().trim().min(2).max(80),
  taluka: z.string().trim().min(2).max(80),
  village_or_town: z.string().trim().min(2).max(120),
  items: z.array(cartItemInputSchema).min(1, "Cart cannot be empty").max(30),
});

export const razorpayOrderCreateSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  customerPhone: indianPhoneSchema,
  alternatePhone: optionalIndianPhoneSchema,
  customerEmail: z.string().trim().email("Enter a valid email address").or(z.literal("")).default(""),
  address: shippingAddressSchema,
  preferredLanguage: z.enum(["mr", "en", "hi"]).default("mr"),
  idempotencyKey: z.string().trim().min(8).max(100),
  items: z.array(cartItemInputSchema).min(1, "Cart cannot be empty").max(30),
  websiteHoneypot: z.string().optional(),
});

export const razorpayVerifyBodySchema = z.object({
  internalOrderId: z.string().min(1),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
});

export const orderCreateSchema = z.object({
  customerName: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  customerPhone: indianPhoneSchema,
  district: z.string().trim().min(2).max(80),
  taluka: z.string().trim().min(2).max(80),
  villageOrTown: z.string().trim().min(2).max(120),
  pincode: pincodeSchema,
  addressLine: z.string().trim().max(300).default(""),
  customerType: z.enum(["household", "retailer", "hotel_restaurant", "other"]).default("household"),
  preferredLanguage: z.enum(["mr", "en", "hi"]).default("mr"),
  orderChannel: z.enum(["whatsapp", "enquiry_form"]).default("whatsapp"),
  paymentMethod: z.enum(["cod", "upi_verified", "pickup", "pending"]).default("cod"),
  customerNotes: z.string().trim().max(500).default(""),
  items: z.array(cartItemInputSchema).min(1, "Cart must contain at least one item").max(30),
  websiteHoneypot: z.string().optional(),
});

export const enquiryCreateSchema = z.object({
  enquiryType: z.enum(["general", "unserviceable_area", "bulk_order", "product_question"]),
  fullName: z.string().trim().min(2).max(120),
  phone: indianPhoneSchema,
  email: z.string().trim().email().or(z.literal("")).default(""),
  district: z.string().trim().max(80).default(""),
  taluka: z.string().trim().max(80).default(""),
  villageOrTown: z.string().trim().max(120).default(""),
  pincode: pincodeSchema.or(z.literal("")).default(""),
  businessOrHousehold: z.enum(["household", "retailer", "hotel_restaurant", "other"]).default("household"),
  productInterest: z.string().trim().max(200).default(""),
  message: z.string().trim().min(5, "Please share a short message").max(1500),
  websiteHoneypot: z.string().optional(),
});

export const reviewCreateSchema = z.object({
  productId: z.string().min(1).nullable().optional(),
  reviewerName: z.string().trim().min(2).max(80),
  reviewerLocation: z.string().trim().min(2).max(100),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).default(""),
  comment: z.string().trim().min(8, "Please write at least 8 characters").max(1000),
  language: z.enum(["mr", "en", "hi"]).default("mr"),
  websiteHoneypot: z.string().optional(),
});

export const productUpsertSchema = z.object({
  id: z.string().optional(),
  category_id: z.string().min(1),
  slug: z.string().trim().min(2).max(120),
  name_en: z.string().trim().min(2).max(160),
  name_mr: z.string().trim().min(1).max(160),
  name_hi: z.string().trim().min(1).max(160),
  short_desc_en: z.string().trim().max(300).default(""),
  short_desc_mr: z.string().trim().max(300).default(""),
  short_desc_hi: z.string().trim().max(300).default(""),
  description_en: z.string().trim().max(3000).default(""),
  description_mr: z.string().trim().max(3000).default(""),
  description_hi: z.string().trim().max(3000).default(""),
  ingredients_en: z.string().trim().max(600).default(""),
  ingredients_mr: z.string().trim().max(600).default(""),
  ingredients_hi: z.string().trim().max(600).default(""),
  allergen_info_en: z.string().trim().max(400).default(""),
  allergen_info_mr: z.string().trim().max(400).default(""),
  allergen_info_hi: z.string().trim().max(400).default(""),
  storage_instructions_en: z.string().trim().max(600).default(""),
  storage_instructions_mr: z.string().trim().max(600).default(""),
  storage_instructions_hi: z.string().trim().max(600).default(""),
  shelf_life_en: z.string().trim().max(250).default(""),
  shelf_life_mr: z.string().trim().max(250).default(""),
  shelf_life_hi: z.string().trim().max(250).default(""),
  manufacturer_info_en: z.string().trim().max(400).default(""),
  manufacturer_info_mr: z.string().trim().max(400).default(""),
  manufacturer_info_hi: z.string().trim().max(400).default(""),
  customer_care_info: z.string().trim().max(400).default(""),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
  packaging_concept_only: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(9999).default(0),
});

export const variantUpsertSchema = z.object({
  id: z.string().optional(),
  product_id: z.string().min(1),
  sku: z.string().trim().min(2).max(60),
  pack_label_en: z.string().trim().min(1).max(60),
  pack_label_mr: z.string().trim().min(1).max(60),
  pack_label_hi: z.string().trim().min(1).max(60),
  weight_grams: z.number().int().min(50).max(100000),
  mrp_paise: z.number().int().min(0).max(50000000),
  selling_price_paise: z.number().int().min(100).max(50000000),
  stock_qty: z.number().int().min(0).max(1000000),
  low_stock_threshold: z.number().int().min(0).max(10000).default(5),
  image_url: z.string().trim().max(500).nullable().optional(),
  pouch_color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#173F2B"),
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(999).default(0),
});

export const deliveryAreaUpsertSchema = z.object({
  id: z.string().optional(),
  state: z.string().trim().min(2).max(60).default("Maharashtra"),
  district: z.string().trim().min(2).max(80),
  taluka: z.string().trim().min(2).max(80),
  village_or_town: z.string().trim().min(2).max(120),
  locality: z.string().trim().max(120).default(""),
  pincode: pincodeSchema,
  service_status: z.enum(["available", "contact_to_confirm", "unavailable"]),
  delivery_fee_paise: z.number().int().min(0).max(1000000),
  min_order_paise: z.number().int().min(0).max(5000000),
  free_delivery_threshold_paise: z.number().int().min(0).max(10000000).nullable(),
  pickup_available: z.boolean().default(false),
  delivery_schedule_en: z.string().trim().max(300).default(""),
  delivery_schedule_mr: z.string().trim().max(300).default(""),
  delivery_schedule_hi: z.string().trim().max(300).default(""),
  estimated_duration_en: z.string().trim().max(160).default(""),
  estimated_duration_mr: z.string().trim().max(160).default(""),
  estimated_duration_hi: z.string().trim().max(160).default(""),
  available_days: z.array(z.string()).default(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]),
  daily_order_capacity: z.number().int().min(0).max(5000).nullable().default(null),
  is_suspended: z.boolean().default(false),
});

export const orderAdminUpdateSchema = z.object({
  orderId: z.string().min(1),
  orderStatus: z
    .enum([
      "pending_confirmation",
      "confirmed",
      "processing",
      "packed",
      "out_for_delivery",
      "delivered",
      "cancelled",
      "returned",
      "AWAITING_PAYMENT",
      "CONFIRMED",
      "PREPARING",
      "PACKED",
      "READY_FOR_DELIVERY",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "DELIVERY_FAILED",
      "RESCHEDULED",
      "CANCELLED",
      "RETURNED",
    ])
    .optional(),
  paymentStatus: z
    .enum([
      "unpaid",
      "pending_verification",
      "paid_cod",
      "paid_upi_verified",
      "paid_pickup",
      "refunded",
      "PENDING",
      "AUTHORIZED",
      "PAID",
      "FAILED",
      "PARTIALLY_REFUNDED",
      "REFUNDED",
    ])
    .optional(),
  adminNotes: z.string().max(1000).optional(),
  paymentReferenceCode: z.string().max(120).optional(),
  expectedDeliveryDate: z.string().max(40).nullable().optional(),
});

export const deliveryAssignSchema = z.object({
  orderId: z.string().min(1),
  personnelId: z.string().min(1).nullable(),
  scheduledDate: z.string().trim().max(40).nullable(),
  deliveryNotes: z.string().trim().max(400).default(""),
});

export const deliveryStatusUpdateSchema = z.object({
  deliveryStatus: z.enum([
    "Awaiting Preparation",
    "Preparing",
    "Packed",
    "Ready for Delivery",
    "Out for Delivery",
    "Delivered",
    "Delivery Failed",
    "Rescheduled",
    "Returned",
  ]),
  failureReason: z.string().trim().max(300).default(""),
  confirmationNote: z.string().trim().max(300).default(""),
  deliveryNotes: z.string().trim().max(400).default(""),
  scheduledDate: z.string().trim().max(40).nullable().optional(),
});

export const deliveryPersonnelSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: indianPhoneSchema,
  vehicleLabel: z.string().trim().max(120).default(""),
  staffCode: z.string().trim().min(2).max(40),
});

export const deliveryExpenseSchema = z.object({
  expenseDate: z.string().trim().min(8).max(20),
  personnelId: z.string().nullable().default(null),
  routeLabel: z.string().trim().min(2).max(160),
  distanceKm: z.number().min(0).max(5000),
  vehicleMileageKmpl: z.number().min(1).max(200),
  fuelPricePaise: z.number().int().min(0).max(100000),
  labourCostPaise: z.number().int().min(0).max(5000000),
  otherCostPaise: z.number().int().min(0).max(5000000),
  completedDeliveriesCount: z.number().int().min(0).max(1000),
  notes: z.string().trim().max(400).default(""),
});

export const refundCreateSchema = z.object({
  orderId: z.string().min(1),
  amountPaise: z.number().int().min(100),
  reason: z.string().trim().min(4, "Please provide a cancellation/refund reason").max(400),
  restoreInventory: z.boolean().default(false),
  confirmedByAdmin: z.literal(true, {
    error: "Explicit administrator confirmation is required before processing refund",
  }),
});
