"use client";

import { useContext } from "react";
import { timerCommand } from "@/app/(app)/timer/actions";
import { SubmitButton } from "@/components/submit-button";
import type { Dictionary } from "@/lib/i18n/types";
import { TimerViewContext } from "./live-timer";

type ControlLabels = Dictionary["timer"]["controls"];
type TimerRef = { id: string; kind: string; status: string; fast: boolean };

/** Steuerung eines Timers (Admins und Timer-Konten). Richtet sich nach dem errechneten Zustand, z. B. "Weiter" nach der Pause. */
export function TimerControls({ labels, timer }: { labels: ControlLabels; timer: TimerRef }) {
  const view = useContext(TimerViewContext) ?? timer.status;
  const running = view === "running" || view === "break";
  const button = (cmd: string, label: string, variant: "primary" | "secondary" | "ghost" = "secondary") => (
    <form action={timerCommand} key={cmd + label}>
      <input type="hidden" name="timer_id" value={timer.id} />
      <input type="hidden" name="cmd" value={cmd} />
      <SubmitButton size="sm" variant={variant} pendingText="…">
        {label}
      </SubmitButton>
    </form>
  );
  return (
    <div className="flex flex-wrap justify-center gap-2 border-t border-border/60 pt-3">
      {running
        ? button("pause", `⏸ ${labels.pause}`, "primary")
        : button("start", `▶ ${view === "idle" ? labels.start : labels.resume}`, "primary")}
      {button("minus", "−1 min")}
      {button("plus", "+1 min")}
      {button("prev", `◀ ${labels.prev}`)}
      {button("next", `${labels.next} ▶`)}
      {view === "break" ? button("start", `▶ ${labels.endBreak}`) : button("break", labels.break)}
      {timer.kind === "ll" ? button(timer.fast ? "fast_off" : "fast_on", timer.fast ? labels.fastOff : labels.fastOn) : null}
    </div>
  );
}
