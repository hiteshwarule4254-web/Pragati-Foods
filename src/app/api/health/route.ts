import { NextResponse } from "next/server";
import {
  createSupabaseServiceClient,
  isDemoModeActive,
  isSupabaseConfigured,
} from "@/lib/data/supabase";

export async function GET() {
  const supabasePublicReady = isSupabaseConfigured();
  const serviceClient = createSupabaseServiceClient();
  let supabaseLiveReachable = false;

  if (serviceClient) {
    try {
      const { error } = await serviceClient.from("categories").select("id").limit(1);
      supabaseLiveReachable = !error;
    } catch {
      supabaseLiveReachable = false;
    }
  }

  return NextResponse.json({
    ok: true,
    mode: isDemoModeActive() ? "demo" : "live",
    integrations: {
      supabasePublicReady,
      supabaseServiceReady: Boolean(serviceClient),
      supabaseLiveReachable,
      razorpayReady: Boolean(
        process.env.RAZORPAY_KEY_ID &&
          process.env.RAZORPAY_KEY_SECRET &&
          !process.env.RAZORPAY_KEY_ID.startsWith("YOUR_")
      ),
      razorpayMode: process.env.RAZORPAY_MODE === "live" ? "live" : "test",
      googleRoutesReady: Boolean(process.env.GOOGLE_ROUTES_API_KEY),
      dispatchCoordsReady: Boolean(
        process.env.DISPATCH_LATITUDE && process.env.DISPATCH_LONGITUDE
      ),
      emailReady: Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
}
