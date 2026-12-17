"use client";

import { createContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import {
  formatClock,
  levelNumber,
  parseLevels,
  rebuyOpen,
  resolve,
  timeToBreak,
  WARNING_MS,
  type Level,
  type TimerState,
  type TimerView,
} from "@/lib/timer";
import { cn } from "@/lib/utils";
import { disableSound, enableSound, playGong, playWarning, soundEnabled, soundEnabledServer, subscribeSound } from "./sound";

export type TimerLabels = {
  level: string;
  break: string;
  breakUntil: string;
  paused: string;
  idle: string;
  finished: string;
  waiting: string;
  ante: string;
  next: string;
  nextBreak: string;
  breakIn: string;
  rebuyOpen: string;
  soundOn: string;
  soundActive: string;
  fast: string;
};

/** Errechneter Zustand des Timers für die Steuerknöpfe darunter (z. B. "waiting" nach der Pause). */
export const TimerViewContext = createContext<TimerView["status"] | null>(null);

type Props = {
  row: TimerState & { id: string; kind: "main" | "ll" };
  /** Für den Uhrenabgleich mit der Serverzeit; fehlt beim Test-Timer (läuft nur im Browser). */
  url?: string;
  anonKey?: string;
  /** Eigene Uhr, z. B. Zeitraffer im Test-Timer; Standard ist die Gerätezeit. */
  clock?: () => number;
  labels: TimerLabels;
  title: string;
  note?: string;
  info?: ReactNode;
  variant?: "card" | "full";
  children?: ReactNode;
};

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));

function blinds(level: Level | undefined, labels: TimerLabels) {
  if (!level) return "";
  if (level.break) return fill(labels.nextBreak, { min: level.minutes });
  return `${level.sb?.toLocaleString("de-DE")} / ${level.bb?.toLocaleString("de-DE")}${level.ante ? ` · ${labels.ante} ${level.ante.toLocaleString("de-DE")}` : ""}`;
}

