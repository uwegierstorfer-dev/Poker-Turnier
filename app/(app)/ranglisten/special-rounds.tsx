import { PlayerLink } from "@/components/player-link";
import { Badge, Card, CardBody, CardHeader, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import { kindHidden, SPECIAL_TABS, type SpecialKind } from "@/lib/special-rounds";
import type { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Db = Awaited<ReturnType<typeof createClient>>;
const MEDALS = ["🥇", "🥈", "🥉"];
const ORDER: SpecialKind[] = SPECIAL_TABS.map((s) => s.kind);

/**
 * Reiter Finals: je Zyklus (neuester oben) Finale, kleines Finale und Ladies' Table nebeneinander.
 * Benutzer sehen nur freigegebene Runden, Admins alle (ausgeblendete mit Hinweis).
 */
export async function FinalsOverview({
  supabase,
  t,
  locale,
  isAdmin,
  hidden,
}: {
  supabase: Db;
  t: Dictionary;
  locale: Locale;
  isAdmin: boolean;
  hidden: readonly string[];
}) {
  const kinds = ORDER.filter((k) => isAdmin || !kindHidden(hidden, k));
  const { data } = kinds.length
    ? await supabase.from("game_days").select("id, kind, played_on, cycles(label, number)").in("kind", kinds).eq("status", "closed")
    : { data: [] };
  const days = (data ?? []).map((d) => ({ ...d, kind: d.kind as SpecialKind }));
  if (!days.length) {
    return (
      <Card className="rail">
        <CardBody>
          <EmptyState title={t.rankings.finalsEmpty}>{t.rankings.finalsEmptyHint}</EmptyState>
        </CardBody>
      </Card>
    );
  }
  const { data: results } = await supabase
    .from("results")
    .select("game_day_id, place, player_id, players(nickname)")
    .in(
      "game_day_id",
      days.map((d) => d.id),
    );
  const cycles = [...new Map(days.map((d) => [d.cycles?.number ?? 0, d.cycles?.label ?? ""])).entries()].sort((a, b) => b[0] - a[0]);

  return (
    <div className="flex flex-col gap-8">
      {cycles.map(([number, label]) => {
        const rounds = days.filter((d) => (d.cycles?.number ?? 0) === number).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
        const date = rounds.find((r) => r.played_on)?.played_on;
        return (
          <section key={number}>
            <h2 className="mb-3 text-lg font-semibold">
              {fmt(t.rankings.cycle, { label })}
              <span className="ml-2 text-sm font-normal text-muted-foreground">{date ? formatDate(date, locale) : t.archive.dateUnknown}</span>
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {rounds.map((d) => {
                const rows = (results ?? []).filter((r) => r.game_day_id === d.id && r.place != null).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
                return (
                  <Card key={d.id} className="rail">
                    <CardHeader
                      title={roundTitle(t, d.kind)}
                      action={kindHidden(hidden, d.kind) ? <Badge tone="warning">{t.rankings.hiddenForUsers}</Badge> : undefined}
                    />
                    <CardBody className="pt-2">
                      <ol className="space-y-1 text-sm">
                        {rows.map((r) => (
                          <li key={r.player_id} className={cn("flex items-center gap-3 rounded-lg px-2 py-1", r.place === 1 && "bg-primary/10")}>
                            <span className={cn("w-7 text-right tabular-nums", (r.place ?? 99) <= 3 ? "font-semibold text-primary" : "text-muted-foreground")}>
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
          </section>
        );
      })}
    </div>
  );
}

function roundTitle(t: Dictionary, kind: SpecialKind): string {
  return { final: t.gameDays.final, small_final: t.gameDays.smallFinal, ladies: t.gameDays.ladies }[kind];
}
