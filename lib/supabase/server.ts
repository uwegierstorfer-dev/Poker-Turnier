import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublishableKey, getSupabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/** Supabase-Client für Server Components, Server Actions und Route Handler (RLS aktiv). */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(getSupabaseUrl(), getPublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // In Server Components nicht erlaubt; der Proxy erneuert die Session.
        }
      },
    },
  });
}
