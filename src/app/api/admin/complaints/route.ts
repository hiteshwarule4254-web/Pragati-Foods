import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { ComplaintStatus } from "@/lib/data/types";
import { emitSyncEvent } from "@/lib/events/sync-bus";
import { recordActivityLog } from "@/lib/security/activity-log";
import { getAdminSession } from "@/lib/security/admin-auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ complaints: getDemoState().complaints });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: ComplaintStatus;
      adminResolutionNote?: string;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Missing complaint id" }, { status: 400 });
    }
    const allowed: ComplaintStatus[] = ["open", "in_progress", "resolved", "closed"];
    const state = getDemoState();
    const item = state.complaints.find((c) => c.id === body.id);
    if (!item) return NextResponse.json({ error: "Complaint not found" }, { status: 404 });

    if (body.status && allowed.includes(body.status)) {
      item.status = body.status;
    }
    if (typeof body.adminResolutionNote === "string") {
      item.admin_resolution_note = body.adminResolutionNote.trim();
    }
    item.updated_at = new Date().toISOString();
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.role === "owner" ? "SUPER_ADMIN" : "ADMIN",
      action: "COMPLAINT_UPDATED",
      resourceType: "customer_complaints",
      resourceId: item.id,
      details: `${item.ticket_number} -> ${item.status}`,
    });

    emitSyncEvent("complaints", item.id);
    return NextResponse.json({ ok: true, complaint: item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