/** Synchroner Timer: rechnet Stufe und Restzeit mit der Serverzeit; Änderungen kommen als neue Props (Realtime-Refresh). */
export function LiveTimer({ row, url, anonKey, clock, labels, title, note, info, variant = "card", children }: Props) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => (clock ?? Date.now)());
  const sound = useSyncExternalStore(subscribeSound, soundEnabled, soundEnabledServer);
  const last = useRef<{ index: number; status: string; warned: boolean } | null>(null);
  const state: TimerState = { ...row, levels: parseLevels(row.levels) };

  // Uhrenabgleich mit der Datenbankzeit (halbe Laufzeit als Korrektur)
  useEffect(() => {
    if (!url || !anonKey) return;
    const supabase = getBrowserClient(url, anonKey);
    let alive = true;
    const sync = async () => {
      const t0 = Date.now();
      const { data } = await supabase.rpc("server_now");
      const t1 = Date.now();
      if (alive && data) setOffset(Date.parse(data) - (t0 + t1) / 2);
    };
    void sync();
    const timer = setInterval(sync, 5 * 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [url, anonKey]);

  useEffect(() => {
    const timer = setInterval(() => setNow((clock ?? Date.now)()), 250);
    return () => clearInterval(timer);
  }, [clock]);

  const view = resolve(state, now + offset);

  // Töne: Gong bei neuer Stufe oder Ende der Pause, Warnung in der letzten Minute
  useEffect(() => {
    const prev = last.current;
    const warning = view.status === "running" && view.remainingMs <= WARNING_MS && !view.level?.break;
    if (prev) {
      // Gong bei jedem Stufenwechsel (automatisch oder per Knopf), am Ende einer Pause und beim Weiter nach der Pause.
      if (prev.index !== view.index && view.status !== "idle") playGong();
      else if (view.status === "waiting" && prev.status !== "waiting") playGong();
      else if (prev.status === "break" && view.status === "running") playGong();
      else if (warning && !prev.warned && prev.index === view.index) playWarning();
    }
    last.current = { index: view.index, status: view.status, warned: warning || (prev?.index === view.index && !!prev?.warned) };
  }, [view.index, view.status, view.remainingMs, view.level]);

  const isBreakLevel = !!view.level?.break;
  const warn = view.status === "running" && view.remainingMs <= WARNING_MS;
  const number = levelNumber(state.levels, view.index);
  const toBreak = view.status !== "break" ? timeToBreak(state, view) : null;
  const statusText =
    view.status === "paused"
      ? labels.paused
      : view.status === "idle"
        ? labels.idle
        : view.status === "finished"
          ? labels.finished
          : view.status === "waiting"
            ? labels.waiting
            : null;
  const full = variant === "full";

  return (
    <section
      className={cn(
        "rail @container flex flex-col rounded-2xl border border-border bg-card/90",
        full ? "h-full justify-between gap-4 p-6 sm:p-10" : "gap-3 p-5",
        warn && "border-warning/70",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={cn("font-semibold", full ? "text-2xl sm:text-3xl" : "text-base")}>{title}</h2>
        <div className="flex items-center gap-2">
          {state.fast ? <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">{labels.fast}</span> : null}
          {row.kind === "main" && rebuyOpen(state.levels, view.index) && view.status !== "finished" ? (
            <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs text-success">{labels.rebuyOpen}</span>
          ) : null}
          <button
            type="button"
            onClick={() => (sound ? disableSound() : enableSound())}
            className={cn("rounded-full px-2 py-0.5 text-xs", sound ? "bg-success/15 text-success" : "bg-muted text-muted-foreground hover:text-foreground")}
          >
            {sound ? `🔔 ${labels.soundActive}` : `🔕 ${labels.soundOn}`}
          </button>
        </div>
      </div>

      <div className="text-center">
        <p className={cn("uppercase tracking-widest text-muted-foreground", full ? "text-lg sm:text-2xl" : "text-xs")}>
          {view.status === "break" ? labels.break : isBreakLevel ? labels.break : fill(labels.level, { n: number })}
        </p>
        <p
          className={cn(
            "font-display font-semibold tabular-nums leading-none",
            full ? "my-4 text-[min(24cqw,38vh)]" : "my-2 text-6xl",
            warn && "text-warning",
            (view.status === "paused" || view.status === "idle" || view.status === "waiting") && "opacity-60",
          )}
          aria-live="off"
          suppressHydrationWarning
        >
          {formatClock(view.status === "break" ? view.breakRemainingMs : view.remainingMs)}
        </p>
        {statusText ? <p className={cn("font-medium text-warning", full ? "text-2xl" : "text-sm")}>{statusText}</p> : null}
        {view.status === "break" ? (
          <p className={cn("text-muted-foreground", full ? "text-xl" : "text-sm")} suppressHydrationWarning>{fill(labels.breakUntil, { time: formatClock(view.remainingMs) })}</p>
        ) : null}
        {!isBreakLevel ? <p className={cn("mt-2 font-semibold", full ? "text-[min(7cqw,9vh)]" : "text-2xl")}>{blinds(view.level, labels)}</p> : null}
      </div>

      <div className={cn("flex flex-wrap items-center justify-between gap-2 text-muted-foreground", full ? "text-lg sm:text-xl" : "text-sm")}>
        <span>{view.next ? `${labels.next}: ${blinds(view.next, labels)}` : ""}</span>
        <span suppressHydrationWarning>{toBreak != null ? fill(labels.breakIn, { time: formatClock(toBreak) }) : ""}</span>
      </div>
      {note || info ? (
        <div className={cn("flex flex-wrap items-center justify-between gap-2 text-muted-foreground", full ? "text-lg" : "text-xs")}>
          <span>{note}</span>
          <span>{info}</span>
        </div>
      ) : null}
      <TimerViewContext.Provider value={view.status}>{children}</TimerViewContext.Provider>
    </section>
  );
}
