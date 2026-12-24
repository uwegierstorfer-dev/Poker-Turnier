import { AdminExport } from "@/components/admin-export";
import { DAY_RESULT_COLUMNS, DayResults, sortResults, type DayResult } from "@/components/day-results";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { ConfirmSubmitButton, SubmitButton } from "@/components/submit-button";
import { Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle, loadGameDay, shortTime, type RegistrationRow } from "@/lib/game-days";
import { fmt, getDictionary, getLocale, type Dictionary } from "@/lib/i18n";
import { canEditDay, canRunDay } from "@/lib/roles";
import { getAppSettings } from "@/lib/settings";
import { kindHidden } from "@/lib/special-rounds";
import { createClient } from "@/lib/supabase/server";
import { deleteGameDay, inviteNext, reopenGameDay, setMyRegistration, setRegistrationFor, startLive } from "../actions";
import { finalSelection } from "@/lib/final";
import { LiveBoard } from "../board";
import { TiePicker } from "../tie-picker";
import { ClosedDateCard, EditGameDayForm, RegisterPlayerForm } from "../forms";

export default async function GameDayDetail({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { profile, isAdmin, canRunDays }, t, locale] = await Promise.all([params, requireMember(), getDictionary(), getLocale()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { day, entries, registrations } = await loadGameDay(id);
  if (!day) notFound();
  const isSuperadmin = isAdmin && profile.role === "superadmin";
  // Abgeschlossene Spieltage und Zyklen ändern nur Super-Admins.
  const canEdit = isAdmin && canEditDay(profile.role, day.status, day.cycles?.status);
  // Durchführen (Anmeldungen, Start, Live-Erfassung) dürfen zusätzlich Spielleiter.
  const canRun = canRunDays && canRunDay(profile.role, day.status, day.cycles?.status);
  const nextSel =
    canEdit && day.kind === "final" && day.status !== "closed"
      ? await finalSelection(day.cycle_id, new Set(registrations.map((r) => r.player_id)), 1)
      : null;
  const supabase = await createClient();
  const [{ data: cycleDays }, settings, { data: resultRows }, { data: players }] = await Promise.all([
    supabase.from("game_days").select("id, number, kind").eq("cycle_id", day.cycle_id).order("number"),
    getAppSettings(),
    day.status === "closed"
      ? supabase.from("results").select(DAY_RESULT_COLUMNS).eq("game_day_id", day.id)
      : Promise.resolve({ data: [] as DayResult[] }),
    canRun && day.status === "planned" && day.kind === "regular"
      ? supabase.from("players").select("id, nickname").eq("is_active", true).order("nickname")
      : Promise.resolve({ data: null }),
  ]);
  // Blättern im Zyklus: vorheriger und nächster Spieltag (ausgeblendete Sonderrunden nur für Admins).
  const order = (cycleDays ?? []).filter((d) => d.id === day.id || isAdmin || !kindHidden(settings.rankings_hidden, d.kind));
  const pos = order.findIndex((d) => d.id === day.id);
  const prev = pos > 0 ? order[pos - 1] : null;
  const next = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : null;
  const results = sortResults((resultRows ?? []) as DayResult[], locale);
  const answered = new Set(registrations.map((r) => r.player_id));
  const unanswered = (players ?? []).filter((p) => !answered.has(p.id));
  const mine = profile.player_id ? registrations.find((r) => r.player_id === profile.player_id) : undefined;
  const canRegister = day.status === "planned" && profile.player_id && (day.kind === "regular" || mine);

  return (
    <div className="flex flex-col gap-6">
      {day.status === "live" ? <AutoRefresh /> : null}
      <PageHeader
        title={`${dayTitle(t, day)} · ${day.cycles?.label ?? ""}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {day.played_on
              ? day.starts_at && day.status !== "closed"
                ? fmt(t.gameDays.at, { date: formatDate(day.played_on, locale), time: shortTime(day.starts_at) })
                : formatDate(day.played_on, locale)
              : null}
            {day.status === "closed" && day.participants ? <span>· {day.participants} {t.archive.participants}</span> : null}
            {day.status === "closed" && day.wildcard ? <span>· {t.archive.wildcard}</span> : null}
            <Badge tone={day.status === "live" ? "success" : day.status === "planned" ? "primary" : "neutral"}>{t.gameDays.status[day.status]}</Badge>
          </span>
        }
        action={
          <>
            {isAdmin && day.status === "closed" ? <AdminExport t={t} href={`/export/spieltag/${day.id}`} /> : null}
            <ButtonLink href="/spieltage" variant="secondary">
              {t.common.back}
            </ButtonLink>
            {canRun && day.status === "live" ? <ButtonLink href={`/spieltage/${day.id}/leitung`}>{t.gameDays.openControl}</ButtonLink> : null}
            {canRun && day.status === "planned" ? (
              <form action={startLive}>
                <input type="hidden" name="id" value={day.id} />
                <ConfirmSubmitButton confirmText={t.gameDays.startConfirm} pendingText={t.common.saving}>
                  {t.gameDays.startLive}
                </ConfirmSubmitButton>
              </form>
            ) : null}
            {day.status === "closed" && day.cycles ? (
              <ButtonLink href={`/archiv/${day.cycles.number}/${day.number}`} variant="secondary">
                {t.gameDays.toArchive}
              </ButtonLink>
            ) : null}
          </>
        }
      />

      {prev || next ? (
        <nav className="-mt-2 flex items-center justify-between gap-3 print:hidden">
          {prev ? (
            <ButtonLink href={`/spieltage/${prev.id}`} variant="ghost" aria-label={t.gameDays.prevDay}>
              ← {dayTitle(t, prev)}
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink href={`/spieltage/${next.id}`} variant="ghost" aria-label={t.gameDays.nextDay}>
              {dayTitle(t, next)} →
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}

      {canRegister ? (
        <Card className="rail">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              {mine?.status === "in" ? `✓ ${t.gameDays.youAreIn}` : mine?.status === "out" ? t.gameDays.youAreOut : day.kind === "final" ? t.gameDays.finalInvited : ""}
            </p>
            <div className="flex gap-2">
              {(["in", "out"] as const).map((status) => (
                <form key={status} action={setMyRegistration}>
                  <input type="hidden" name="id" value={day.id} />
                  <input type="hidden" name="status" value={status} />
                  <SubmitButton variant={mine?.status === status ? (status === "in" ? "primary" : "danger") : "secondary"}>
                    {status === "in" ? (day.kind === "final" ? t.gameDays.accept : t.gameDays.imIn) : day.kind === "final" ? t.gameDays.decline : t.gameDays.imOut}
                  </SubmitButton>
                </form>
              ))}
            </div>
          </CardBody>
        </Card>
      ) : day.status === "planned" && !profile.player_id ? (
        <p className="text-sm text-muted-foreground">{profile.role === "user" ? t.gameDays.noPlayerLinked : t.gameDays.adminNoPlayer}</p>
      ) : null}

      {day.status === "planned" ? (
        <Registrations t={t} dayId={day.id} isFinal={day.kind === "final"} canSet={canRun} registrations={registrations} nextSel={nextSel} />
      ) : null}
      {unanswered.length ? <RegisterPlayerForm t={t} id={day.id} players={unanswered} /> : null}

      {day.status === "live" ? (
        <>
          <p className="text-xs text-muted-foreground">{t.gameDays.autoRefresh}</p>
          <LiveBoard t={t} entries={entries} />
        </>
      ) : null}

      {day.status === "closed" ? <DayResults t={t} results={results} /> : null}

      {isSuperadmin && day.status === "closed" ? <ClosedDateCard t={t} id={day.id} playedOn={day.played_on} /> : null}

      {canEdit && day.status !== "closed" ? (
        <Card className="rail">
          <CardHeader title={t.gameDays.edit} />
          <CardBody className="flex flex-col gap-4">
            <EditGameDayForm t={t} id={day.id} playedOn={day.played_on ?? ""} startsAt={shortTime(day.starts_at) || "20:00"} dateLocked={!isSuperadmin && !!day.played_on} />
            <form action={deleteGameDay}>
              <input type="hidden" name="id" value={day.id} />
              <ConfirmSubmitButton variant="danger" size="sm" confirmText={t.gameDays.deleteConfirm} pendingText={t.common.saving}>
                {t.gameDays.delete}
              </ConfirmSubmitButton>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {isSuperadmin && day.status === "closed" && entries.length > 0 ? (
        <form action={reopenGameDay}>
          <input type="hidden" name="id" value={day.id} />
          <ConfirmSubmitButton variant="secondary" size="sm" confirmText={t.gameDays.reopenConfirm} pendingText={t.common.saving}>
            {t.gameDays.reopen}
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </div>
  );
}

function Registrations({
  t,
  dayId,
  isFinal,
  canSet,
  registrations,
  nextSel,
}: {
  t: Dictionary;
  dayId: string;
  isFinal: boolean;
  /** Zusagen und Absagen für andere setzen (Admins und Spielleiter). */
  canSet: boolean;
  registrations: RegistrationRow[];
  nextSel: Awaited<ReturnType<typeof finalSelection>> | null;
}) {
  const groups = [
    { key: "in" as const, title: t.gameDays.in, tone: "success" as const },
    ...(isFinal ? [{ key: "invited" as const, title: t.gameDays.invited, tone: "primary" as const }] : []),
    { key: "out" as const, title: t.gameDays.out, tone: "neutral" as const },
  ];
  const list = isFinal ? [...registrations].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : registrations;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {groups.map((g) => {
        const rows = list.filter((r) => r.status === g.key);
        return (
          <Card key={g.key} className="rail">
            <CardHeader title={`${g.title} (${rows.length})`} />
            <CardBody className="pt-3">
              {rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.gameDays.nobody}</p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {rows.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span>
                        {isFinal && r.rank ? <span className="mr-2 text-xs text-muted-foreground">{fmt(t.gameDays.rank, { n: r.rank })}</span> : null}
                        {r.players?.nickname}
                      </span>
                      {canSet ? (
                        <span className="flex gap-1">
                          {(["in", "out"] as const)
                            .filter((s) => s !== r.status)
                            .map((s) => (
                              <form key={s} action={setRegistrationFor}>
                                <input type="hidden" name="id" value={dayId} />
                                <input type="hidden" name="player_id" value={r.player_id} />
                                <input type="hidden" name="status" value={s} />
                                <SubmitButton size="sm" variant="ghost">
                                  {s === "in" ? t.gameDays.setIn : t.gameDays.setOut}
                                </SubmitButton>
                              </form>
                            ))}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        );
      })}
      {isFinal && nextSel ? (
        <form action={inviteNext} className="md:col-span-3">
          <input type="hidden" name="id" value={dayId} />
          <TiePicker t={t} tied={nextSel.tied} slots={nextSel.slots} />
          <SubmitButton variant="secondary" pendingText={t.common.saving}>
            {t.gameDays.inviteNext}
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
