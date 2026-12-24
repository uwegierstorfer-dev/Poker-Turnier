import { notFound, redirect } from "next/navigation";
import { LiveTimer } from "@/components/timer/live-timer";
import { RealtimeRefresh } from "@/components/timer/realtime-refresh";
import { TimerControls } from "@/components/timer/timer-controls";
import { getPublishableKey, getSupabaseUrl } from "@/lib/env";
import { timerLabels, timerProps } from "@/lib/timer-page";
import type { TimerRow } from "@/lib/timers-server";
import { ConfirmSubmitButton, SubmitButton } from "@/components/submit-button";
import { Alert, Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireDayControl } from "@/lib/auth";
import { dayTitle, loadGameDay, type EntryRow } from "@/lib/game-days";
import { fmt, getDictionary, type Dictionary } from "@/lib/i18n";
import { hasWildcard } from "@/lib/points";
import { canRunDay } from "@/lib/roles";
import { isLuckyLoserCandidate, MAX_REBUYS, TWO_TABLES_AT } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import {
  bust,
  changeRebuys,
  closeGameDay,
  drawTables,
  removeEntry,
  setWildcardWinner,
  toggleLuckyLoser,
  togglePaid,
  undoBust,
} from "../../actions";
import { groupByTable, provisionalPlaces } from "../../board";
import { AddEntryForm } from "../../forms";

