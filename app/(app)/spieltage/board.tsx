import { Badge, Card, CardBody, CardHeader } from "@/components/ui";
import type { EntryRow } from "@/lib/game-days";
import { fmt, type Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Plätze wie beim Abschluss: Aktive vorn, dann nach Ausscheide-Reihenfolge rückwärts. */
export function provisionalPlaces(entries: EntryRow[]): Map<string, number> {
  const active = entries.filter((e) => e.out_seq == null).length;
  const out = entries.filter((e) => e.out_seq != null).sort((a, b) => (b.out_seq ?? 0) - (a.out_seq ?? 0));
  return new Map(out.map((e, i) => [e.id, active + i + 1]));
}

export function groupByTable(entries: EntryRow[]) {
  const tables = new Map<number, EntryRow[]>();
  for (const e of entries.filter((x) => x.out_seq == null)) {
    const key = e.table_no ?? 0;
    tables.set(key, [...(tables.get(key) ?? []), e]);
  }
  return [...tables.entries()]
    .sort((a, b) => (a[0] || 99) - (b[0] || 99))
    .map(([table, list]) => ({ table, list: list.sort((a, b) => (a.seat_no ?? 99) - (b.seat_no ?? 99)) }));
}

/** Live-Stand zum Zuschauen: Tische mit Aktiven und Liste der Ausgeschiedenen. */
export function LiveBoard({ t, entries }: { t: Dictionary; entries: EntryRow[] }) {
  const places = provisionalPlaces(entries);
  const out = entries.filter((e) => e.out_seq != null).sort((a, b) => (b.out_seq ?? 0) - (a.out_seq ?? 0));
  const active = entries.length - out.length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-medium">{fmt(t.gameDays.stillIn, { n: active, total: entries.length })}</p>
      <div className="grid gap-4 md:grid-cols-3">
        {groupByTable(entries).map(({ table, list }) => (
          <Card key={table} className="rail">
            <CardHeader title={table ? fmt(t.gameDays.table, { n: table }) : t.gameDays.noTable} />
            <CardBody className="pt-3">
              <ul className="flex flex-col gap-1 text-sm">
                {list.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <span>
                      {e.seat_no ? <span className="mr-2 text-xs text-muted-foreground">{e.seat_no}</span> : null}
                      {e.players?.nickname}
                      {e.ll_winner ? <Badge className="ml-2" tone="primary">{t.gameDays.live.llWinner}</Badge> : null}
                    </span>
                    {e.rebuys ? <span className="text-xs text-muted-foreground">{"↻".repeat(e.rebuys)}</span> : null}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        ))}
      </div>
      {out.length ? (
        <Card className="rail">
          <CardHeader title={t.gameDays.outList} />
          <CardBody className="pt-3">
            <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {out.map((e) => (
                <li key={e.id} className={cn("flex gap-2", e.ll_played && "text-muted-foreground")}>
                  <span className="w-8 text-right tabular-nums">{fmt(t.gameDays.outAs, { n: places.get(e.id) ?? "" })}</span>
                  <span>{e.players?.nickname}</span>
                  {e.ll_played ? <Badge tone="neutral">{t.gameDays.live.llPlays}</Badge> : null}
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
