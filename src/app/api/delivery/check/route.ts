import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { checkDeliveryPincode } from "@/lib/data/repository";
import { pincodeSchema } from "@/lib/security/validation";

async function handleCheck(rawPin: string) {
  const startedAt = performance.now();
  const parsed = pincodeSchema.safeParse(rawPin);
  if (!parsed.success) {
    metric("delivery.checked", 1, { outcome: "invalid_pincode" });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid 6-digit PIN code" },
      { status: 400 }
    );
  }

  try {
    const result = await checkDeliveryPincode(parsed.data);
    metric("delivery.checked", 1, { outcome: result.state });
    return NextResponse.json(result);
  } catch (err) {
    console.error("Delivery check error:", err);
    metric("delivery.checked", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Unable to verify delivery availability right now." },
      { status: 500 }
    );
  } finally {
    metric("delivery.duration_ms", performance.now() - startedAt);
  }
}

export async function GET(request: NextRequest) {
  const pin = request.nextUrl.searchParams.get("pincode") || "";
  return handleCheck(pin);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { pincode?: string };
    return handleCheck(String(body.pincode ?? ""));
  } catch {
    return NextResponse.json({ error: "Invalid request JSON" }, { status: 400 });
  }
}
