import { NextResponse, type NextRequest } from "next/server";
import { isDemoModeActive, isSupabaseConfigured } from "@/lib/data/supabase";
import {
  DEMO_ADMIN_COOKIE,
  signDemoSessionToken,
  verifyDemoPasscode,
} from "@/lib/security/admin-auth";
import { checkRateLimit, getClientIdentifier } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  if (isSupabaseConfigured() || !isDemoModeActive()) {
    return NextResponse.json(
      { error: "Demo login is disabled when Supabase Auth is active." },
      { status: 403 }
    );
  }

  const clientIp = getClientIdentifier(request);
  const limit = checkRateLimit(`demo-login:${clientIp}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const { passcode } = (await request.json()) as { passcode?: string };
    if (!passcode || !verifyDemoPasscode(String(passcode))) {
      return NextResponse.json({ error: "Invalid demo passcode." }, { status: 401 });
    }

    const token = signDemoSessionToken({
      email: "demo-admin@local.test",
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    const res = NextResponse.json({ ok: true });
    res.cookies.set(DEMO_ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 12 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_ADMIN_COOKIE);
  return res;
}
