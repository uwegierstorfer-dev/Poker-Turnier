import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import type { Trend } from "@/lib/ranking";
import { PlayerLink } from "@/components/player-link";
import { cn } from "@/lib/utils";

export type RankingRow = {
  player_id: string;
  nickname: string;
  rank: number;
  points: number;
  final_tables: number;
  wins: number;
  games?: number;
  trend?: Trend;
  trendDiff?: number;
};

function TrendMark({ t, dir, diff }: { t: Dictionary; dir?: Trend; diff?: number }) {
  if (!dir) return null;
  if (dir === "new") return <span className="text-xs font-medium text-primary">{t.rankings.newEntry}</span>;
  if (dir === "same") return <span className="text-muted-foreground" title={t.rankings.same} aria-label={t.rankings.same}>–</span>;
  const label = fmt(dir === "up" ? t.rankings.up : t.rankings.down, { n: diff ?? 0 });
  return (
    <span className={cn("text-xs font-medium tabular-nums", dir === "up" ? "text-success" : "text-danger")} title={label} aria-label={label}>
      {dir === "up" ? "▲" : "▼"}
      {diff}
    </span>
  );
}

/** Rangliste als Tabelle; die ersten `highlight` Plätze werden markiert (z. B. TopTen-Finale). */
export function RankingTable({
  t,
  rows,
  highlight = 0,
  showTrend = false,
  showGames = false,
}: {
  t: Dictionary;
  rows: RankingRow[];
  highlight?: number;
  showTrend?: boolean;
  showGames?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="w-14 px-3 py-2 text-right font-medium">{t.rankings.place}</th>
            {showTrend ? <th className="w-12 px-2 py-2 text-center font-medium">{t.rankings.trend}</th> : null}
            <th className="px-3 py-2 font-medium">{t.rankings.player}</th>
            <th className="px-3 py-2 text-right font-medium">{t.rankings.points}</th>
            <th className="px-3 py-2 text-right font-medium">
              <abbr title={t.rankings.finalTables} className="no-underline">
                {t.rankings.finalTablesShort}
              </abbr>
            </th>
            <th className="px-3 py-2 text-right font-medium">{t.rankings.wins}</th>
            {showGames ? <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">{t.rankings.games}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.player_id}
              className={cn("border-b border-border/60 last:border-0", r.rank <= highlight && "bg-primary/5")}
            >
              <td className={cn("px-3 py-2 text-right tabular-nums", r.rank <= 3 ? "font-semibold text-primary" : "text-muted-foreground")}>
                {r.rank}.
              </td>
              {showTrend ? (
                <td className="px-2 py-2 text-center">
                  <TrendMark t={t} dir={r.trend} diff={r.trendDiff} />
                </td>
              ) : null}
              <td className="px-3 py-2 font-medium">
                <PlayerLink id={r.player_id} name={r.nickname} />
              </td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.points}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.final_tables}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{r.wins}</td>
              {showGames ? <td className="hidden px-3 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{r.games}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
