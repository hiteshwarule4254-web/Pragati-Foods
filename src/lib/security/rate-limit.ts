import type { NextRequest } from "next/server";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const globalRateMap =
  (globalThis as unknown as { __rateLimitStore?: Map<string, BucketEntry> })
    .__rateLimitStore ?? new Map<string, BucketEntry>();

if (!(globalThis as unknown as { __rateLimitStore?: Map<string, BucketEntry> }).__rateLimitStore) {
  (globalThis as unknown as { __rateLimitStore?: Map<string, BucketEntry> }).__rateLimitStore =
    globalRateMap;
}

export function getClientIdentifier(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = globalRateMap.get(key);

  if (!existing || existing.resetAt <= now) {
    const next: BucketEntry = { count: 1, resetAt: now + windowMs };
    globalRateMap.set(key, next);
    return { allowed: true, remaining: maxRequests - 1, resetAt: next.resetAt };
  }

  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAt: existing.resetAt,
  };
}

export function isHoneypotTriggered(honeypotValue: unknown): boolean {
  return typeof honeypotValue === "string" && honeypotValue.trim().length > 0;
}
