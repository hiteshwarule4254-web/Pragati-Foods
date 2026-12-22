import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  assignOrderToDeliveryStaffAdmin,
  createDeliveryExpenseAdmin,
  createDeliveryPersonnelAdmin,
  listDeliveryExpensesAdmin,
  listDeliveryPersonnelAdmin,
} from "@/lib/data/commerce-repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import {
  deliveryAssignSchema,
  deliveryExpenseSchema,
  deliveryPersonnelSchema,
} from "@/lib/security/validation";

export async function GET() {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [personnel, expenses] = await Promise.all([
    listDeliveryPersonnelAdmin(),
    listDeliveryExpensesAdmin(),
  ]);
  return NextResponse.json({ personnel, expenses });
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: "assign_order" | "create_personnel" | "create_expense";
      data?: unknown;
    };

    if (body.action === "create_personnel") {
      const parsed = deliveryPersonnelSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid personnel data" },
          { status: 400 }
        );
      }
      const staff = await createDeliveryPersonnelAdmin(parsed.data);
      return NextResponse.json({ ok: true, personnel: staff }, { status: 201 });
    }

    if (body.action === "create_expense") {
      const parsed = deliveryExpenseSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid expense data" },
          { status: 400 }
        );
      }
      const expense = await createDeliveryExpenseAdmin(parsed.data);
      return NextResponse.json({ ok: true, expense }, { status: 201 });
    }

    // Default: assign order to internal delivery person
    const parsed = deliveryAssignSchema.safeParse(body.data ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid delivery assignment" },
        { status: 400 }
      );
    }

    await assignOrderToDeliveryStaffAdmin(parsed.data);
    metric("admin.delivery_assigned", 1, { outcome: "success" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin delivery assign POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delivery action failed" },
      { status: 400 }
    );
  }
}
