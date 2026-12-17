"use client";

import { useCallback, useContext, useState } from "react";
import { LiveTimer, TimerViewContext, type TimerLabels } from "@/components/timer/live-timer";
import { Button } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import {
  addTime,
  jump,
  pause,
  setFast,
  start,
  startBreak,
  TABLE_BREAK_MINUTES,
  type Level,
  type TimerState,
} from "@/lib/timer";

type Kind = "main" | "ll" | "final";
type Row = TimerState & { id: string; kind: "main" | "ll" };

const SPEEDS = [1, 10, 60] as const;
const fresh = (id: string, kind: "main" | "ll", levels: Level[]): Row => ({
  id,
  kind,
  status: "idle",
  level_index: 0,
  ends_at: null,
  remaining_ms: null,
  break_ends_at: null,
  fast: false,
  levels,
});

/**
 * Test-Timer mit eigener Uhr (Zeitraffer). Nutzt dieselben Rechenregeln wie der echte Timer (lib/timer.ts),
 * speichert aber nichts: Neu laden setzt alles zurück.
 */
export function TestTimer({
  labels,
  texts,
  controls,
  titles,
  notes,
  templates,
}: {
  labels: TimerLabels;
  texts: Dictionary["timer"]["test"];
  controls: Dictionary["timer"]["controls"];
  titles: Record<Kind, string>;
  notes: Record<Kind, string>;
  templates: Record<Kind, Level[]>;
}) {
  // Virtuelle Uhr: läuft mit dem gewählten Faktor ab dem letzten Wechsel der Geschwindigkeit.
  const [base, setBase] = useState(() => {
    const t = Date.now();
    return { real: t, virt: t, speed: 1 };
  });
  const clock = useCallback(() => base.virt + (Date.now() - base.real) * base.speed, [base]);
  const speed = base.speed;
  const setSpeed = useCallback(
    (s: number) => {
      const t = Date.now();
      setBase({ real: t, virt: base.virt + (t - base.real) * base.speed, speed: s });
    },
    [base],
  );

  const [mainKind, setMainKind] = useState<"main" | "final">("main");
  const [main, setMain] = useState<Row>(() => fresh("test-main", "main", templates.main));
  const [ll, setLl] = useState<Row | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const note = (text: string) =>
    setLog((l) => [`${new Date(clock()).toLocaleTimeString("de-DE")} · ${text}`, ...l].slice(0, 8));


  const reset = (kind: "main" | "final") => {
    setMainKind(kind);
    setMain(fresh("test-main", "main", templates[kind]));
    setLl(null);
    setLog([]);
  };

  const simulate16 = () => {
    const now = clock();
    setMain({ ...main, ...startBreak(main, now, TABLE_BREAK_MINUTES) });
    const row = fresh("test-ll", "ll", templates.ll);
    setLl({ ...row, ...start(row, now) });
    note(texts.did16);
  };
  const simulate8 = () => {
    const now = clock();
    setMain({ ...main, ...pause(main, now) });
    if (ll) setLl({ ...ll, ...setFast(ll, now, true) });
    note(texts.did8);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">{texts.hint}</div>

      <div className="rail flex flex-col gap-3 rounded-2xl bg-card/90 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-28 text-muted-foreground">{texts.speed}</span>
          {SPEEDS.map((s) => (
            <Button key={s} size="sm" variant={speed === s ? "primary" : "secondary"} onClick={() => setSpeed(s)}>
              {s === 1 ? texts.realtime : `${s}×`}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-28 text-muted-foreground">{texts.structure}</span>
          <Button size="sm" variant={mainKind === "main" ? "primary" : "secondary"} onClick={() => reset("main")}>
            {titles.main}
          </Button>
          <Button size="sm" variant={mainKind === "final" ? "primary" : "secondary"} onClick={() => reset("final")}>
            {titles.final}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-28 text-muted-foreground">{texts.simulate}</span>
          <Button size="sm" variant="secondary" onClick={simulate16} disabled={main.status === "idle"}>
            {texts.left16}
          </Button>
          <Button size="sm" variant="secondary" onClick={simulate8} disabled={main.status === "idle"}>
            {texts.left8}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => reset(mainKind)}>
            ↺ {texts.reset}
          </Button>
        </div>
        {log.length ? (
          <ul className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <LiveTimer row={main} clock={clock} labels={labels} title={titles[mainKind]} note={notes[mainKind]}>
          <TestControls row={main} set={setMain} clock={clock} controls={controls} />
        </LiveTimer>
        {ll ? (
          <LiveTimer row={ll} clock={clock} labels={labels} title={titles.ll} note={notes.ll}>
            <TestControls row={ll} set={(r) => setLl(r)} clock={clock} controls={controls} />
          </LiveTimer>
        ) : (
          <div className="flex items-center justify-center rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            <div className="flex flex-col items-center gap-3">
              <span>{texts.noLl}</span>
              <Button size="sm" variant="secondary" onClick={() => setLl(fresh("test-ll", "ll", templates.ll))}>
                {texts.addLl}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Knöpfe wie beim echten Timer, aber ohne Server: Änderungen nur im Browser. */
function TestControls({
  row,
  set,
  clock,
  controls,
}: {
  row: Row;
  set: (r: Row) => void;
  clock: () => number;
  controls: Dictionary["timer"]["controls"];
}) {
  const view = useContext(TimerViewContext) ?? row.status;
  const running = view === "running" || view === "break";
  const b = (label: string, fn: (now: number) => Partial<TimerState>, variant: "primary" | "secondary" = "secondary") => (
    <Button key={label} size="sm" variant={variant} onClick={() => set({ ...row, ...fn(clock()) })}>
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap justify-center gap-2 border-t border-border/60 pt-3">
      {running
        ? b(`⏸ ${controls.pause}`, (now) => pause(row, now), "primary")
        : b(`▶ ${view === "idle" ? controls.start : controls.resume}`, (now) => start(row, now), "primary")}
      {b("−1 min", (now) => addTime(row, now, -60_000))}
      {b("+1 min", (now) => addTime(row, now, 60_000))}
      {b(`◀ ${controls.prev}`, (now) => jump(row, now, -1))}
      {b(`${controls.next} ▶`, (now) => jump(row, now, 1))}
      {view === "break"
        ? b(`▶ ${controls.endBreak}`, (now) => start(row, now))
        : b(controls.break, (now) => startBreak(row, now, TABLE_BREAK_MINUTES))}
      {row.kind === "ll" ? b(row.fast ? controls.fastOff : controls.fastOn, (now) => setFast(row, now, !row.fast)) : null}
    </div>
  );
}
