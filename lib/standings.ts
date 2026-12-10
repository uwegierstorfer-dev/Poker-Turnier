import "server-only";
import { cache } from "react";
import type { Standing, Tables } from "@/lib/database.types";
import { dayBefore, trend, type Trend } from "@/lib/ranking";
import { createClient } from "@/lib/supabase/server";

export type Cycle = Tables<"cycles">;
export type RankedRow = Standing & { trend: Trend; trendDiff: number };
export type LastGameDay = { number: number; played_on: string | null; cycle_id: string };

/** Laufender Zyklus, sonst der jüngste. */
export const getCurrentCycle = cache(async (): Promise<Cycle | null> => {
  const supabase = await createClient();
  const { data } = await supabase.from("cycles").select("*").order("number", { ascending: false });
  return data?.find((c) => c.status === "running") ?? data?.[0] ?? null;
});

/** Letzter gespielter Spieltag (im Zyklus oder insgesamt). */
async function lastGameDay(cycleId: string | null): Promise<LastGameDay | null> {
  const supabase = await createClient();
  let query = supabase
    .from("game_days")
    .select("number, played_on, cycle_id")
    .eq("kind", "regular")
    .eq("status", "closed")
    .not("played_on", "is", null)
    .order("played_on", { ascending: false })
    .limit(1);
  if (cycleId) query = query.eq("cycle_id", cycleId);
  const { data } = await query;
  return data?.[0] ?? null;
}

/**
 * Rangliste mit Trend: Vergleich mit dem Stand vor dem letzten Spieltag.
 * cycleId null = Allzeit (alle Zyklen, ohne Finale).
 */
export async function getStandings(cycleId: string | null): Promise<{ rows: RankedRow[]; last: LastGameDay | null }> {
  const supabase = await createClient();
  const last = await lastGameDay(cycleId);
  const args = cycleId ? { p_cycle_id: cycleId } : {};
  const [{ data: now, error }, prev] = await Promise.all([
    supabase.rpc("standings", args),
    last?.played_on ? supabase.rpc("standings", { ...args, p_until: dayBefore(last.played_on) }) : Promise.resolve({ data: null }),
  ]);
  if (error) throw new Error(error.message);
  const before = new Map((prev.data ?? []).filter((r) => r.points > 0).map((r) => [r.player_id, r.rank]));
  const hasPrevious = before.size > 0;
  const rows = (now ?? [])
    .filter((r) => r.points > 0)
    .map((r) => {
      const tr = hasPrevious ? trend(r.rank, before.get(r.player_id)) : { dir: "same" as const, diff: 0 };
      return { ...r, trend: tr.dir, trendDiff: tr.diff };
    });
  return { rows, last };
}
