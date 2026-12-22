import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { Language, WebsiteContentRevision } from "@/lib/data/types";
import { emitSyncEvent } from "@/lib/events/sync-bus";
import { recordActivityLog } from "@/lib/security/activity-log";
import { requireAdminPermission } from "@/lib/security/admin-auth";

export async function GET() {
  const { session, forbidden } = await requireAdminPermission("content:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  const state = getDemoState();
  return NextResponse.json({
    websiteContent: state.websiteContent,
    businessSettings: state.businessSettings,
    revisions: state.contentRevisions.slice(0, 20),
  });
}

export async function POST(request: Request) {
  const { session, forbidden } = await requireAdminPermission("content:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) return NextResponse.json({ error: "Forbidden for your role" }, { status: 403 });

  try {
    const body = (await request.json()) as {
      action?: "save_draft" | "publish" | "rollback";
      language?: Language;
      content?: Partial<WebsiteContentRevision["content"]>;
      settings?: WebsiteContentRevision["settings"];
      revisionId?: string;
      note?: string;
    };

    const state = getDemoState();
    const lang: Language =
      body.language && ["mr", "en", "hi"].includes(body.language) ? body.language : "en";

    if (body.action === "rollback" && body.revisionId) {
      const target = state.contentRevisions.find((r) => r.id === body.revisionId);
      if (!target) {
        return NextResponse.json({ error: "Revision not found" }, { status: 404 });
      }
      state.websiteContent[target.language] = structuredClone(target.content);
      state.businessSettings = { ...state.businessSettings, ...target.settings };
      target.status = "published";
      target.published_at = new Date().toISOString();
      persistDemoState(state);

      await recordActivityLog({
        actorEmail: session.email,
        actorRole: session.staffRole,
        action: "CMS_ROLLBACK",
        resourceType: "website_content",
        resourceId: target.id,
        details: `Rolled back ${target.language} storefront copy to ${target.created_at}`,
      });
      emitSyncEvent("settings");
      return NextResponse.json({ ok: true, rolledBackTo: target.id });
    }

    const mergedContent = {
      ...state.websiteContent[lang],
      ...(body.content || {}),
    };
    const now = new Date().toISOString();
    const isPublish = body.action !== "save_draft";

    const revision: WebsiteContentRevision = {
      id: crypto.randomUUID(),
      language: lang,
      status: isPublish ? "published" : "draft",
      content: structuredClone(mergedContent),
      settings: structuredClone(body.settings || {}),
      note: (body.note || (isPublish ? "Published update" : "Saved draft")).trim(),
      created_by: session.email,
      created_at: now,
      published_at: isPublish ? now : null,
    };

    state.contentRevisions.unshift(revision);
    if (state.contentRevisions.length > 30) {
      state.contentRevisions = state.contentRevisions.slice(0, 30);
    }

    if (isPublish) {
      state.websiteContent[lang] = mergedContent;
      if (body.settings) {
        state.businessSettings = { ...state.businessSettings, ...body.settings };
      }
      emitSyncEvent("settings");
    }
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.staffRole,
      action: isPublish ? "CMS_PUBLISHED" : "CMS_DRAFT_SAVED",
      resourceType: "website_content",
      resourceId: revision.id,
      details: `${lang.toUpperCase()}: ${revision.note}`,
    });

    return NextResponse.json({ ok: true, revision });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save content" },
      { status: 500 }
    );
  }
}
