import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { StatRow } from "@/lib/stats";

const PAGE = 1000;

/** Alle Ergebnisse regulärer, abgeschlossener Spieltage (seitenweise, Supabase liefert max. 1000 Zeilen je Abfrage). */
export const loadStatRows = cache(async (): Promise<StatRow[]> => {
  const supabase = await createClient();
  const rows: StatRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("results")
      .select(
        "id, player_id, game_day_id, place, points, rebuys, lucky_loser, game_days!inner(number, kind, status, played_on, participants, cycle_id, cycles!inner(label, number))",
      )
      .eq("game_days.kind", "regular")
      .eq("game_days.status", "closed")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) {
      const g = r.game_days;
      rows.push({
        player_id: r.player_id,
        game_day_id: r.game_day_id,
        cycle_id: g.cycle_id,
        cycle_label: g.cycles.label,
        cycle_number: g.cycles.number,
        day_number: g.number,
        played_on: g.played_on,
        participants: g.participants,
        place: r.place,
        points: r.points,
        rebuys: r.rebuys,
        lucky_loser: r.lucky_loser,
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return rows;
});

export type PlayerInfo = { id: string; nickname: string; stats_public: boolean; is_active: boolean };

export const loadPlayers = cache(async (): Promise<Map<string, PlayerInfo>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("players").select("id, nickname, stats_public, is_active").order("nickname");
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((p) => [p.id, p]));
});

/** Darf der Betrachter die Statistiken dieses Spielers sehen? (freigegeben, eigener Spieler oder Admin) */
export function canSeeStats(player: PlayerInfo | undefined, viewer: { isAdmin: boolean; playerId: string | null }): boolean {
  if (!player) return false;
  return player.stats_public || viewer.isAdmin || viewer.playerId === player.id;
}
