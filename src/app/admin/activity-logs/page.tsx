import { redirect } from "next/navigation";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import { AdminActivityLogsClient } from "@/components/admin/AdminActivityLogsClient";
import { getPublicSupabaseKey } from "@/lib/data/supabase";
import { getAdminSession } from "@/lib/security/admin-auth";
import { hasAdminPermission } from "@/lib/security/admin-rbac";

export const dynamic = "force-dynamic";

export default async function AdminActivityLogsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (!hasAdminPermission(session.staffRole, "audit:view")) {
    return (
      <div className="min-h-screen bg-[#FAF8F2]">
        <AdminSubNav
          session={session}
          supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
          supabasePublishableKey={getPublicSupabaseKey()}
        />
        <main className="max-w-3xl mx-auto p-10 text-center text-sm text-[#A54F35] font-semibold">
          Access restricted for role {session.staffRole}.
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F2]">
      <AdminSubNav
        session={session}
        supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
        supabasePublishableKey={getPublicSupabaseKey()}
      />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <AdminActivityLogsClient />
      </main>
    </div>
  );
}
