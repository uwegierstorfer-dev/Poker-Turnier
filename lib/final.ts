import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { cutoffTie, finalOrder } from "@/lib/tournament";

/** Zyklus-Rangliste für die Finale-Einladung samt Platzierungen der abgeschlossenen regulären Spieltage. */
export async function finalRanking(cycleId: string) {
  const admin = createAdminClient();
  const [{ data: standings }, { data: results }] = await Promise.all([
    admin.rpc("standings", { p_cycle_id: cycleId }),
    admin
      .from("results")
      .select("player_id, place, game_days!inner(cycle_id, kind, status)")
      .eq("game_days.cycle_id", cycleId)
      .eq("game_days.kind", "regular")
      .eq("game_days.status", "closed")
      .not("place", "is", null),
  ]);
  const places = new Map<string, number[]>();
  for (const r of results ?? []) {
    if (r.place == null) continue;
    places.set(r.player_id, [...(places.get(r.player_id) ?? []), r.place]);
  }
  return { ordered: finalOrder(standings ?? [], places), places };
}

/** Nächste n Einladungen (ohne bereits Eingeladene); bei Patt an der Grenze entscheidet der Admin per Los. */
export async function finalSelection(cycleId: string, exclude: ReadonlySet<string>, n: number) {
  const { ordered, places } = await finalRanking(cycleId);
  const rest = ordered.filter((o) => !exclude.has(o.player_id));
  return { ordered, ...cutoffTie(rest, places, n) };
}
