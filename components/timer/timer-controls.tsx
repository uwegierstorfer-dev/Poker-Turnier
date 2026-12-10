import { timerCommand } from "@/app/(app)/timer/actions";
import { SubmitButton } from "@/components/submit-button";
import type { Dictionary } from "@/lib/i18n";
import type { TimerRow } from "@/lib/timers-server";

/** Steuerung eines Timers (nur Admins). */
export function TimerControls({ t, timer }: { t: Dictionary; timer: TimerRow }) {
  const running = timer.status === "running" || timer.status === "break";
  const button = (cmd: string, label: string, variant: "primary" | "secondary" | "ghost" = "secondary") => (
    <form action={timerCommand} key={cmd}>
      <input type="hidden" name="timer_id" value={timer.id} />
      <input type="hidden" name="cmd" value={cmd} />
      <SubmitButton size="sm" variant={variant} pendingText="…">
        {label}
      </SubmitButton>
    </form>
  );
  return (
    <div className="flex flex-wrap justify-center gap-2 border-t border-border/60 pt-3">
      {running ? button("pause", `⏸ ${t.timer.controls.pause}`, "primary") : button("start", `▶ ${timer.status === "idle" ? t.timer.controls.start : t.timer.controls.resume}`, "primary")}
      {button("minus", "−1 min")}
      {button("plus", "+1 min")}
      {button("prev", `◀ ${t.timer.controls.prev}`)}
      {button("next", `${t.timer.controls.next} ▶`)}
      {timer.status === "break" ? button("start", `▶ ${t.timer.controls.endBreak}`) : button("break", t.timer.controls.break)}
      {timer.kind === "ll" ? button(timer.fast ? "fast_off" : "fast_on", timer.fast ? t.timer.controls.fastOff : t.timer.controls.fastOn) : null}
    </div>
  );
}
