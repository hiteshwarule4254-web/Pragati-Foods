import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { InventoryBatchItem, InventoryItemType } from "@/lib/data/types";
import { emitSyncEvent } from "@/lib/events/sync-bus";
import { recordActivityLog } from "@/lib/security/activity-log";
import { getAdminSession } from "@/lib/security/admin-auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const state = getDemoState();
  return NextResponse.json({
    batches: state.inventoryBatches,
    movements: state.inventoryMovements.slice(0, 80),
  });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as Partial<InventoryBatchItem>;
    const validTypes: InventoryItemType[] = ["raw_material", "finished_product", "packaging"];
    const itemType: InventoryItemType = validTypes.includes(body.item_type as InventoryItemType)
      ? (body.item_type as InventoryItemType)
      : "raw_material";

    if (!body.name || !body.batch_number) {
      return NextResponse.json(
        { error: "Item name and batch number are required." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const item: InventoryBatchItem = {
      id: crypto.randomUUID(),
      item_type: itemType,
      name: body.name.trim(),
      sku_or_code: (body.sku_or_code || `BATCH-${Date.now().toString().slice(-4)}`).trim(),
      batch_number: body.batch_number.trim(),
      product_id: body.product_id || null,
      variant_id: body.variant_id || null,
      unit: (body.unit || "kg").trim(),
      quantity_available: Math.max(0, Number(body.quantity_available ?? 0)),
      reorder_level: Math.max(0, Number(body.reorder_level ?? 10)),
      unit_cost_paise: Math.max(0, Math.round(Number(body.unit_cost_paise ?? 0))),
      manufactured_date: body.manufactured_date || null,
      expiry_date: body.expiry_date || null,
      notes: (body.notes || "").trim(),
      created_at: now,
      updated_at: now,
    };

    const state = getDemoState();
    state.inventoryBatches.unshift(item);
    state.inventoryMovements.unshift({
      id: crypto.randomUUID(),
      batch_id: item.id,
      item_name: item.name,
      sku_or_code: item.sku_or_code,
      delta: item.quantity_available,
      reason: `Batch created (${item.batch_number})`,
      actor: session.email,
      created_at: now,
    });
    persistDemoState(state);
    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.role === "owner" ? "SUPER_ADMIN" : "ADMIN",
      action: "INVENTORY_BATCH_CREATED",
      resourceType: "inventory_batches",
      resourceId: item.id,
      details: `${item.name} (${item.batch_number}): ${item.quantity_available} ${item.unit}`,
    });

    emitSyncEvent("inventory", item.id);
    return NextResponse.json({ ok: true, batch: item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save batch" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      id?: string;
      delta?: number;
      reason?: string;
    };
    if (!body.id || typeof body.delta !== "number") {
      return NextResponse.json({ error: "Batch id and numeric delta required." }, { status: 400 });
    }

    const state = getDemoState();
    const batch = state.inventoryBatches.find((b) => b.id === body.id);
    if (!batch) {
      return NextResponse.json({ error: "Batch not found." }, { status: 404 });
    }

    const nextQty = Math.max(0, Number((batch.quantity_available + body.delta).toFixed(2)));
    const actualDelta = Number((nextQty - batch.quantity_available).toFixed(2));
    batch.quantity_available = nextQty;
    batch.updated_at = new Date().toISOString();

    state.inventoryMovements.unshift({
      id: crypto.randomUUID(),
      batch_id: batch.id,
      item_name: batch.name,
      sku_or_code: batch.sku_or_code,
      delta: actualDelta,
      reason: (body.reason || "Manual stock adjustment").trim(),
      actor: session.email,
      created_at: batch.updated_at,
    });
    persistDemoState(state);
    emitSyncEvent("inventory", batch.id);

    return NextResponse.json({ ok: true, batch });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Adjustment failed" },
      { status: 500 }
    );
  }
}
