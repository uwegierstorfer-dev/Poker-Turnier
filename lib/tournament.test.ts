import { describe, expect, it } from "vitest";
import {
  comparePlaces,
  cutoffTie,
  finalOrder,
  computePlaces,
  drawSeats,
  countEntries,
  countResults,
  gameDayCash,
  isLuckyLoserCandidate,
  lateSeat,
  splitPrize,
  tableSizes,
} from "./tournament";

describe("tableSizes (Tischregelung der Spielanleitung)", () => {
  const rule: Record<number, number[]> = {
    12: [6, 6], 13: [7, 6], 14: [7, 7], 15: [8, 7], 16: [8, 8],
    17: [6, 6, 5], 18: [6, 6, 6], 19: [7, 6, 6], 20: [7, 7, 6], 21: [7, 7, 7],
    22: [8, 7, 7], 23: [8, 8, 7], 24: [8, 8, 8],
  };
  it.each(Object.entries(rule))("%s Teilnehmer", (n, sizes) => {
    expect(tableSizes(Number(n))).toEqual(sizes);
  });
  it("kleine Runden und 0", () => {
    expect(tableSizes(5)).toEqual([5]);
    expect(tableSizes(0)).toEqual([]);
  });
});

describe("drawSeats", () => {
  it("verteilt alle Spieler genau einmal", () => {
    const ids = Array.from({ length: 18 }, (_, i) => `p${i}`);
    const seats = drawSeats(ids, () => 0.3);
    expect(seats).toHaveLength(18);
    expect(new Set(seats.map((s) => s.player_id)).size).toBe(18);
    expect([1, 2, 3].map((t) => seats.filter((s) => s.table_no === t).length)).toEqual([6, 6, 6]);
  });
  it("Final Table an einem Tisch", () => {
    const seats = drawSeats(["a", "b", "c", "d", "e", "f", "g", "h", "i"], Math.random, true);
    expect(new Set(seats.map((s) => s.table_no))).toEqual(new Set([1]));
  });
});

describe("lateSeat", () => {
  it("nimmt den kleinsten Tisch und den nächsten freien Platz", () => {
    expect(
      lateSeat([
        { table_no: 1, seat_no: 1 },
        { table_no: 1, seat_no: 2 },
        { table_no: 2, seat_no: 2 },
      ]),
    ).toEqual({ table_no: 2, seat_no: 1 });
  });
});

describe("computePlaces", () => {
  it("letzter Verbliebener gewinnt, Ausscheide-Reihenfolge ergibt die Plätze", () => {
    const places = computePlaces([
      { player_id: "a", out_seq: 1 },
      { player_id: "b", out_seq: null },
      { player_id: "c", out_seq: 2 },
    ]);
    expect(Object.fromEntries(places!)).toEqual({ b: 1, c: 2, a: 3 });
  });
  it("ohne eindeutigen Sieger kein Ergebnis", () => {
    expect(computePlaces([{ player_id: "a", out_seq: null }, { player_id: "b", out_seq: null }])).toBeNull();
  });
  it("Wildcard-Gewinner steigt wieder ein und bekommt seinen Final-Table-Platz", () => {
    // w schied früh aus (out_seq 1), gewann die Wildcard: Einstieg löscht out_seq, am Final Table scheidet er als 3. aus.
    const places = computePlaces([
      { player_id: "d", out_seq: 2 },
      { player_id: "c", out_seq: 3 },
      { player_id: "w", out_seq: 4, ll_winner: true },
      { player_id: "b", out_seq: 5 },
      { player_id: "a", out_seq: null },
    ]);
    expect(Object.fromEntries(places!)).toEqual({ a: 1, b: 2, w: 3, c: 4, d: 5 });
  });
});

describe("isLuckyLoserCandidate", () => {
  it("bei 20 Teilnehmern die ersten 4 Ausgeschiedenen", () => {
    expect(isLuckyLoserCandidate(20, 4)).toBe(true);
    expect(isLuckyLoserCandidate(20, 5)).toBe(false);
    expect(isLuckyLoserCandidate(20, null)).toBe(false);
  });
});

