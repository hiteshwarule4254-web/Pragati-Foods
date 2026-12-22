import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { processAdminRefund } from "@/lib/data/commerce-repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { refundCreateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  let session;
  try {
    session = await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = refundCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid refund request" },
        { status: 400 }
      );
    }

    const refund = await processAdminRefund({
      orderId: parsed.data.orderId,
      amountPaise: parsed.data.amountPaise,
      reason: parsed.data.reason,
      restoreInventory: parsed.data.restoreInventory,
      adminUserId: session.userId,
    });

    metric("admin.refund_created", 1, { status: refund.status });
    return NextResponse.json({ ok: true, refund }, { status: 201 });
  } catch (err) {
    console.error("Refund create error:", err);
    metric("admin.refund_created", 1, { status: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Refund processing failed" },
      { status: 400 }
    );
  }
}
