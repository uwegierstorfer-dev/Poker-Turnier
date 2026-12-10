import { describe, expect, it } from "vitest";
import { finalTableSize, hasWildcard, pointsFor } from "./points";

describe("Punkteregel", () => {
  it("mit Wildcard: 13, 11, 9, 7, 5, 4, 3, 2, 1", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => pointsFor(p, true))).toEqual([13, 11, 9, 7, 5, 4, 3, 2, 1]);
  });
  it("ohne Wildcard: 12, 10, 8, 6, 4, 3, 2, 1", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((p) => pointsFor(p, false))).toEqual([12, 10, 8, 6, 4, 3, 2, 1]);
  });
  it("außerhalb des Final Tables und ohne Platz gibt es keine Punkte", () => {
    expect(pointsFor(9, false)).toBe(0);
    expect(pointsFor(10, true)).toBe(0);
    expect(pointsFor(null, true)).toBe(0);
    expect(pointsFor(0, true)).toBe(0);
    expect(pointsFor(1.5, true)).toBe(0);
  });
  it("Wildcard ab 20 Teilnehmern", () => {
    expect(hasWildcard(19)).toBe(false);
    expect(hasWildcard(20)).toBe(true);
    expect(finalTableSize(true)).toBe(9);
    expect(finalTableSize(false)).toBe(8);
  });
});