describe("Kasse", () => {
  const fees = { buy_in: 20, final_fee: 5, rebuy_fee: 20, wildcard_fee: 10 };
  const percents = [35, 30, 20, 15];
  const PAYOUT_FINAL = [25, 20, 15, 10, 5, 5, 5, 5, 5, 5];
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

  it("rundet auf 5 €, Platz 1 gleicht aus", () => {
    expect(splitPrize(370, percents)).toEqual({ payouts: [130, 110, 75, 55], rest: 0 });
    expect(splitPrize(1240, PAYOUT_FINAL)).toEqual({ payouts: [320, 250, 185, 125, 60, 60, 60, 60, 60, 60], rest: 0 });
  });
  it("krumme Beträge lassen einen Rest unter 5 €", () => {
    const { payouts, rest } = splitPrize(363, percents);
    expect(rest).toBe(3);
    expect(sum(payouts)).toBe(360);
  });
  it("zahlt nie mehr aus als vorhanden, auch bei Mini-Beträgen und Minus", () => {
    for (let total = -20; total <= 600; total++) {
      for (const p of [percents, PAYOUT_FINAL, [25, 25, 25, 25]]) {
        const { payouts, rest } = splitPrize(total, p);
        expect(sum(payouts) + rest).toBe(Math.max(0, total));
        expect(payouts.every((v) => v >= 0 && v % 5 === 0)).toBe(true);
      }
    }
  });
  it("Spieltag: 18 bezahlt, 5 Re-Buys, 4 Lucky Loser, 40 € Ausgaben", () => {
    const entries = Array.from({ length: 18 }, (_, i) => ({ paid: true, rebuys: i < 5 ? 1 : 0, ll_played: i < 4 }));
    const cash = gameDayCash(fees, countEntries(entries), { expenses: 40, final_pot_waived: false }, percents);
    expect(cash.income).toBe(18 * 25 + 5 * 20 + 4 * 10);
    expect(cash.finalPot).toBe(90);
    expect(cash.prize).toBe(cash.income - 90 - 40);
  });
  it("Finaltopf auf 0: Anteil geht ins Preisgeld, Einnahmen bleiben", () => {
    const counts = countResults(Array.from({ length: 20 }, () => ({ rebuys: 0, lucky_loser: false })));
    const cash = gameDayCash(fees, counts, { expenses: 0, final_pot_waived: true }, percents);
    expect(cash).toMatchObject({ income: 500, finalPot: 0, finalShare: 100, prize: 500 });
  });
});

describe("Finale-Einladung bei Gleichstand", () => {
  const s = (player_id: string, points: number, final_tables: number) => ({ player_id, nickname: player_id, points, final_tables });
  it("vergleicht weitere Platzierungen des Zyklus", () => {
    expect(comparePlaces([1, 8], [1, 5])).toBeGreaterThan(0);
    expect(comparePlaces([1, 5, 12], [1, 5])).toBeLessThan(0);
    expect(comparePlaces([2, 3], [3, 2])).toBe(0);
    const places = new Map([
      ["Anna", [1, 14, 15]],
      ["Bert", [1, 12]],
      ["Carl", [3]],
    ]);
    const order = finalOrder([s("Carl", 13, 1), s("Anna", 13, 1), s("Bert", 13, 1), s("Dora", 20, 2), s("Ede", 0, 0)], places);
    expect(order.map((o) => o.player_id)).toEqual(["Dora", "Bert", "Anna", "Carl"]);
  });
});

describe("Losentscheid an der Grenze", () => {
  const s = (player_id: string, points: number, final_tables = 1) => ({ player_id, nickname: player_id, points, final_tables });
  it("erkennt Gleichstand über die Grenze hinweg", () => {
    const places = new Map<string, number[]>([["A", [1]], ["B", [1]], ["C", [1]]]);
    const order = [s("X", 30), s("A", 13), s("B", 13), s("C", 13), s("D", 5)];
    expect(cutoffTie(order, places, 2)).toEqual({ fixed: [order[0]], tied: [order[1], order[2], order[3]], slots: 1 });
    expect(cutoffTie(order, places, 4).tied).toEqual([]);
    expect(cutoffTie(order, places, 10).fixed).toHaveLength(5);
  });
});
