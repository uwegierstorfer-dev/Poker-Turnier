import Link from "next/link";
import { FullscreenButton } from "@/components/timer/fullscreen-button";
import { LiveTimer } from "@/components/timer/live-timer";
import { RealtimeRefresh } from "@/components/timer/realtime-refresh";
import { TimerControls } from "@/components/timer/timer-controls";
import { requireMember } from "@/lib/auth";
import { dayTitle } from "@/lib/game-days";
import { fmt, getDictionary } from "@/lib/i18n";
import { loadTimerContext, timerLabels, timerProps } from "@/lib/timer-page";
import { cn } from "@/lib/utils";

export default async function TvPage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  const [t, ctx, { ansicht }, { canControlTimer }] = await Promise.all([
    getDictionary(),
    loadTimerContext(),
    searchParams,
    requireMember({ allowTimer: true }),
  ]);
  const controls = (tm: { id: string; kind: string; status: string; fast: boolean }) =>
    canControlTimer ? <TimerControls labels={t.timer.controls} timer={{ id: tm.id, kind: tm.kind, status: tm.status, fast: tm.fast }} /> : null;
  const back = (
    <Link href="/timer" className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
      ← {t.timer.title}
    </Link>
  );
  if (!ctx || !ctx.main) {
    return (
      <div className="flex min-h-[90dvh] flex-col items-center justify-center gap-4 text-center">
        <p className="text-2xl">{t.timer.noLiveDay}</p>
        {back}
      </div>
    );
  }
  const labels = timerLabels(t);
  const isFinal = ctx.day.kind === "final";
  const view = ansicht === "ll" && ctx.ll ? "ll" : ansicht === "beide" && ctx.ll ? "beide" : "haupt";
  const main = (
    <LiveTimer
      variant="full"
      row={timerProps(ctx.main)}
      url={ctx.realtime.url}
      anonKey={ctx.realtime.anonKey}
      labels={labels}
      title={`${isFinal ? t.timer.finalTimer : t.timer.mainTimer} · ${dayTitle(t, ctx.day)}`}
      note={isFinal ? t.timer.finalNote : t.timer.mainNote}
      info={fmt(t.timer.players, { n: ctx.active, total: ctx.total })}
    >
      {controls(ctx.main)}
    </LiveTimer>
  );
  const ll = ctx.ll ? (
    <LiveTimer
      variant="full"
      row={timerProps(ctx.ll)}
      url={ctx.realtime.url}
      anonKey={ctx.realtime.anonKey}
      labels={labels}
      title={t.timer.llTimer}
      note={t.timer.llNote}
      info={ctx.llPlayers ? fmt(t.timer.llPlayers, { n: ctx.llPlayers }) : undefined}
    >
      {controls(ctx.ll)}
    </LiveTimer>
  ) : null;
  return (
    <div className="flex min-h-[calc(100dvh-2.5rem)] flex-col gap-3">
      <RealtimeRefresh dayId={ctx.day.id} url={ctx.realtime.url} anonKey={ctx.realtime.anonKey} />
      <div className={cn("grid flex-1 gap-3", view === "beide" && "lg:grid-cols-2")}>
        {view !== "ll" ? main : null}
        {view !== "haupt" ? ll : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {back}
        <Link href="/tv?ansicht=haupt" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
          {t.timer.mainTimer}
        </Link>
        {ctx.ll ? (
          <>
            <Link href="/tv?ansicht=ll" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
              {t.timer.llTimer}
            </Link>
            <Link href="/tv?ansicht=beide" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
              {t.timer.fullscreenBoth}
            </Link>
          </>
        ) : null}
        <FullscreenButton label={t.timer.fullscreen} />
      </div>
    </div>
  );
}
