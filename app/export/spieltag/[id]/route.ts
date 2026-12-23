import { requireAdmin } from "@/lib/auth";
import { isoDate, xlsxResponse } from "@/lib/excel";
import { dayTitle } from "@/lib/game-days";
import { getDictionary } from "@/lib/i18n";

/** Ergebnisse eines abgeschlossenen Spieltags als Excel (nur Admins). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireAdmin();
  const [t, { id }] = await Promise.all([getDictionary(), params]);
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const { data: day } = await supabase
    .from("game_days")
    .select("number, kind, played_on, participants, cycles(label), results(place, points, rebuys, lucky_loser, players(nickname))")
    .eq("id", id)
    .maybeSingle();
  if (!day) return new Response("Not found", { status: 404 });
  const s = t.stats;
  const rows = [...day.results].sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (a.players?.nickname ?? "").localeCompare(b.players?.nickname ?? "", "de"));
  const title = `${day.cycles?.label ?? ""} ${day.kind === "regular" ? `Spieltag ${day.number}` : dayTitle(t, day)}`.trim();
  return xlsxResponse(`${title}.xlsx`, [
    {
      sheet: title,
      header: [t.rankings.place, t.rankings.player, s.points, t.export.rebuys, t.export.luckyLoser, t.export.date],
      widths: [8, 24, 10, 10, 12, 14],
      rows: rows.map((r, i) => [
        r.place,
        r.players?.nickname ?? "",
        r.points,
        r.rebuys,
        r.lucky_loser ? t.common.yes : "",
        i === 0 && day.played_on ? { value: isoDate(day.played_on)!, format: "dd.mm.yyyy" } : null,
      ]),
    },
  ]);
}
