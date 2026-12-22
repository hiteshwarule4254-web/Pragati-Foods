/**
 * Food Compliance & Claim Guard (Stage 1)
 * Prevents publishing unverified organic, chemical-free, lab-tested, or medical claims
 * while organic certification is pending (feature_organic_certified = false).
 */

export const FORBIDDEN_STAGE1_CLAIMS = [
  "certified organic",
  "100% organic",
  "chemical free",
  "chemical-free",
  "pesticide free",
  "pesticide-free",
  "lab tested",
  "lab-tested",
  "government approved",
  "govt approved",
  "preservative free",
  "preservative-free",
  "disease prevention",
  "medical benefits",
  "cures diabetes",
  "guaranteed weight loss",
] as const;

export interface ClaimViolation {
  field: string;
  phrase: string;
}

export function detectForbiddenClaims(
  fields: Record<string, string | undefined>,
  allowOrganicClaims: boolean
): ClaimViolation[] {
  if (allowOrganicClaims) return [];
  const violations: ClaimViolation[] = [];

  for (const [field, value] of Object.entries(fields)) {
    if (!value) continue;
    const normalized = value.toLowerCase();
    for (const phrase of FORBIDDEN_STAGE1_CLAIMS) {
      if (normalized.includes(phrase)) {
        violations.push({ field, phrase });
      }
    }
  }

  return violations;
}

export function isPlaceholderValue(value: string | undefined | null): boolean {
  if (!value || !value.trim()) return true;
  const upper = value.toUpperCase();
  return (
    upper.includes("[DEMO") ||
    upper.includes("[OWNER") ||
    upper.includes("[CONFIGURE") ||
    upper.includes("[PLACEHOLDER") ||
    upper.includes("PENDING")
  );
}
