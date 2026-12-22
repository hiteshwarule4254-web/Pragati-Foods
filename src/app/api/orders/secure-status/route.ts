import { NextResponse, type NextRequest } from "next/server";
import {
  getSecureOrderForCustomer,
  reconcileOrderFromRazorpay,
} from "@/lib/data/commerce-repository";
import { getBusinessSettings } from "@/lib/data/repository";
import { checkRateLimit, getClientIdentifier } from "@/lib/security/rate-limit";

export async function GET(request: NextRequest) {
  const ip = getClientIdentifier(request);
  const limit = checkRateLimit(`secure_status:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many status checks." }, { status: 429 });
  }

  const orderNumber = request.nextUrl.searchParams.get("order") || "";
  const trackingToken = request.nextUrl.searchParams.get("token");
  const phone = request.nextUrl.searchParams.get("phone");
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";

  if (!orderNumber || (!trackingToken && !phone)) {
    return NextResponse.json(
      { error: "Order number and tracking token (or phone) are required." },
      { status: 400 }
    );
  }

  let order = await getSecureOrderForCustomer({ orderNumber, trackingToken, phone });
  if (!order) {
    return NextResponse.json(
      { error: "No matching order found for the provided verification details." },
      { status: 404 }
    );
  }

  // Optional live refresh while pending payment
  if (
    refresh &&
    ["PENDING", "AUTHORIZED"].includes(order.payment_status) &&
    order.razorpay_order_id
  ) {
    try {
      await reconcileOrderFromRazorpay(order.id);
      order = (await getSecureOrderForCustomer({ orderNumber, trackingToken, phone })) ?? order;
    } catch (err) {
      console.error("Status reconcile check error:", err);
    }
  }

  const settings = await getBusinessSettings();

  return NextResponse.json({
    orderNumber: order.order_number,
    orderStatus: order.order_status,
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method_detail || order.payment_method,
    razorpayPaymentId: order.razorpay_payment_id,
    subtotalPaise: order.subtotal_paise,
    deliveryFeePaise: order.delivery_fee_paise,
    totalPaise: order.total_paise,
    expectedDeliveryDate: order.expected_delivery_date ?? null,
    createdAt: order.created_at,
    paymentCapturedAt: order.payment_captured_at ?? null,
    customerName: order.customer_name_snapshot,
    addressSummary: [
      order.address_line,
      order.village_or_town_snapshot,
      order.taluka_snapshot,
      order.district_snapshot,
      order.pincode_snapshot,
    ]
      .filter(Boolean)
      .join(", "),
    items: (order.items ?? []).map((i) => ({
      id: i.id,
      name: i.product_name_snapshot,
      packLabel: i.pack_label_snapshot,
      quantity: i.quantity,
      unitPricePaise: i.unit_price_paise_snapshot,
      lineTotalPaise: i.line_total_paise,
    })),
    deliveryStatus: order.delivery?.delivery_status || "Awaiting Preparation",
    deliveryFailureReason: order.delivery?.failure_reason || "",
    history: order.history ?? [],
    receiptAvailable:
      ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.payment_status) &&
      Boolean(order.receipt_token),
    receiptToken:
      trackingToken && order.receipt_token ? order.receipt_token : undefined,
    supportWhatsapp: settings.whatsapp_number,
    supportPhone: settings.contact_phone,
  });
}
