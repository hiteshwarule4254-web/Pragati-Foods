import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { ReviewStatus } from "@/lib/data/types";
import { emitSyncEvent } from "@/lib/events/sync-bus";
import { recordActivityLog } from "@/lib/security/activity-log";
import { requireAdminPermission } from "@/lib/security/admin-auth";

export async function GET() {
  const { session, forbidden } = await requireAdminPermission("reviews:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  const state = getDemoState();
  return NextResponse.json({ reviews: state.reviews });
}

export async function PATCH(request: Request) {
  const { session, forbidden } = await requireAdminPermission("reviews:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: ReviewStatus;
      admin_reply?: string;
      is_spam?: boolean;
    };
    const state = getDemoState();
    const review = state.reviews.find((r) => r.id === body.id);
    if (!review) return NextResponse.json({ error: "Review not found" }, { status: 404 });

    if (body.status && ["pending", "approved", "rejected"].includes(body.status)) {
      review.status = body.status;
    }
    if (typeof body.admin_reply === "string") review.admin_reply = body.admin_reply.trim();
    if (typeof body.is_spam === "boolean") {
      review.is_spam = body.is_spam;
      if (body.is_spam) review.status = "rejected";
    }
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.staffRole,
      action: "REVIEW_MODERATED",
      resourceType: "customer_reviews",
      resourceId: review.id,
      details: `${review.reviewer_name} -> ${review.status}`,
    });

    emitSyncEvent("settings");
    return NextResponse.json({ ok: true, review });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update review" },
      { status: 500 }
    );
  }
}
