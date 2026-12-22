import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  attachRazorpayOrderId,
  getOrderByIdInternal,
} from "@/lib/data/commerce-repository";
import { getBusinessSettings } from "@/lib/data/repository";
import {
  createRazorpayGatewayOrder,
  fetchRazorpayOrderPayments,
  getRazorpayKeyId,
  getRazorpayMode,
  isRazorpayTestSimulation,
} from "@/lib/payments/razorpay-server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security/rate-limit";

const reqSchema = z.object({
  internalOrderId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const ip = getClientIdentifier(request);
  const limit = checkRateLimit(`rzp_create:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many payment attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing internalOrderId" }, { status: 400 });
    }

    const order = await getOrderByIdInternal(parsed.data.internalOrderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.payment_status === "PAID") {
      return NextResponse.json(
        {
          alreadyPaid: true,
          orderNumber: order.order_number,
          trackingToken: order.tracking_token,
          receiptToken: order.receipt_token,
        },
        { status: 409 }
      );
    }

    // Prevent double-charging: if a Razorpay order already exists, check if captured before reusing
    if (order.razorpay_order_id) {
      const existingPayments = await fetchRazorpayOrderPayments(order.razorpay_order_id);
      const captured = existingPayments.find((p) => p.status === "captured");
      if (captured) {
        return NextResponse.json(
          {
            alreadyPaid: true,
            orderNumber: order.order_number,
            trackingToken: order.tracking_token,
            receiptToken: order.receipt_token,
            message: "Payment already captured at Razorpay. Verifying order.",
          },
          { status: 409 }
        );
      }

      const settings = await getBusinessSettings();
      return NextResponse.json({
        razorpayOrderId: order.razorpay_order_id,
        amountPaise: order.total_paise,
        currency: "INR",
        keyId: isRazorpayTestSimulation() ? "rzp_test_simulation" : getRazorpayKeyId(),
        mode: getRazorpayMode(),
        simulated: isRazorpayTestSimulation(),
        orderNumber: order.order_number,
        brandName: settings.brand_name || "VIRAT AATA",
        reused: true,
      });
    }

    const settings = await getBusinessSettings();
    const gwOrder = await createRazorpayGatewayOrder({
      amountPaise: order.total_paise,
      receipt: order.order_number,
      internalOrderId: order.id,
      customerPhone: order.customer_phone_snapshot,
    });

    await attachRazorpayOrderId({
      orderId: order.id,
      razorpayOrderId: gwOrder.razorpayOrderId,
      amountPaise: gwOrder.amountPaise,
      mode: gwOrder.mode,
      simulated: gwOrder.simulated,
    });

    metric("payments.razorpay_order_created", 1, {
      mode: gwOrder.mode,
      simulated: String(gwOrder.simulated),
    });

    return NextResponse.json({
      razorpayOrderId: gwOrder.razorpayOrderId,
      amountPaise: gwOrder.amountPaise,
      currency: gwOrder.currency,
      keyId: gwOrder.keyId,
      mode: gwOrder.mode,
      simulated: gwOrder.simulated,
      orderNumber: order.order_number,
      brandName: settings.brand_name || "VIRAT AATA",
      reused: false,
    });
  } catch (err) {
    console.error("Create Razorpay order error:", err);
    metric("payments.razorpay_order_created", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initialize Razorpay order." },
      { status: 500 }
    );
  } finally {
    metric("payments.razorpay_order_duration_ms", performance.now() - startedAt);
  }
}
