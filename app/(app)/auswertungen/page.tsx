import { BarsChart } from "@/components/charts";
import { PlayerLink } from "@/components/player-link";
import { StatTile } from "@/components/stat-tile";
import { ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import type { ReactNode } from "react";
import { requireMember } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import type { StatBox } from "@/lib/stats-boxes";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { WILDCARD_MIN_PARTICIPANTS } from "@/lib/points";
import { attendance, cycleWinners, groupBy, leaders, summarize } from "@/lib/stats";
import { canSeeStats, loadPlayers, loadStatRows } from "@/lib/stats-data";
import { LeaderList } from "./leader-list";

const MIN_GAMES = 30;

export default async function StatsPage() {
  const [{ profile, isAdmin, supabase }, t, locale] = await Promise.all([requireMember(), getDictionary(), getLocale()]);
  const { data: running } = await supabase.from("cycles").select("id").eq("status", "running").maybeSingle();
  const [all, players, settings] = await Promise.all([loadStatRows(), loadPlayers(), getAppSettings()]);
  const s = t.stats;
  // Von Admins ausgeblendete Boxen: Benutzer sehen sie nicht, Admins sehen sie mit Hinweis.
  const hidden = new Set(settings.stats_hidden);
  const shown = (key: StatBox) => isAdmin || !hidden.has(key);
  const box = (key: StatBox, node: ReactNode) =>
    !hidden.has(key) ? (
      node
    ) : isAdmin ? (
      <div className="flex flex-col gap-1.5">
        <span className="self-start rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning">{s.adminOnly}</span>
        <div className="opacity-75">{node}</div>
      </div>
    ) : null;
  const records: StatBox[] = [
    "mostWins",
    "mostFinalTables",
    "mostPoints",
    "mostGames",
    "bestRate",
    "bestAverage",
    "longestStreak",
    "bestCycle",
    "mostRebuys",
  ];
  const viewer = { isAdmin, playerId: profile.player_id };
  // Bestenlisten nur mit freigegebenen Profilen; Zyklussieger sind Teil der öffentlichen Ranglisten.
  const visible = all.filter((r) => canSeeStats(players.get(r.player_id), viewer));
  const num = (n: number, d = 0) =>
    n.toLocaleString(locale, {
      maximumFractionDigits: d,
      minimumFractionDigits: d,
    });

  const days = attendance(all);
  const byCycle = [...groupBy(days, (d) => d.cycle_label)].map(([label, list]) => ({
    label,
    value: Math.round((list.reduce((x, d) => x + d.count, 0) / list.length) * 10) / 10,
    hint: `${label} · ${fmt(s.daysN, { n: list.length })}`,
  }));
  const wildcardDays = days.filter((d) => d.count >= WILDCARD_MIN_PARTICIPANTS).length;
  const avg = days.length ? days.reduce((x, d) => x + d.count, 0) / days.length : 0;
  const maxDay = days.reduce((m, d) => (d.count > m.count ? d : m), days[0]);

  const cycleBest = [...groupBy(visible, (r) => `${r.cycle_id}|${r.player_id}`)]
    .map(([, rows]) => ({
      player_id: rows[0].player_id,
      label: rows[0].cycle_label,
      points: summarize(rows).points,
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);

  const list = (metric: Parameters<typeof leaders>[1], format: (v: number, g: number) => { value: string; sub?: string }, min = 1) =>
    leaders(visible, metric, min).map((l) => ({
      player_id: l.player_id,
      ...format(l.value, l.games),
    }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.nav.stats}
        description={s.subtitle}
        action={
          <ButtonLink href="/auswertungen/duell" variant="secondary">
            ⚔ {s.duel}
          </ButtonLink>
        }
      />

      {isAdmin && hidden.size ? <p className="-mt-3 text-xs text-warning">{s.adminOnlyHint}</p> : null}
      {box(
        "summary",
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label={s.gameDays} value={days.length} sub={fmt(s.cyclesN, { n: byCycle.length })} />
          <StatTile
            label={s.participations}
            value={num(all.length)}
            sub={fmt(s.playersN, {
              n: new Set(all.map((r) => r.player_id)).size,
            })}
          />
          <StatTile label={s.avgPlayers} value={num(avg, 1)} sub={maxDay ? fmt(s.maxPlayers, { n: maxDay.count }) : undefined} />
          <StatTile label={s.wildcardDays} value={wildcardDays} sub={days.length ? `${num((wildcardDays / days.length) * 100)} %` : undefined} />
        </div>,
      )}

      {shown("attendance") || shown("cycleWinners") ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {box(
            "attendance",
            <Card className="rail">
              <CardHeader title={s.attendancePerCycle} description={s.attendanceHint} />
              <CardBody>
                <BarsChart valueLabel={s.avgPlayers} data={byCycle} />
              </CardBody>
            </Card>,
          )}
          {box(
            "cycleWinners",
            <Card className="rail">
              <CardHeader title={s.cycleWinners} />
              <CardBody>
                <ul className="flex flex-col text-sm">
                  {cycleWinners(all).map((w) => (
                    <li key={w.cycle_id} className="flex items-baseline justify-between gap-3 border-b border-border/50 py-1.5 last:border-0">
                      <span className="text-muted-foreground">
                        {w.label}
                        {w.cycle_id === running?.id ? <span className="ml-2 text-xs text-primary">{s.leading}</span> : null}
                      </span>
                      <span>
                        {w.winners.map((id, i) => (
                          <span key={id}>
                            {i ? " · " : ""}
                            <PlayerLink id={id} name={players.get(id)?.nickname ?? "?"} className="font-medium" />
                          </span>
                        ))}
                        <span className="ml-2 text-xs text-muted-foreground tabular-nums">{fmt(s.pointsN, { n: w.points })}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>,
          )}
        </div>
      ) : null}

      {records.some(shown) ? <h2 className="font-display text-xl font-semibold">{s.records}</h2> : null}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {box(
          "mostWins",
          <LeaderList
            title={s.mostWins}
            players={players}
            items={list(
              (x) => x.wins,
              (v, g) => ({ value: num(v), sub: fmt(s.gamesN, { n: g }) }),
            )}
          />,
        )}
        {box(
          "mostFinalTables",
          <LeaderList
            title={s.mostFinalTables}
            players={players}
            items={list(
              (x) => x.finalTables,
              (v, g) => ({ value: num(v), sub: fmt(s.gamesN, { n: g }) }),
            )}
          />,
        )}
        {box(
          "mostPoints",
          <LeaderList
            title={s.mostPoints}
            players={players}
            items={list(
              (x) => x.points,
              (v) => ({ value: num(v) }),
            )}
          />,
        )}
        {box(
          "mostGames",
          <LeaderList
            title={s.mostGames}
            players={players}
            items={list(
              (x) => x.games,
              (v) => ({ value: num(v) }),
            )}
          />,
        )}
        {box(
          "bestRate",
          <LeaderList
            title={s.bestRate}
            hint={fmt(s.minGames, { n: MIN_GAMES })}
            players={players}
            items={list(
              (x) => x.ftRate,
              (v, g) => ({
                value: `${num(v * 100)} %`,
                sub: fmt(s.gamesN, { n: g }),
              }),
              MIN_GAMES,
            )}
          />,
        )}
        {box(
          "bestAverage",
          <LeaderList
            title={s.bestAverage}
            hint={fmt(s.minGames, { n: MIN_GAMES })}
            players={players}
            items={list(
              (x) => x.avgPoints,
              (v, g) => ({ value: num(v, 2), sub: fmt(s.gamesN, { n: g }) }),
              MIN_GAMES,
            )}
          />,
        )}
        {box(
          "longestStreak",
          <LeaderList
            title={s.longestStreak}
            hint={s.streakHint}
            players={players}
            items={list(
              (x) => x.longestStreak,
              (v) => ({ value: num(v) }),
            )}
          />,
        )}
        {box(
          "bestCycle",
          <LeaderList
            title={s.bestCycle}
            players={players}
            items={cycleBest.map((c) => ({
              player_id: c.player_id,
              value: num(c.points),
              sub: c.label,
            }))}
          />,
        )}
        {box(
          "mostRebuys",
          <LeaderList
            title={s.mostRebuys}
            players={players}
            items={list(
              (x) => x.rebuys,
              (v) => ({ value: num(v) }),
            )}
          />,
        )}
      </div>

      {box(
        "allPlayers",
        <Card className="rail">
          <CardHeader title={s.allPlayers} description={s.allPlayersHint} />
          <CardBody className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {[...players.values()]
              .filter((p) => all.some((r) => r.player_id === p.id))
              .map((p) => (
                <PlayerLink key={p.id} id={p.id} name={p.nickname} className={p.stats_public ? undefined : "text-muted-foreground"} />
              ))}
          </CardBody>
        </Card>,
      )}
      <p className="text-xs text-muted-foreground">{s.dataNote}</p>
    </div>
  );
}
