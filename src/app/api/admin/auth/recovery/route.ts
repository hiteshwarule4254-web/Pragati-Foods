import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import { listActivityLogs, recordActivityLog } from "@/lib/security/activity-log";
import { getAdminSession } from "@/lib/security/admin-auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const state = getDemoState();
  return NextResponse.json({
    twoFactorEnabled: state.twoFactorEnabled,
    activityLogs: listActivityLogs(80),
    portalRole: session.role === "owner" ? "SUPER_ADMIN" : "ADMIN",
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "request_reset" | "toggle_2fa";
      email?: string;
      enabled?: boolean;
    };

    if (body.action === "request_reset") {
      const email = String(body.email || "").trim();
      if (!email || !email.includes("@")) {
        return NextResponse.json({ error: "Please enter a valid admin email." }, { status: 400 });
      }
      await recordActivityLog({
        actorEmail: email,
        actorRole: "ADMIN",
        action: "PASSWORD_RESET_REQUESTED",
        resourceType: "admin_auth",
        details: "Password reset flow triggered (demo mode: no external email sent).",
      });
      return NextResponse.json({
        ok: true,
        message:
          "Demo Mode: Password reset instructions are simulated. Connect Supabase Auth + Resend for live email reset links.",
      });
    }

    if (body.action === "toggle_2fa") {
      const session = await getAdminSession();
      if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const state = getDemoState();
      state.twoFactorEnabled = Boolean(body.enabled);
      persistDemoState(state);
      await recordActivityLog({
        actorEmail: session.email,
        actorRole: session.role === "owner" ? "SUPER_ADMIN" : "ADMIN",
        action: state.twoFactorEnabled ? "2FA_ENABLED" : "2FA_DISABLED",
        resourceType: "admin_security",
        details: `Optional 2FA verification set to ${state.twoFactorEnabled ? "ON" : "OFF"}.`,
      });
      return NextResponse.json({ ok: true, twoFactorEnabled: state.twoFactorEnabled });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
