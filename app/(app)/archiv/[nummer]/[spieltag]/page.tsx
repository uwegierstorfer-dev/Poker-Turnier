import { AdminExport } from "@/components/admin-export";
import { PlayerLink } from "@/components/player-link";
import { notFound } from "next/navigation";
import { Alert, Badge, ButtonLink, Card, CardBody, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle } from "@/lib/game-days";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { kindHidden } from "@/lib/special-rounds";
import { cn } from "@/lib/utils";

export default async function GameDayPage({ params }: { params: Promise<{ nummer: string; spieltag: string }> }) {
  const [{ supabase, isAdmin }, t, locale, p] = await Promise.all([requireMember(), getDictionary(), getLocale(), params]);
  const cycleNo = Number(p.nummer);
  const dayNo = Number(p.spieltag);
  if (!Number.isInteger(cycleNo) || !Number.isInteger(dayNo)) notFound();

  const { data: cycle } = await supabase.from("cycles").select("id, number, label").eq("number", cycleNo).maybeSingle();
  if (!cycle) notFound();
  const { data: day } = await supabase
    .from("game_days")
    .select("id, number, kind, played_on, participants, wildcard, results(id, place, points, rebuys, lucky_loser, source, player_id, players(nickname))")
    .eq("cycle_id", cycle.id)
    .eq("number", dayNo)
    .eq("status", "closed")
    .maybeSingle();
  if (!day) notFound();
  if (!isAdmin && kindHidden((await getAppSettings()).rankings_hidden, day.kind)) notFound();

  const results = [...(day.results ?? [])].sort(
    (a, b) =>
      (a.place ?? 999) - (b.place ?? 999) ||
      b.points - a.points ||
      (a.players?.nickname ?? "").localeCompare(b.players?.nickname ?? "", locale),
  );
  const onlyRanking = results.length > 0 && results.every((r) => r.source === "ranking");
  const meta = [
    day.played_on ? formatDate(day.played_on, locale) : t.archive.dateUnknown,
    day.participants ? `${day.participants} ${t.archive.participants}` : null,
    day.wildcard ? t.archive.wildcard : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${dayTitle(t, day)} · ${cycle.label}`}
        description={meta.join(" · ")}
        action={
          <>
            {isAdmin ? <AdminExport t={t} href={`/export/spieltag/${day.id}`} /> : null}
            <ButtonLink href={`/archiv/${cycle.number}`} variant="secondary" className="print:hidden">
              {t.archive.backToCycle}
            </ButtonLink>
          </>
        }
      />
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
    </div>
  );
}
