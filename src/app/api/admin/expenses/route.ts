import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { BusinessExpenseRecord } from "@/lib/data/types";
import { recordActivityLog } from "@/lib/security/activity-log";
import { requireAdminPermission } from "@/lib/security/admin-auth";

const expenseSchema = z.object({
  expense_date: z.string().min(8),
  category: z.enum(["delivery", "packaging", "gateway", "raw_material", "utilities", "other"]),
  description: z.string().trim().min(2).max(200),
  amount_rupees: z.number().positive(),
});

export async function GET() {
  const { session, forbidden } = await requireAdminPermission("expenses:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  return NextResponse.json({ expenses: getDemoState().expenses });
}

export async function POST(request: Request) {
  const { session, forbidden } = await requireAdminPermission("expenses:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  try {
    const parsed = expenseSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense entry" },
        { status: 400 }
      );
    }

    const record: BusinessExpenseRecord = {
      id: crypto.randomUUID(),
      expense_date: parsed.data.expense_date,
      category: parsed.data.category,
      description: parsed.data.description,
      amount_paise: Math.round(parsed.data.amount_rupees * 100),
      recorded_by: session.email,
      created_at: new Date().toISOString(),
    };

    const state = getDemoState();
    state.expenses.unshift(record);
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.staffRole,
      action: "EXPENSE_RECORDED",
      resourceType: "business_expenses",
      resourceId: record.id,
      details: `${record.category}: INR ${(record.amount_paise / 100).toFixed(2)}`,
    });

    return NextResponse.json({ ok: true, expense: record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save expense" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { session, forbidden } = await requireAdminPermission("expenses:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const state = getDemoState();
  state.expenses = state.expenses.filter((e) => e.id !== id);
  persistDemoState(state);
  return NextResponse.json({ ok: true });
}
