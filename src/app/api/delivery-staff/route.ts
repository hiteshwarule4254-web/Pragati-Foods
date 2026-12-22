import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  listAllOrdersDetailedAdmin,
  listDeliveryPersonnelAdmin,
  updateDeliveryStatusById,
} from "@/lib/data/commerce-repository";
import { emitSyncEvent } from "@/lib/events/sync-bus";
import { getAdminSession } from "@/lib/security/admin-auth";
import { deliveryStatusUpdateSchema } from "@/lib/security/validation";
import { getWorkerSession } from "@/lib/security/worker-auth";

function verifyStaffPasscode(passcode: string): boolean {
  const expected = process.env.DELIVERY_STAFF_PASSCODE || "demo-staff-2026";
  const a = Buffer.from(passcode || "");
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const requestedStaffCode = (request.nextUrl.searchParams.get("staffCode") || "")
    .trim()
    .toUpperCase();
  const passcode = request.headers.get("x-staff-passcode") || "";

  const [adminSession, workerSession] = await Promise.all([
    getAdminSession(),
    getWorkerSession(),
  ]);

  if (!adminSession && !workerSession && !verifyStaffPasscode(passcode)) {
    return NextResponse.json(
      { error: "Unauthorized delivery staff access." },
      { status: 401 }
    );
  }

  // Workers with an active individual session can NEVER query another worker's orders
  if (workerSession && !adminSession) {
    if (requestedStaffCode && requestedStaffCode !== workerSession.staffCode.toUpperCase()) {
      return NextResponse.json(
        { error: "Forbidden: You can only view your own assigned deliveries." },
        { status: 403 }
      );
    }
  }

  const effectiveStaffCode = workerSession && !adminSession
    ? workerSession.staffCode.toUpperCase()
    : requestedStaffCode;

  if (!adminSession && !effectiveStaffCode) {
    return NextResponse.json(
      { error: "Staff code is required to view assigned deliveries." },
      { status: 400 }
    );
  }

  const [personnel, orders] = await Promise.all([
    listDeliveryPersonnelAdmin(),
    listAllOrdersDetailedAdmin(),
  ]);

  const staff = effectiveStaffCode
    ? personnel.find((p) => p.staff_code.toUpperCase() === effectiveStaffCode && p.is_active)
    : null;

  if (effectiveStaffCode && !staff) {
    return NextResponse.json({ error: "Staff code not found or inactive." }, { status: 404 });
  }

  // Strictly minimal payload — NO profit, NO revenue totals, NO Razorpay keys, NO manufacturing cost
  const assigned = orders
    .filter((o) => {
      if (staff) return o.assigned_personnel_id === staff.id;
      return Boolean(o.assigned_personnel_id);
    })
    .filter((o) => !["cancelled", "CANCELLED"].includes(o.order_status))
    .map((o) => {
      const isPaid = ["PAID", "paid_upi_verified", "paid_cod", "paid_pickup"].includes(
        o.payment_status
      );
      return {
        orderId: o.id,
        orderNumber: o.order_number,
        customerName: o.customer_name_snapshot,
        customerPhone: o.customer_phone_snapshot,
        addressLine: o.address_line,
        villageOrTown: o.village_or_town_snapshot,
        taluka: o.taluka_snapshot,
        district: o.district_snapshot,
        pincode: o.pincode_snapshot,
        customerNotes: o.customer_notes,
        deliveryStatus: o.delivery?.delivery_status || "Ready for Delivery",
        scheduledDate: o.delivery?.scheduled_date || o.expected_delivery_date || null,
        deliveredAt: o.delivery?.delivered_at || null,
        failureReason: o.delivery?.failure_reason || "",
        confirmationNote: o.delivery?.confirmation_note || "",
        paymentMethod: o.payment_method,
        paymentCollected: isPaid,
        collectAmountPaise: isPaid ? 0 : o.total_paise,
        itemsSummary: (o.items ?? [])
          .map((i) => `${i.product_name_snapshot} (${i.pack_label_snapshot}) × ${i.quantity}`)
          .join(", "),
        itemCount: (o.items ?? []).reduce((sum, i) => sum + i.quantity, 0),
      };
    });

  return NextResponse.json({
    staff: staff
      ? {
          id: staff.id,
          fullName: staff.full_name,
          staffCode: staff.staff_code,
          email: staff.email || "",
          vehicleLabel: staff.vehicle_label,
        }
      : null,
    orders: assigned,
  });
}

export async function PATCH(request: NextRequest) {
  const passcode = request.headers.get("x-staff-passcode") || "";
  const [adminSession, workerSession] = await Promise.all([
    getAdminSession(),
    getWorkerSession(),
  ]);

  if (!adminSession && !workerSession && !verifyStaffPasscode(passcode)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      orderId?: string;
      staffCode?: string;
    } & Record<string, unknown>;

    if (!body.orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    if (!adminSession) {
      const workerCode = workerSession
        ? workerSession.staffCode.toUpperCase()
        : String(body.staffCode || "").trim().toUpperCase();

      if (!workerCode) {
        return NextResponse.json(
          { error: "Staff code is required for delivery updates." },
          { status: 400 }
        );
      }

      const [personnel, orders] = await Promise.all([
        listDeliveryPersonnelAdmin(),
        listAllOrdersDetailedAdmin(),
      ]);
      const staff = personnel.find(
        (p) => p.staff_code.toUpperCase() === workerCode && p.is_active
      );
      const targetOrder = orders.find((o) => o.id === body.orderId);
      if (!staff || !targetOrder || targetOrder.assigned_personnel_id !== staff.id) {
        return NextResponse.json(
          { error: "You can only update orders assigned to your own account." },
          { status: 403 }
        );
      }
    }

    const parsed = deliveryStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update" },
        { status: 400 }
      );
    }

    const actorLabel = adminSession
      ? `Admin: ${adminSession.email}`
      : workerSession
      ? `Delivery Staff: ${workerSession.fullName} (${workerSession.staffCode})`
      : "Delivery Staff";

    await updateDeliveryStatusById({
      orderId: body.orderId,
      deliveryStatus: parsed.data.deliveryStatus,
      failureReason: parsed.data.failureReason,
      confirmationNote: parsed.data.confirmationNote,
      deliveryNotes: parsed.data.deliveryNotes,
      scheduledDate: parsed.data.scheduledDate,
      actorType: adminSession ? "admin" : "delivery_staff",
    });

    emitSyncEvent("deliveries", body.orderId);
    emitSyncEvent("orders", body.orderId);

    return NextResponse.json({
      ok: true,
      orderNumber: body.orderId,
      deliveryStatus: parsed.data.deliveryStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
