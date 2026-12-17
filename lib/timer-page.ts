import "server-only";
import type { TimerLabels } from "@/components/timer/live-timer";
import type { Dictionary } from "@/lib/i18n";
import { getPublishableKey, getSupabaseUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { parseLevels } from "@/lib/timer";
import type { TimerRow } from "@/lib/timers-server";

/** Laufender Spieltag mit Timern und Teilnehmerzahlen (für Timer-Seite und Vollbild). */
export async function loadTimerContext() {
  const supabase = await createClient();
  const { data: day } = await supabase
    .from("game_days")
    .select("id, kind, number, played_on, cycles(label)")
    .eq("status", "live")
    .order("played_on", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (!day) return null;
  const [{ data: timers }, { data: entries }] = await Promise.all([
    supabase.from("timers").select("*").eq("game_day_id", day.id),
    supabase.from("entries").select("out_seq, ll_winner, ll_played").eq("game_day_id", day.id),
  ]);
  const list = (entries ?? []) as { out_seq: number | null; ll_winner: boolean; ll_played: boolean }[];
  return {
    day,
    main: (timers ?? []).find((t) => t.kind === "main") as TimerRow | undefined,
    ll: (timers ?? []).find((t) => t.kind === "ll") as TimerRow | undefined,
    total: list.length,
    active: list.filter((e) => e.out_seq == null).length,
    llPlayers: list.filter((e) => e.ll_played).length,
    realtime: { url: getSupabaseUrl(), anonKey: getPublishableKey() },
  };
}

export function timerLabels(t: Dictionary): TimerLabels {
  return {
    level: t.timer.level,
    break: t.timer.break,
    breakUntil: t.timer.breakUntil,
    paused: t.timer.paused,
    idle: t.timer.idle,
    finished: t.timer.finished,
    waiting: t.timer.waiting,
    ante: t.timer.ante,
    next: t.timer.next,
    nextBreak: t.timer.nextBreak,
    breakIn: t.timer.breakIn,
    rebuyOpen: t.timer.rebuyOpen,
    soundOn: t.timer.soundOn,
    soundActive: t.timer.soundActive,
    fast: t.timer.fast,
  };
}

/** Timer-Zeile für den Client (Stufen bereinigt). */
export function timerProps(row: TimerRow) {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    level_index: row.level_index,
    ends_at: row.ends_at,
    remaining_ms: row.remaining_ms,
    break_ends_at: row.break_ends_at,
    fast: row.fast,
    levels: parseLevels(row.levels),
  };
}
