import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle, shortTime } from "@/lib/game-days";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { kindHidden } from "@/lib/special-rounds";
import { getCurrentCycle } from "@/lib/standings";
import { finalSelection } from "@/lib/final";
import { FINAL_SIZE } from "@/lib/tournament";
import { createFinal, setMyRegistration } from "./actions";
import { TiePicker } from "./tie-picker";
import { CreateGameDayForm } from "./forms";

export default async function GameDaysPage() {
  const [{ supabase, profile, isAdmin }, t, locale, cycle, settings] = await Promise.all([
    requireMember(),
    getDictionary(),
    getLocale(),
    getCurrentCycle(),
    getAppSettings(),
  ]);
  const [{ data: open }, { data: recent }] = await Promise.all([
    supabase
      .from("game_days")
      .select("*, cycles(label), registrations(player_id, status)")
      .neq("status", "closed")
      .order("played_on", { ascending: true, nullsFirst: false }),
    cycle
      ? supabase
          .from("game_days")
          .select("id, number, kind, played_on, participants, results(place, players(nickname))")
          .eq("cycle_id", cycle.id)
          .eq("status", "closed")
          .order("number", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const closedRegular = (recent ?? []).filter((d) => d.kind === "regular").length;
  const hasFinal = (recent ?? []).some((d) => d.kind === "final") || (open ?? []).some((d) => d.kind === "final" && d.cycle_id === cycle?.id);
  const finalDue = isAdmin && cycle && cycle.status === "running" && closedRegular >= 12 && !hasFinal;
  const finalSel = finalDue && cycle ? await finalSelection(cycle.id, new Set(), FINAL_SIZE) : null;
  const needsCycle = !cycle || cycle.status !== "running" || closedRegular + (open ?? []).filter((d) => d.kind === "regular" && d.cycle_id === cycle.id).length >= 12;

  // Alle gespielten Tage des aktuellen Zyklus; ausgeblendete Sonderrunden nur für Admins.
  const played = (recent ?? []).filter((d) => isAdmin || !kindHidden(settings.rankings_hidden, d.kind));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.gameDays.title} description={t.gameDays.subtitle} />

      <Card className="rail">
        <CardHeader title={t.gameDays.upcoming} />
        <CardBody className="flex flex-col gap-3">
          {!open?.length ? <EmptyState title={t.gameDays.noUpcoming} /> : null}
          {(open ?? []).map((d) => {
            const regs = d.registrations ?? [];
            const mine = profile.player_id ? regs.find((r) => r.player_id === profile.player_id) : undefined;
            const inCount = regs.filter((r) => r.status === "in").length;
            const canRegister = d.status === "planned" && profile.player_id && (d.kind === "regular" || mine);
            return (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/spieltage/${d.id}`} className="font-semibold hover:text-primary">
                      {dayTitle(t, d)} · {d.cycles?.label}
                    </Link>
                    <Badge tone={d.status === "live" ? "success" : "primary"}>{t.gameDays.status[d.status]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {d.played_on ? fmt(t.gameDays.at, { date: formatDate(d.played_on, locale), time: shortTime(d.starts_at) }) : ""}
                    {" · "}
                    {fmt(t.gameDays.registered, { n: inCount })}
                  </p>
                  {mine ? (
                    <p className="mt-1 text-sm">
                      {mine.status === "in" ? `✓ ${t.gameDays.youAreIn}` : mine.status === "out" ? t.gameDays.youAreOut : t.gameDays.finalInvited}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {canRegister ? (
                    <>
                      <form action={setMyRegistration}>
                        <input type="hidden" name="id" value={d.id} />
                        <input type="hidden" name="status" value="in" />
                        <SubmitButton size="sm" variant={mine?.status === "in" ? "primary" : "secondary"}>
                          {d.kind === "final" ? t.gameDays.accept : t.gameDays.imIn}
                        </SubmitButton>
                      </form>
                      <form action={setMyRegistration}>
                        <input type="hidden" name="id" value={d.id} />
                        <input type="hidden" name="status" value="out" />
                        <SubmitButton size="sm" variant={mine?.status === "out" ? "danger" : "secondary"}>
                          {d.kind === "final" ? t.gameDays.decline : t.gameDays.imOut}
                        </SubmitButton>
                      </form>
                    </>
                  ) : null}
                  <Link href={`/spieltage/${d.id}`} className="inline-flex h-8 items-center rounded-lg px-3 text-sm text-primary hover:bg-muted">
                    {t.gameDays.details} →
                  </Link>
                </div>
              </div>
            );
          })}
          {!profile.player_id ? (
            <p className="text-sm text-muted-foreground">{profile.role === "user" ? t.gameDays.noPlayerLinked : t.gameDays.adminNoPlayer}</p>
          ) : null}
        </CardBody>
      </Card>

      {isAdmin ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rail">
            <CardHeader title={t.gameDays.newGameDay} />
            <CardBody>
              <CreateGameDayForm t={t} needsCycle={needsCycle} />
            </CardBody>
          </Card>
          {finalDue && cycle ? (
            <Card className="rail">
              <CardHeader title={t.gameDays.finalCard} description={t.gameDays.finalHint} />
              <CardBody>
                <form action={createFinal}>
                  <input type="hidden" name="cycle_id" value={cycle.id} />
                  {finalSel ? <TiePicker t={t} tied={finalSel.tied} slots={finalSel.slots} /> : null}
                  <SubmitButton pendingText={t.common.saving}>{t.gameDays.createFinal}</SubmitButton>
                </form>
              </CardBody>
            </Card>
          ) : null}
        </div>
      ) : null}

      {played.length ? (
        <Card className="rail">
          <CardHeader title={fmt(t.gameDays.recent, { label: cycle?.label ?? "" })} />
          <CardBody className="pt-3">
            <ul className="divide-y divide-border/60">
              {played.map((d) => {
                const winners = (d.results ?? []).filter((r) => r.place === 1).map((r) => r.players?.nickname).filter(Boolean);
                return (
                  <li key={d.id}>
                    <Link href={`/spieltage/${d.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                      <div className="min-w-0">
                        <p className="font-medium">{dayTitle(t, d)}</p>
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
      ) : null}
    </div>
  );
}
