export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface RoadDistanceResponse {
  ok: boolean;
  distanceMetres: number | null;
  durationSeconds: number | null;
  provider: "google_routes_v2" | "unconfigured" | "error";
  error?: string;
}

export function getConfiguredDispatchCoordinates(): Coordinates | null {
  const lat = Number(process.env.DISPATCH_LATITUDE);
  const lng = Number(process.env.DISPATCH_LONGITUDE);
  if (
    !process.env.DISPATCH_LATITUDE ||
    !process.env.DISPATCH_LONGITUDE ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return null;
  }
  return { latitude: lat, longitude: lng };
}

/**
 * Calculates EXACT one-way driving distance in metres via Google Maps Routes API v2.
 * Never falls back to straight-line / haversine distance for final eligibility!
 * Keeps GOOGLE_ROUTES_API_KEY strictly on the server.
 */
export async function computeOneWayRoadDistanceMetres(
  origin: Coordinates | null,
  destination: Coordinates
): Promise<RoadDistanceResponse> {
  const apiKey = process.env.GOOGLE_ROUTES_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      distanceMetres: null,
      durationSeconds: null,
      provider: "unconfigured",
      error:
        "GOOGLE_ROUTES_API_KEY is not configured yet. Configure it on the server to verify exact road distance.",
    };
  }

  if (!origin) {
    return {
      ok: false,
      distanceMetres: null,
      durationSeconds: null,
      provider: "unconfigured",
      error:
        "Business dispatch coordinates (DISPATCH_LATITUDE / DISPATCH_LONGITUDE) are awaiting owner confirmation.",
    };
  }

  try {
    const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: { latitude: origin.latitude, longitude: origin.longitude },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
          },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        distanceMetres: null,
        durationSeconds: null,
        provider: "error",
        error: `Google Routes API returned HTTP ${res.status}.`,
      };
    }

    const data = (await res.json()) as {
      routes?: Array<{ distanceMeters?: number; duration?: string }>;
    };
    const route = data.routes?.[0];
    if (!route || typeof route.distanceMeters !== "number") {
      return {
        ok: false,
        distanceMetres: null,
        durationSeconds: null,
        provider: "error",
        error: "No drivable route found between dispatch location and delivery address.",
      };
    }

    const durationSec = route.duration
      ? Number(route.duration.replace(/[^0-9.]/g, ""))
      : null;

    return {
      ok: true,
      distanceMetres: route.distanceMeters,
      durationSeconds: Number.isFinite(durationSec) ? durationSec : null,
      provider: "google_routes_v2",
    };
  } catch (err) {
    return {
      ok: false,
      distanceMetres: null,
      durationSeconds: null,
      provider: "error",
      error: err instanceof Error ? err.message : "Road distance check failed.",
    };
  }
}
