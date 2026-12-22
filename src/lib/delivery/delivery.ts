export const MAX_ROAD_DISTANCE_METRES = 15000;

export type SupportedDistrict = "Nandurbar" | "Dhule";
export type DeliveryZoneId = "ZONE_A" | "ZONE_B" | "ZONE_C";

export const NANDURBAR_PIN_CODES = new Set<string>([
  "425408", "425409", "425410", "425411", "425412",
  "425413", "425414", "425415", "425416", "425417",
  "425418", "425419", "425422", "425423", "425424",
  "425426", "425432", "425442", "425444", "425452",
]);

export const DHULE_PIN_CODES = new Set<string>([
  "424001", "424002", "424004", "424005", "424006",
  "424301", "424302", "424303", "424304", "424305",
  "424306", "424307", "424308", "424309", "424310",
  "424311", "424318", "425403", "425404", "425405",
  "425406", "425407", "425408", "425421", "425427",
  "425428",
]);

export const OVERLAPPING_PIN_CODES = new Set<string>(["425408"]);

export const REJECTION_OUTSIDE_15KM_MESSAGE =
  "Sorry, we currently deliver within 15 km of our dispatch location. We hope to serve your area soon.";

export interface PinScreenResult {
  pinCode: string;
  isFormatValid: boolean;
  isSupportedDistrictPin: boolean;
  possibleDistricts: SupportedDistrict[];
  requiresDistrictSelection: boolean;
  message: string;
}

export interface ZoneConfig {
  id: DeliveryZoneId;
  label: string;
  minExclusiveMetres: number;
  maxInclusiveMetres: number;
  feePaise: number | null;
  minOrderPaise: number | null;
}

export interface DeliveryEligibilityResult {
  eligible: boolean;
  status:
    | "available"
    | "outside_radius"
    | "unsupported_district"
    | "unsupported_pincode"
    | "verification_required";
  roadDistanceMetres: number | null;
  zone: DeliveryZoneId | null;
  zoneLabel: string | null;
  message: string;
}

export function normalizePinCode(raw: string): string {
  return String(raw || "").replace(/\D/g, "").slice(0, 6);
}

export function screenPinCode(rawPin: string): PinScreenResult {
  const pinCode = normalizePinCode(rawPin);
  if (pinCode.length !== 6) {
    return {
      pinCode,
      isFormatValid: false,
      isSupportedDistrictPin: false,
      possibleDistricts: [],
      requiresDistrictSelection: false,
      message: "Please enter a valid 6-digit Indian PIN code.",
    };
  }

  const possibleDistricts: SupportedDistrict[] = [];
  if (NANDURBAR_PIN_CODES.has(pinCode)) possibleDistricts.push("Nandurbar");
  if (DHULE_PIN_CODES.has(pinCode)) possibleDistricts.push("Dhule");

  if (possibleDistricts.length === 0) {
    return {
      pinCode,
      isFormatValid: true,
      isSupportedDistrictPin: false,
      possibleDistricts: [],
      requiresDistrictSelection: false,
      message:
        "This PIN code is outside our Nandurbar and Dhule delivery districts. " +
        REJECTION_OUTSIDE_15KM_MESSAGE,
    };
  }

  const requiresDistrictSelection = possibleDistricts.length > 1;
  return {
    pinCode,
    isFormatValid: true,
    isSupportedDistrictPin: true,
    possibleDistricts,
    requiresDistrictSelection,
    message: requiresDistrictSelection
      ? "PIN code 425408 covers localities in both Nandurbar and Dhule districts. Please select your district and verify exact road distance."
      : `PIN code belongs to ${possibleDistricts[0]} district. Exact road distance verification is required before checkout.`,
  };
}

