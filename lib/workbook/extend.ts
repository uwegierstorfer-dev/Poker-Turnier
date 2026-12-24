import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { matchPlayers } from "./match";
import { nextFilename, RankingWorkbook, WorkbookError, type DayInput } from "./ranking";

export type WorkbookCheck = {
  cycle: string;
  lastDay: number;
  filename: string;
  days: { number: number; date: string; participants: number; waived: boolean }[];
  unknown: { id: string; nickname: string }[];
  freeNames: string[];
  differences: { day: number; name: string; app: number; excel: number }[];
};

/**
 * Vergleicht die hochgeladene Mappe mit der App und ergänzt auf Wunsch alle abgeschlossenen Spieltage, die darin noch fehlen.
 * `assign`: Entscheidung für Spieler ohne Treffer (Spieler-ID → Name in der Mappe, leer = neue Zeile).
 */
export async function extendWorkbook(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: { name: string; data: Uint8Array },
  assign: Record<string, string> | null,
): Promise<{ check: WorkbookCheck; result: Uint8Array | null }> {
  const book = new RankingWorkbook(file.data);
  const { data: cycle } = await supabase.from("cycles").select("id, label, cycle_cash(final_fee)").eq("number", book.cycleNumber).maybeSingle();
  if (!cycle) throw new WorkbookError("structure");
  const [{ data: days, error }, { data: people, error: peopleError }] = await Promise.all([
    supabase
      .from("game_days")
      .select(
        "id, number, played_on, results(player_id, place, points, rebuys, lucky_loser), entries(player_id, paid, created_at), game_day_cash(final_pot_waived)",
      )
      .eq("cycle_id", cycle.id)
      .eq("kind", "regular")
      .eq("status", "closed")
      .order("number"),
    supabase.from("players").select("id, nickname, player_aliases(alias)"),
  ]);
  if (error || peopleError) throw new Error((error ?? peopleError)!.message);

  const rows = book.players();
  const names = rows.map((r) => r.name);
  const matched = matchPlayers((people ?? []).map((p) => ({ id: p.id, nickname: p.nickname, aliases: p.player_aliases.map((a) => a.alias) })), names);
  const nickname = new Map((people ?? []).map((p) => [p.id, p.nickname]));
  const taken = new Set(matched.values());
  const freeNames = names.filter((n) => !taken.has(n)).sort((a, b) => a.localeCompare(b, "de"));

  // Nur lückenlos anschließende Spieltage, sonst stimmen Vormonat und Summen nicht
  const lastDay = book.lastDay();
  const missing: NonNullable<typeof days> = [];
  for (const d of days ?? []) if (d.number === lastDay + missing.length + 1) missing.push(d);

  const differences: WorkbookCheck["differences"] = [];
  for (const d of (days ?? []).filter((x) => x.number <= lastDay)) {
    const app = new Map(d.results.filter((r) => r.points > 0).map((r) => [matched.get(r.player_id) ?? nickname.get(r.player_id) ?? "?", r.points]));
    const excel = new Map(rows.map((r) => [r.name, r.points[d.number - 1] ?? 0]));
    for (const name of new Set([...app.keys(), ...excel.keys()])) {
      const [a, e] = [app.get(name) ?? 0, excel.get(name) ?? 0];
      if (a !== e) differences.push({ day: d.number, name, app: a, excel: e });
    }
  }
  const unknown = [...new Set(missing.flatMap((d) => d.results.map((r) => r.player_id)))]
    .filter((id) => !matched.has(id))
    .map((id) => ({ id, nickname: nickname.get(id) ?? "?" }));

  const today = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Berlin" }).format(new Date());
  const check: WorkbookCheck = {
    cycle: cycle.label,
    lastDay,
    filename: nextFilename(file.name, missing.at(-1)?.number ?? lastDay, today),
    days: missing.map((d) => ({
      number: d.number,
      date: d.played_on ?? "",
      participants: d.results.length,
      waived: d.game_day_cash?.final_pot_waived ?? false,
    })),
    unknown,
    freeNames,
    differences,
  };
  if (!assign || !missing.length) return { check, result: null };

  const used = new Set<string>();
  for (const u of unknown) {
    const chosen = assign[u.id] || u.nickname;
    const existing = Boolean(assign[u.id]);
    if (used.has(chosen) || (existing ? !freeNames.includes(chosen) : names.includes(chosen))) throw new WorkbookError("name", chosen);
    used.add(chosen);
    matched.set(u.id, chosen);
  }
  for (const d of missing) {
    const entries = new Map(d.entries.map((e) => [e.player_id, e]));
    const order = [...d.results].sort(
      (a, b) =>
        (entries.get(a.player_id)?.created_at ?? "").localeCompare(entries.get(b.player_id)?.created_at ?? "") ||
        matched.get(a.player_id)!.localeCompare(matched.get(b.player_id)!, "de"),
    );
    const input: DayInput = {
      number: d.number,
      date: d.played_on ?? "",
      finalPotWaived: d.game_day_cash?.final_pot_waived ?? false,
      finalFee: cycle.cycle_cash?.final_fee ?? 5,
      entries: order.map((r) => ({
        name: matched.get(r.player_id)!,
        paid: entries.get(r.player_id)?.paid ?? true,
        rebuys: r.rebuys,
        luckyLoser: r.lucky_loser,
        place: r.place,
        points: r.points,
      })),
    };
    book.addDay(input);
  }
  return { check, result: book.save() };
}
