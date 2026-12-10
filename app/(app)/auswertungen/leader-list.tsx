import { PlayerLink } from "@/components/player-link";
import { Card, CardBody, CardHeader } from "@/components/ui";
import type { PlayerInfo } from "@/lib/stats-data";

export type LeaderItem = { player_id: string; value: string; sub?: string };

/** Kompakte Bestenliste (Top 10) für eine Kennzahl. */
export function LeaderList({ title, hint, items, players }: { title: string; hint?: string; items: LeaderItem[]; players: Map<string, PlayerInfo> }) {
  return (
    <Card className="rail">
      <CardHeader title={title} description={hint} />
      <CardBody>
        <ol className="flex flex-col text-sm">
          {items.map((l, i) => (
            <li key={`${l.player_id}-${i}`} className="flex items-baseline justify-between gap-3 border-b border-border/50 py-1.5 last:border-0">
              <span className="flex items-baseline gap-2">
                <span className={i < 3 ? "w-6 text-right font-semibold text-primary tabular-nums" : "w-6 text-right text-muted-foreground tabular-nums"}>{i + 1}.</span>
                <PlayerLink id={l.player_id} name={players.get(l.player_id)?.nickname ?? "?"} />
              </span>
              <span className="text-right">
                <span className="font-semibold tabular-nums">{l.value}</span>
                {l.sub ? <span className="ml-2 text-xs text-muted-foreground">{l.sub}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
