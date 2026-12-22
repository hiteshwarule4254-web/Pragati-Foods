import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  listOrdersAdmin,
  updateOrderAdmin,
} from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { orderAdminUpdateSchema } from "@/lib/security/validation";
import { sanitizeCsvCell } from "@/lib/utils/format";

export async function GET(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const orders = await listOrdersAdmin();
    if (request.nextUrl.searchParams.get("format") === "csv") {
      const headers = [
        "Order Number",
        "Date",
        "Customer Name",
        "Phone",
        "District",
        "Taluka",
        "Village / Town",
        "PIN Code",
        "Customer Type",
        "Order Status",
        "Payment Method",
        "Payment Status",
        "Subtotal (INR)",
        "Delivery Fee (INR)",
        "Total (INR)",
        "Items Summary",
      ];

      const rows = orders.map((o) => [
        o.order_number,
        o.created_at,
        o.customer_name_snapshot,
        o.customer_phone_snapshot,
        o.district_snapshot,
        o.taluka_snapshot,
        o.village_or_town_snapshot,
        o.pincode_snapshot,
        o.customer_type,
        o.order_status,
        o.payment_method,
        o.payment_status,
        (o.subtotal_paise / 100).toFixed(2),
        (o.delivery_fee_paise / 100).toFixed(2),
        (o.total_paise / 100).toFixed(2),
        (o.items ?? [])
          .map((i) => `${i.product_name_snapshot} (${i.pack_label_snapshot}) x${i.quantity}`)
          .join(" | "),
      ]);

      const csv = [
        headers.map(sanitizeCsvCell).join(","),
        ...rows.map((r) => r.map(sanitizeCsvCell).join(",")),
      ].join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="orders-export-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("Admin orders GET error:", err);
    return NextResponse.json({ error: "Failed to load orders" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  let session;
  try {
    session = await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = orderAdminUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    await updateOrderAdmin({
      orderId: parsed.data.orderId,
      adminUserId: session.userId,
      orderStatus: parsed.data.orderStatus,
      paymentStatus: parsed.data.paymentStatus,
      adminNotes: parsed.data.adminNotes,
      paymentReferenceCode: parsed.data.paymentReferenceCode,
    });

    metric("admin.order_updated", 1, {
      status: parsed.data.orderStatus || "unchanged",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin orders PATCH error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 400 }
    );
  }
}
