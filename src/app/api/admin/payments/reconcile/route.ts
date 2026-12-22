import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { reconcileOrderFromRazorpay } from "@/lib/data/commerce-repository";
import { requireAdminSession } from "@/lib/security/admin-auth";

const schema = z.object({ orderId: z.string().min(1) });

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    const res = await reconcileOrderFromRazorpay(parsed.data.orderId);
    metric("admin.payment_reconciled", 1, { reconciled: String(res.reconciled) });
    return NextResponse.json(res);
  } catch (err) {
    console.error("Reconcile error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reconciliation failed" },
      { status: 500 }
    );
  }
}
