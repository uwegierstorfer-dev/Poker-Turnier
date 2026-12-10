"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Supabase-Client im Browser (nur Lesen und Realtime; Rechte über RLS und die Sitzung des Nutzers). */
export function getBrowserClient(url: string, key: string) {
  client ??= createBrowserClient<Database>(url, key);
  return client;
}
