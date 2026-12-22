import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { updateDeliveryStatusById } from "@/lib/data/commerce-repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { deliveryStatusUpdateSchema } from "@/lib/security/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = deliveryStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid delivery status" },
        { status: 400 }
      );
    }

    await updateDeliveryStatusById({
      orderId: id,
      deliveryStatus: parsed.data.deliveryStatus,
      failureReason: parsed.data.failureReason,
      confirmationNote: parsed.data.confirmationNote,
      deliveryNotes: parsed.data.deliveryNotes,
      scheduledDate: parsed.data.scheduledDate,
      actorType: "admin",
    });

    metric("admin.delivery_status_updated", 1, { status: parsed.data.deliveryStatus });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin delivery status PATCH error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delivery update failed" },
      { status: 400 }
    );
  }
}
