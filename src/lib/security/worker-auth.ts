import crypto from "node:crypto";
import { cookies } from "next/headers";

export const WORKER_SESSION_COOKIE = "virat_delivery_session";

export interface WorkerSession {
  workerId: string;
  staffCode: string;
  fullName: string;
  email: string;
  role: "DELIVERY_STAFF";
  mode: "demo" | "supabase";
}

function getWorkerSecret(): string {
  return (
    process.env.DELIVERY_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    "local-dev-virat-delivery-session-signing-key"
  );
}

export function getDefaultWorkerPasscode(): string {
  return process.env.DELIVERY_STAFF_PASSCODE || "demo-staff-2026";
}

export function hashWorkerPassword(plain: string): string {
  const salt = crypto.randomBytes(12).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyWorkerPassword(plain: string, storedHash?: string): boolean {
  if (!plain) return false;
  if (!storedHash) {
    const expected = getDefaultWorkerPasscode();
    const a = Buffer.from(plain);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const [salt, hex] = storedHash.split(":");
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(plain, salt, 32);
  const storedBuf = Buffer.from(hex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signWorkerSessionToken(session: WorkerSession, ttlMs = 1000 * 60 * 60 * 12): string {
  const payload = { ...session, exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getWorkerSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyWorkerSessionToken(token: string | undefined): WorkerSession | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getWorkerSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as WorkerSession & {
      exp?: number;
    };
    if (typeof data.exp !== "number" || data.exp <= Date.now()) return null;
    if (data.role !== "DELIVERY_STAFF" || !data.staffCode) return null;
    return {
      workerId: data.workerId,
      staffCode: data.staffCode,
      fullName: data.fullName,
      email: data.email,
      role: "DELIVERY_STAFF",
      mode: data.mode || "demo",
    };
  } catch {
    return null;
  }
}

export async function getWorkerSession(): Promise<WorkerSession | null> {
  try {
    const store = await cookies();
    return verifyWorkerSessionToken(store.get(WORKER_SESSION_COOKIE)?.value);
  } catch {
    return null;
  }
}
