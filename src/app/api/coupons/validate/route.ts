import { NextResponse } from "next/server";
import { getDemoState } from "@/lib/data/demo-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      code?: string;
      subtotalPaise?: number;
      deliveryFeePaise?: number;
      customerPhone?: string;
      productIds?: string[];
    };

    const code = String(body.code || "").trim().toUpperCase();
    const subtotalPaise = Math.max(0, Math.round(Number(body.subtotalPaise || 0)));
    const deliveryFeePaise = Math.max(0, Math.round(Number(body.deliveryFeePaise || 0)));

    if (!code) {
      return NextResponse.json({ valid: false, error: "Enter a coupon code." }, { status: 400 });
    }

    const state = getDemoState();
    const coupon = state.coupons.find((c) => c.code === code && c.is_active);
    if (!coupon) {
      return NextResponse.json(
        { valid: false, error: "Invalid or inactive coupon code." },
        { status: 404 }
      );
    }

    if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ valid: false, error: "This coupon has expired." }, { status: 400 });
    }

    if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
      return NextResponse.json(
        { valid: false, error: "Coupon usage limit reached." },
        { status: 400 }
      );
    }

    if (subtotalPaise < coupon.min_order_paise) {
      return NextResponse.json(
        {
          valid: false,
          error: `Minimum order of INR ${(coupon.min_order_paise / 100).toFixed(0)} required.`,
        },
        { status: 400 }
      );
    }

    if (coupon.first_order_only && body.customerPhone) {
      const hasPrior = state.orders.some(
        (o) =>
          o.customer_phone_snapshot === body.customerPhone &&
          !["cancelled", "CANCELLED"].includes(o.order_status)
      );
      if (hasPrior) {
        return NextResponse.json(
          { valid: false, error: "This coupon is valid on first orders only." },
          { status: 400 }
        );
      }
    }

    if (coupon.product_id && Array.isArray(body.productIds)) {
      if (!body.productIds.includes(coupon.product_id)) {
        return NextResponse.json(
          { valid: false, error: "Coupon does not apply to items currently in your bag." },
          { status: 400 }
        );
      }
    }

    let discountPaise = 0;
    if (coupon.discount_type === "percentage") {
      discountPaise = Math.round((subtotalPaise * coupon.discount_value) / 100);
      if (coupon.max_discount_paise !== null) {
        discountPaise = Math.min(discountPaise, coupon.max_discount_paise);
      }
    } else if (coupon.discount_type === "fixed") {
      discountPaise = Math.min(subtotalPaise, coupon.discount_value * 100);
    } else if (coupon.discount_type === "free_delivery") {
      discountPaise = deliveryFeePaise;
    }

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      title: coupon.title,
      discountType: coupon.discount_type,
      discountPaise,
    });
  } catch (err) {
    return NextResponse.json(
      { valid: false, error: err instanceof Error ? err.message : "Validation error" },
      { status: 500 }
    );
  }
}
