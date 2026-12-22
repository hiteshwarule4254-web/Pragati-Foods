import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { AdminStaffAccount } from "@/lib/data/types";
import { recordActivityLog } from "@/lib/security/activity-log";
import { requireAdminPermission } from "@/lib/security/admin-auth";

const createStaffSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  staff_role: z.enum([
    "SUPER_ADMIN",
    "MANAGER",
    "WAREHOUSE_STAFF",
    "ACCOUNTANT",
    "CONTENT_MANAGER",
  ]),
});

export async function GET() {
  const { session, forbidden } = await requireAdminPermission("staff:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can manage administrative staff & roles." },
      { status: 403 }
    );
  }

  const state = getDemoState();
  return NextResponse.json({
    staffAccounts: state.staffAccounts,
    deliveryPersonnel: state.deliveryPersonnel.map((w) => ({
      id: w.id,
      full_name: w.full_name,
      phone: w.phone,
      email: w.email || "",
      vehicle_label: w.vehicle_label,
      staff_code: w.staff_code,
      is_active: w.is_active,
      last_login_at: w.last_login_at || null,
    })),
  });
}

export async function POST(request: Request) {
  const { session, forbidden } = await requireAdminPermission("staff:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can assign staff roles." },
      { status: 403 }
    );
  }

  try {
    const parsed = createStaffSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff entry" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const state = getDemoState();
    if (state.staffAccounts.some((s) => s.email.toLowerCase() === email)) {
      return NextResponse.json({ error: "Staff email already exists." }, { status: 409 });
    }

    const account: AdminStaffAccount = {
      id: crypto.randomUUID(),
      full_name: parsed.data.full_name,
      email,
      staff_role: parsed.data.staff_role,
      is_active: true,
      last_login_at: null,
      created_at: new Date().toISOString(),
    };

    state.staffAccounts.unshift(account);
    persistDemoState(state);

    await recordActivityLog({
      actorEmail: session.email,
      actorRole: session.staffRole,
      action: "STAFF_ROLE_CREATED",
      resourceType: "admin_profiles",
      resourceId: account.id,
      details: `${account.email} assigned role ${account.staff_role}`,
    });

    return NextResponse.json({ ok: true, account }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create staff" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { session, forbidden } = await requireAdminPermission("staff:manage");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (forbidden) {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can modify roles." },
      { status: 403 }
    );
  }

  const body = (await request.json()) as {
    id?: string;
    staff_role?: AdminStaffAccount["staff_role"];
    is_active?: boolean;
  };
  const state = getDemoState();
  const target = state.staffAccounts.find((s) => s.id === body.id);
  if (!target) return NextResponse.json({ error: "Staff member not found" }, { status: 404 });

  if (body.staff_role) target.staff_role = body.staff_role;
  if (typeof body.is_active === "boolean") target.is_active = body.is_active;
  persistDemoState(state);

  await recordActivityLog({
    actorEmail: session.email,
    actorRole: session.staffRole,
    action: "STAFF_ROLE_UPDATED",
    resourceType: "admin_profiles",
    resourceId: target.id,
    details: `${target.email} -> ${target.staff_role} (active=${target.is_active})`,
  });

  return NextResponse.json({ ok: true, account: target });
}
