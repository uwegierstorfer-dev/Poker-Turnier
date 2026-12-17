import { describe, expect, it } from "vitest";
import {
  addTime,
  formatClock,
  jump,
  levelNumber,
  parseLevels,
  pause,
  rebuyOpen,
  resolve,
  setFast,
  start,
  startBreak,
  timeToBreak,
  type Level,
  type TimerState,
} from "./timer";

const MIN = 60_000;
const T0 = Date.parse("2026-12-19T19:00:00Z");
const levels: Level[] = [
  { sb: 10, bb: 20, ante: 0, minutes: 30 },
  { sb: 25, bb: 50, ante: 0, minutes: 30 },
  { break: true, minutes: 20 },
  { sb: 50, bb: 100, ante: 0, minutes: 20 },
];
const idle: TimerState = { status: "idle", level_index: 0, ends_at: null, remaining_ms: null, break_ends_at: null, fast: false, levels };
const apply = (s: TimerState, p: Partial<TimerState>): TimerState => ({ ...s, ...p });

describe("Timer", () => {
  it("startet mit voller Stufenzeit und wechselt die Stufen selbst", () => {
    const s = apply(idle, start(idle, T0));
    expect(resolve(s, T0 + 10 * MIN)).toMatchObject({ status: "running", index: 0, remainingMs: 20 * MIN });
    expect(resolve(s, T0 + 31 * MIN)).toMatchObject({ index: 1, remainingMs: 29 * MIN });
    expect(resolve(s, T0 + 61 * MIN)).toMatchObject({ index: 2, remainingMs: 19 * MIN });
  });

  it("nach einer Pausen-Stufe wartet der Timer auf Weiter", () => {
    let s = apply(idle, start(idle, T0));
    expect(resolve(s, T0 + 200 * MIN)).toMatchObject({ status: "waiting", index: 3, remainingMs: 20 * MIN });
    s = apply(s, start(s, T0 + 200 * MIN));
    expect(resolve(s, T0 + 205 * MIN)).toMatchObject({ status: "running", index: 3, remainingMs: 15 * MIN });
    expect(resolve(s, T0 + 300 * MIN).status).toBe("finished");
  });

  it("Pause hält die Restzeit, Weiter setzt sie fort", () => {
    let s = apply(idle, start(idle, T0));
    s = apply(s, pause(s, T0 + 5 * MIN));
    expect(resolve(s, T0 + 50 * MIN)).toMatchObject({ status: "paused", index: 0, remainingMs: 25 * MIN });
    s = apply(s, start(s, T0 + 50 * MIN));
    expect(resolve(s, T0 + 60 * MIN)).toMatchObject({ status: "running", index: 0, remainingMs: 15 * MIN });
  });

  it("Zeit plus/minus und Stufe springen", () => {
    let s = apply(idle, start(idle, T0));
    s = apply(s, addTime(s, T0, MIN));
    expect(resolve(s, T0).remainingMs).toBe(31 * MIN);
    s = apply(s, addTime(s, T0, -40 * MIN));
    expect(resolve(s, T0).remainingMs).toBe(1000);
    s = apply(s, jump(s, T0, 1));
    expect(resolve(s, T0)).toMatchObject({ index: 1, remainingMs: 30 * MIN });
    s = apply(s, jump(s, T0, -5));
    expect(resolve(s, T0).index).toBe(0);
  });

  it("Tischwechsel-Pause: 20 Minuten, danach wartet die Stufe mit der Restzeit auf Weiter", () => {
    let s = apply(idle, start(idle, T0));
    s = apply(s, startBreak(s, T0 + 10 * MIN, 20));
    expect(resolve(s, T0 + 15 * MIN)).toMatchObject({ status: "break", index: 0, remainingMs: 20 * MIN, breakRemainingMs: 15 * MIN });
    expect(resolve(s, T0 + 35 * MIN)).toMatchObject({ status: "waiting", index: 0, remainingMs: 20 * MIN });
    expect(resolve(s, T0 + 90 * MIN)).toMatchObject({ status: "waiting", index: 0, remainingMs: 20 * MIN });
    s = apply(s, start(s, T0 + 90 * MIN));
    expect(resolve(s, T0 + 95 * MIN)).toMatchObject({ status: "running", index: 0, remainingMs: 15 * MIN });
  });

  it("5-Minuten-Stufen am Lucky-Loser-Tisch: laufende Stufe höchstens 5 Minuten, folgende 5 Minuten", () => {
    const ll: TimerState = { ...idle, levels: [{ sb: 50, bb: 100, minutes: 20 }, { sb: 100, bb: 200, minutes: 15 }, { sb: 200, bb: 400, minutes: 10 }] };
    let s = apply(ll, start(ll, T0));
    s = apply(s, setFast(s, T0 + 2 * MIN, true));
    expect(resolve(s, T0 + 2 * MIN).remainingMs).toBe(5 * MIN);
    expect(resolve(s, T0 + 8 * MIN)).toMatchObject({ index: 1, remainingMs: 4 * MIN });
    s = apply(s, setFast(s, T0 + 8 * MIN, false));
    expect(resolve(s, T0 + 13 * MIN)).toMatchObject({ index: 2 });
  });

  it("Stufennummer, Re-Buy-Ende und Zeit bis zur Pause", () => {
    expect(levelNumber(levels, 1)).toBe(2);
    expect(levelNumber(levels, 2)).toBe(0);
    expect(levelNumber(levels, 3)).toBe(3);
    expect(rebuyOpen(levels, 1)).toBe(true);
    expect(rebuyOpen(levels, 3)).toBe(false);
    const s = apply(idle, start(idle, T0));
    expect(timeToBreak(s, resolve(s, T0 + 10 * MIN))).toBe(50 * MIN);
  });

  it("Vorlagen prüfen und Uhr formatieren", () => {
    expect(parseLevels([{ sb: 10, bb: 20, minutes: 30 }, { break: true, minutes: 20 }, { sb: 1, bb: 0, minutes: 5 }, "x"])).toEqual([
      { sb: 10, bb: 20, ante: 0, minutes: 30 },
      { break: true, minutes: 20 },
    ]);
    expect(formatClock(29 * MIN + 59_001)).toBe("30:00");
    expect(formatClock(65_000)).toBe("1:05");
    expect(formatClock(3_725_000)).toBe("1:02:05");
  });
});
