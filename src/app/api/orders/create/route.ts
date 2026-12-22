import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { createRazorpayPendingOrder } from "@/lib/data/commerce-repository";
import {
  checkRateLimit,
  getClientIdentifier,
  isHoneypotTriggered,
} from "@/lib/security/rate-limit";
import { razorpayOrderCreateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const ip = getClientIdentifier(request);
  const limit = checkRateLimit(`order_create:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    metric("orders.razorpay_init", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many checkout requests. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = razorpayOrderCreateSchema.safeParse(body);
    if (!parsed.success) {
      metric("orders.razorpay_init", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details." },
        { status: 400 }
      );
    }

    if (isHoneypotTriggered(parsed.data.websiteHoneypot)) {
      metric("orders.razorpay_init", 1, { outcome: "spam_blocked" });
      return NextResponse.json({ error: "Request rejected." }, { status: 400 });
    }

    const result = await createRazorpayPendingOrder({
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      alternatePhone: parsed.data.alternatePhone,
      customerEmail: parsed.data.customerEmail,
      address: parsed.data.address,
      preferredLanguage: parsed.data.preferredLanguage,
      idempotencyKey: parsed.data.idempotencyKey,
      items: parsed.data.items,
    });

    metric("orders.razorpay_init", 1, {
      outcome: result.reused ? "reused" : "created",
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Create pending order error:", err);
    metric("orders.razorpay_init", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create order." },
      { status: 400 }
    );
  } finally {
    metric("orders.razorpay_init_duration_ms", performance.now() - startedAt);
  }
}
