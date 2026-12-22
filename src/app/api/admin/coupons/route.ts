import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { CouponRecord } from "@/lib/data/types";
import { recordActivityLog } from "@/lib/security/activity-log";
import { requireAdminPermission } from "@/lib/security/admin-auth";

const couponSchema = z.object({
  code: z.string().trim().min(3).max(32),
  title: z.string().trim().min(2).max(100),
  discount_type: z.enum(["percentage", "fixed", "free_delivery"]),
  discount_value: z.number().min(0),
  min_order_paise: z.number().min(0).default(0),
  max_discount_paise: z.number().nullable().optional(),
  first_order_only: z.boolean().default(false),
  product_id: z.string().nullable().optional(),
  usage_limit: z.number().int().positive().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export async function GET() {
  const { session, forbidden } = await requireAdminPermission("coupons:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  return NextResponse.json({ coupons: getDemoState().coupons });
}

export async function POST(request: Request) {
  const { session, forbidden } = await requireAdminPermission("coupons:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  try {
    const parsed = couponSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon input" },
        { status: 400 }
      );
    }

    const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (code.length < 3) {
      return NextResponse.json({ error: "Invalid coupon code characters." }, { status: 400 });
    }

    const state = getDemoState();
    if (state.coupons.some((c) => c.code === code)) {
      return NextResponse.json({ error: `Coupon ${code} already exists.` }, { status: 409 });
    }

    const coupon: CouponRecord = {
      id: crypto.randomUUID(),
      code,
      title: parsed.data.title,
      discount_type: parsed.data.discount_type,
      discount_value: Math.round(parsed.data.discount_value),
      min_order_paise: Math.round(parsed.data.min_order_paise),
      max_discount_paise: parsed.data.max_discount_paise ?? null,
      first_order_only: parsed.data.first_order_only,
      product_id: parsed.data.product_id || null,
      usage_limit: parsed.data.usage_limit ?? null,
      used_count: 0,
      starts_at: new Date().toISOString(),
      expires_at: parsed.data.expires_at || null,
      is_active: parsed.data.is_active,
      created_at: new Date().toISOString(),
    };

    state.coupons.unshift(coupon);
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.staffRole,
      action: "COUPON_CREATED",
      resourceType: "coupons",
      resourceId: coupon.id,
      details: `${coupon.code} (${coupon.discount_type})`,
    });

    return NextResponse.json({ ok: true, coupon }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create coupon" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { session, forbidden } = await requireAdminPermission("coupons:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  const body = (await request.json()) as { id?: string; is_active?: boolean };
  const state = getDemoState();
  const coupon = state.coupons.find((c) => c.id === body.id);
  if (!coupon) return NextResponse.json({ error: "Coupon not found" }, { status: 404 });

  if (typeof body.is_active === "boolean") coupon.is_active = body.is_active;
  persistDemoState(state);
  return NextResponse.json({ ok: true, coupon });
}

export async function DELETE(request: Request) {
  const { session, forbidden } = await requireAdminPermission("coupons:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const state = getDemoState();
  state.coupons = state.coupons.filter((c) => c.id !== id);
  persistDemoState(state);
  return NextResponse.json({ ok: true });
}
