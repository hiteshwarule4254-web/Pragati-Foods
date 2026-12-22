import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { createOrderEnquiry } from "@/lib/data/repository";
import {
  checkRateLimit,
  getClientIdentifier,
  isHoneypotTriggered,
} from "@/lib/security/rate-limit";
import { orderCreateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const clientIp = getClientIdentifier(request);
  const limit = checkRateLimit(`orders:${clientIp}`, 12, 60_000);
  if (!limit.allowed) {
    metric("orders.created", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many order requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      metric("orders.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please check your order details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    if (isHoneypotTriggered(parsed.data.websiteHoneypot)) {
      metric("orders.created", 1, { outcome: "spam_blocked" });
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }

    const result = await createOrderEnquiry({
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      district: parsed.data.district,
      taluka: parsed.data.taluka,
      villageOrTown: parsed.data.villageOrTown,
      pincode: parsed.data.pincode,
      addressLine: parsed.data.addressLine,
      customerType: parsed.data.customerType,
      preferredLanguage: parsed.data.preferredLanguage,
      orderChannel: parsed.data.orderChannel,
      paymentMethod: parsed.data.paymentMethod,
      customerNotes: parsed.data.customerNotes,
      items: parsed.data.items,
    });

    metric("orders.created", 1, {
      outcome: "success",
      channel: parsed.data.orderChannel,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Order enquiry creation error:", err);
    metric("orders.created", 1, { outcome: "error" });
    const message =
      err instanceof Error ? err.message : "Could not record order enquiry.";
    return NextResponse.json({ error: message }, { status: 400 });
  } finally {
    metric("orders.duration_ms", performance.now() - startedAt);
  }
}
