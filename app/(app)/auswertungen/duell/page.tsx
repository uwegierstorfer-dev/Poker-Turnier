import Link from "next/link";
import { StatTile } from "@/components/stat-tile";
import { Button, ButtonLink, Card, CardBody, CardHeader, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { groupBy, headToHead } from "@/lib/stats";
import { canSeeStats, loadPlayers, loadStatRows } from "@/lib/stats-data";
import { cn } from "@/lib/utils";

export default async function DuelPage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const [{ profile, isAdmin }, t, locale, sp] = await Promise.all([requireMember(), getDictionary(), getLocale(), searchParams]);
  const [all, players] = await Promise.all([loadStatRows(), loadPlayers()]);
  const s = t.stats;
  const viewer = { isAdmin, playerId: profile.player_id };
  const active = new Set(all.map((r) => r.player_id));
  const choices = [...players.values()].filter((p) => active.has(p.id) && canSeeStats(p, viewer));
  const pick = (v?: string) => choices.find((p) => p.id === v);
  const a = pick(sp.a) ?? pick(profile.player_id ?? undefined);
  const b = pick(sp.b);
  const duel = a && b && a.id !== b.id ? headToHead(all.filter((r) => r.player_id === a.id), all.filter((r) => r.player_id === b.id)) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={s.duel}
        description={s.duelSubtitle}
        action={
          <ButtonLink href="/auswertungen" variant="secondary">
            {t.nav.stats}
          </ButtonLink>
        }
      />
      <Card className="rail">
        <CardBody>
          <form method="get" className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            {(["a", "b"] as const).map((key) => (
              <Field key={key} label={key === "a" ? s.playerA : s.playerB} htmlFor={`duel-${key}`}>
                <Select id={`duel-${key}`} name={key} defaultValue={(key === "a" ? a : b)?.id ?? ""} required>
                  <option value="" disabled>
                    {s.choosePlayer}
                  </option>
                  {choices.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nickname}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
            <Button type="submit">{s.compareNow}</Button>
          </form>
        </CardBody>
      </Card>

      {!duel || !a || !b ? (
        <Card>
          <EmptyState title={s.duelEmpty} />
        </Card>
      ) : !duel.common ? (
        <Card>
          <EmptyState title={fmt(s.neverMet, { a: a.nickname, b: b.nickname })} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={s.common} value={duel.common} />
            <StatTile label={fmt(s.ahead, { name: a.nickname })} value={duel.aAhead} sub={fmt(s.pointsN, { n: duel.aPoints })} />
            <StatTile label={fmt(s.ahead, { name: b.nickname })} value={duel.bAhead} sub={fmt(s.pointsN, { n: duel.bPoints })} />
            <StatTile label={s.bothOut} value={duel.bothOut} />
          </div>

          <Card className="rail">
            <CardHeader title={s.byCycle} />
            <CardBody className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">{s.cycle}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.common}</th>
                    <th className="px-3 py-2 text-right font-medium">{a.nickname}</th>
                    <th className="px-3 py-2 text-right font-medium">{b.nickname}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...groupBy(duel.days, (d) => d.row.cycle_label)].reverse().map(([label, days]) => (
                    <tr key={label} className="border-b border-border/60 last:border-0">
                      <td className="px-3 py-2">{label}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{days.length}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{days.filter((d) => d.winner === "a").length}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{days.filter((d) => d.winner === "b").length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>

          <Card className="rail">
            <CardHeader title={s.commonDays} description={s.duelRule} />
            <CardBody className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">{s.gameDay}</th>
                    <th className="px-3 py-2 text-right font-medium">{a.nickname}</th>
                    <th className="px-3 py-2 text-right font-medium">{b.nickname}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...duel.days].reverse().map((d) => (
                    <tr key={d.row.game_day_id} className="border-b border-border/60 last:border-0">
                      <td className="px-3 py-2">
                        <Link href={`/archiv/${d.row.cycle_number}/${d.row.day_number}`} className="hover:text-primary hover:underline">
                          {fmt(s.dayOf, { n: d.row.day_number, cycle: d.row.cycle_label })}
                        </Link>
                        {d.row.played_on ? (
                          <span className="ml-2 text-xs text-muted-foreground">{new Date(d.row.played_on).toLocaleDateString(locale)}</span>
                        ) : null}
                      </td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", d.winner === "a" && "font-semibold text-primary")}>{d.a ? `${d.a}.` : "–"}</td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", d.winner === "b" && "font-semibold text-primary")}>{d.b ? `${d.b}.` : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
