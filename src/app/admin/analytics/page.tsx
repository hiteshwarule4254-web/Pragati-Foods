import { redirect } from "next/navigation";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import { AdminAnalyticsTab } from "@/components/admin/AdminAnalyticsTab";
import { getAdminSession } from "@/lib/security/admin-auth";
import { getPublicSupabaseKey } from "@/lib/data/supabase";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-[#FAF7EF]">
      <AdminSubNav
        session={session}
        supabaseUrl={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
        supabasePublishableKey={getPublicSupabaseKey()}
      />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <AdminAnalyticsTab />
      </main>
    </div>
  );
}
