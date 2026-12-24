import "server-only";
import { createClient } from "@/lib/supabase/server";
import { countEntries, countResults, gameDayCash } from "@/lib/tournament";

export const euro = (n: number) => `${n.toLocaleString("de-DE")} €`;

/** Zyklen mit Kassen-Auswertung (Zeile in cycle_cash), neueste zuerst. */
export async function loadCashCycles() {
  const supabase = await createClient();
  const { data } = await supabase.from("cycles").select("id, number, label, status, cycle_cash!inner(cycle_id)").order("number", { ascending: false });
  return (data ?? []).map(({ id, number, label, status }) => ({ id, number, label, status }));
}

/**
 * Kasse eines Zyklus: Werte, alle Spieltage und der Finaltopf (nur abgeschlossene Spieltage).
 * null, wenn der Zyklus keine Auswertung hat. Nur für Admins (RLS liefert sonst nichts).
 */
export async function loadCycleCash(cycleId: string) {
  const supabase = await createClient();
  const [{ data: settings }, { data }] = await Promise.all([
    supabase.from("cycle_cash").select("*").eq("cycle_id", cycleId).maybeSingle(),
    supabase
      .from("game_days")
      .select(
        "id, number, kind, status, played_on, entries(paid, rebuys, ll_played), results(rebuys, lucky_loser), game_day_cash(expenses, expenses_note, final_pot_waived, waive_reason)",
      )
      .eq("cycle_id", cycleId)
      .in("kind", ["regular", "final"])
      .order("number"),
  ]);
  if (!settings) return null;
  const percents = [settings.payout_1, settings.payout_2, settings.payout_3, settings.payout_4];

  const days = (data ?? []).map((d) => {
    const imported = d.entries.length === 0 && d.results.length > 0;
    const extra = {
      expenses: d.game_day_cash?.expenses ?? 0,
      expenses_note: d.game_day_cash?.expenses_note ?? null,
      final_pot_waived: d.game_day_cash?.final_pot_waived ?? false,
      waive_reason: d.game_day_cash?.waive_reason ?? null,
    };
    const counts = imported ? countResults(d.results) : countEntries(d.entries);
    return {
      id: d.id,
      number: d.number,
      kind: d.kind,
      status: d.status,
      played_on: d.played_on,
      imported,
      participants: imported ? d.results.length : d.entries.length,
      ...extra,
      // Das Finale hat keine eigenen Einnahmen, es zahlt den Finaltopf aus.
      cash: d.kind === "regular" ? gameDayCash(settings, counts, extra, percents) : null,
    };
  });
  const pot = days.reduce((s, d) => s + (d.status === "closed" && d.cash ? d.cash.finalPot : 0), 0);
  return { settings, days, pot };
}

export type CycleCash = NonNullable<Awaited<ReturnType<typeof loadCycleCash>>>;
