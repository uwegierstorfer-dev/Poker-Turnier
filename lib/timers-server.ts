import "server-only";
import type { Json, Tables } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseLevels, setFast, startBreak, TABLE_BREAK_MINUTES, pause, type TimerState } from "@/lib/timer";
import { TWO_TABLES_AT } from "@/lib/tournament";
import { hasWildcard } from "@/lib/points";

export type TimerRow = Tables<"timers">;

export function toState(row: TimerRow): TimerState {
  return {
    status: row.status,
    level_index: row.level_index,
    ends_at: row.ends_at,
    remaining_ms: row.remaining_ms,
    break_ends_at: row.break_ends_at,
    fast: row.fast,
    levels: parseLevels(row.levels),
  };
}

/** Datenbankzeit in ms (alle Geräte gleichen sich ebenfalls mit ihr ab). */
export async function dbNow(): Promise<number> {
  const admin = createAdminClient();
  const { data } = await admin.rpc("server_now");
  return data ? Date.parse(data) : Date.now();
}

/** Timer aus der Vorlage anlegen (falls noch nicht vorhanden). */
export async function ensureTimer(dayId: string, kind: "main" | "ll", template: "main" | "ll" | "final") {
  const admin = createAdminClient();
  const { data: existing } = await admin.from("timers").select("id").eq("game_day_id", dayId).eq("kind", kind).maybeSingle();
  if (existing) return existing.id;
  const { data: tpl } = await admin.from("blind_templates").select("levels").eq("kind", template).maybeSingle();
  const levels = parseLevels(tpl?.levels);
  if (!levels.length) return null;
  const { data } = await admin
    .from("timers")
    .insert({ game_day_id: dayId, kind, levels: levels as unknown as Json })
    .select("id")
    .single();
  return data?.id ?? null;
}

/**
 * Automatik nach jeder Änderung der Live-Erfassung:
 * - nur noch 16 im Hauptturnier (von 3 auf 2 Tische): Haupttimer macht 20 Minuten Pause; an Wildcard-Abenden erscheint der LL-Timer
 * - Final Table erreicht (8 im Hauptturnier): Haupttimer hält an, LL-Timer schaltet auf 5-Minuten-Stufen
 * Jede Automatik greift einmal je Abend; der Admin kann danach alles von Hand ändern.
 */
export async function timerAutomation(dayId: string): Promise<void> {
  const admin = createAdminClient();
  const [{ data: day }, { data: entries }, { data: timers }] = await Promise.all([
    admin.from("game_days").select("kind, status").eq("id", dayId).maybeSingle(),
    admin.from("entries").select("out_seq, ll_winner").eq("game_day_id", dayId),
    admin.from("timers").select("*").eq("game_day_id", dayId),
  ]);
  if (!day || day.kind !== "regular" || day.status !== "live" || !entries) return;
  const total = entries.length;
  const inMain = entries.filter((e) => e.out_seq == null && !e.ll_winner).length;
  const main = timers?.find((t) => t.kind === "main");
  const ll = timers?.find((t) => t.kind === "ll");
  const now = await dbNow();

  if (total > TWO_TABLES_AT && inMain <= TWO_TABLES_AT) {
    if (main && !main.auto_two_tables) {
      const patch = main.status === "running" ? startBreak(toState(main), now, TABLE_BREAK_MINUTES) : {};
      await admin.from("timers").update({ ...patch, auto_two_tables: true }).eq("id", main.id);
    }
    if (!ll && hasWildcard(total)) await ensureTimer(dayId, "ll", "ll");
  }

  if (total > 8 && inMain <= 8) {
    if (main && !main.auto_final_table) {
      const patch = main.status === "running" || main.status === "break" ? pause(toState(main), now) : {};
      await admin.from("timers").update({ ...patch, auto_final_table: true }).eq("id", main.id);
    }
    const llNow = ll ?? (await admin.from("timers").select("*").eq("game_day_id", dayId).eq("kind", "ll").maybeSingle()).data;
    if (llNow && !llNow.fast && !llNow.auto_final_table) {
      await admin.from("timers").update({ ...setFast(toState(llNow), now, true), auto_final_table: true }).eq("id", llNow.id);
    }
  }
}
