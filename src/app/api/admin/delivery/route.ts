import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  getServiceableAreas,
  upsertDeliveryAreaAdmin,
} from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { deliveryAreaUpsertSchema } from "@/lib/security/validation";

export async function GET() {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const areas = await getServiceableAreas(true);
    return NextResponse.json({ areas });
  } catch (err) {
    console.error("Admin delivery GET error:", err);
    return NextResponse.json({ error: "Failed to load delivery areas" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = deliveryAreaUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid delivery area fields" },
        { status: 400 }
      );
    }
    const res = await upsertDeliveryAreaAdmin(parsed.data);
    metric("admin.delivery_area_saved", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, id: res.id });
  } catch (err) {
    console.error("Admin delivery POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save delivery area" },
      { status: 400 }
    );
  }
}
