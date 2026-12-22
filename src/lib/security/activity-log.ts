import crypto from "node:crypto";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import { createSupabaseServiceClient, isSupabaseConfigured } from "@/lib/data/supabase";
import type { AdminActivityLog } from "@/lib/data/types";

export async function recordActivityLog(input: {
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: string;
}): Promise<void> {
  const entry: AdminActivityLog = {
    id: crypto.randomUUID(),
    actor_email: input.actorEmail,
    actor_role: input.actorRole,
    action: input.action,
    resource_type: input.resourceType,
    resource_id: input.resourceId || "",
    details: input.details || "",
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServiceClient();
    if (supabase) {
      await supabase.from("admin_activity_logs").insert({
        actor_email: entry.actor_email,
        actor_role: entry.actor_role,
        action: entry.action,
        resource_type: entry.resource_type,
        resource_id: entry.resource_id || null,
        details: { message: entry.details },
      });
      return;
    }
  }

  const state = getDemoState();
  state.activityLogs.unshift(entry);
  if (state.activityLogs.length > 250) {
    state.activityLogs = state.activityLogs.slice(0, 250);
  }
  persistDemoState(state);
}

export function listActivityLogs(limit = 60): AdminActivityLog[] {
  const state = getDemoState();
  return state.activityLogs.slice(0, limit);
}
