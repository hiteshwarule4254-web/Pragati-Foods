import { NextResponse } from "next/server";
import {
  evaluateDeliveryEligibility,
  screenPinCode,
} from "@/lib/delivery/delivery";
import {
  computeOneWayRoadDistanceMetres,
  getConfiguredDispatchCoordinates,
} from "@/lib/delivery/road.server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      pinCode?: string;
      district?: string;
      state?: string;
      villageOrTown?: string;
      latitude?: number;
      longitude?: number;
    };

    const pinCode = String(body.pinCode || "").trim();
    const district = String(body.district || "").trim();
    const state = String(body.state || "Maharashtra").trim();

    const screen = screenPinCode(pinCode);
    if (!screen.isFormatValid || !screen.isSupportedDistrictPin) {
      return NextResponse.json({
        screen,
        eligibility: evaluateDeliveryEligibility({
          pinCode,
          district,
          state,
          roadDistanceMetres: null,
        }),
        routingProvider: "screen_only",
      });
    }

    const hasCoords =
      typeof body.latitude === "number" &&
      typeof body.longitude === "number" &&
      Number.isFinite(body.latitude) &&
      Number.isFinite(body.longitude);

    if (!hasCoords) {
      return NextResponse.json({
        screen,
        eligibility: {
          eligible: false,
          status: "verification_required",
          roadDistanceMetres: null,
          zone: null,
          zoneLabel: null,
          message:
            "PIN code is in our screening directory. Please share your exact delivery location pin (GPS or coordinates) to verify the 15 km road distance.",
        },
        routingProvider: "awaiting_coordinates",
      });
    }

    const dispatch = getConfiguredDispatchCoordinates();
    const road = await computeOneWayRoadDistanceMetres(dispatch, {
      latitude: body.latitude!,
      longitude: body.longitude!,
    });

    const eligibility = evaluateDeliveryEligibility({
      pinCode,
      district: district || screen.possibleDistricts[0] || "",
      state,
      roadDistanceMetres: road.ok ? road.distanceMetres : null,
    });

    return NextResponse.json({
      screen,
      eligibility: road.ok
        ? eligibility
        : {
            ...eligibility,
            eligible: false,
            status: "verification_required",
            message:
              road.error ||
              "Road-distance verification is temporarily unavailable. Please confirm your address with Pragati Foods at +91 9850770544.",
          },
      routingProvider: road.provider,
      durationSeconds: road.durationSeconds,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delivery check failed" },
      { status: 500 }
    );
  }
}
