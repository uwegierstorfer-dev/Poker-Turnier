import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Zahl der aktiven Super-Admins außer `userId`; der letzte darf nicht gelöscht werden. Bei einem Fehler 0 (sperrt). */
export async function otherSuperadmins(userId: string): Promise<number> {
  const { count } = await createAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "superadmin")
    .eq("status", "active")
    .neq("id", userId);
  return count ?? 0;
}
