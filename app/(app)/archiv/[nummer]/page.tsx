import { AdminExport } from "@/components/admin-export";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RankingTable } from "@/components/ranking-table";
import { Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle } from "@/lib/game-days";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { kindHidden } from "@/lib/special-rounds";

export default async function CyclePage({ params }: { params: Promise<{ nummer: string }> }) {
  const [{ supabase, isAdmin }, t, locale, { nummer }] = await Promise.all([requireMember(), getDictionary(), getLocale(), params]);
  const number = Number(nummer);
  if (!Number.isInteger(number)) notFound();
  const { data: cycle } = await supabase.from("cycles").select("*").eq("number", number).maybeSingle();
  if (!cycle) notFound();

  const [{ data: standings }, { data: allDays }, settings] = await Promise.all([
    supabase.rpc("standings", { p_cycle_id: cycle.id }),
    supabase
      .from("game_days")
      .select("id, number, kind, played_on, participants, wildcard, results(place, players(nickname))")
      .eq("cycle_id", cycle.id)
      .eq("status", "closed")
      .order("number"),
    getAppSettings(),
  ]);
  // Ausgeblendete Sonderrunden sehen nur Admins.
  const days = (allDays ?? []).filter((d) => isAdmin || !kindHidden(settings.rankings_hidden, d.kind));
  const rows = (standings ?? []).filter((r) => r.points > 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={fmt(t.rankings.cycle, { label: cycle.label })}
        description={cycle.starts_on ? `${formatDate(cycle.starts_on, locale)} – ${formatDate(cycle.ends_on, locale)}` : undefined}
        action={
          <>
            {isAdmin ? <AdminExport t={t} href={`/export/rangliste?zyklus=${cycle.number}`} /> : null}
            <ButtonLink href="/archiv" variant="secondary" className="print:hidden">
              {t.archive.backToArchive}
            </ButtonLink>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card className="rail">
          <CardHeader
            title={cycle.status === "running" ? t.archive.currentStanding : t.archive.finalStanding}
            action={<Badge tone={cycle.status === "running" ? "success" : "neutral"}>{t.archive[cycle.status]}</Badge>}
          />
          <CardBody className="px-2 pb-2 pt-3 sm:px-5">
            <RankingTable t={t} rows={rows} highlight={10} showGames />
          </CardBody>
        </Card>
        <Card className="rail self-start">
          <CardHeader title={t.archive.gameDayList} />
          <CardBody className="pt-3">
            <ul className="divide-y divide-border/60">
              {days.map((d) => {
                const winners = (d.results ?? []).filter((r) => r.place === 1).map((r) => r.players?.nickname).filter(Boolean);
                return (
                  <li key={d.id}>
                    <Link href={`/archiv/${cycle.number}/${d.number}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {dayTitle(t, d)}
                          {kindHidden(settings.rankings_hidden, d.kind) ? (
                            <Badge tone="warning" className="ml-2 align-middle">
                              {t.rankings.hiddenForUsers}
                            </Badge>
                          ) : null}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {d.played_on ? formatDate(d.played_on, locale) : t.archive.dateUnknown}
                          {d.participants ? ` · ${d.participants} ${t.archive.participants}` : ""}
                        </p>
                      </div>
                      {winners.length ? <span className="truncate text-sm">🏆 {winners.join(", ")}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
