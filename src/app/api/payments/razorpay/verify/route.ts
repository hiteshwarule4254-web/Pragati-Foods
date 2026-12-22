import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  confirmVerifiedRazorpayPayment,
  getOrderByIdInternal,
  markRazorpayAttemptState,
} from "@/lib/data/commerce-repository";
import {
  fetchRazorpayPayment,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay-server";
import { razorpayVerifyBodySchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const body = await request.json();
    const parsed = razorpayVerifyBodySchema.safeParse(body);
    if (!parsed.success) {
      metric("payments.razorpay_verify", 1, { outcome: "invalid_payload" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment verification fields" },
        { status: 400 }
      );
    }

    // 1. Always look up server-stored Razorpay Order ID (never trust client order ID)
    const order = await getOrderByIdInternal(parsed.data.internalOrderId);
    if (!order || !order.razorpay_order_id) {
      metric("payments.razorpay_verify", 1, { outcome: "order_missing" });
      return NextResponse.json(
        { error: "Internal order or Razorpay order not found." },
        { status: 404 }
      );
    }

    if (order.razorpay_order_id !== parsed.data.razorpay_order_id) {
      metric("payments.razorpay_verify", 1, { outcome: "order_id_mismatch" });
      return NextResponse.json(
        { error: "Razorpay order mismatch detected." },
        { status: 400 }
      );
    }

    // 2. Verify cryptographic HMAC-SHA256 signature using server Razorpay secret
    const sigOk = verifyRazorpayCheckoutSignature({
      serverRazorpayOrderId: order.razorpay_order_id,
      razorpayPaymentId: parsed.data.razorpay_payment_id,
      razorpaySignature: parsed.data.razorpay_signature,
    });

    if (!sigOk) {
      metric("payments.razorpay_verify", 1, { outcome: "invalid_signature" });
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    // 3. Fetch authoritative payment object directly from Razorpay API
    const gwPayment = await fetchRazorpayPayment(
      parsed.data.razorpay_payment_id,
      order.razorpay_order_id,
      order.total_paise
    );

    if (gwPayment.order_id !== order.razorpay_order_id) {
      metric("payments.razorpay_verify", 1, { outcome: "gw_order_mismatch" });
      return NextResponse.json(
        { error: "Payment does not belong to this Razorpay order." },
        { status: 400 }
      );
    }

    if (gwPayment.currency !== "INR" || gwPayment.amount !== order.total_paise) {
      metric("payments.razorpay_verify", 1, { outcome: "amount_mismatch" });
      return NextResponse.json(
        { error: "Captured payment amount or currency does not match order total." },
        { status: 400 }
      );
    }

    if (gwPayment.status === "authorized" && !gwPayment.captured) {
      await markRazorpayAttemptState({
        orderId: order.id,
        paymentStatus: "AUTHORIZED",
        razorpayPaymentId: gwPayment.id,
        actorType: "customer",
      });
      metric("payments.razorpay_verify", 1, { outcome: "authorized_pending" });
      return NextResponse.json({
        verified: false,
        status: "PENDING",
        orderNumber: order.order_number,
        trackingToken: order.tracking_token,
      });
    }

    if (gwPayment.status !== "captured" || !gwPayment.captured) {
      await markRazorpayAttemptState({
        orderId: order.id,
        paymentStatus: "FAILED",
        razorpayPaymentId: gwPayment.id,
        failureReason: gwPayment.error_description || "Payment not captured.",
        actorType: "customer",
      });
      metric("payments.razorpay_verify", 1, { outcome: "not_captured" });
      return NextResponse.json(
        {
          verified: false,
          status: "FAILED",
          error: gwPayment.error_description || "Payment was not captured.",
          orderNumber: order.order_number,
          trackingToken: order.tracking_token,
        },
        { status: 400 }
      );
    }

    // 4. Confirm order, commit inventory, create receipt, notify customer & owner
    const confirmed = await confirmVerifiedRazorpayPayment({
      orderId: order.id,
      razorpayOrderId: order.razorpay_order_id,
      razorpayPaymentId: gwPayment.id,
      amountPaise: gwPayment.amount,
      methodDetail: gwPayment.method,
      feePaise: gwPayment.fee,
      taxPaise: gwPayment.tax,
      actorType: "customer",
    });

    metric("payments.razorpay_verify", 1, {
      outcome: confirmed.alreadyProcessed ? "already_processed" : "captured_verified",
    });

    return NextResponse.json({
      verified: true,
      status: "PAID",
      orderNumber: confirmed.order.order_number,
      receiptNumber: confirmed.receipt.receipt_number,
      trackingToken: confirmed.order.tracking_token,
      receiptToken: confirmed.order.receipt_token,
    });
  } catch (err) {
    console.error("Verify Razorpay payment error:", err);
    metric("payments.razorpay_verify", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification error" },
      { status: 500 }
    );
  } finally {
    metric("payments.razorpay_verify_duration_ms", performance.now() - startedAt);
  }
}
