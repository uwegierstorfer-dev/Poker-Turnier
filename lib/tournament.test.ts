import { describe, expect, it } from "vitest";
import {
  comparePlaces,
  cutoffTie,
  finalOrder,
  computePlaces,
  drawSeats,
  gameDayCash,
  isLuckyLoserCandidate,
  lateSeat,
  PAYOUT_FINAL,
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
  it("Preisgeld 35/30/20/15, Rest an Platz 1", () => {
    expect(splitPrize(370, [35, 30, 20, 15])).toEqual([130, 111, 74, 55]);
    expect(splitPrize(1240, PAYOUT_FINAL)).toEqual([310, 248, 186, 124, 62, 62, 62, 62, 62, 62]);
  });
  it("Spieltag: 18 bezahlt, 5 Re-Buys, keine Wildcard", () => {
    const entries = Array.from({ length: 18 }, (_, i) => ({ paid: true, rebuys: i < 5 ? 1 : 0, ll_played: false }));
    const cash = gameDayCash({ buy_in: 20, final_fee: 5, rebuy_fee: 20, wildcard_fee: 10 }, entries);
    expect(cash.prize).toBe(18 * 20 + 5 * 20);
    expect(cash.finalPot).toBe(90);
    expect(cash.income).toBe(550);
    expect(cash.payouts.reduce((s, v) => s + v, 0)).toBe(cash.prize);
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
