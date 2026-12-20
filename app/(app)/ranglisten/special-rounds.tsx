import { PlayerLink } from "@/components/player-link";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import type { createClient } from "@/lib/supabase/server";
import type { SpecialKind } from "@/lib/special-rounds";
import { cn } from "@/lib/utils";

type Db = Awaited<ReturnType<typeof createClient>>;
const MEDALS = ["🥇", "🥈", "🥉"];

/** Alle abgeschlossenen Runden einer Art (Finale, kleines Finale, Damenrunde), neueste zuerst, mit Platzierungen. */
export async function SpecialRoundsList({ supabase, t, locale, kind }: { supabase: Db; t: Dictionary; locale: Locale; kind: SpecialKind }) {
  const r = t.rankings;
  const text = {
    final: { title: r.finalOf, empty: r.finalsEmpty, hint: r.finalsEmptyHint },
    small_final: { title: r.smallFinalOf, empty: r.smallFinalsEmpty, hint: r.specialEmptyHint },
    ladies: { title: r.ladiesOf, empty: r.ladiesEmpty, hint: r.specialEmptyHint },
  }[kind];
  const { data: days } = await supabase
    .from("game_days")
    .select("id, played_on, cycles(label, number)")
    .eq("kind", kind)
    .eq("status", "closed");
  const finals = (days ?? []).sort((a, b) => (b.cycles?.number ?? 0) - (a.cycles?.number ?? 0));
  if (!finals.length) {
    return (
      <Card className="rail">
        <CardBody>
          <EmptyState title={text.empty}>{text.hint}</EmptyState>
        </CardBody>
      </Card>
    );
  }
  const { data: results } = await supabase
    .from("results")
    .select("game_day_id, place, points, player_id, players(nickname)")
    .in(
      "game_day_id",
      finals.map((f) => f.id),
    );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {finals.map((f) => {
        const rows = (results ?? [])
          .filter((r) => r.game_day_id === f.id && r.place != null)
          .sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
        return (
          <Card key={f.id} className="rail">
            <CardHeader
              title={fmt(text.title, { label: f.cycles?.label ?? "" })}
              description={f.played_on ? formatDate(f.played_on, locale) : t.archive.dateUnknown}
            />
            <CardBody className="pt-2">
              <ol className="space-y-1 text-sm">
                {rows.map((r) => (
                  <li key={r.player_id} className={cn("flex items-center gap-3 rounded-lg px-2 py-1", r.place === 1 && "bg-primary/10")}>
                    <span className={cn("w-8 text-right tabular-nums", (r.place ?? 99) <= 3 ? "font-semibold text-primary" : "text-muted-foreground")}>
                      {r.place}.
                    </span>
                    <span className="w-5 text-center">{MEDALS[(r.place ?? 0) - 1] ?? ""}</span>
                    <span className={cn("flex-1", r.place === 1 ? "font-semibold" : "font-medium")}>
                      <PlayerLink id={r.player_id} name={r.players?.nickname ?? "?"} />
                    </span>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
