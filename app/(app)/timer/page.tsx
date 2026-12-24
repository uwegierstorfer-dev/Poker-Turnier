import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { LiveTimer } from "@/components/timer/live-timer";
import { RealtimeRefresh } from "@/components/timer/realtime-refresh";
import { TimerControls } from "@/components/timer/timer-controls";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { dayTitle } from "@/lib/game-days";
import { fmt, getDictionary } from "@/lib/i18n";
import { loadTimerContext, timerLabels, timerProps } from "@/lib/timer-page";
import { createTimer } from "./actions";

export default async function TimerPage() {
  const [{ canRunDays, canControlTimer, isTimer }, t, ctx] = await Promise.all([
    requireMember({ allowTimer: true }),
    getDictionary(),
    loadTimerContext(),
  ]);
  if (!ctx) {
    return (
      <div>
        <PageHeader title={t.timer.title} description={t.timer.subtitle} />
        <Card>
          <EmptyState title={t.timer.noLiveDay}>
            <div className="flex flex-wrap justify-center gap-4">
              {!isTimer ? (
                <Link href="/spieltage" className="text-primary hover:underline">
                  {t.nav.gameDays} →
                </Link>
              ) : null}
              {canRunDays ? (
                <Link href="/timer/test" className="text-primary hover:underline">
                  {t.timer.test.open} →
                </Link>
              ) : null}
            </div>
          </EmptyState>
        </Card>
      </div>
    );
  }
  const labels = timerLabels(t);
  const isFinal = ctx.day.kind === "final";
  return (
    <div className="flex flex-col gap-5">
      <RealtimeRefresh dayId={ctx.day.id} url={ctx.realtime.url} anonKey={ctx.realtime.anonKey} />
      <PageHeader
        title={t.timer.title}
        description={`${dayTitle(t, ctx.day)} · ${ctx.day.cycles?.label ?? ""}`}
        action={
          <>
            {canRunDays ? (
              <ButtonLink href="/timer/test" variant="ghost">
                {t.timer.test.open}
              </ButtonLink>
            ) : null}
            <ButtonLink href="/tv?ansicht=haupt" variant="secondary">
              ⛶ {t.timer.fullscreenMain}
            </ButtonLink>
            {ctx.ll ? (
              <>
                <ButtonLink href="/tv?ansicht=ll" variant="secondary">
                  ⛶ {t.timer.fullscreenLl}
                </ButtonLink>
                <ButtonLink href="/tv?ansicht=beide" variant="secondary">
                  ⛶ {t.timer.fullscreenBoth}
                </ButtonLink>
              </>
            ) : null}
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        {ctx.main ? (
          <LiveTimer
            row={timerProps(ctx.main)}
            url={ctx.realtime.url}
            anonKey={ctx.realtime.anonKey}
            labels={labels}
            title={isFinal ? t.timer.finalTimer : t.timer.mainTimer}
            note={isFinal ? t.timer.finalNote : t.timer.mainNote}
            info={fmt(t.timer.players, { n: ctx.active, total: ctx.total })}
          >
            {canControlTimer ? <TimerControls labels={t.timer.controls} timer={{ id: ctx.main.id, kind: ctx.main.kind, status: ctx.main.status, fast: ctx.main.fast }} /> : null}
          </LiveTimer>
        ) : null}
        {ctx.ll ? (
          <LiveTimer
            row={timerProps(ctx.ll)}
            url={ctx.realtime.url}
            anonKey={ctx.realtime.anonKey}
            labels={labels}
            title={t.timer.llTimer}
            note={t.timer.llNote}
            info={ctx.llPlayers ? fmt(t.timer.llPlayers, { n: ctx.llPlayers }) : undefined}
          >
            {canControlTimer ? <TimerControls labels={t.timer.controls} timer={{ id: ctx.ll.id, kind: ctx.ll.kind, status: ctx.ll.status, fast: ctx.ll.fast }} /> : null}
          </LiveTimer>
        ) : null}
      </div>
      {canRunDays ? (
        <div className="flex flex-wrap gap-2">
          {!ctx.main ? (
            <form action={createTimer}>
              <input type="hidden" name="id" value={ctx.day.id} />
              <input type="hidden" name="kind" value="main" />
              <SubmitButton variant="secondary">{t.timer.createMain}</SubmitButton>
            </form>
          ) : null}
          {!ctx.ll && !isFinal ? (
            <form action={createTimer}>
              <input type="hidden" name="id" value={ctx.day.id} />
              <input type="hidden" name="kind" value="ll" />
              <SubmitButton variant="secondary">{t.timer.createLl}</SubmitButton>
            </form>
          ) : null}
          <ButtonLink href={`/spieltage/${ctx.day.id}/leitung`} variant="ghost">
            {t.gameDays.openControl} →
          </ButtonLink>
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">{t.timer.soundHint}</p>
    </div>
  );
}
