import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { listAllOrdersDetailedAdmin } from "@/lib/data/commerce-repository";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import {
  CUSTOMER_SESSION_COOKIE,
  getCustomerSession,
  signCustomerSessionToken,
} from "@/lib/security/customer-auth";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) {
    return NextResponse.json({ signedIn: false, profile: null, orders: [] });
  }

  const state = getDemoState();
  const profile = state.customerProfiles.find((p) => p.phone === session.phone) || {
    id: "",
    phone: session.phone,
    full_name: session.fullName,
    email: session.email,
    default_address: null,
    created_at: "",
    updated_at: "",
  };

  const allOrders = await listAllOrdersDetailedAdmin();
  const orders = allOrders
    .filter((o) => o.customer_phone_snapshot === session.phone)
    .map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      createdAt: o.created_at,
      orderStatus: o.order_status,
      paymentStatus: o.payment_status,
      deliveryStatus: o.delivery?.delivery_status || "Awaiting Preparation",
      grandTotalPaise: o.total_paise,
      villageOrTown: o.village_or_town_snapshot,
      pincode: o.pincode_snapshot,
      items: (o.items ?? []).map((i) => ({
        name: i.product_name_snapshot,
        pack: i.pack_label_snapshot,
        qty: i.quantity,
      })),
      hasReceipt: Boolean(o.receipt && o.receipt_token),
      receiptToken: o.receipt && o.receipt_token ? o.receipt_token : null,
      trackingUrl: `/track-order?order=${encodeURIComponent(o.order_number)}&phone=${encodeURIComponent(session.phone)}`,
    }));

  return NextResponse.json({ signedIn: true, profile, orders });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "signin" | "save_profile" | "signout";
      phone?: string;
      fullName?: string;
      email?: string;
      defaultAddress?: Record<string, string>;
    };

    if (body.action === "signout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(CUSTOMER_SESSION_COOKIE);
      return res;
    }

    const phone = String(body.phone || "").replace(/\D/g, "").slice(-10);
    if (phone.length !== 10) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    const state = getDemoState();
    let profile = state.customerProfiles.find((p) => p.phone === phone);
    const now = new Date().toISOString();

    if (!profile) {
      profile = {
        id: crypto.randomUUID(),
        phone,
        full_name: String(body.fullName || "Customer").trim(),
        email: String(body.email || "").trim(),
        default_address: body.defaultAddress || null,
        created_at: now,
        updated_at: now,
      };
      state.customerProfiles.push(profile);
    } else {
      if (body.fullName?.trim()) profile.full_name = body.fullName.trim();
      if (typeof body.email === "string") profile.email = body.email.trim();
      if (body.defaultAddress) profile.default_address = body.defaultAddress;
      profile.updated_at = now;
    }
    persistDemoState(state);

    const token = signCustomerSessionToken({
      phone: profile.phone,
      fullName: profile.full_name,
      email: profile.email,
      role: "CUSTOMER",
    });

    const response = NextResponse.json({ ok: true, profile });
    response.cookies.set(CUSTOMER_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Profile error" },
      { status: 500 }
    );
  }
}
