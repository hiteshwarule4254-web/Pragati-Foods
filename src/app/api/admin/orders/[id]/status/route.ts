import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { updateAdminOrderStatusWorkflow } from "@/lib/data/commerce-repository";
import type { OrderStatus } from "@/lib/data/types";
import { requireAdminSession } from "@/lib/security/admin-auth";

const patchSchema = z.object({
  orderStatus: z.string().min(2),
  note: z.string().max(600).optional(),
  expectedDeliveryDate: z.string().max(40).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let session;
  try {
    session = await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status update" }, { status: 400 });
    }

    await updateAdminOrderStatusWorkflow({
      orderId: id,
      newStatus: parsed.data.orderStatus as OrderStatus,
      adminUserId: session.userId,
      note: parsed.data.note,
      expectedDeliveryDate: parsed.data.expectedDeliveryDate,
    });

    metric("admin.order_status_updated", 1, { status: parsed.data.orderStatus });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin order status PATCH error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Status update failed" },
      { status: 400 }
    );
  }
}
