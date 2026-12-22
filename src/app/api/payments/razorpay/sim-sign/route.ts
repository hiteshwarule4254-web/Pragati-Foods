import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  isRazorpayTestSimulation,
  signSimulatedCheckoutPayload,
} from "@/lib/payments/razorpay-server";

const schema = z.object({
  razorpayOrderId: z.string().min(4),
  outcome: z.enum(["captured", "authorized", "failed"]),
});

export async function POST(request: NextRequest) {
  if (!isRazorpayTestSimulation()) {
    return NextResponse.json(
      { error: "Test simulation endpoint is disabled when live/test Razorpay keys are configured." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid simulation payload" }, { status: 400 });
    }

    const suffix = crypto.randomBytes(5).toString("hex");
    const paymentId =
      parsed.data.outcome === "failed"
        ? `pay_sim_fail_${suffix}`
        : parsed.data.outcome === "authorized"
          ? `pay_sim_auth_${suffix}`
          : `pay_sim_ok_${suffix}`;

    const signature = signSimulatedCheckoutPayload(parsed.data.razorpayOrderId, paymentId);

    return NextResponse.json({
      razorpay_order_id: parsed.data.razorpayOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });
  } catch {
    return NextResponse.json({ error: "Simulation failed" }, { status: 400 });
  }
}
