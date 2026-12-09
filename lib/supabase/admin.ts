import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSecretKey, getSupabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/**
 * Supabase-Client mit Secret Key. Umgeht Row Level Security!
 * Nur serverseitig und nur für Admin-Funktionen verwenden.
 */
export function createAdminClient() {
  return createClient<Database>(getSupabaseUrl(), getSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
