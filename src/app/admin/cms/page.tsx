import { redirect } from "next/navigation";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import { AdminCmsLogsPanel } from "@/components/admin/AdminCmsLogsPanel";
import { getBusinessSettings } from "@/lib/data/repository";
import { getAdminSession } from "@/lib/security/admin-auth";
import { getPublicSupabaseKey } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const settings = await getBusinessSettings();

  return (
    <div className="min-h-screen bg-[#FAF7EF]">
      <AdminSubNav
        session={session}
        supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
        supabasePublishableKey={getPublicSupabaseKey()}
      />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <AdminCmsLogsPanel initialSettings={settings} />
      </main>
    </div>
  );
}
