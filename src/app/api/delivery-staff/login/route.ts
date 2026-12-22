import { NextResponse } from "next/server";
import { listDeliveryPersonnelAdmin } from "@/lib/data/commerce-repository";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import { recordActivityLog } from "@/lib/security/activity-log";
import {
  signWorkerSessionToken,
  verifyWorkerPassword,
  WORKER_SESSION_COOKIE,
} from "@/lib/security/worker-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { identifier?: string; password?: string };
    const identifier = String(body.identifier || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Enter your worker email or staff code and password." },
        { status: 400 }
      );
    }

    const personnel = await listDeliveryPersonnelAdmin();
    const worker = personnel.find(
      (p) =>
        p.is_active &&
        (p.staff_code.toLowerCase() === identifier ||
          (p.email && p.email.toLowerCase() === identifier))
    );

    if (!worker || !verifyWorkerPassword(password, worker.password_hash)) {
      return NextResponse.json(
        { error: "Invalid delivery worker credentials or inactive account." },
        { status: 401 }
      );
    }

    const demoState = getDemoState();
    const demoWorker = demoState.deliveryPersonnel.find((p) => p.id === worker.id);
    if (demoWorker) {
      demoWorker.last_login_at = new Date().toISOString();
      persistDemoState(demoState);
    }

    const token = signWorkerSessionToken({
      workerId: worker.id,
      staffCode: worker.staff_code,
      fullName: worker.full_name,
      email: worker.email || `${worker.staff_code.toLowerCase()}@virataata.in`,
      role: "DELIVERY_STAFF",
      mode: "demo",
    });

    await recordActivityLog({
      actorEmail: worker.email || worker.staff_code,
      actorRole: "DELIVERY_STAFF",
      action: "WORKER_LOGIN",
      resourceType: "delivery_personnel",
      resourceId: worker.id,
      details: `${worker.full_name} signed in to Delivery Worker Portal.`,
    });

    const response = NextResponse.json({
      ok: true,
      worker: {
        id: worker.id,
        fullName: worker.full_name,
        staffCode: worker.staff_code,
        email: worker.email || "",
        vehicleLabel: worker.vehicle_label,
      },
    });

    response.cookies.set(WORKER_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(WORKER_SESSION_COOKIE);
  return response;
}
