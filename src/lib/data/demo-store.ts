import fs from "node:fs";
import path from "node:path";
import {
  DEMO_BUSINESS_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_COMPLIANCE_ITEMS,
  DEMO_CUSTOMERS,
  DEMO_DELIVERY_AREAS,
  DEMO_DELIVERY_PERSONNEL,
  DEMO_ENQUIRIES,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
  DEMO_WEBSITE_CONTENT,
} from "@/lib/data/demo-seed";
import type {
  AdminActivityLog,
  AdminStaffAccount,
  BusinessExpenseRecord,
  BusinessSettings,
  Category,
  ComplianceDocumentItem,
  CouponRecord,
  CustomerComplaint,
  CustomerProfile,
  CustomerReview,
  CustomerSummary,
  DeliveryArea,
  DeliveryExpenseRecord,
  DeliveryPersonnel,
  Enquiry,
  InventoryBatchItem,
  InventoryMovementRecord,
  Language,
  LocalizedSiteContent,
  NotificationRecord,
  Order,
  PaymentReceiptRecord,
  ProductWithDetails,
  RefundRecord,
  SettlementRecord,
  WebsiteContentRevision,
  WebhookEventRecord,
} from "@/lib/data/types";

export interface InventoryReservationRecord {
  id: string;
  order_id: string;
  variant_id: string;
  quantity: number;
  status: "active" | "committed" | "released" | "expired";
  expires_at: string;
}

export interface PaymentAttemptRecord {
  id: string;
  order_id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  amount_paise: number;
  currency: string;
  mode: "test" | "live";
  status: "created" | "authorized" | "captured" | "failed" | "expired";
  method_used: string;
  failure_reason: string;
  created_at: string;
}

export interface DemoDatabaseState {
  businessSettings: BusinessSettings;
  categories: Category[];
  products: ProductWithDetails[];
  deliveryAreas: DeliveryArea[];
  deliveryPersonnel: DeliveryPersonnel[];
  deliveryExpenses: DeliveryExpenseRecord[];
  reviews: CustomerReview[];
  orders: Order[];
  customers: CustomerSummary[];
  enquiries: Enquiry[];
  complianceItems: ComplianceDocumentItem[];
  websiteContent: Record<Language, LocalizedSiteContent>;
  reservations: InventoryReservationRecord[];
  paymentAttempts: PaymentAttemptRecord[];
  webhookEvents: WebhookEventRecord[];
  receipts: PaymentReceiptRecord[];
  refunds: RefundRecord[];
  settlements: SettlementRecord[];
  notifications: NotificationRecord[];
  inventoryBatches: InventoryBatchItem[];
  inventoryMovements: InventoryMovementRecord[];
  complaints: CustomerComplaint[];
  customerProfiles: CustomerProfile[];
  activityLogs: AdminActivityLog[];
  coupons: CouponRecord[];
  expenses: BusinessExpenseRecord[];
  contentRevisions: WebsiteContentRevision[];
  staffAccounts: AdminStaffAccount[];
  twoFactorEnabled: boolean;
  orderCounter: number;
  vaOrderCounter: number;
  complaintCounter: number;
}

function getDemoFilePath(): string {
  return (
    process.env.DEMO_STORE_PATH ||
    path.join(process.cwd(), ".demo-data", "store.json")
  );
}

