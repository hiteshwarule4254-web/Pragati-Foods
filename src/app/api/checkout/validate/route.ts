import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { validateCheckoutCart } from "@/lib/data/commerce-repository";
import { checkoutValidateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await request.json();
    const parsed = checkoutValidateSchema.safeParse(body);
    if (!parsed.success) {
      metric("checkout.validated", 1, { outcome: "invalid_input" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout fields" },
        { status: 400 }
      );
    }

    const res = await validateCheckoutCart(parsed.data);
    metric("checkout.validated", 1, { outcome: res.valid ? "valid" : "blocked" });
    return NextResponse.json(res, { status: res.valid ? 200 : 400 });
  } catch (err) {
    console.error("Checkout validate error:", err);
    metric("checkout.validated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Unable to validate checkout details." },
      { status: 500 }
    );
  } finally {
    metric("checkout.validate_duration_ms", performance.now() - startedAt);
  }
}
