import crypto from "node:crypto";
import { cookies } from "next/headers";

export const CUSTOMER_SESSION_COOKIE = "virat_customer_session";

export interface CustomerSession {
  phone: string;
  fullName: string;
  email: string;
  role: "CUSTOMER";
}

function getCustomerSecret(): string {
  return (
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    "local-dev-virat-customer-session-signing-key"
  );
}

export function signCustomerSessionToken(session: CustomerSession, ttlMs = 1000 * 60 * 60 * 24 * 14): string {
  const payload = { ...session, exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getCustomerSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyCustomerSessionToken(token: string | undefined): CustomerSession | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getCustomerSecret())
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as CustomerSession & {
      exp?: number;
    };
    if (typeof data.exp !== "number" || data.exp <= Date.now()) return null;
    if (!data.phone) return null;
    return {
      phone: data.phone,
      fullName: data.fullName || "",
      email: data.email || "",
      role: "CUSTOMER",
    };
  } catch {
    return null;
  }
}

export async function getCustomerSession(): Promise<CustomerSession | null> {
  try {
    const store = await cookies();
    return verifyCustomerSessionToken(store.get(CUSTOMER_SESSION_COOKIE)?.value);
  } catch {
    return null;
  }
}
