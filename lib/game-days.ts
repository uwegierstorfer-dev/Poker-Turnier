import "server-only";
import type { Tables } from "@/lib/database.types";
import { fmt, type Dictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export type GameDay = Tables<"game_days"> & { cycles: { id: string; number: number; label: string } | null };
export type EntryRow = Tables<"entries"> & { players: { nickname: string } | null };
export type RegistrationRow = Tables<"registrations"> & { players: { nickname: string } | null };

export function dayTitle(t: Dictionary, day: Pick<Tables<"game_days">, "kind" | "number">): string {
  if (day.kind === "final") return t.gameDays.final;
  if (day.kind === "small_final") return t.gameDays.smallFinal;
  if (day.kind === "ladies") return t.gameDays.ladies;
  return fmt(t.gameDays.gameDay, { n: day.number });
}

/** Spieltag mit Zyklus, Teilnahmen und Anmeldungen (Rechte über RLS: Mitglieder lesen). */
export async function loadGameDay(dayId: string) {
  const supabase = await createClient();
  const [{ data: day }, { data: entries }, { data: registrations }] = await Promise.all([
    supabase.from("game_days").select("*, cycles(id, number, label)").eq("id", dayId).maybeSingle(),
    supabase.from("entries").select("*, players(nickname)").eq("game_day_id", dayId),
    supabase.from("registrations").select("*, players(nickname)").eq("game_day_id", dayId),
  ]);
  const byName = (a: { players: { nickname: string } | null }, b: { players: { nickname: string } | null }) =>
    (a.players?.nickname ?? "").localeCompare(b.players?.nickname ?? "", "de");
  return {
    day: day as GameDay | null,
    entries: ((entries ?? []) as EntryRow[]).sort(byName),
    registrations: ((registrations ?? []) as RegistrationRow[]).sort(byName),
  };
}

/** Finaltopf eines Zyklus: Teilnahmen der abgeschlossenen Spieltage × Finaltopf-Anteil (5 €). */
export async function finalPot(cycleId: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("game_days")
    .select("final_fee, results(count)")
    .eq("cycle_id", cycleId)
    .eq("kind", "regular")
    .eq("status", "closed");
  return (data ?? []).reduce((sum, d) => sum + d.final_fee * ((d.results as unknown as { count: number }[])[0]?.count ?? 0), 0);
}

/** Uhrzeit "20:00:00" → "20:00". */
export function shortTime(time: string | null): string {
  return time ? time.slice(0, 5) : "";
}
