import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  createSupabaseServerClient,
  isDemoModeActive,
  isSupabaseConfigured,
} from "@/lib/data/supabase";

import {
  hasAdminPermission,
  mapLegacyRoleToStaffRole,
  type AdminPermission,
  type StaffRole,
} from "@/lib/security/admin-rbac";

export const DEMO_ADMIN_COOKIE = "demo_admin_session";

export interface AdminSession {
  userId: string;
  email: string;
  fullName: string;
  role: "owner" | "manager" | "editor";
  portalRole?: string;
  staffRole: StaffRole;
  mode: "supabase" | "demo";
}

function getDemoSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "local-dev-stage1-demo-session-signing-key-only"
  );
}

export function getDemoPasscode(): string {
  return process.env.DEMO_ADMIN_PASSCODE || "demo-admin-2026";
}

export function signDemoSessionToken(payload: { exp: number; email: string }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyDemoSessionToken(token: string | undefined): boolean {
  if (!token || !token.includes(".")) return false;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return false;
  const expected = crypto
    .createHmac("sha256", getDemoSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function verifyDemoPasscode(input: string): boolean {
  const expected = getDemoPasscode();
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies administrator identity on server.
 * - Live mode: validates Supabase Auth user via auth.getUser() and checks active row in admin_profiles.
 * - Demo mode (only when Supabase is unconfigured): validates signed HTTP-only demo cookie.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data: profile, error: profileError } = await supabase
      .from("admin_profiles")
      .select("user_id, full_name, email, role, portal_role, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (profileError || !profile) return null;
    const staffRole = mapLegacyRoleToStaffRole(profile.role, profile.portal_role);
    return {
      userId: profile.user_id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      portalRole: staffRole,
      staffRole,
      mode: "supabase",
    };
  }

  if (!isDemoModeActive()) return null;

  let token: string | undefined;
  try {
    const cookieStore = await cookies();
    token = cookieStore.get(DEMO_ADMIN_COOKIE)?.value;
  } catch {
    return null;
  }
  if (!verifyDemoSessionToken(token)) return null;

  return {
    userId: "demo-admin-001",
    email: "pragatifoodspvt@gmail.com",
    fullName: "Pragati Foods Super Admin",
    role: "owner",
    portalRole: "SUPER_ADMIN",
    staffRole: "SUPER_ADMIN",
    mode: "demo",
  };
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("UNAUTHORIZED_ADMIN");
  }
  return session;
}

export async function requireAdminPermission(
  permission: AdminPermission
): Promise<{ session: AdminSession | null; forbidden: boolean }> {
  const session = await getAdminSession();
  if (!session) return { session: null, forbidden: false };
  if (!hasAdminPermission(session.staffRole, permission)) {
    return { session, forbidden: true };
  }
  return { session, forbidden: false };
}
