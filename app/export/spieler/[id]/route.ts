import { requireAdmin } from "@/lib/auth";
import { isoDate, xlsxResponse } from "@/lib/excel";
import { getDictionary } from "@/lib/i18n";
import { chronological, perCycle, summarize } from "@/lib/stats";
import { loadPlayers, loadStatRows } from "@/lib/stats-data";

/** Spielerprofil als Excel: Übersicht, je Zyklus, alle Ergebnisse (nur Admins). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const [t, { id }] = await Promise.all([getDictionary(), params]);
  const player = (await loadPlayers()).get(id);
  if (!player) return new Response("Not found", { status: 404 });
  const all = await loadStatRows();
  const mine = all.filter((r) => r.player_id === id);
  const sum = summarize(mine);
  const s = t.stats;
  return xlsxResponse(`Spieler_${player.nickname}.xlsx`, [
    {
      sheet: s.profileSheet,
      header: [s.metric, s.value],
      widths: [28, 12],
      rows: [
        [s.games, sum.games],
        [s.points, sum.points],
        [s.finalTables, sum.finalTables],
        [s.ftRateLabel, { value: sum.ftRate, format: "0%" }],
        [s.avgLabel, { value: sum.avgPoints, format: "0.00" }],
        [s.wins, sum.wins],
        [s.seconds, sum.seconds],
        [s.thirds, sum.thirds],
        [s.streak, sum.longestStreak],
        [t.export.rebuys, sum.rebuys],
        [t.export.luckyLoser, sum.llGames],
      ],
    },
    {
      sheet: s.byCycle,
      header: [s.cycle, s.rank, s.points, s.games, s.finalTables, s.wins],
      widths: [12, 8, 10, 12, 12, 8],
      rows: perCycle(all, id).map((c) => [c.label, c.rank, c.summary.points, c.summary.games, c.summary.finalTables, c.summary.wins]),
    },
    {
      sheet: s.results,
      header: [s.cycle, s.gameDay, t.export.date, s.rank, s.points, t.export.rebuys, t.export.luckyLoser],
      widths: [12, 10, 14, 8, 10, 10, 12],
      rows: chronological(mine).map((r) => [
        r.cycle_label,
        r.day_number,
        r.played_on ? { value: isoDate(r.played_on)!, format: "dd.mm.yyyy" } : null,
        r.place,
        r.points,
        r.rebuys,
        r.lucky_loser ? t.common.yes : "",
      ]),
    },
  ]);
}