function createFreshState(): DemoDatabaseState {
  return structuredClone({
    businessSettings: DEMO_BUSINESS_SETTINGS,
    categories: DEMO_CATEGORIES,
    products: DEMO_PRODUCTS,
    deliveryAreas: DEMO_DELIVERY_AREAS,
    deliveryPersonnel: DEMO_DELIVERY_PERSONNEL,
    deliveryExpenses: [],
    reviews: DEMO_REVIEWS,
    orders: DEMO_ORDERS,
    customers: DEMO_CUSTOMERS,
    enquiries: DEMO_ENQUIRIES,
    complianceItems: DEMO_COMPLIANCE_ITEMS,
    websiteContent: DEMO_WEBSITE_CONTENT,
    reservations: [],
    paymentAttempts: [],
    webhookEvents: [],
    receipts: [],
    refunds: [],
    settlements: [],
    notifications: [],
    inventoryBatches: [
      {
        id: "batch-raw-wheat-01",
        item_type: "raw_material",
        name: "Whole Wheat Grain (MP/Maharashtra Sharbati Blend)",
        sku_or_code: "RAW-WHT-01",
        batch_number: "VA-RAW-2601",
        product_id: null,
        variant_id: null,
        unit: "kg",
        quantity_available: 650,
        reorder_level: 150,
        unit_cost_paise: 3200,
        manufactured_date: "2026-12-01",
        expiry_date: "2027-06-01",
        notes: "Demo raw material stock — update with actual lot details",
        created_at: "2026-12-20T09:00:00.000Z",
        updated_at: "2026-12-20T09:00:00.000Z",
      },
      {
        id: "batch-raw-jowar-01",
        item_type: "raw_material",
        name: "Cleaned Jowar Grain (Demo Lot)",
        sku_or_code: "RAW-JWR-01",
        batch_number: "VA-RAW-2602",
        product_id: null,
        variant_id: null,
        unit: "kg",
        quantity_available: 180,
        reorder_level: 60,
        unit_cost_paise: 3600,
        manufactured_date: "2026-12-05",
        expiry_date: "2027-05-05",
        notes: "Demo jowar grain lot",
        created_at: "2026-12-20T09:00:00.000Z",
        updated_at: "2026-12-20T09:00:00.000Z",
      },
      {
        id: "batch-fin-wheat-5k",
        item_type: "finished_product",
        name: "Everyday Chakki Whole Wheat Atta 5 kg",
        sku_or_code: "VA-WHT-5K",
        batch_number: "VA-FIN-2612A",
        product_id: "prod-chakki-wheat-atta",
        variant_id: "var-wheat-5k",
        unit: "packs",
        quantity_available: 48,
        reorder_level: 10,
        unit_cost_paise: 17500,
        manufactured_date: "2026-12-18",
        expiry_date: "2027-03-18",
        notes: "Illustrative batch tracking record",
        created_at: "2026-12-20T09:00:00.000Z",
        updated_at: "2026-12-20T09:00:00.000Z",
      },
      {
        id: "batch-pkg-5k",
        item_type: "packaging",
        name: "Matte Kraft Stand-Up Pouches (5 kg)",
        sku_or_code: "PKG-PCH-5K",
        batch_number: "VA-PKG-2610",
        product_id: null,
        variant_id: null,
        unit: "pcs",
        quantity_available: 90,
        reorder_level: 120,
        unit_cost_paise: 1100,
        manufactured_date: "2026-11-10",
        expiry_date: null,
        notes: "Low stock demo alert — reorder packaging bags",
        created_at: "2026-12-20T09:00:00.000Z",
        updated_at: "2026-12-20T09:00:00.000Z",
      },
    ],
    inventoryMovements: [],
    complaints: [],
    customerProfiles: [],
    activityLogs: [],
    coupons: [],
    expenses: [],
    contentRevisions: [],
    staffAccounts: [
      {
        id: "staff-super-admin-1",
        full_name: "Pragati Foods Owner",
        email: "pragatifoodspvt@gmail.com",
        staff_role: "SUPER_ADMIN",
        is_active: true,
        last_login_at: null,
        created_at: "2026-12-20T09:00:00.000Z",
      },
    ],
    twoFactorEnabled: false,
    orderCounter: 1001,
    vaOrderCounter: 1,
    complaintCounter: 1,
  });
}

const globalForDemo = globalThis as unknown as {
  __demoStoreState?: DemoDatabaseState;
};

export function getDemoState(): DemoDatabaseState {
  if (globalForDemo.__demoStoreState) {
    return globalForDemo.__demoStoreState;
  }

  if (!process.env.VERCEL) {
    try {
      const filePath = getDemoFilePath();
      if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
        const parsed = JSON.parse(
          fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8")
        ) as Partial<DemoDatabaseState>;
        const merged: DemoDatabaseState = {
          ...createFreshState(),
          ...parsed,
          businessSettings: {
            ...DEMO_BUSINESS_SETTINGS,
            ...(parsed.businessSettings ?? {}),
          },
        };
        globalForDemo.__demoStoreState = merged;
        return merged;
      }
    } catch {
      // Fallback to fresh seed if snapshot unreadable
    }
  }

  const fresh = createFreshState();
  globalForDemo.__demoStoreState = fresh;
  return fresh;
}

export function persistDemoState(state: DemoDatabaseState): void {
  globalForDemo.__demoStoreState = state;
  if (process.env.VERCEL) return;
  try {
    const filePath = getDemoFilePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
    fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only runtimes
  }
}

export function resetDemoState(): DemoDatabaseState {
  const fresh = createFreshState();
  persistDemoState(fresh);
  return fresh;
}
