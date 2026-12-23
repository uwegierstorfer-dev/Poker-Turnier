import Link from "next/link";
import { notFound } from "next/navigation";
import { BarsChart, RankChart } from "@/components/charts";
import { PlayerLink } from "@/components/player-link";
import { StatTile } from "@/components/stat-tile";
import { ButtonLink, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { chronological, perCycle, placeDistribution, summarize, topOpponents } from "@/lib/stats";
import { canSeeStats, loadPlayers, loadStatRows } from "@/lib/stats-data";

export default async function PlayerProfile({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { profile, isAdmin }, t, locale] = await Promise.all([params, requireMember(), getDictionary(), getLocale()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const players = await loadPlayers();
  const player = players.get(id);
  if (!player) notFound();
  const s = t.stats;
  const back = (
    <ButtonLink href="/auswertungen" variant="secondary">
      {t.nav.stats}
    </ButtonLink>
  );

  if (!canSeeStats(player, { isAdmin, playerId: profile.player_id })) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={player.nickname} action={back} />
        <Card>
          <EmptyState title={s.hidden} />
        </Card>
      </div>
    );
  }

  const all = await loadStatRows();
  const mine = all.filter((r) => r.player_id === id);
  const sum = summarize(mine);
  const cycles = perCycle(all, id);
  const dist = placeDistribution(mine);
  const opponents = topOpponents(all, id, 6).filter((o) => players.get(o.player_id));
  const recent = chronological(mine).reverse().slice(0, 12);
  const num = (n: number, digits = 0) => n.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const pct = (n: number) => `${num(n * 100, 0)} %`;
  const own = profile.player_id === id;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={player.nickname}
        description={own && !player.stats_public ? s.hiddenOwn : s.profileSubtitle}
        action={
          <>
            {isAdmin ? (
              <ButtonLink href={`/export/spieler/${id}`} variant="secondary" prefetch={false}>
                ⬇ {t.export.excel}
              </ButtonLink>
            ) : null}
            <ButtonLink href={`/auswertungen/duell?a=${id}`} variant="secondary">
              {s.compare}
            </ButtonLink>
            {back}
          </>
        }
      />

      {!mine.length ? (
        <Card>
          <EmptyState title={s.noGames} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile label={s.games} value={sum.games} sub={fmt(s.cyclesPlayed, { n: cycles.length })} />
            <StatTile label={s.points} value={sum.points} sub={fmt(s.perGame, { n: num(sum.avgPoints, 1) })} />
            <StatTile label={s.finalTables} value={sum.finalTables} sub={fmt(s.rate, { n: pct(sum.ftRate) })} />
            <StatTile label={s.wins} value={sum.wins} sub={fmt(s.secondsThirds, { a: sum.seconds, b: sum.thirds })} />
            <StatTile label={s.streak} value={sum.longestStreak} sub={fmt(s.rebuysLl, { a: sum.rebuys, b: sum.llGames })} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rail">
              <CardHeader title={s.pointsPerCycle} />
              <CardBody>
                <BarsChart valueLabel={s.points} data={cycles.map((c) => ({ label: c.label, value: c.summary.points }))} />
              </CardBody>
            </Card>
            <Card className="rail">
              <CardHeader title={s.rankPerCycle} description={s.rankHint} />
              <CardBody>
                <RankChart
                  valueLabel={s.rank}
                  data={cycles.filter((c) => c.rank).map((c) => ({ label: c.label, value: c.rank!, hint: `${c.label} · ${fmt(s.ofPlayers, { n: c.players })}` }))}
                />
              </CardBody>
            </Card>
          </div>

          <Card className="rail">
            <CardHeader title={s.byCycle} />
            <CardBody className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">{s.cycle}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.rank}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.points}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.games}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.finalTablesShort}</th>
                    <th className="px-3 py-2 text-right font-medium">{s.wins}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...cycles].reverse().map((c) => (
                    <tr key={c.cycle_id} className="border-b border-border/60 last:border-0">
                      <td className="px-3 py-2">
                        <Link href={`/archiv/${c.number}`} className="hover:text-primary hover:underline">
                          {c.label}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.rank ? `${c.rank}.` : "–"}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{c.summary.points}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{c.summary.games}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{c.summary.finalTables}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{c.summary.wins}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rail">
              <CardHeader title={s.placeDistribution} description={s.dataNote} />
              <CardBody>
                <BarsChart
                  valueLabel={s.count}
                  data={dist.map((d) => ({ label: d.place ? `${d.place}.` : s.noPoints, value: d.count }))}
                />
              </CardBody>
            </Card>
            <Card className="rail min-w-0">
              <CardHeader title={s.opponents} description={fmt(s.opponentsHint, { name: player.nickname })} />
              <CardBody className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-2 py-2 sm:px-3 font-medium">{s.opponent}</th>
                      <th className="px-2 py-2 sm:px-3 text-right font-medium max-sm:hidden">{s.common}</th>
                      <th className="px-2 py-2 sm:px-3 text-right font-medium">{fmt(s.aheadOf, { name: player.nickname })}</th>
                      <th className="px-2 py-2 sm:px-3 text-right font-medium">{s.opponentAhead}</th>
                      <th className="px-2 py-2 sm:px-3 text-right font-medium">{s.level}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {opponents.map((o) => {
                      const p = players.get(o.player_id)!;
                      return (
                        <tr key={o.player_id} className="border-b border-border/60 last:border-0">
                          <td className="px-2 py-2 sm:px-3">
                            <PlayerLink id={p.id} name={p.nickname} />
                            <Link href={`/auswertungen/duell?a=${id}&b=${p.id}`} className="block whitespace-nowrap text-xs text-primary hover:underline">
                              {s.compare} →
                            </Link>
                          </td>
                          <td className="px-2 py-2 sm:px-3 text-right tabular-nums text-muted-foreground max-sm:hidden">{o.duel.common}</td>
                          <td className="px-2 py-2 sm:px-3 text-right font-semibold tabular-nums">{o.duel.aAhead}</td>
                          <td className="px-2 py-2 sm:px-3 text-right tabular-nums">{o.duel.bAhead}</td>
                          <td className="px-2 py-2 sm:px-3 text-right tabular-nums text-muted-foreground">
                            {o.duel.common - o.duel.aAhead - o.duel.bAhead}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          </div>

          <Card className="rail">
            <CardHeader title={s.recent} />
            <CardBody className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.game_day_id} className="border-b border-border/60 last:border-0">
                      <td className="px-3 py-2">
                        <Link href={`/archiv/${r.cycle_number}/${r.day_number}`} className="hover:text-primary hover:underline">
                          {fmt(s.dayOf, { n: r.day_number, cycle: r.cycle_label })}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{r.played_on ? new Date(r.played_on).toLocaleDateString(locale) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.place ? `${r.place}.` : "–"}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.points ? fmt(s.pointsN, { n: r.points }) : ""}</td>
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