export function classifyZoneFromMetres(distanceMetres: number): DeliveryZoneId | null {
  if (!Number.isFinite(distanceMetres) || distanceMetres < 0) return null;
  // Exact boundary rules — NEVER round distance before checking eligibility!
  if (distanceMetres > MAX_ROAD_DISTANCE_METRES) return null;
  if (distanceMetres <= 5000) return "ZONE_A";
  if (distanceMetres <= 10000) return "ZONE_B";
  return "ZONE_C";
}

export function getZoneLabel(zone: DeliveryZoneId): string {
  switch (zone) {
    case "ZONE_A":
      return "Zone A (0–5 km)";
    case "ZONE_B":
      return "Zone B (Above 5–10 km)";
    case "ZONE_C":
      return "Zone C (Above 10–15 km)";
  }
}

export function evaluateDeliveryEligibility(input: {
  pinCode: string;
  district: string;
  state?: string;
  roadDistanceMetres: number | null;
}): DeliveryEligibilityResult {
  const screen = screenPinCode(input.pinCode);
  if (!screen.isFormatValid || !screen.isSupportedDistrictPin) {
    return {
      eligible: false,
      status: "unsupported_pincode",
      roadDistanceMetres: null,
      zone: null,
      zoneLabel: null,
      message: screen.message,
    };
  }

  const normalizedDistrict = String(input.district || "").trim().toLowerCase();
  if (normalizedDistrict !== "nandurbar" && normalizedDistrict !== "dhule") {
    return {
      eligible: false,
      status: "unsupported_district",
      roadDistanceMetres: null,
      zone: null,
      zoneLabel: null,
      message:
        "We currently deliver only within Nandurbar and Dhule districts (Maharashtra) and within 15 km by road.",
    };
  }

  const expectedDistrict = normalizedDistrict === "nandurbar" ? "Nandurbar" : "Dhule";
  if (!screen.possibleDistricts.includes(expectedDistrict)) {
    return {
      eligible: false,
      status: "unsupported_district",
      roadDistanceMetres: null,
      zone: null,
      zoneLabel: null,
      message: `PIN code ${screen.pinCode} does not match ${expectedDistrict} district. Please confirm your address.`,
    };
  }

  if (input.state && input.state.trim().toLowerCase() !== "maharashtra") {
    return {
      eligible: false,
      status: "unsupported_district",
      roadDistanceMetres: null,
      zone: null,
      zoneLabel: null,
      message: "We currently deliver only inside Maharashtra (Nandurbar & Dhule districts, max 15 km by road).",
    };
  }

  if (
    input.roadDistanceMetres === null ||
    !Number.isFinite(input.roadDistanceMetres) ||
    input.roadDistanceMetres < 0
  ) {
    return {
      eligible: false,
      status: "verification_required",
      roadDistanceMetres: null,
      zone: null,
      zoneLabel: null,
      message:
        "Exact road distance could not be verified yet. Please confirm your delivery pin or contact Pragati Foods at +91 9850770544 before payment.",
    };
  }

  // CRITICAL: Do NOT round before comparing against 15,000 metres!
  if (input.roadDistanceMetres > MAX_ROAD_DISTANCE_METRES) {
    return {
      eligible: false,
      status: "outside_radius",
      roadDistanceMetres: input.roadDistanceMetres,
      zone: null,
      zoneLabel: null,
      message: REJECTION_OUTSIDE_15KM_MESSAGE,
    };
  }

  const zone = classifyZoneFromMetres(input.roadDistanceMetres);
  if (!zone) {
    return {
      eligible: false,
      status: "outside_radius",
      roadDistanceMetres: input.roadDistanceMetres,
      zone: null,
      zoneLabel: null,
      message: REJECTION_OUTSIDE_15KM_MESSAGE,
    };
  }

  const kmText = (input.roadDistanceMetres / 1000).toFixed(2);
  return {
    eligible: true,
    status: "available",
    roadDistanceMetres: input.roadDistanceMetres,
    zone,
    zoneLabel: getZoneLabel(zone),
    message: `Delivery available! Verified road distance: ${kmText} km (${getZoneLabel(zone)}).`,
  };
}
