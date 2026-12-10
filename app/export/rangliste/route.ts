import { requireAdmin } from "@/lib/auth";
import { xlsxResponse } from "@/lib/excel";
import { getDictionary } from "@/lib/i18n";
import { getCurrentCycle } from "@/lib/standings";

/** Rangliste als Excel: ?ansicht=allzeit, ?zyklus=<Nummer> oder laufender Zyklus (nur Admins). */
export async function GET(request: Request) {
  const { supabase } = await requireAdmin();
  const t = await getDictionary();
  const sp = new URL(request.url).searchParams;
  const allTime = sp.get("ansicht") === "allzeit";
  let cycle: { id: string; label: string } | null = null;
  if (!allTime) {
    const no = Number(sp.get("zyklus"));
    cycle = Number.isInteger(no) && no > 0
      ? (await supabase.from("cycles").select("id, label").eq("number", no).maybeSingle()).data
      : await getCurrentCycle();
    if (!cycle) return new Response("Not found", { status: 404 });
  }
  const { data, error } = await supabase.rpc("standings", cycle ? { p_cycle_id: cycle.id } : {});
  if (error) return new Response(error.message, { status: 500 });
  const r = t.rankings;
  const name = allTime ? r.allTime : cycle!.label;
  return xlsxResponse(`Rangliste_${name}.xlsx`, [
    {
      sheet: name,
      header: [r.place, r.player, r.points, r.finalTables, r.wins, t.stats.seconds, t.stats.thirds, r.games],
      widths: [8, 24, 10, 12, 8, 8, 8, 12],
      rows: (data ?? [])
        .filter((s) => s.points > 0)
        .map((s) => [s.rank, s.nickname, s.points, s.final_tables, s.wins, s.seconds, s.thirds, s.games]),
    },
  ]);
}
