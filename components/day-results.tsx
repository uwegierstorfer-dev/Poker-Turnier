import { PlayerLink } from "@/components/player-link";
import { Alert, Badge, Card, CardBody, EmptyState } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

export type DayResult = {
  id: string;
  place: number | null;
  points: number;
  rebuys: number;
  lucky_loser: boolean;
  source: string;
  player_id: string;
  players: { nickname: string } | null;
};

/** Spalten für Abfragen: results(...) mit allem, was die Ergebnistabelle zeigt. */
export const DAY_RESULT_COLUMNS = "id, place, points, rebuys, lucky_loser, source, player_id, players(nickname)";

/** Platz, dann Punkte, dann Name. */
export function sortResults<T extends DayResult>(results: readonly T[], locale: string): T[] {
  return [...results].sort(
    (a, b) =>
      (a.place ?? 999) - (b.place ?? 999) ||
      b.points - a.points ||
      (a.players?.nickname ?? "").localeCompare(b.players?.nickname ?? "", locale),
  );
}

/** Ergebnistabelle eines Spieltags (Archiv und Spieltage): Platz, Spieler, Punkte, Re-Buys, Lucky Loser. */
export function DayResults({ t, results }: { t: Dictionary; results: readonly DayResult[] }) {
  const onlyRanking = results.length > 0 && results.every((r) => r.source === "ranking");
  return (
    <>
      {onlyRanking ? <Alert>{t.archive.fromRanking}</Alert> : null}
      <Card className="rail">
        <CardBody className="px-2 py-3 sm:px-5">
          {results.length === 0 ? (
            <EmptyState title={t.archive.noResults} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="w-14 px-3 py-2 text-right font-medium">{t.rankings.place}</th>
                    <th className="px-3 py-2 font-medium">{t.rankings.player}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.rankings.points}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.archive.rebuys}</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} className={cn("border-b border-border/60 last:border-0", r.points > 0 && "bg-primary/5")}>
                      <td className={cn("px-3 py-2 text-right tabular-nums", r.place && r.place <= 3 ? "font-semibold text-primary" : "text-muted-foreground")}>
                        {r.place ? `${r.place}.` : ""}
                      </td>
                      <td className="px-3 py-2 font-medium">
                        <PlayerLink id={r.player_id} name={r.players?.nickname ?? "?"} />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.points || ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.rebuys || ""}</td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1">
                          {r.lucky_loser ? <Badge>{t.archive.luckyLoser}</Badge> : null}
                          {r.source === "ranking" && !onlyRanking ? <Badge tone="warning">{t.archive.fromRankingBadge}</Badge> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </>
  );
}
