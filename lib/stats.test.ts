import { describe, expect, it } from "vitest";
import { attendance, cycleRanks, cycleWinners, headToHead, leaders, longestStreak, perCycle, placeDistribution, summarize, topOpponents, type StatRow } from "./stats";

function row(player_id: string, day: number, place: number | null, points: number, cycle = 1, extra: Partial<StatRow> = {}): StatRow {
  return {
    player_id,
    game_day_id: `c${cycle}d${day}`,
    cycle_id: `c${cycle}`,
    cycle_label: `Zyklus ${cycle}`,
    cycle_number: cycle,
    day_number: day,
    played_on: null,
    participants: null,
    place,
    points,
    rebuys: 0,
    lucky_loser: false,
    ...extra,
  };
}

const data: StatRow[] = [
  row("A", 1, 1, 12), row("B", 1, 2, 10), row("C", 1, null, 0),
  row("A", 2, null, 0), row("B", 2, 1, 12), row("C", 2, 3, 8, 1, { rebuys: 2 }),
  row("A", 3, 2, 10), row("B", 3, null, 0), row("C", 3, null, 0, 1, { lucky_loser: true }),
  row("A", 1, 1, 12, 2), row("C", 1, 2, 10, 2),
];

describe("Statistik", () => {
  it("fasst einen Spieler zusammen", () => {
    const s = summarize(data.filter((r) => r.player_id === "A"));
    expect(s).toMatchObject({ games: 4, points: 34, finalTables: 3, wins: 2, seconds: 1, bestPlace: 1, longestStreak: 2 });
    expect(s.ftRate).toBeCloseTo(0.75);
    const c = summarize(data.filter((r) => r.player_id === "C"));
    expect(c).toMatchObject({ rebuys: 2, llGames: 1, thirds: 1 });
  });

  it("Final-Table-Serie folgt der Reihenfolge der Spieltage", () => {
    expect(longestStreak([row("X", 3, 1, 12), row("X", 1, 1, 12), row("X", 2, null, 0), row("X", 4, 4, 6)])).toBe(2);
  });

  it("Zyklus-Rangliste mit Gleichstand nach Final Tables", () => {
    const r = cycleRanks([row("A", 1, 1, 12), row("B", 1, 2, 10), row("B", 2, 8, 2), row("C", 2, 1, 12)]);
    expect([...r]).toEqual([["B", 1], ["A", 2], ["C", 2]]);
  });

  it("je Zyklus und Platzverteilung", () => {
    const lines = perCycle(data, "A");
    expect(lines.map((l) => [l.number, l.summary.points, l.rank])).toEqual([[1, 22, 1], [2, 12, 1]]);
    expect(placeDistribution(data.filter((r) => r.player_id === "A"))).toEqual([
      { place: 1, count: 2 },
      { place: 2, count: 1 },
      { place: null, count: 1 },
    ]);
  });

  it("Head-to-Head: Platz schlägt keinen Platz, beide ohne Punkte bleibt offen", () => {
    const d = headToHead(data.filter((r) => r.player_id === "A"), data.filter((r) => r.player_id === "C"));
    expect(d).toMatchObject({ common: 4, aAhead: 3, bAhead: 1, bothOut: 0, aPoints: 34, bPoints: 18 });
    const e = headToHead([row("A", 9, null, 0)], [row("B", 9, null, 0)]);
    expect(e).toMatchObject({ common: 1, aAhead: 0, bAhead: 0, bothOut: 1 });
    expect(topOpponents(data, "A").map((o) => o.player_id)).toEqual(["C", "B"]);
  });

  it("Bestenlisten, Zyklussieger, Teilnehmer", () => {
    expect(leaders(data, (s) => s.wins).map((l) => [l.player_id, l.value])).toEqual([["A", 2], ["B", 1]]);
    expect(leaders(data, (s) => s.ftRate, 4).map((l) => l.player_id)).toEqual(["A", "C"]);
    expect(cycleWinners(data).map((w) => [w.number, w.winners, w.points])).toEqual([[2, ["A"], 12], [1, ["A", "B"], 22]]);
    expect(attendance(data).map((a) => a.count)).toEqual([3, 3, 3, 2]);
  });
});
