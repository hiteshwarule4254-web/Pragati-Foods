import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit, getClientIdentifier } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  const ip = getClientIdentifier(request);
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = String(body.email || "").trim().toLowerCase();

  const ipLimit = checkRateLimit(`admin-login-ip:${ip}`, 10, 5 * 60_000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        allowed: false,
        error: "Too many login attempts from this network. Please wait 5 minutes.",
      },
      { status: 429 }
    );
  }

  if (email) {
    const emailLimit = checkRateLimit(`admin-login-email:${email}`, 6, 5 * 60_000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          allowed: false,
          error: "Too many login attempts for this account. Please wait 5 minutes.",
        },
        { status: 429 }
      );
    }
  }

  return NextResponse.json({ allowed: true, remaining: ipLimit.remaining });
}
