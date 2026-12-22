"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
  FileCheck2,
  LayoutDashboard,
  Plus,
} from "lucide-react";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import type {
  AdminOverviewStats,
  BusinessSettings,
  Category,
  ComplianceDocumentItem,
  ComplianceStatus,
  CustomerReview,
  CustomerSummary,
  DeliveryArea,
  Enquiry,
  EnquiryStatus,
  Language,
  LocalizedSiteContent,
  NotificationRecord,
  Order,
  OrderStatus,
  PaymentStatus,
  ProductWithDetails,
  ReviewStatus,
} from "@/lib/data/types";
import type { AdminSession } from "@/lib/security/admin-auth";
import { isPlaceholderValue } from "@/lib/utils/compliance-guard";
import { availableVariantStock, formatINR } from "@/lib/utils/format";

type AdminTab =
  | "overview"
  | "orders"
  | "products"
  | "delivery"
  | "customers"
  | "settings";

export function AdminDashboardClient({
  session,
  initialOverview,
  initialProducts,
  categories,
  initialOrders,
  initialCustomers,
  initialEnquiries,
  initialReviews,
  initialDeliveryAreas,
  initialSettings,
  initialContent,
  initialCompliance,
  initialNotifications = [],
  supabaseUrl,
  supabasePublishableKey,
}: {
  session: AdminSession;
  initialOverview: AdminOverviewStats;
  initialProducts: ProductWithDetails[];
  categories: Category[];
  initialOrders: Order[];
  initialCustomers: CustomerSummary[];
  initialEnquiries: Enquiry[];
  initialReviews: CustomerReview[];
  initialDeliveryAreas: DeliveryArea[];
  initialSettings: BusinessSettings;
  initialContent: Record<Language, LocalizedSiteContent>;
  initialCompliance: ComplianceDocumentItem[];
  initialNotifications?: NotificationRecord[];
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [products, setProducts] = useState<ProductWithDetails[]>(initialProducts);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>(initialDeliveryAreas);
  const [enquiries, setEnquiries] = useState<Enquiry[]>(initialEnquiries);
  const [reviews, setReviews] = useState<CustomerReview[]>(initialReviews);
  const [settings, setSettings] = useState<BusinessSettings>(initialSettings);
  const [compliance, setCompliance] = useState<ComplianceDocumentItem[]>(initialCompliance);
  const [contentLang, setContentLang] = useState<Language>("mr");
  const [contentMap, setContentMap] = useState(initialContent);

  // Add Product form state
  const [newProd, setNewProd] = useState({
    category_id: categories[0]?.id || "",
    slug: "",
    name_en: "",
    name_mr: "",
    name_hi: "",
    short_desc_en: "",
    ingredients_en: "",
    allergen_info_en: "",
    storage_instructions_en: "",
    shelf_life_en: "[Owner to confirm verified shelf life]",
    manufacturer_info_en: "[Owner to configure manufacturer & packer]",
    sku: "",
    pack_label_en: "5 kg Family Pack",
    weight_grams: 5000,
    mrp_rupees: 260,
    selling_rupees: 230,
    stock_qty: 20,
  });

  // Add / Edit Delivery Area state
  const [newArea, setNewArea] = useState({
    district: "Pune",
    taluka: "",
    village_or_town: "",
    pincode: "",
    service_status: "available" as DeliveryArea["service_status"],
    delivery_fee_rupees: 30,
    min_order_rupees: 200,
    free_threshold_rupees: 1000,
    pickup_available: true,
    delivery_schedule_en: "",
    is_suspended: false,
  });

  const missingOwnerFields: string[] = [];
  if (isPlaceholderValue(settings.brand_name)) missingOwnerFields.push("Business / Brand Name");
  if (!settings.whatsapp_number.trim()) missingOwnerFields.push("Verified WhatsApp Number");
  if (!settings.contact_phone.trim()) missingOwnerFields.push("Customer Care Phone");
  if (!settings.contact_email.trim()) missingOwnerFields.push("Business Email");
  if (isPlaceholderValue(settings.business_address)) missingOwnerFields.push("Business Physical Address");
  if (!settings.fssai_number.trim()) missingOwnerFields.push("14-digit FSSAI Registration Number");

  const notify = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const unreadOwnerAlerts = initialNotifications.filter(
    (n) => n.audience === "owner" && n.channel === "dashboard" && n.status !== "read"
  ).length;

  const handleOrderUpdate = async (
    orderId: string,
    orderStatus: OrderStatus,
    paymentStatus: PaymentStatus,
    adminNotes: string
  ) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, orderStatus, paymentStatus, adminNotes }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to update order");
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, order_status: orderStatus, payment_status: paymentStatus, admin_notes: adminNotes }
          : o
      )
    );
    notify("ok", "Order updated cleanly.");
    router.refresh();
  };

  const handleToggleProductPublish = async (p: ProductWithDetails) => {
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "product",
        data: {
          ...p,
          is_published: !p.is_published,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Could not update visibility");
      return;
    }
    setProducts((prev) =>
      prev.map((item) =>
        item.id === p.id ? { ...item, is_published: !item.is_published } : item
      )
    );
    notify("ok", `Product ${!p.is_published ? "published" : "archived/hidden"}.`);
  };

  const handleUpdateVariantStock = async (
    productId: string,
    v: ProductWithDetails["variants"][number],
    newStock: number,
    newPricePaise: number
  ) => {
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "variant",
        data: {
          id: v.id,
          product_id: productId,
          sku: v.sku,
          pack_label_en: v.pack_label_en,
          pack_label_mr: v.pack_label_mr,
          pack_label_hi: v.pack_label_hi,
          weight_grams: v.weight_grams,
          mrp_paise: v.mrp_paise,
          selling_price_paise: newPricePaise,
          stock_qty: Math.max(v.reserved_qty, newStock),
          low_stock_threshold: v.low_stock_threshold,
          image_url: v.image_url,
          pouch_color_hex: v.pouch_color_hex,
          is_active: v.is_active,
          is_default: v.is_default,
          sort_order: v.sort_order,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Variant update failed");
      return;
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              variants: p.variants.map((vr) =>
                vr.id === v.id
                  ? { ...vr, stock_qty: Math.max(v.reserved_qty, newStock), selling_price_paise: newPricePaise }
                  : vr
              ),
            }
          : p
      )
    );
    notify("ok", `Updated ${v.sku} price/stock.`);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "product",
        data: {
          category_id: newProd.category_id,
          slug: newProd.slug || newProd.name_en,
          name_en: newProd.name_en,
          name_mr: newProd.name_mr || newProd.name_en,
          name_hi: newProd.name_hi || newProd.name_en,
          short_desc_en: newProd.short_desc_en,
          short_desc_mr: newProd.short_desc_en,
          short_desc_hi: newProd.short_desc_en,
          description_en: newProd.short_desc_en,
          description_mr: newProd.short_desc_en,
          description_hi: newProd.short_desc_en,
          ingredients_en: newProd.ingredients_en,
          ingredients_mr: newProd.ingredients_en,
          ingredients_hi: newProd.ingredients_en,
          allergen_info_en: newProd.allergen_info_en,
          allergen_info_mr: newProd.allergen_info_en,
          allergen_info_hi: newProd.allergen_info_en,
          storage_instructions_en: newProd.storage_instructions_en,
          storage_instructions_mr: newProd.storage_instructions_en,
          storage_instructions_hi: newProd.storage_instructions_en,
          shelf_life_en: newProd.shelf_life_en,
          shelf_life_mr: newProd.shelf_life_en,
          shelf_life_hi: newProd.shelf_life_en,
          manufacturer_info_en: newProd.manufacturer_info_en,
          manufacturer_info_mr: newProd.manufacturer_info_en,
          manufacturer_info_hi: newProd.manufacturer_info_en,
          customer_care_info: settings.contact_phone || "[Configure in settings]",
          is_featured: true,
          is_published: true,
          packaging_concept_only: true,
          sort_order: products.length + 1,
        },
      }),
    });
    const prodRes = await res.json();
    if (!res.ok) {
      notify("err", prodRes.error || "Failed to add product");
      return;
    }

    const varRes = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "variant",
        data: {
          product_id: prodRes.id,
          sku: newProd.sku || `SKU-${Date.now()}`,
          pack_label_en: newProd.pack_label_en,
          pack_label_mr: newProd.pack_label_en,
          pack_label_hi: newProd.pack_label_en,
          weight_grams: newProd.weight_grams,
          mrp_paise: Math.round(newProd.mrp_rupees * 100),
          selling_price_paise: Math.round(newProd.selling_rupees * 100),
          stock_qty: newProd.stock_qty,
          low_stock_threshold: 5,
          pouch_color_hex: "#173F2B",
          is_active: true,
          is_default: true,
          sort_order: 1,
        },
      }),
    });
    if (!varRes.ok) {
      const vd = await varRes.json();
      notify("err", vd.error || "Product created, variant error");
      return;
    }

    const refresh = await fetch("/api/admin/products").then((r) => r.json());
    if (refresh.products) setProducts(refresh.products);
    notify("ok", "Product and initial variant saved.");
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        district: newArea.district,
        taluka: newArea.taluka,
        village_or_town: newArea.village_or_town,
        pincode: newArea.pincode,
        service_status: newArea.service_status,
        delivery_fee_paise: Math.round(newArea.delivery_fee_rupees * 100),
        min_order_paise: Math.round(newArea.min_order_rupees * 100),
        free_delivery_threshold_paise:
          newArea.free_threshold_rupees > 0
            ? Math.round(newArea.free_threshold_rupees * 100)
            : null,
        pickup_available: newArea.pickup_available,
        delivery_schedule_en: newArea.delivery_schedule_en,
        delivery_schedule_mr: newArea.delivery_schedule_en,
        delivery_schedule_hi: newArea.delivery_schedule_en,
        is_suspended: newArea.is_suspended,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to save delivery area");
      return;
    }
    const refreshed = await fetch("/api/admin/delivery").then((r) => r.json());
    if (refreshed.areas) setDeliveryAreas(refreshed.areas);
    notify("ok", "Delivery area added.");
  };

  const handleToggleSuspendArea = async (area: DeliveryArea) => {
    const res = await fetch("/api/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: area.id,
        district: area.district,
        taluka: area.taluka,
        village_or_town: area.village_or_town,
        pincode: area.pincode,
        service_status: area.service_status,
        delivery_fee_paise: area.delivery_fee_paise,
        min_order_paise: area.min_order_paise,
        free_delivery_threshold_paise: area.free_delivery_threshold_paise,
        pickup_available: area.pickup_available,
        delivery_schedule_en: area.delivery_schedule_en,
        delivery_schedule_mr: area.delivery_schedule_mr,
        delivery_schedule_hi: area.delivery_schedule_hi,
        is_suspended: !area.is_suspended,
      }),
    });
    if (res.ok) {
      setDeliveryAreas((prev) =>
        prev.map((a) => (a.id === area.id ? { ...a, is_suspended: !a.is_suspended } : a))
      );
      notify("ok", "Area suspension status updated.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "business_settings", payload: settings }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to save business settings");
      return;
    }
    if (data.settings) setSettings(data.settings);
    notify("ok", "Business settings saved.");
  };

  const handleSaveContent = async () => {
    const current = contentMap[contentLang];
    const [r1, r2] = await Promise.all([
      fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "website_content",
          payload: { lang: contentLang, section: "announcement_bar", value: current.announcement_bar },
        }),
      }),
      fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "website_content",
          payload: { lang: contentLang, section: "story", value: current.story },
        }),
      }),
    ]);

    if (!r1.ok || !r2.ok) {
      const err = !r1.ok ? await r1.json() : await r2.json();
      notify("err", err.error || "Content blocked by compliance guard.");
      return;
    }
    notify("ok", `Saved ${contentLang.toUpperCase()} website content.`);
  };

  const handleUpdateCompliance = async (
    item: ComplianceDocumentItem,
    status: ComplianceStatus,
    ownerValue: string,
    notes: string
  ) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "compliance",
        payload: { id: item.id, status, owner_value: ownerValue, notes },
      }),
    });
    if (res.ok) {
      setCompliance((prev) =>
        prev.map((c) =>
          c.id === item.id ? { ...c, status, owner_value: ownerValue, notes } : c
        )
      );
      notify("ok", `Checklist item "${item.title}" updated.`);
    }
  };

  const handleModerateReview = async (
    rev: CustomerReview,
    status: ReviewStatus,
    isVerifiedBuyer: boolean
  ) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "moderate_review",
        payload: { id: rev.id, status, isVerifiedBuyer },
      }),
    });
    if (res.ok) {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === rev.id ? { ...r, status, is_verified_buyer: isVerifiedBuyer } : r
        )
      );
      notify("ok", `Review marked as ${status}.`);
    }
  };

  const handleUpdateEnquiry = async (id: string, status: EnquiryStatus, adminNotes: string) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_enquiry",
        payload: { id, status, adminNotes },
      }),
    });
    if (res.ok) {
      setEnquiries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status, admin_notes: adminNotes } : e))
      );
      notify("ok", "Enquiry status updated.");
    }
  };

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "orders", label: `Orders (${orders.length})`, icon: ShoppingBag },
    { id: "products", label: `Products (${products.length})`, icon: Package },
    { id: "delivery", label: `Delivery (${deliveryAreas.length})`, icon: MapPin },
    { id: "customers", label: `Customers & Reviews`, icon: Users },
    { id: "settings", label: "Settings & Compliance", icon: FileCheck2 },
  ];

  return (
    <div className="min-h-screen bg-ivory">
      <AdminSubNav
        session={session}
        supabaseUrl={supabaseUrl}
        supabasePublishableKey={supabasePublishableKey}
        unreadNotifications={unreadOwnerAlerts}
      />

      {/* Local section switcher inside /admin */}
      <div className="bg-forest-deep text-ivory border-b border-wheat/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto py-2.5">
          {navTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.id
                    ? "bg-white text-forest"
                    : "bg-forest/50 text-ivory/85 hover:bg-forest"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-semibold border ${
              feedback.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-forest"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-6">
            {missingOwnerFields.length > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-950">
                  <p className="font-bold">
                    Missing Business Details Flagged for Pre-Launch Owner Review:
                  </p>
                  <p className="text-xs mt-1">{missingOwnerFields.join(" • ")}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Today&apos;s Orders</p>
                <p className="text-2xl font-bold text-forest mt-1">
                  {initialOverview.todayOrdersCount}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Captured: {formatINR(initialOverview.todayCapturedPaise)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Confirmed Orders</p>
                <p className="text-2xl font-bold text-forest mt-1">
                  {initialOverview.totalConfirmedOrders}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Gross Sales: {formatINR(initialOverview.confirmedRevenuePaise)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Pending Confirmation</p>
                <p className="text-2xl font-bold text-amber-700 mt-1">
                  {initialOverview.pendingConfirmationOrders}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Pending Pay: {formatINR(initialOverview.pendingPaymentsPaise)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Fulfilment Queue</p>
                <p className="text-xl font-bold text-earth mt-1">
                  {initialOverview.awaitingPackingCount} pack / {initialOverview.outForDeliveryCount} out
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Delivered: {initialOverview.deliveredOrders}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Pending Settlements</p>
                <p className="text-xl font-bold text-forest mt-1">
                  {formatINR(initialOverview.pendingSettlementsPaise)}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Verified: {formatINR(initialOverview.verifiedSettlementsPaise)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-earth/15 p-4">
                <p className="text-xs text-ink-muted">Monthly Gross Sales</p>
                <p className="text-xl font-bold text-agri mt-1">
                  {formatINR(initialOverview.monthlySalesPaise)}
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Refunds: {formatINR(initialOverview.refundsTotalPaise)} ({initialOverview.cancelledCount} canc.)
                </p>
              </div>
            </div>

            {/* Quick Stage 2 Console Links + Owner Payment Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 rounded-2xl bg-white border border-earth/15 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-forest inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-wheat" />
                    Owner Order &amp; Payment Alerts
                  </h2>
                  <Link
                    href="/admin/orders"
                    className="text-xs font-semibold text-forest underline"
                  >
                    Open Full Orders Console →
                  </Link>
                </div>
                {initialNotifications.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    No owner alerts recorded yet. Verified Razorpay orders appear here automatically.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {initialNotifications.slice(0, 5).map((note) => (
                      <li
                        key={note.id}
                        className="rounded-xl bg-ivory/70 border border-earth/10 p-3 flex flex-wrap items-start justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-forest">{note.subject}</p>
                          <p className="text-ink-muted mt-0.5">{note.body_summary}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block rounded-full bg-forest/10 text-forest px-2 py-0.5 text-[10px] font-bold uppercase">
                            {note.channel} • {note.status}
                          </span>
                          {note.order_id && (
                            <Link
                              href={`/admin/orders/${note.order_id}`}
                              className="block mt-1 text-[11px] font-semibold text-agri underline"
                            >
                              Inspect Order
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-earth/15 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-forest">
                  Stage 1 Operations Consoles
                </h2>
                <div className="space-y-2 text-xs">
                  <Link
                    href="/admin/orders"
                    className="flex items-center justify-between rounded-xl border border-earth/15 px-3.5 py-2.5 hover:bg-ivory font-semibold text-forest"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-wheat" /> Orders, Packing &amp; Refunds
                    </span>
                    <span>→</span>
                  </Link>
                  <Link
                    href="/admin/delivery"
                    className="flex items-center justify-between rounded-xl border border-earth/15 px-3.5 py-2.5 hover:bg-ivory font-semibold text-forest"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Truck className="w-4 h-4 text-wheat" /> Self-Delivery &amp; Fuel Cost
                    </span>
                    <span>→</span>
                  </Link>
                  <Link
                    href="/admin/payments"
                    className="flex items-center justify-between rounded-xl border border-earth/15 px-3.5 py-2.5 hover:bg-ivory font-semibold text-forest"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-wheat" /> Payments &amp; Settlements
                    </span>
                    <span>→</span>
                  </Link>
                </div>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Note: Figures show gross confirmed sales and captured payments separately from bank settlements—never profit.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-2xl bg-white border border-earth/15 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-forest">
                  Low-Stock Variants
                </h2>
                {initialOverview.lowStockVariants.length === 0 ? (
                  <p className="text-xs text-ink-muted">All active SKUs above threshold.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {initialOverview.lowStockVariants.map((lv) => (
                      <li
                        key={lv.variantId}
                        className="flex justify-between border-b border-earth/10 pb-1.5"
                      >
                        <span>
                          {lv.productName} ({lv.packLabel})
                        </span>
                        <span className="font-bold text-red-700">
                          {lv.availableQty} left
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-earth/15 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-forest">
                  Popular Products (Confirmed Sales)
                </h2>
                {initialOverview.popularProducts.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    No confirmed sales recorded yet. Popular badges stay hidden until genuine
                    orders confirm.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {initialOverview.popularProducts.map((pp) => (
                      <li key={pp.productId} className="flex justify-between">
                        <span>{pp.name}</span>
                        <span className="font-bold">{pp.confirmedUnitsSold} units</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-earth/15 p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-forest">
                  Sales by Location
                </h2>
                {initialOverview.salesByLocation.length === 0 ? (
                  <p className="text-xs text-ink-muted">No confirmed location data yet.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {initialOverview.salesByLocation.map((loc) => (
                      <li
                        key={`${loc.district}-${loc.taluka}`}
                        className="flex justify-between"
                      >
                        <span>
                          {loc.taluka}, {loc.district} ({loc.orderCount})
                        </span>
                        <span className="font-bold">{formatINR(loc.revenuePaise)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS */}
        {tab === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-forest">
                Order &amp; Enquiry Pipeline
              </h2>
              <a
                href="/api/admin/orders?format=csv"
                className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold"
              >
                <Download className="w-4 h-4 text-wheat" />
                Export Orders CSV
              </a>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-2xl bg-white border border-earth/15 p-8 text-center text-sm text-ink-muted">
                No order enquiries recorded yet. Submit a test cart order on the storefront to
                verify the WhatsApp &amp; manual confirmation workflow.
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <OrderRowCard
                    key={order.id}
                    order={order}
                    onSave={handleOrderUpdate}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PRODUCTS & INVENTORY */}
        {tab === "products" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-forest">
                Products, Pack Sizes &amp; Stock
              </h2>
              <a
                href="/api/admin/products?format=csv"
                className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold"
              >
                <Download className="w-4 h-4 text-wheat" />
                Export Inventory CSV
              </a>
            </div>

            {/* Existing Products */}
            <div className="space-y-4">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="rounded-2xl bg-white border border-earth/15 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-forest">
                        {prod.name_en}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        Slug: /products/{prod.slug} • Confirmed sold: {prod.confirmed_units_sold}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleProductPublish(prod)}
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold cursor-pointer ${
                        prod.is_published
                          ? "bg-emerald-100 text-forest"
                          : "bg-zinc-200 text-zinc-700"
                      }`}
                    >
                      {prod.is_published ? "Published (Click to Archive)" : "Archived / Hidden"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {prod.variants.map((v) => (
                      <VariantStockEditor
                        key={v.id}
                        variant={v}
                        onSave={(newStock, newPricePaise) =>
                          handleUpdateVariantStock(prod.id, v, newStock, newPricePaise)
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Product Form */}
            <form
              onSubmit={handleCreateProduct}
              className="rounded-2xl bg-white border border-earth/20 p-5 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-forest flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Add New Product + Initial Variant
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <select
                  value={newProd.category_id}
                  onChange={(e) => setNewProd({ ...newProd, category_id: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Product Name (English)"
                  value={newProd.name_en}
                  onChange={(e) => setNewProd({ ...newProd, name_en: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="उत्पादनाचे नाव (Marathi)"
                  value={newProd.name_mr}
                  onChange={(e) => setNewProd({ ...newProd, name_mr: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Short Description"
                  value={newProd.short_desc_en}
                  onChange={(e) => setNewProd({ ...newProd, short_desc_en: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2 sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Ingredients"
                  value={newProd.ingredients_en}
                  onChange={(e) => setNewProd({ ...newProd, ingredients_en: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Pack Label (e.g. 5 kg Pack)"
                  value={newProd.pack_label_en}
                  onChange={(e) => setNewProd({ ...newProd, pack_label_en: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="number"
                  min={100}
                  placeholder="Weight (grams)"
                  value={newProd.weight_grams}
                  onChange={(e) =>
                    setNewProd({ ...newProd, weight_grams: Number(e.target.value) })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Selling Price (INR)"
                  value={newProd.selling_rupees}
                  onChange={(e) =>
                    setNewProd({ ...newProd, selling_rupees: Number(e.target.value) })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Initial Stock Qty"
                  value={newProd.stock_qty}
                  onChange={(e) =>
                    setNewProd({ ...newProd, stock_qty: Number(e.target.value) })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="SKU (optional)"
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Save Product
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: DELIVERY AREAS */}
        {tab === "delivery" && (
          <div className="space-y-6">
            <h2 className="font-display text-2xl font-bold text-forest">
              Maharashtra Delivery Areas &amp; Serviceability
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deliveryAreas.map((area) => (
                <div
                  key={area.id}
                  className="rounded-2xl bg-white border border-earth/15 p-4 flex items-start justify-between gap-3"
                >
                  <div className="text-sm space-y-1">
                    <p className="font-bold text-forest">
                      {area.village_or_town} — {area.pincode}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Taluka: {area.taluka} | District: {area.district}
                    </p>
                    <p className="text-xs">
                      Status: <strong>{area.service_status}</strong> • Fee:{" "}
                      {formatINR(area.delivery_fee_paise)} • Min:{" "}
                      {formatINR(area.min_order_paise)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSuspendArea(area)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold shrink-0 cursor-pointer ${
                      area.is_suspended
                        ? "bg-red-100 text-red-800"
                        : "bg-emerald-100 text-forest"
                    }`}
                  >
                    {area.is_suspended ? "Suspended (Resume)" : "Active (Pause)"}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSaveArea}
              className="rounded-2xl bg-white border border-earth/20 p-5 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-forest">
                Add Serviceable Maharashtra Location
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
                <input
                  type="text"
                  required
                  placeholder="District (e.g. Pune)"
                  value={newArea.district}
                  onChange={(e) => setNewArea({ ...newArea, district: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Taluka"
                  value={newArea.taluka}
                  onChange={(e) => setNewArea({ ...newArea, taluka: e.target.value })}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Village / Town"
                  value={newArea.village_or_town}
                  onChange={(e) =>
                    setNewArea({ ...newArea, village_or_town: e.target.value })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="6-digit PIN"
                  value={newArea.pincode}
                  onChange={(e) =>
                    setNewArea({
                      ...newArea,
                      pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                    })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <select
                  value={newArea.service_status}
                  onChange={(e) =>
                    setNewArea({
                      ...newArea,
                      service_status: e.target.value as DeliveryArea["service_status"],
                    })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                >
                  <option value="available">Available</option>
                  <option value="contact_to_confirm">Contact to Confirm</option>
                  <option value="unavailable">Unavailable</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="Delivery Fee (INR)"
                  value={newArea.delivery_fee_rupees}
                  onChange={(e) =>
                    setNewArea({
                      ...newArea,
                      delivery_fee_rupees: Number(e.target.value),
                    })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Min Order (INR)"
                  value={newArea.min_order_rupees}
                  onChange={(e) =>
                    setNewArea({ ...newArea, min_order_rupees: Number(e.target.value) })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Schedule Note"
                  value={newArea.delivery_schedule_en}
                  onChange={(e) =>
                    setNewArea({ ...newArea, delivery_schedule_en: e.target.value })
                  }
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Save Delivery Area
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: CUSTOMERS, ENQUIRIES & REVIEWS */}
        {tab === "customers" && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold text-forest">
                Customer Directory ({initialCustomers.length})
              </h2>
              {initialCustomers.length === 0 ? (
                <p className="text-sm text-ink-muted bg-white rounded-2xl p-5 border border-earth/15">
                  Customer records appear here automatically as orders are placed.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {initialCustomers.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl bg-white border border-earth/15 p-4 text-sm"
                    >
                      <p className="font-bold text-forest">
                        {c.full_name} ({c.customer_type})
                      </p>
                      <p className="text-xs text-ink-muted">
                        Phone: {c.phone} • {c.village_or_town}, {c.taluka}, {c.district} (
                        {c.pincode})
                      </p>
                      <p className="text-xs font-semibold mt-1">
                        Orders: {c.order_count ?? 0} • Value:{" "}
                        {formatINR(c.total_spent_paise ?? 0)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold text-forest">
                Customer &amp; Bulk Enquiries ({enquiries.length})
              </h2>
              {enquiries.length === 0 ? (
                <p className="text-sm text-ink-muted bg-white rounded-2xl p-5 border border-earth/15">
                  No enquiries submitted yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {enquiries.map((enq) => (
                    <div
                      key={enq.id}
                      className="rounded-2xl bg-white border border-earth/15 p-4 text-sm flex flex-wrap justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-forest">
                          {enq.full_name} — {enq.enquiry_type} ({enq.phone})
                        </p>
                        <p className="text-xs text-ink-muted mt-1">{enq.message}</p>
                      </div>
                      <select
                        value={enq.status}
                        onChange={(e) =>
                          handleUpdateEnquiry(
                            enq.id,
                            e.target.value as EnquiryStatus,
                            enq.admin_notes
                          )
                        }
                        className="rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 text-xs font-semibold h-fit"
                      >
                        <option value="new">New</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold text-forest">
                Review Moderation ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="text-sm text-ink-muted bg-white rounded-2xl p-5 border border-earth/15">
                  Zero reviews submitted yet. Only approved genuine reviews display publicly.
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl bg-white border border-earth/15 p-4 flex flex-wrap justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-bold text-forest">
                          {rev.reviewer_name} ({rev.reviewer_location}) — {rev.rating}/5
                        </p>
                        <p className="text-xs text-charcoal mt-1">{rev.comment}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleModerateReview(rev, "approved", true)}
                          className="rounded-lg bg-emerald-100 text-forest px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerateReview(rev, "rejected", false)}
                          className="rounded-lg bg-red-100 text-red-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: BUSINESS SETTINGS, STORY, FSSAI & COMPLIANCE CHECKLIST */}
        {tab === "settings" && (
          <div className="space-y-8">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl bg-white border border-earth/20 p-5 sm:p-6 space-y-5"
            >
              <h2 className="font-display text-2xl font-bold text-forest">
                Business Identity, FSSAI, UPI &amp; Stage Feature Flags
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Brand / Business Name
                  </label>
                  <input
                    type="text"
                    value={settings.brand_name}
                    onChange={(e) =>
                      setSettings({ ...settings, brand_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    WhatsApp Number (10 digits or +91...)
                  </label>
                  <input
                    type="text"
                    value={settings.whatsapp_number}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsapp_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={settings.contact_phone}
                    onChange={(e) =>
                      setSettings({ ...settings, contact_phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={settings.contact_email}
                    onChange={(e) =>
                      setSettings({ ...settings, contact_email: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Physical Business Address (Maharashtra)
                  </label>
                  <input
                    type="text"
                    value={settings.business_address}
                    onChange={(e) =>
                      setSettings({ ...settings, business_address: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    14-Digit FSSAI Registration Number
                  </label>
                  <input
                    type="text"
                    value={settings.fssai_number}
                    onChange={(e) =>
                      setSettings({ ...settings, fssai_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Verified Business UPI ID (Leave empty until verified)
                  </label>
                  <input
                    type="text"
                    value={settings.verified_upi_id}
                    onChange={(e) =>
                      setSettings({ ...settings, verified_upi_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Instagram URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={settings.instagram_url}
                    onChange={(e) =>
                      setSettings({ ...settings, instagram_url: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Pickup Counter Address
                  </label>
                  <input
                    type="text"
                    value={settings.pickup_address}
                    onChange={(e) =>
                      setSettings({ ...settings, pickup_address: e.target.value })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-2 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.owns_mill}
                    onChange={(e) =>
                      setSettings({ ...settings, owns_mill: e.target.checked })
                    }
                  />
                  <span>Business owns/operates its own mill</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.cod_enabled}
                    onChange={(e) =>
                      setSettings({ ...settings, cod_enabled: e.target.checked })
                    }
                  />
                  <span>COD Enabled</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.pickup_enabled}
                    onChange={(e) =>
                      setSettings({ ...settings, pickup_enabled: e.target.checked })
                    }
                  />
                  <span>Pickup Enabled</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-earth">
                  <input
                    type="checkbox"
                    checked={settings.feature_organic_certified}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        feature_organic_certified: e.target.checked,
                      })
                    }
                  />
                  <span>Stage 2 Flag: Organic Certification Verified</span>
                </label>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-forest text-ivory px-6 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Save Business Settings
              </button>
            </form>

            {/* Localized Announcement & Story Editor */}
            <div className="rounded-2xl bg-white border border-earth/20 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-forest">
                  Website Story &amp; Announcement Editor
                </h2>
                <select
                  value={contentLang}
                  onChange={(e) => setContentLang(e.target.value as Language)}
                  className="rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 text-sm font-semibold"
                >
                  <option value="mr">Marathi (मराठी)</option>
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Announcement Bar
                  </label>
                  <input
                    type="text"
                    value={contentMap[contentLang].announcement_bar}
                    onChange={(e) =>
                      setContentMap({
                        ...contentMap,
                        [contentLang]: {
                          ...contentMap[contentLang],
                          announcement_bar: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-earth mb-1">
                    Origin Story
                  </label>
                  <textarea
                    rows={3}
                    value={contentMap[contentLang].story.origin_body}
                    onChange={(e) =>
                      setContentMap({
                        ...contentMap,
                        [contentLang]: {
                          ...contentMap[contentLang],
                          story: {
                            ...contentMap[contentLang].story,
                            origin_body: e.target.value,
                          },
                        },
                      })
                    }
                    className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveContent}
                className="rounded-xl bg-forest text-ivory px-5 py-2 text-sm font-semibold cursor-pointer"
              >
                Save {contentLang.toUpperCase()} Content
              </button>
            </div>

            {/* Internal Pre-Launch Compliance Checklist */}
            <div className="rounded-2xl bg-white border border-earth/20 p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-xl font-bold text-forest">
                    Internal Pre-Launch Food &amp; Legal Compliance Checklist
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Internal owner governance checklist. Software does not automatically
                    guarantee legal compliance; verify each item with your CA/legal advisor
                    before commercial launch.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {compliance.map((item) => (
                  <ComplianceRow
                    key={item.id}
                    item={item}
                    onUpdate={handleUpdateCompliance}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function OrderRowCard({
  order,
  onSave,
}: {
  order: Order;
  onSave: (
    orderId: string,
    status: OrderStatus,
    payStatus: PaymentStatus,
    notes: string
  ) => void;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.order_status);
  const [payStatus, setPayStatus] = useState<PaymentStatus>(order.payment_status);
  const [notes, setNotes] = useState(order.admin_notes || "");

  return (
    <div className="rounded-2xl bg-white border border-earth/15 p-4 sm:p-5 space-y-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <p className="font-bold text-forest">
            {order.order_number} — {order.customer_name_snapshot} ({order.customer_phone_snapshot})
          </p>
          <p className="text-xs text-ink-muted">
            {order.village_or_town_snapshot}, {order.taluka_snapshot}, {order.district_snapshot}{" "}
            ({order.pincode_snapshot}) • Method: {order.payment_method}
          </p>
        </div>
        <p className="font-bold text-base text-forest">{formatINR(order.total_paise)}</p>
      </div>

      {order.items && order.items.length > 0 && (
        <ul className="text-xs text-charcoal bg-ivory rounded-xl p-2.5 space-y-1">
          {order.items.map((item) => (
            <li key={item.id}>
              {item.product_name_snapshot} ({item.pack_label_snapshot}) × {item.quantity} ={" "}
              {formatINR(item.line_total_paise)}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
          className="rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 text-xs font-semibold"
        >
          <option value="pending_confirmation">Pending Confirmation</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="packed">Packed</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>
        <select
          value={payStatus}
          onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
          className="rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 text-xs font-semibold"
        >
          <option value="unpaid">Unpaid</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="paid_cod">Paid (COD)</option>
          <option value="paid_upi_verified">Paid (UPI Verified)</option>
          <option value="paid_pickup">Paid (Pickup)</option>
          <option value="refunded">Refunded</option>
        </select>
        <input
          type="text"
          placeholder="Admin notes / UTR ref"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => onSave(order.id, status, payStatus, notes)}
          className="rounded-xl bg-forest text-ivory px-4 py-1.5 text-xs font-semibold cursor-pointer"
        >
          Update Order
        </button>
      </div>
    </div>
  );
}

function VariantStockEditor({
  variant,
  onSave,
}: {
  variant: ProductWithDetails["variants"][number];
  onSave: (stock: number, pricePaise: number) => void;
}) {
  const [stock, setStock] = useState(variant.stock_qty);
  const [priceRupees, setPriceRupees] = useState(variant.selling_price_paise / 100);
  const avail = availableVariantStock(variant);

  return (
    <div className="rounded-xl bg-ivory border border-earth/15 p-3 text-xs space-y-2">
      <div className="flex justify-between font-bold text-forest">
        <span>{variant.pack_label_en}</span>
        <span>{variant.sku}</span>
      </div>
      <p className="text-ink-muted">
        Avail: {avail} (Reserved: {variant.reserved_qty})
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[11px] text-earth block">Price (₹)</label>
          <input
            type="number"
            min={1}
            value={priceRupees}
            onChange={(e) => setPriceRupees(Number(e.target.value))}
            className="w-full rounded-lg border border-earth/25 bg-white px-2 py-1"
          />
        </div>
        <div>
          <label className="text-[11px] text-earth block">Physical Stock</label>
          <input
            type="number"
            min={variant.reserved_qty}
            value={stock}
            onChange={(e) => setStock(Number(e.target.value))}
            className="w-full rounded-lg border border-earth/25 bg-white px-2 py-1"
          />
        </div>
      </div>
      <button
        type="button"
        onClick={() => onSave(stock, Math.round(priceRupees * 100))}
        className="w-full rounded-lg bg-forest text-ivory py-1.5 font-semibold cursor-pointer"
      >
        Save Variant
      </button>
    </div>
  );
}

function ComplianceRow({
  item,
  onUpdate,
}: {
  item: ComplianceDocumentItem;
  onUpdate: (
    item: ComplianceDocumentItem,
    status: ComplianceStatus,
    val: string,
    notes: string
  ) => void;
}) {
  const [status, setStatus] = useState<ComplianceStatus>(item.status);
  const [val, setVal] = useState(item.owner_value);
  const [notes, setNotes] = useState(item.notes);

  return (
    <div className="rounded-xl bg-ivory border border-earth/15 p-3.5 space-y-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-earth uppercase tracking-wider text-[10px]">
            {item.category}
          </span>
          <h3 className="font-bold text-sm text-forest flex items-center gap-1.5">
            {status === "verified" && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
            {item.title}
          </h3>
          <p className="text-ink-muted mt-0.5">{item.description}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ComplianceStatus)}
          className="rounded-lg border border-earth/25 bg-white px-2.5 py-1.5 font-semibold"
        >
          <option value="missing">Missing</option>
          <option value="in_review">In Review</option>
          <option value="verified">Verified</option>
          <option value="not_applicable">N/A</option>
        </select>
        <input
          type="text"
          placeholder="Reference / Reg No."
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="rounded-lg border border-earth/25 bg-white px-2.5 py-1.5"
        />
        <input
          type="text"
          placeholder="Internal notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="rounded-lg border border-earth/25 bg-white px-2.5 py-1.5"
        />
        <button
          type="button"
          onClick={() => onUpdate(item, status, val, notes)}
          className="rounded-lg bg-forest text-ivory px-3 py-1.5 font-semibold cursor-pointer"
        >
          Update Status
        </button>
      </div>
    </div>
  );
}
