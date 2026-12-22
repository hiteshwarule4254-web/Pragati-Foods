import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { processRazorpayWebhookEvent } from "@/lib/data/commerce-repository";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay-server";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    // Preserve exact raw body string before parsing JSON
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    const eventId =
      request.headers.get("x-razorpay-event-id") ||
      `evt_${Buffer.from(rawBody.slice(0, 64)).toString("hex")}`;

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      metric("webhooks.razorpay", 1, { outcome: "invalid_signature" });
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    const payload = JSON.parse(rawBody) as { event?: string };
    const eventType = String(payload.event || "unknown");

    const result = await processRazorpayWebhookEvent({
      eventId,
      eventType,
      payload,
    });

    metric("webhooks.razorpay", 1, {
      event: eventType,
      outcome: result.deduplicated ? "deduplicated" : result.action,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    metric("webhooks.razorpay", 1, { outcome: "error" });
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  } finally {
    metric("webhooks.razorpay_duration_ms", performance.now() - startedAt);
  }
}
