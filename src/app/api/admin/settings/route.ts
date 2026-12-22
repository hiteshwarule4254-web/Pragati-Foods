import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  getBusinessSettings,
  listComplianceAdmin,
  moderateReviewAdmin,
  updateBusinessSettingsAdmin,
  updateComplianceAdmin,
  updateEnquiryAdmin,
  updateWebsiteFaqOrStoryAdmin,
} from "@/lib/data/repository";
import type {
  BusinessSettings,
  ComplianceStatus,
  EnquiryStatus,
  Language,
  ReviewStatus,
} from "@/lib/data/types";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { detectForbiddenClaims } from "@/lib/utils/compliance-guard";

export async function GET() {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, compliance] = await Promise.all([
    getBusinessSettings(),
    listComplianceAdmin(),
  ]);
  return NextResponse.json({ settings, compliance });
}

export async function PATCH(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action:
        | "business_settings"
        | "website_content"
        | "compliance"
        | "moderate_review"
        | "update_enquiry";
      payload: Record<string, unknown>;
    };

    const currentSettings = await getBusinessSettings();

    if (body.action === "business_settings") {
      const p = body.payload as Partial<BusinessSettings>;
      const updated = await updateBusinessSettingsAdmin(p);
      metric("admin.settings_updated", 1, { outcome: "success" });
      return NextResponse.json({ ok: true, settings: updated });
    }

    if (body.action === "website_content") {
      const { lang, section, value } = body.payload as {
        lang: Language;
        section: "announcement_bar" | "story" | "faqs";
        value: unknown;
      };
      const violations = detectForbiddenClaims(
        { content: JSON.stringify(value) },
        currentSettings.feature_organic_certified
      );
      if (violations.length > 0) {
        return NextResponse.json(
          {
            error: `Compliance guard rejected unverified phrase "${violations[0].phrase}" while organic certification is disabled.`,
          },
          { status: 400 }
        );
      }
      await updateWebsiteFaqOrStoryAdmin(lang, section, value);
      metric("admin.content_updated", 1, { outcome: "success" });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "compliance") {
      const { id, status, owner_value, notes } = body.payload as {
        id: string;
        status: ComplianceStatus;
        owner_value: string;
        notes: string;
      };
      await updateComplianceAdmin(id, { status, owner_value, notes });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "moderate_review") {
      const { id, status, isVerifiedBuyer } = body.payload as {
        id: string;
        status: ReviewStatus;
        isVerifiedBuyer: boolean;
      };
      await moderateReviewAdmin(id, status, Boolean(isVerifiedBuyer));
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_enquiry") {
      const { id, status, adminNotes } = body.payload as {
        id: string;
        status: EnquiryStatus;
        adminNotes: string;
      };
      await updateEnquiryAdmin(id, status, String(adminNotes ?? ""));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("Admin settings PATCH error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 }
    );
  }
}
