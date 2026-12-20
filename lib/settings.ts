import "server-only";
import { cache } from "react";
import type { Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export type AppSettings = Tables<"app_settings">;

const FALLBACK: AppSettings = {
  id: 1,
  club_name: "Poker Club",
  venue: null,
  operator_name: null,
  operator_street: null,
  operator_city: null,
  operator_email: null,
  operator_phone: null,
  default_locale: "de",
  stats_hidden: [],
  rankings_hidden: [],
  updated_at: new Date(0).toISOString(),
  updated_by: null,
};

/** Öffentliche Einstellungen (für alle lesbar, auch ohne Login). */
export const getAppSettings = cache(async (): Promise<AppSettings> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
    return data ?? FALLBACK;
  } catch {
    return FALLBACK;
  }
});

/** Betreiberangaben vollständig (Name, Straße, Ort, E-Mail)? Sonst zeigen Impressum und Datenschutz den Entwurfshinweis. */
export function operatorComplete(s: AppSettings) {
  return Boolean(s.operator_name && s.operator_street && s.operator_city && s.operator_email);
}
