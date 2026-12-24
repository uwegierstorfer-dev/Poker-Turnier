import Link from "next/link";
import { Alert, Badge, Card, CardBody } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle, shortTime } from "@/lib/game-days";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { getCurrentCycle, getStandings, type RankedRow } from "@/lib/standings";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ hinweis?: string }> }) {
  const [{ profile, isAdmin, supabase }, t, locale, { hinweis }, cycle] = await Promise.all([
    requireMember(),
    getDictionary(),
    getLocale(),
    searchParams,
    getCurrentCycle(),
  ]);
  const [cycleStandings, allTime] = await Promise.all([getStandings(cycle?.id ?? null), getStandings(null)]);
  const last = cycleStandings.last ?? allTime.last;
  const { data: lastDay } = last
    ? await supabase
        .from("game_days")
        .select("number, played_on, participants, cycles(number, label), results(place, players(nickname))")
        .eq("cycle_id", last.cycle_id)
        .eq("number", last.number)
        .maybeSingle()
    : { data: null };
  const { data: next } = await supabase
    .from("game_days")
    .select("id, kind, number, status, played_on, starts_at, cycles(label), registrations(player_id, status)")
    .neq("status", "closed")
    .order("played_on", { ascending: true, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const myNext = next && profile.player_id ? next.registrations.find((r) => r.player_id === profile.player_id) : undefined;
  const dayWinners = (lastDay?.results ?? []).filter((r) => r.place === 1).map((r) => r.players?.nickname);

  let pending = 0;
  let requests = 0;
  if (isAdmin) {
    const { count: open } = await supabase.from("account_requests").select("id", { count: "exact", head: true }).eq("status", "open");
    requests = open ?? 0;
    const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending").not("email_confirmed_at", "is", null);
    pending = count ?? 0;
  }

  const top = (rows: RankedRow[]) => (
    <ol className="mt-3 space-y-1 text-sm">
      {rows.slice(0, 5).map((r) => (
        <li key={r.player_id} className="flex justify-between gap-2">
          <span className="truncate">
            <span className="inline-block w-6 text-muted-foreground">{r.rank}.</span>
            {r.nickname}
          </span>
          <span className="font-semibold tabular-nums">{r.points}</span>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="flex flex-col gap-6">
      {hinweis === "passwort" ? <Alert tone="success">{t.auth.passwordChanged}</Alert> : null}
      <section className="rail relative overflow-hidden rounded-2xl bg-gradient-to-br from-felt-light/60 via-felt/70 to-card px-6 py-8 sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-6 -top-10 select-none text-[11rem] leading-none text-white/5">
          ♠
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">{fmt(t.home.greeting, { name: displayName(profile) })}</h1>
        <p className="mt-2 max-w-xl text-sm text-foreground/80 sm:text-base">{t.home.intro}</p>
      </section>

      {isAdmin && pending > 0 ? (
        <Alert tone="warning" className="flex flex-wrap items-center justify-between gap-2">
          <span>{fmt(t.home.adminHint, { count: pending })}</span>
          <Link href="/admin/nutzer" className="font-medium text-primary hover:underline">
            {t.home.adminHintLink} →
          </Link>
        </Alert>
      ) : null}

      {isAdmin && requests > 0 ? (
        <Alert tone="warning" className="flex flex-wrap items-center justify-between gap-2">
          <span>{fmt(t.home.requestsHint, { count: requests })}</span>
          <Link href="/admin/antraege" className="font-medium text-primary hover:underline">
            {t.home.adminHintLink} →
          </Link>
        </Alert>
      ) : null}

      {next ? (
        <Link href={`/spieltage/${next.id}`} className="group">
          <Card className="rail transition-colors group-hover:border-primary/60">
            <CardBody className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.home.nextGameDay}</p>
                <p className="mt-1 font-semibold">
                  {dayTitle(t, next)} · {next.cycles?.label}
                  {next.played_on ? ` · ${fmt(t.gameDays.at, { date: formatDate(next.played_on, locale), time: shortTime(next.starts_at) })}` : ""}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {fmt(t.gameDays.registered, { n: next.registrations.filter((r) => r.status === "in").length })}
                  {myNext?.status === "in" ? ` · ✓ ${t.gameDays.youAreIn}` : myNext?.status === "out" ? ` · ${t.gameDays.youAreOut}` : ""}
                </p>
              </div>
              <Badge tone={next.status === "live" ? "success" : "primary"}>{t.gameDays.status[next.status]}</Badge>
            </CardBody>
          </Card>
        </Link>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Tile
          title={t.home.lastGameDay}
          suit="♠"
          href={lastDay?.cycles ? `/archiv/${lastDay.cycles.number}/${lastDay.number}` : "/archiv"}
        >
          {lastDay ? (
            <div className="mt-2 text-sm">
              <p className="font-medium">
                {fmt(t.archive.gameDay, { n: lastDay.number })} · {lastDay.cycles?.label}
              </p>
              <p className="text-muted-foreground">
                {lastDay.played_on ? formatDate(lastDay.played_on, locale) : t.archive.dateUnknown}
                {lastDay.participants ? ` · ${lastDay.participants} ${t.archive.participants}` : ""}
              </p>
              {dayWinners.length ? <p className="mt-2">🏆 {fmt(t.home.winner, { name: dayWinners.join(", ") })}</p> : null}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">{t.home.noGameDay}</p>
          )}
        </Tile>
        <Tile title={`${t.home.top25}${cycle ? ` ${cycle.label}` : ""}`} suit="♥" href="/ranglisten">
          {top(cycleStandings.rows)}
        </Tile>
        <Tile title={t.home.allTime} suit="♣" href="/ranglisten?ansicht=allzeit">
          {top(allTime.rows)}
        </Tile>
      </div>
    </div>
  );
}

function Tile({ title, suit, href, children }: { title: string; suit: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group">
      <Card className="rail h-full transition-colors group-hover:border-primary/60">
        <CardBody>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{title}</h2>
            <span aria-hidden className={suit === "♥" ? "text-suit-red" : "text-muted-foreground"}>
              {suit}
            </span>
          </div>
          {children}
        </CardBody>
      </Card>
    </Link>
  );
}