export default async function LiveControl({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { supabase, profile, isAdmin }, t] = await Promise.all([params, requireDayControl(), getDictionary()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { day, entries } = await loadGameDay(id);
  if (!day) notFound();
  if (day.status !== "live" || !canRunDay(profile.role, day.status, day.cycles?.status)) redirect(`/spieltage/${id}`);
  const [{ data: players }, { data: timers }] = await Promise.all([
    supabase.from("players").select("id, nickname").eq("is_active", true).order("nickname"),
    supabase.from("timers").select("*").eq("game_day_id", id).order("kind"),
  ]);
  const realtime = { url: getSupabaseUrl(), anonKey: getPublishableKey() };
  const labels = timerLabels(t);

  const entered = new Set(entries.map((e) => e.player_id));
  const out = entries.filter((e) => e.out_seq != null).sort((a, b) => (b.out_seq ?? 0) - (a.out_seq ?? 0));
  const active = entries.length - out.length;
  const drawn = entries.some((e) => e.table_no != null);
  const tablesInUse = new Set(entries.filter((e) => e.out_seq == null && e.table_no).map((e) => e.table_no)).size;
  const wildcardNight = day.kind === "regular" && hasWildcard(entries.length);
  const llWinner = entries.find((e) => e.ll_winner);
  const places = provisionalPlaces(entries);
  const last = out[0];

  const hints: string[] = [];
  if (wildcardNight && active > TWO_TABLES_AT) hints.push(t.gameDays.live.wildcardNight);
  if (tablesInUse > 2 && active <= TWO_TABLES_AT) hints.push(t.gameDays.live.twoTables);
  if (tablesInUse > 1 && active <= (llWinner ? 9 : 8)) hints.push(t.gameDays.live.finalTable);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={`${t.gameDays.live.title} · ${dayTitle(t, day)}`}
        description={fmt(t.gameDays.stillIn, { n: active, total: entries.length })}
        action={
          <>
            <ButtonLink href={`/spieltage/${day.id}`} variant="secondary">
              {t.gameDays.live.backToDay}
            </ButtonLink>
            {isAdmin ? (
              <ButtonLink href={day.cycles ? `/admin/kasse?zyklus=${day.cycles.number}#tag-${day.id}` : "/admin/kasse"} variant="secondary">
                {t.gameDays.cash.title}
              </ButtonLink>
            ) : null}
          </>
        }
      />

      <RealtimeRefresh dayId={day.id} url={realtime.url} anonKey={realtime.anonKey} />
      {timers?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {(timers as TimerRow[]).map((tm) => (
            <LiveTimer
              key={tm.id}
              row={timerProps(tm)}
              url={realtime.url}
              anonKey={realtime.anonKey}
              labels={labels}
              title={tm.kind === "ll" ? t.timer.llTimer : day.kind === "final" ? t.timer.finalTimer : t.timer.mainTimer}
            >
              <TimerControls labels={t.timer.controls} timer={{ id: tm.id, kind: tm.kind, status: tm.status, fast: tm.fast }} />
            </LiveTimer>
          ))}
        </div>
      ) : null}

      {hints.map((h) => (
        <Alert key={h} tone="warning">
          {h}
        </Alert>
      ))}

      <div className="flex flex-wrap gap-2">
        <form action={drawTables}>
          <input type="hidden" name="id" value={day.id} />
          {drawn ? (
            <ConfirmSubmitButton variant="secondary" confirmText={t.gameDays.live.reseatConfirm} pendingText={t.common.saving}>
              {t.gameDays.live.reseat}
            </ConfirmSubmitButton>
          ) : (
            <SubmitButton disabled={entries.length < 2} pendingText={t.common.saving}>
              {t.gameDays.live.draw}
            </SubmitButton>
          )}
        </form>
        {last ? (
          <form action={undoBust}>
            <input type="hidden" name="id" value={day.id} />
            <SubmitButton variant="secondary" pendingText={t.common.saving}>
              ↶ {fmt(t.gameDays.live.undo, { name: last.players?.nickname ?? "" })}
            </SubmitButton>
          </form>
        ) : null}
        <form action={closeGameDay}>
          <input type="hidden" name="id" value={day.id} />
          <ConfirmSubmitButton disabled={active !== 1 || entries.length < 2} confirmText={t.gameDays.live.closeConfirm} pendingText={t.common.saving}>
            {t.gameDays.live.close}
          </ConfirmSubmitButton>
        </form>
      </div>
      {active > 1 ? <p className="text-xs text-muted-foreground">{t.gameDays.live.closeHint}</p> : null}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {groupByTable(entries).map(({ table, list }) => (
          <Card key={table} className="rail">
            <CardHeader title={table ? fmt(t.gameDays.table, { n: table }) : t.gameDays.noTable} description={`${list.length}`} />
            <CardBody className="flex flex-col gap-2 pt-3">
              {list.map((e) => (
                <ActiveRow key={e.id} t={t} e={e} canRemove={!drawn} isFinal={day.kind === "final"} lastOne={active <= 1} />
              ))}
            </CardBody>
          </Card>
        ))}
      </div>

      <Card className="rail">
        <CardHeader title={t.gameDays.live.add} />
        <CardBody>
          <AddEntryForm t={t} id={day.id} players={(players ?? []).filter((p) => !entered.has(p.id))} />
        </CardBody>
      </Card>

      {out.length ? (
        <Card className="rail">
          <CardHeader title={t.gameDays.outList} />
          <CardBody className="flex flex-col gap-1.5 pt-3">
            {out.map((e) => {
              const candidate = wildcardNight && isLuckyLoserCandidate(entries.length, e.out_seq);
              return (
                <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 py-1.5 last:border-0">
                  <span className="flex items-center gap-2 text-sm">
                    <span className="w-8 text-right tabular-nums text-muted-foreground">{places.get(e.id)}.</span>
                    <span className="font-medium">{e.players?.nickname}</span>
                    {candidate ? <Badge tone="primary">{t.gameDays.live.llCandidate}</Badge> : null}
                    {e.rebuys ? <span className="text-xs text-muted-foreground">↻{e.rebuys}</span> : null}
                  </span>
                  {wildcardNight ? (
                    <span className="flex gap-2">
                      <form action={toggleLuckyLoser}>
                        <input type="hidden" name="entry_id" value={e.id} />
                        <SubmitButton size="sm" variant={e.ll_played ? "primary" : "secondary"}>
                          {e.ll_played ? "✓ " : ""}
                          {t.gameDays.live.llPlays}
                        </SubmitButton>
                      </form>
                      {e.ll_played && !llWinner ? (
                        <form action={setWildcardWinner}>
                          <input type="hidden" name="entry_id" value={e.id} />
                          <SubmitButton size="sm" variant="secondary">
                            🃏 {t.gameDays.live.setWinner}
                          </SubmitButton>
                        </form>
                      ) : null}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}

function ActiveRow({ t, e, canRemove, isFinal, lastOne }: { t: Dictionary; e: EntryRow; canRemove: boolean; isFinal: boolean; lastOne: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {e.seat_no ? <span className="w-5 text-xs text-muted-foreground">{e.seat_no}</span> : null}
        <span className="truncate font-medium">{e.players?.nickname}</span>
        {e.ll_winner ? <Badge tone="primary">{t.gameDays.live.llWinner}</Badge> : null}
      </div>
      <div className="flex items-center gap-1.5">
        {!isFinal ? (
          <>
            <form action={togglePaid}>
              <input type="hidden" name="entry_id" value={e.id} />
              <SubmitButton size="sm" variant={e.paid ? "primary" : "secondary"} aria-label={t.gameDays.live.paid} className={cn(!e.paid && "text-warning")}>
                {e.paid ? "€ ✓" : "€ ?"}
              </SubmitButton>
            </form>
            <form action={changeRebuys} className="flex items-center">
              <input type="hidden" name="entry_id" value={e.id} />
              <input type="hidden" name="delta" value="-1" />
              <SubmitButton size="sm" variant="ghost" disabled={e.rebuys === 0} aria-label={`${t.gameDays.live.rebuys} −`}>
                −
              </SubmitButton>
            </form>
            <span className="w-10 text-center text-xs tabular-nums" title={t.gameDays.live.rebuys}>
              ↻ {e.rebuys}
            </span>
            <form action={changeRebuys}>
              <input type="hidden" name="entry_id" value={e.id} />
              <input type="hidden" name="delta" value="1" />
              <SubmitButton size="sm" variant="ghost" disabled={e.rebuys >= MAX_REBUYS} aria-label={`${t.gameDays.live.rebuys} +`}>
                +
              </SubmitButton>
            </form>
          </>
        ) : null}
        {canRemove ? (
          <form action={removeEntry}>
            <input type="hidden" name="entry_id" value={e.id} />
            <ConfirmSubmitButton size="sm" variant="ghost" confirmText={t.gameDays.live.removeConfirm} aria-label={t.gameDays.live.remove}>
              ✕
            </ConfirmSubmitButton>
          </form>
        ) : (
          <form action={bust}>
            <input type="hidden" name="entry_id" value={e.id} />
            <SubmitButton size="sm" variant="danger" disabled={lastOne} className="min-w-16">
              {t.gameDays.live.bust}
            </SubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}
